/**
 * Enhanced State Management System for "For You" App
 * Handles centralized state, data migrations, and batch operations
 */

class AppStateManager {
  constructor() {
    this.version = '1.0.0';
    this.storage = window.localStorage;
    this.cache = new Map();
    this.observers = new Map();
    this.isReady = false;
    
    // Initialize event system
    this.eventEmitter = new EventEmitter();
    
    // Storage keys from config
    this.storageKeys = CONFIG.storage;
    
    this.init();
  }

  /**
   * Initialize the state manager
   */
  async init() {
    try {
      // Check for version migrations
      await this.checkMigrations();
      
      // Load cached data
      this.loadCache();
      
      // Mark as ready
      this.isReady = true;
      this.emit('ready');
      
      console.log('AppStateManager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize AppStateManager:', error);
    }
  }

  /**
   * Event emitter for state changes
   */
  on(event, callback) {
    this.eventEmitter.on(event, callback);
  }

  emit(event, data) {
    this.eventEmitter.emit(event, data);
  }

  /**
   * Check and handle data migrations
   */
  async checkMigrations() {
    const currentVersion = this.storage.getItem('app_version');
    
    if (!currentVersion) {
      // First time setup
      this.storage.setItem('app_version', this.version);
      return;
    }
    
    if (currentVersion !== this.version) {
      await this.migrateData(currentVersion, this.version);
      this.storage.setItem('app_version', this.version);
    }
  }

  /**
   * Handle data migrations between versions
   */
  async migrateData(oldVersion, newVersion) {
    console.log(`Migrating data from ${oldVersion} to ${newVersion}`);
    
    // Add migration logic here as needed
    // Example: if (oldVersion === '0.9.0' && newVersion === '1.0.0')
    
    this.emit('migration', { from: oldVersion, to: newVersion });
  }

  /**
   * Load frequently accessed data into cache
   */
  loadCache() {
    const cacheableKeys = ['memories', 'letters', 'bottles', 'constellations'];
    
    cacheableKeys.forEach(key => {
      const storageKey = this.storageKeys[key];
      const data = this.storage.getItem(storageKey);
      if (data) {
        try {
          this.cache.set(key, JSON.parse(data));
        } catch (error) {
          console.warn(`Failed to parse cached data for ${key}:`, error);
        }
      }
    });
  }

  /**
   * Get data with caching
   */
  getData(key) {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    
    const storageKey = this.storageKeys[key];
    const data = this.storage.getItem(storageKey);
    
    if (data) {
      try {
        const parsed = JSON.parse(data);
        this.cache.set(key, parsed);
        return parsed;
      } catch (error) {
        console.warn(`Failed to parse data for ${key}:`, error);
        return [];
      }
    }
    
    return [];
  }

  /**
   * Set data with caching and observers
   */
  setData(key, value) {
    // Update cache
    this.cache.set(key, value);
    
    // Update storage
    const storageKey = this.storageKeys[key];
    this.storage.setItem(storageKey, JSON.stringify(value));
    
    // Notify observers
    this.emit(`${key}:updated`, value);
    this.emit('data:changed', { key, value });
  }

  /**
   * Batch operations for performance
   */
  batchUpdate(operations) {
    const results = [];
    
    // Disable events during batch
    const tempDisableEvents = this.eventEmitter.disabled;
    this.eventEmitter.disabled = true;
    
    try {
      operations.forEach(operation => {
        const { type, key, value } = operation;
        
        switch (type) {
          case 'set':
            this.setData(key, value);
            results.push({ success: true, key });
            break;
          case 'delete':
            this.deleteData(key);
            results.push({ success: true, key });
            break;
          default:
            results.push({ success: false, key, error: 'Unknown operation' });
        }
      });
    } finally {
      // Re-enable events
      this.eventEmitter.disabled = tempDisableEvents;
    }
    
    // Emit batch complete event
    this.emit('batch:complete', results);
    
    return results;
  }

  /**
   * Delete data
   */
  deleteData(key) {
    this.cache.delete(key);
    const storageKey = this.storageKeys[key];
    this.storage.removeItem(storageKey);
    this.emit(`${key}:deleted`);
  }

  /**
   * Export all data for backup
   */
  exportData() {
    const data = {
      version: this.version,
      timestamp: new Date().toISOString(),
      data: {}
    };
    
    Object.keys(this.storageKeys).forEach(key => {
      data.data[key] = this.getData(key);
    });
    
    return JSON.stringify(data, null, 2);
  }

  /**
   * Import data from backup
   */
  async importData(jsonData) {
    try {
      const importedData = JSON.parse(jsonData);
      
      // Validate data structure
      if (!importedData.version || !importedData.data) {
        throw new Error('Invalid backup file format');
      }
      
      // Handle version differences
      if (importedData.version !== this.version) {
        console.warn('Importing data from different version:', importedData.version);
      }
      
      // Import each data type
      const operations = Object.entries(importedData.data).map(([key, value]) => ({
        type: 'set',
        key,
        value
      }));
      
      const results = this.batchUpdate(operations);
      
      this.emit('import:complete', { results, importedData });
      
      return { 
        success: true, 
        message: 'Data imported successfully',
        itemsImported: results.filter(r => r.success).length
      };
      
    } catch (error) {
      console.error('Import failed:', error);
      return { 
        success: false, 
        message: error.message 
      };
    }
  }

  /**
   * Clear all data (with confirmation)
   */
  clearAllData() {
    const keys = Object.keys(this.storageKeys);
    
    keys.forEach(key => {
      this.deleteData(key);
    });
    
    this.cache.clear();
    this.emit('data:cleared');
    
    return { success: true, message: 'All data cleared' };
  }

  /**
   * Get storage usage statistics
   */
  getStorageStats() {
    let totalSize = 0;
    const itemSizes = {};
    
    Object.entries(this.storageKeys).forEach(([key, storageKey]) => {
      const data = this.storage.getItem(storageKey);
      if (data) {
        const size = new Blob([data]).size;
        itemSizes[key] = size;
        totalSize += size;
      }
    });
    
    return {
      totalSize,
      itemSizes,
      totalItems: Object.keys(itemSizes).length,
      formattedSize: this.formatBytes(totalSize)
    };
  }

  /**
   * Format bytes for display
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Health check for data integrity
   */
  healthCheck() {
    const issues = [];
    const stats = this.getStorageStats();
    
    // Check for corrupted data
    Object.keys(this.storageKeys).forEach(key => {
      try {
        const data = this.getData(key);
        if (!Array.isArray(data) && typeof data !== 'object') {
          issues.push(`Invalid data format for ${key}`);
        }
      } catch (error) {
        issues.push(`Corrupted data for ${key}: ${error.message}`);
      }
    });
    
    // Check storage size
    if (stats.totalSize > 5 * 1024 * 1024) { // 5MB warning
      issues.push('Storage usage is high (>5MB)');
    }
    
    return {
      healthy: issues.length === 0,
      issues,
      stats
    };
  }
}

/**
 * Simple Event Emitter for state management
 */
class EventEmitter {
  constructor() {
    this.events = {};
    this.disabled = false;
  }

  on(event, callback) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  off(event, callback) {
    if (this.events[event]) {
      this.events[event] = this.events[event].filter(cb => cb !== callback);
    }
  }

  emit(event, data) {
    if (this.disabled) return;
    
    if (this.events[event]) {
      this.events[event].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in event handler for ${event}:`, error);
        }
      });
    }
  }

  clear() {
    this.events = {};
  }
}

// Export for global use
window.AppStateManager = AppStateManager;
window.EventEmitter = EventEmitter;
