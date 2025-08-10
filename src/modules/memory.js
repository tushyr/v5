/**
 * Enhanced Memory Management System
 * Handles memory categories, search, import/export, and advanced features
 */

class MemoryManager {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.memories = [];
    this.categories = new Set();
    this.searchIndex = new Map();
    this.currentIndex = 0;
    this.isStoryMode = false;
    
    // Configuration from CONFIG
    this.config = CONFIG.memories;
    
    this.init();
  }

  /**
   * Initialize memory manager
   */
  init() {
    // Load existing memories
    this.loadMemories();
    
    // Build search index
    this.buildSearchIndex();
    
    // Listen for state changes
    this.stateManager.on('memories:updated', (memories) => {
      this.memories = memories;
      this.buildSearchIndex();
      this.extractCategories();
    });
    
    console.log('MemoryManager initialized');
  }

  /**
   * Load memories from storage
   */
  loadMemories() {
    this.memories = this.stateManager.getData('memories') || [];
    this.extractCategories();
  }

  /**
   * Extract categories from existing memories
   */
  extractCategories() {
    this.categories.clear();
    this.memories.forEach(memory => {
      if (memory.tags) {
        memory.tags.forEach(tag => this.categories.add(tag));
      }
      if (memory.category) {
        this.categories.add(memory.category);
      }
    });
  }

  /**
   * Create a new memory
   */
  createMemory(memoryData) {
    const memory = {
      id: this.generateId(),
      text: memoryData.text || '',
      image: memoryData.image || '',
      category: memoryData.category || 'general',
      tags: memoryData.tags || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isFavorite: false,
      viewCount: 0,
      ...memoryData
    };

    this.memories.push(memory);
    this.saveMemories();
    this.updateSearchIndex(memory);
    
    if (memory.category) {
      this.categories.add(memory.category);
    }
    
    memory.tags.forEach(tag => this.categories.add(tag));
    
    this.stateManager.emit('memory:created', memory);
    return memory;
  }

  /**
   * Update existing memory
   */
  updateMemory(id, updates) {
    const index = this.memories.findIndex(m => m.id === id);
    if (index === -1) return null;

    const memory = this.memories[index];
    const updatedMemory = {
      ...memory,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    this.memories[index] = updatedMemory;
    this.saveMemories();
    this.updateSearchIndex(updatedMemory);
    
    this.stateManager.emit('memory:updated', updatedMemory);
    return updatedMemory;
  }

  /**
   * Delete memory
   */
  deleteMemory(id) {
    const index = this.memories.findIndex(m => m.id === id);
    if (index === -1) return false;

    const memory = this.memories[index];
    this.memories.splice(index, 1);
    this.saveMemories();
    this.removeFromSearchIndex(id);
    
    this.stateManager.emit('memory:deleted', memory);
    return true;
  }

  /**
   * Get memory by ID
   */
  getMemory(id) {
    return this.memories.find(m => m.id === id);
  }

  /**
   * Get all memories with optional filtering
   */
  getMemories(filters = {}) {
    let result = [...this.memories];

    // Filter by category
    if (filters.category) {
      result = result.filter(m => m.category === filters.category);
    }

    // Filter by tags
    if (filters.tags && filters.tags.length > 0) {
      result = result.filter(m => 
        filters.tags.some(tag => m.tags.includes(tag))
      );
    }

    // Filter by favorites
    if (filters.favoritesOnly) {
      result = result.filter(m => m.isFavorite);
    }

    // Filter by date range
    if (filters.dateFrom || filters.dateTo) {
      result = result.filter(m => {
        const date = new Date(m.createdAt);
        if (filters.dateFrom && date < new Date(filters.dateFrom)) return false;
        if (filters.dateTo && date > new Date(filters.dateTo)) return false;
        return true;
      });
    }

    // Sort
    if (filters.sortBy) {
      result.sort((a, b) => {
        switch (filters.sortBy) {
          case 'date_desc':
            return new Date(b.createdAt) - new Date(a.createdAt);
          case 'date_asc':
            return new Date(a.createdAt) - new Date(b.createdAt);
          case 'views_desc':
            return b.viewCount - a.viewCount;
          case 'alphabetical':
            return a.text.localeCompare(b.text);
          default:
            return 0;
        }
      });
    }

    return result;
  }

  /**
   * Search memories by text
   */
  searchMemories(query, options = {}) {
    if (!query.trim()) {
      return this.getMemories(options);
    }

    const searchTerms = query.toLowerCase().split(' ').filter(term => term.length > 0);
    const results = [];

    this.memories.forEach(memory => {
      const text = memory.text.toLowerCase();
      const tags = memory.tags.map(tag => tag.toLowerCase());
      const category = memory.category.toLowerCase();
      
      let score = 0;
      let matches = 0;

      searchTerms.forEach(term => {
        // Text content match
        if (text.includes(term)) {
          score += 3;
          matches++;
        }

        // Tag match (higher weight)
        if (tags.some(tag => tag.includes(term))) {
          score += 5;
          matches++;
        }

        // Category match
        if (category.includes(term)) {
          score += 4;
          matches++;
        }
      });

      // Only include if all terms have at least one match
      if (matches >= searchTerms.length) {
        results.push({
          memory,
          score,
          matches
        });
      }
    });

    // Sort by relevance
    results.sort((a, b) => b.score - a.score);
    
    return results.map(r => r.memory);
  }

  /**
   * Get memory categories
   */
  getCategories() {
    return Array.from(this.categories).sort();
  }

  /**
   * Get all tags
   */
  getAllTags() {
    const tags = new Set();
    this.memories.forEach(memory => {
      memory.tags.forEach(tag => tags.add(tag));
    });
    return Array.from(tags).sort();
  }

  /**
   * Add image to memory
   */
  async addImageToMemory(id, imageFile) {
    try {
      const compressedImage = await this.compressImage(imageFile);
      const memory = this.updateMemory(id, { image: compressedImage });
      return memory;
    } catch (error) {
      console.error('Failed to add image:', error);
      throw error;
    }
  }

  /**
   * Compress image for storage
   */
  async compressImage(file, maxWidth = 800, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img;
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };

      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * Toggle favorite status
   */
  toggleFavorite(id) {
    const memory = this.getMemory(id);
    if (!memory) return null;

    return this.updateMemory(id, { isFavorite: !memory.isFavorite });
  }

  /**
   * Increment view count
   */
  incrementViewCount(id) {
    const memory = this.getMemory(id);
    if (!memory) return null;

    return this.updateMemory(id, { viewCount: (memory.viewCount || 0) + 1 });
  }

  /**
   * Import memories from file
   */
  async importMemories(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      
      // Validate data structure
      if (!Array.isArray(data.memories)) {
        throw new Error('Invalid file format');
      }

      let imported = 0;
      let skipped = 0;

      data.memories.forEach(memoryData => {
        // Check if memory already exists (by text content)
        const exists = this.memories.some(m => m.text === memoryData.text);
        if (exists) {
          skipped++;
          return;
        }

        this.createMemory(memoryData);
        imported++;
      });

      return { imported, skipped, total: data.memories.length };
    } catch (error) {
      console.error('Import failed:', error);
      throw error;
    }
  }

  /**
   * Export memories to file
   */
  exportMemories(filters = {}) {
    const memories = this.getMemories(filters);
    const exportData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      totalMemories: memories.length,
      memories: memories.map(memory => ({
        ...memory,
        // Remove view count and other metadata for clean export
        viewCount: undefined,
        id: undefined
      }))
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });

    return {
      blob,
      filename: `memories-export-${new Date().toISOString().split('T')[0]}.json`
    };
  }

  /**
   * Get memory statistics
   */
  getStatistics() {
    const total = this.memories.length;
    const favorites = this.memories.filter(m => m.isFavorite).length;
    const categoryCounts = {};
    const tagCounts = {};

    this.memories.forEach(memory => {
      // Count categories
      categoryCounts[memory.category] = (categoryCounts[memory.category] || 0) + 1;
      
      // Count tags
      memory.tags.forEach(tag => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });

    return {
      total,
      favorites,
      categories: Object.keys(categoryCounts).length,
      uniqueTags: Object.keys(tagCounts).length,
      categoryCounts,
      tagCounts,
      averageViewCount: total > 0 ? this.memories.reduce((sum, m) => sum + (m.viewCount || 0), 0) / total : 0
    };
  }

  /**
   * Build search index for fast searching
   */
  buildSearchIndex() {
    this.searchIndex.clear();
    
    this.memories.forEach(memory => {
      this.updateSearchIndex(memory);
    });
  }

  /**
   * Update search index for a specific memory
   */
  updateSearchIndex(memory) {
    const words = memory.text.toLowerCase().split(/\s+/);
    words.forEach(word => {
      if (word.length > 2) { // Index words longer than 2 characters
        if (!this.searchIndex.has(word)) {
          this.searchIndex.set(word, new Set());
        }
        this.searchIndex.get(word).add(memory.id);
      }
    });
  }

  /**
   * Remove memory from search index
   */
  removeFromSearchIndex(memoryId) {
    this.searchIndex.forEach((ids, word) => {
      ids.delete(memoryId);
      if (ids.size === 0) {
        this.searchIndex.delete(word);
      }
    });
  }

  /**
   * Save memories to storage
   */
  saveMemories() {
    this.stateManager.setData('memories', this.memories);
  }

  /**
   * Generate unique ID
   */
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Navigation methods
   */
  getCurrentMemory() {
    return this.memories[this.currentIndex] || null;
  }

  nextMemory() {
    if (this.memories.length === 0) return null;
    this.currentIndex = (this.currentIndex + 1) % this.memories.length;
    const memory = this.getCurrentMemory();
    if (memory) {
      this.incrementViewCount(memory.id);
    }
    return memory;
  }

  previousMemory() {
    if (this.memories.length === 0) return null;
    this.currentIndex = (this.currentIndex - 1 + this.memories.length) % this.memories.length;
    const memory = this.getCurrentMemory();
    if (memory) {
      this.incrementViewCount(memory.id);
    }
    return memory;
  }

  setCurrentIndex(index) {
    if (index >= 0 && index < this.memories.length) {
      this.currentIndex = index;
      const memory = this.getCurrentMemory();
      if (memory) {
        this.incrementViewCount(memory.id);
      }
      return memory;
    }
    return null;
  }
}

// Export for global use
window.MemoryManager = MemoryManager;
