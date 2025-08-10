/**
 * App Integration for Sync System
 * Connects sync functionality with existing app features
 */

import SyncManager from './sync-manager.js';
import SyncUI from '../ui/sync-ui.js';
import { 
    LocalStorageProvider, 
    GoogleDriveProvider, 
    DropboxProvider, 
    ICloudProvider 
} from './cloud-providers.js';

class AppSyncIntegration {
    constructor() {
        this.syncManager = null;
        this.syncUI = null;
        this.originalSaveFunctions = {};
        this.initializeSyncSystem();
    }

    /**
     * Initialize the sync system
     */
    async initializeSyncSystem() {
        try {
            // Import cloud providers into SyncManager
            window.LocalStorageProvider = LocalStorageProvider;
            window.GoogleDriveProvider = GoogleDriveProvider;
            window.DropboxProvider = DropboxProvider;
            window.ICloudProvider = ICloudProvider;

            // Initialize sync manager
            this.syncManager = new SyncManager();
            
            // Initialize sync UI
            this.syncUI = new SyncUI(this.syncManager);

            // Intercept existing save functions
            this.interceptAppSaveFunctions();

            // Setup automatic sync restoration
            this.setupAutoSyncRestoration();

            // Listen for app data changes
            this.setupDataChangeListeners();

            console.log('Sync system initialized successfully');
        } catch (error) {
            console.error('Failed to initialize sync system:', error);
        }
    }

    /**
     * Intercept existing app save functions to queue for sync
     */
    interceptAppSaveFunctions() {
        // Memory functions
        if (window.saveMemoryToStorage) {
            this.originalSaveFunctions.saveMemoryToStorage = window.saveMemoryToStorage;
            window.saveMemoryToStorage = (...args) => {
                const result = this.originalSaveFunctions.saveMemoryToStorage(...args);
                this.queueMemoriesForSync();
                return result;
            };
        }

        // Letter functions
        if (window.saveLetter) {
            this.originalSaveFunctions.saveLetter = window.saveLetter;
            window.saveLetter = (letter) => {
                const result = this.originalSaveFunctions.saveLetter(letter);
                this.queueLetterForSync(letter, 'create');
                return result;
            };
        }

        if (window.deleteLetter) {
            this.originalSaveFunctions.deleteLetter = window.deleteLetter;
            window.deleteLetter = (letterId) => {
                const result = this.originalSaveFunctions.deleteLetter(letterId);
                this.queueLetterForSync({ id: letterId }, 'delete');
                return result;
            };
        }

        // Settings functions
        if (window.saveSettings) {
            this.originalSaveFunctions.saveSettings = window.saveSettings;
            window.saveSettings = (settings) => {
                const result = this.originalSaveFunctions.saveSettings(settings);
                this.queueSettingsForSync();
                return result;
            };
        }
    }

    /**
     * Setup automatic sync restoration when connection is restored
     */
    setupAutoSyncRestoration() {
        // Listen for online event
        window.addEventListener('online', () => {
            this.handleConnectionRestored();
        });

        // Listen for visibility change (when user returns to app)
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && navigator.onLine) {
                this.handleAppFocus();
            }
        });

        // Periodic sync check
        setInterval(() => {
            if (navigator.onLine && this.syncManager) {
                this.performPeriodicSync();
            }
        }, 60000); // Every minute
    }

    /**
     * Handle connection restored
     */
    async handleConnectionRestored() {
        console.log('Connection restored - processing offline changes');
        
        try {
            // Process any queued offline changes
            await this.syncManager.processOfflineQueue();
            
            // Perform full sync
            await this.syncManager.sync();
            
            // Notify user
            this.showNotification('Connection restored! Your changes have been synced.', 'success');
        } catch (error) {
            console.error('Failed to sync after connection restoration:', error);
            this.showNotification('Failed to sync some changes. Please try again.', 'error');
        }
    }

    /**
     * Handle app focus (user returns to app)
     */
    async handleAppFocus() {
        try {
            // Check for remote changes
            await this.syncManager.pullRemoteChanges();
            
            // Apply any remote changes to UI
            this.applyRemoteChangesToUI();
        } catch (error) {
            console.error('Failed to check for remote changes:', error);
        }
    }

    /**
     * Perform periodic sync
     */
    async performPeriodicSync() {
        if (this.syncManager.syncInProgress) return;
        
        try {
            await this.syncManager.sync();
        } catch (error) {
            // Silent fail for periodic sync
            console.debug('Periodic sync failed:', error);
        }
    }

    /**
     * Setup data change listeners
     */
    setupDataChangeListeners() {
        // Listen for localStorage changes from other tabs
        window.addEventListener('storage', (e) => {
            if (e.key && (e.key.includes('memories') || e.key.includes('letters') || e.key.includes('settings'))) {
                this.handleExternalDataChange(e);
            }
        });

        // Listen for sync events
        window.addEventListener('sync:remote-item-added', (e) => {
            this.handleRemoteDataAdded(e.detail[0], e.detail[1]);
        });

        window.addEventListener('sync:remote-item-updated', (e) => {
            this.handleRemoteDataUpdated(e.detail[0], e.detail[1]);
        });
    }

    /**
     * Queue memories for sync
     */
    queueMemoriesForSync() {
        const memories = this.getLocalMemories();
        if (memories.length > 0) {
            this.syncManager.queueForSync('memories', 'update', memories, 'normal');
        }
    }

    /**
     * Queue letter for sync
     */
    queueLetterForSync(letter, action) {
        this.syncManager.queueForSync('letters', action, letter, 'high');
    }

    /**
     * Queue settings for sync
     */
    queueSettingsForSync() {
        const settings = this.getLocalSettings();
        this.syncManager.queueForSync('settings', 'update', settings, 'low');
    }

    /**
     * Get local memories
     */
    getLocalMemories() {
        const savedMemories = localStorage.getItem('savedMemories');
        return savedMemories ? JSON.parse(savedMemories) : [];
    }

    /**
     * Get local letters
     */
    getLocalLetters() {
        const letters = localStorage.getItem('letters');
        return letters ? JSON.parse(letters) : [];
    }

    /**
     * Get local settings
     */
    getLocalSettings() {
        return {
            theme: localStorage.getItem('theme') || 'light',
            weatherLocation: localStorage.getItem('weatherLocation') || '',
            notifications: localStorage.getItem('notificationsEnabled') === 'true',
            // Add other settings as needed
        };
    }

    /**
     * Handle external data change (from other tabs)
     */
    handleExternalDataChange(event) {
        console.log('External data change detected:', event.key);
        
        // Queue changed data for sync
        if (event.key.includes('memories')) {
            this.queueMemoriesForSync();
        } else if (event.key.includes('letters')) {
            const letters = this.getLocalLetters();
            letters.forEach(letter => {
                this.queueLetterForSync(letter, 'update');
            });
        } else if (event.key.includes('settings')) {
            this.queueSettingsForSync();
        }
    }

    /**
     * Handle remote data added
     */
    handleRemoteDataAdded(type, item) {
        console.log(`Remote ${type} added:`, item);
        
        switch (type) {
            case 'memories':
                this.addRemoteMemory(item);
                break;
            case 'letters':
                this.addRemoteLetter(item);
                break;
            case 'settings':
                this.applyRemoteSettings(item);
                break;
        }

        this.showNotification(`New ${type} synced from another device`, 'info');
    }

    /**
     * Handle remote data updated
     */
    handleRemoteDataUpdated(type, item) {
        console.log(`Remote ${type} updated:`, item);
        
        switch (type) {
            case 'memories':
                this.updateRemoteMemory(item);
                break;
            case 'letters':
                this.updateRemoteLetter(item);
                break;
            case 'settings':
                this.applyRemoteSettings(item);
                break;
        }

        this.showNotification(`${type} updated from another device`, 'info');
    }

    /**
     * Add remote memory
     */
    addRemoteMemory(memory) {
        const memories = this.getLocalMemories();
        const existingIndex = memories.findIndex(m => m.id === memory.id);
        
        if (existingIndex === -1) {
            memories.push(memory);
            localStorage.setItem('savedMemories', JSON.stringify(memories));
            
            // Refresh UI if memories are currently displayed
            if (window.loadSavedMemories) {
                window.loadSavedMemories();
            }
        }
    }

    /**
     * Update remote memory
     */
    updateRemoteMemory(memory) {
        const memories = this.getLocalMemories();
        const existingIndex = memories.findIndex(m => m.id === memory.id);
        
        if (existingIndex >= 0) {
            memories[existingIndex] = memory;
            localStorage.setItem('savedMemories', JSON.stringify(memories));
            
            // Refresh UI if memories are currently displayed
            if (window.loadSavedMemories) {
                window.loadSavedMemories();
            }
        }
    }

    /**
     * Add remote letter
     */
    addRemoteLetter(letter) {
        const letters = this.getLocalLetters();
        const existingIndex = letters.findIndex(l => l.id === letter.id);
        
        if (existingIndex === -1) {
            letters.push(letter);
            localStorage.setItem('letters', JSON.stringify(letters));
            
            // Refresh letters UI if visible
            if (window.loadLetters) {
                window.loadLetters();
            }
        }
    }

    /**
     * Update remote letter
     */
    updateRemoteLetter(letter) {
        const letters = this.getLocalLetters();
        const existingIndex = letters.findIndex(l => l.id === letter.id);
        
        if (existingIndex >= 0) {
            letters[existingIndex] = letter;
            localStorage.setItem('letters', JSON.stringify(letters));
            
            // Refresh letters UI if visible
            if (window.loadLetters) {
                window.loadLetters();
            }
        }
    }

    /**
     * Apply remote settings
     */
    applyRemoteSettings(settings) {
        Object.entries(settings).forEach(([key, value]) => {
            localStorage.setItem(key, value);
        });
        
        // Apply theme if changed
        if (settings.theme && window.applyTheme) {
            window.applyTheme(settings.theme);
        }
        
        // Update other settings as needed
        if (window.applySettings) {
            window.applySettings(settings);
        }
    }

    /**
     * Apply remote changes to UI
     */
    applyRemoteChangesToUI() {
        // Refresh all UI components that might have changed
        if (window.loadSavedMemories) {
            window.loadSavedMemories();
        }
        
        if (window.loadLetters) {
            window.loadLetters();
        }
        
        // Update current display if needed
        if (window.updateCurrentView) {
            window.updateCurrentView();
        }
    }

    /**
     * Show notification to user
     */
    showNotification(message, type = 'info') {
        // Create or use existing notification system
        const notification = document.createElement('div');
        notification.className = `sync-notification sync-notification-${type}`;
        notification.textContent = message;
        
        // Style the notification
        notification.style.cssText = `
            position: fixed;
            top: 4rem;
            right: 1rem;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#22c55e' : '#3b82f6'};
            color: white;
            padding: 0.75rem 1rem;
            border-radius: 0.5rem;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            z-index: 1001;
            font-size: 0.875rem;
            max-width: 300px;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Remove after delay
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    /**
     * Manual sync trigger
     */
    async triggerSync() {
        if (!this.syncManager) return;
        
        try {
            await this.syncManager.sync();
            this.showNotification('Sync completed successfully', 'success');
        } catch (error) {
            console.error('Manual sync failed:', error);
            this.showNotification('Sync failed. Please try again.', 'error');
        }
    }

    /**
     * Get sync status
     */
    getSyncStatus() {
        return this.syncManager ? this.syncManager.getSyncStatus() : null;
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.appSyncIntegration = new AppSyncIntegration();
    });
} else {
    window.appSyncIntegration = new AppSyncIntegration();
}

export default AppSyncIntegration;
