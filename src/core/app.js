/**
 * Main Application Controller for "For You" App
 * Initializes and coordinates all modules and systems
 */

class ForYouApp {
  constructor() {
    this.isInitialized = false;
    this.modules = {};
    this.config = CONFIG;
    
    // Core systems
    this.stateManager = null;
    this.transitionManager = null;
    this.memoryManager = null;
    this.letterManager = null;
    
    // Legacy compatibility
    this.legacyElements = {};
    
    this.init();
  }

  /**
   * Initialize the application
   */
  async init() {
    try {
      console.log('Initializing For You App...');
      
      // Wait for DOM to be ready
      if (document.readyState === 'loading') {
        await new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve);
        });
      }

      // Initialize core systems
      await this.initializeCore();
      
      // Initialize modules
      await this.initializeModules();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Migrate legacy functionality
      this.migrateLegacyCode();
      
      // Mark as initialized
      this.isInitialized = true;
      
      console.log('For You App initialized successfully');
      
      // Emit ready event
      window.dispatchEvent(new CustomEvent('app:ready'));
      
    } catch (error) {
      console.error('Failed to initialize app:', error);
    }
  }

  /**
   * Initialize core systems
   */
  async initializeCore() {
    // Initialize state manager
    this.stateManager = new AppStateManager();
    await new Promise(resolve => {
      this.stateManager.on('ready', resolve);
    });

    // Initialize transition manager
    this.transitionManager = new TransitionManager();
    
    console.log('Core systems initialized');
  }

  /**
   * Initialize modules
   */
  async initializeModules() {
    // Initialize memory manager
    this.memoryManager = new MemoryManager(this.stateManager);
    
    // Initialize letter manager
    this.letterManager = new LetterManager(this.stateManager);
    
    // Store references
    this.modules = {
      memory: this.memoryManager,
      letter: this.letterManager,
      transition: this.transitionManager,
      state: this.stateManager
    };
    
    console.log('Modules initialized');
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    // Enhanced memory navigation
    this.setupMemoryNavigation();
    
    // Enhanced letter system
    this.setupLetterSystem();
    
    // Enhanced modal handling
    this.setupModalHandling();
    
    // Keyboard shortcuts
    this.setupKeyboardShortcuts();
    
    // Touch gestures
    this.setupTouchGestures();
    
    console.log('Event listeners setup complete');
  }

  /**
   * Enhanced memory navigation
   */
  setupMemoryNavigation() {
    const prevButton = document.getElementById('prev-memory');
    const nextButton = document.getElementById('next-memory');
    
    if (prevButton) {
      prevButton.addEventListener('click', async () => {
        const memory = this.memoryManager.previousMemory();
        if (memory) {
          await this.transitionManager.transitionMemory('prev', {
            text: memory.text,
            gif: memory.image
          });
        }
      });
    }
    
    if (nextButton) {
      nextButton.addEventListener('click', async () => {
        const memory = this.memoryManager.nextMemory();
        if (memory) {
          await this.transitionManager.transitionMemory('next', {
            text: memory.text,
            gif: memory.image
          });
        }
      });
    }
  }

  /**
   * Enhanced letter system
   */
  setupLetterSystem() {
    const letterModal = document.getElementById('letter-modal');
    const openButton = document.getElementById('open-letter-modal');
    const closeButton = document.getElementById('close-letter-modal');
    const saveButton = document.getElementById('save-letter-button');
    const textarea = document.getElementById('letter-textarea');
    
    // Full-screen letter modal elements
    const fullscreenModal = document.getElementById('letter-fullscreen-modal');
    const fullscreenClose = document.getElementById('letter-fullscreen-close');
    
    // Enhanced open modal
    if (openButton) {
      openButton.addEventListener('click', async () => {
        await this.transitionManager.openModal(letterModal);
        this.updateLetterInterface();
      });
    }
    
    // Enhanced close modal
    if (closeButton) {
      closeButton.addEventListener('click', async () => {
        await this.transitionManager.closeModal(letterModal);
      });
    }
    
    // Full-screen modal close
    if (fullscreenClose) {
      fullscreenClose.addEventListener('click', () => {
        this.closeFullscreenLetter();
      });
    }
    
    // Close full-screen modal on background click
    if (fullscreenModal) {
      fullscreenModal.addEventListener('click', (e) => {
        if (e.target === fullscreenModal) {
          this.closeFullscreenLetter();
        }
      });
    }
    
    // Enhanced save with validation
    if (saveButton) {
      saveButton.addEventListener('click', () => {
        const content = textarea.value.trim();
        if (content) {
          const letter = this.letterManager.createLetter({ content });
          this.showNotification('Letter saved successfully!');
          textarea.value = '';
          this.updateLetterInterface();
        }
      });
    }
    
    // Auto-save drafts
    if (textarea) {
      let draftTimeout;
      textarea.addEventListener('input', () => {
        clearTimeout(draftTimeout);
        draftTimeout = setTimeout(() => {
          const content = textarea.value.trim();
          if (content) {
            this.letterManager.saveDraft({ content });
          }
        }, 2000);
      });
    }
  }

  /**
   * Enhanced modal handling
   */
  setupModalHandling() {
    // Enhanced escape key handling
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // Check for full-screen letter modal first
        const fullscreenModal = document.getElementById('letter-fullscreen-modal');
        if (fullscreenModal && fullscreenModal.classList.contains('active')) {
          this.closeFullscreenLetter();
          return;
        }
        
        // Check for regular modals
        const openModal = document.querySelector('.modal:not(.hidden)');
        if (openModal) {
          this.transitionManager.closeModal(openModal);
        }
      }
    });
    
    // Enhanced click outside to close
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal')) {
        this.transitionManager.closeModal(e.target);
      }
    });
  }

  /**
   * Keyboard shortcuts
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Only if no input is focused
      if (document.activeElement.tagName !== 'INPUT' && 
          document.activeElement.tagName !== 'TEXTAREA') {
        
        switch (e.key) {
          case 'ArrowLeft':
            e.preventDefault();
            document.getElementById('prev-memory')?.click();
            break;
          case 'ArrowRight':
            e.preventDefault();
            document.getElementById('next-memory')?.click();
            break;
          case 'l':
            e.preventDefault();
            document.getElementById('open-letter-modal')?.click();
            break;
          case 'b':
            e.preventDefault();
            document.getElementById('open-bottle-modal')?.click();
            break;
          case 't':
            e.preventDefault();
            document.getElementById('theme-toggle')?.click();
            break;
          case 'm':
            e.preventDefault();
            document.getElementById('memory-mode-toggle')?.click();
            break;
        }
      }
    });
  }

  /**
   * Touch gestures
   */
  setupTouchGestures() {
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    
    const mainContent = document.querySelector('.content-wrapper');
    
    if (mainContent) {
      mainContent.addEventListener('touchstart', (e) => {
        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;
        startTime = Date.now();
      });
      
      mainContent.addEventListener('touchend', (e) => {
        const touch = e.changedTouches[0];
        const endX = touch.clientX;
        const endY = touch.clientY;
        const endTime = Date.now();
        
        const deltaX = endX - startX;
        const deltaY = endY - startY;
        const deltaTime = endTime - startTime;
        
        // Check for swipe gesture
        if (Math.abs(deltaX) > Math.abs(deltaY) && 
            Math.abs(deltaX) > 50 && 
            deltaTime < 300) {
          
          if (deltaX > 0) {
            // Swipe right - previous memory
            document.getElementById('prev-memory')?.click();
          } else {
            // Swipe left - next memory
            document.getElementById('next-memory')?.click();
          }
        }
      });
    }
  }

  /**
   * Migrate legacy code to new system
   */
  migrateLegacyCode() {
    // Store references to legacy elements
    this.legacyElements = {
      textElement: document.getElementById('changing-text'),
      gifElement: document.getElementById('changing-gif'),
      timerElement: document.getElementById('timer'),
      weatherStatus: document.getElementById('weather-status')
    };
    
    // Check if we have existing memories in the old format
    this.migrateLegacyMemories();
    
    // Check if we have existing letters
    this.migrateLegacyLetters();
  }

  /**
   * Migrate legacy memories to new format
   */
  migrateLegacyMemories() {
    const existingMemories = this.stateManager.getData('memories');
    
    if (existingMemories.length === 0 && this.config.memories.messages) {
      // Convert config memories to new format
      const memories = this.config.memories.messages.map((message, index) => ({
        text: message,
        image: this.config.memories.images[index] || this.config.memories.images[0],
        category: 'general',
        tags: [],
        createdAt: new Date(Date.now() - (index * 24 * 60 * 60 * 1000)).toISOString(),
        isFavorite: false,
        viewCount: 0
      }));
      
      memories.forEach(memory => this.memoryManager.createMemory(memory));
      console.log('Migrated legacy memories to new format');
    }
  }

  /**
   * Migrate legacy letters to new format
   */
  migrateLegacyLetters() {
    // Check if there are letters in the old storage format
    const oldLetters = JSON.parse(localStorage.getItem(this.config.storage.letters) || '[]');
    const newLetters = this.stateManager.getData('letters');
    
    if (oldLetters.length > 0 && newLetters.length === 0) {
      oldLetters.forEach(letter => {
        this.letterManager.createLetter({
          content: letter.text || letter.content || '',
          createdAt: letter.createdAt || letter.date || new Date().toISOString(),
          isRead: true // Mark old letters as read
        });
      });
      console.log('Migrated legacy letters to new format');
    }
  }

  /**
   * Update letter interface
   */
  updateLetterInterface() {
    const container = document.getElementById('past-letters-container');
    const readingPane = document.getElementById('letter-reading-pane');
    
    if (!container || !readingPane) return;
    
    // Clear existing content
    container.innerHTML = '';
    
    // Get letters
    const letters = this.letterManager.getLetters();
    
    if (letters.length === 0) {
      container.innerHTML = '<p class="text-sm text-gray-500 dark:text-gray-400">No letters written yet.</p>';
      readingPane.innerHTML = '<p class="text-center p-4 sm:p-8 text-gray-700 dark:text-gray-300">Select a letter from the list, or write a new one.</p>';
      return;
    }
    
    // Create letter cards
    letters.forEach((letter, index) => {
      const card = document.createElement('div');
      card.className = 'list-card p-2 sm:p-3 rounded-lg border-2 border-transparent cursor-pointer';
      card.style.transform = `rotate(${Math.random() * 3 - 1.5}deg)`;
      card.dataset.letterId = letter.id;
      
      const preview = letter.content.length > 50 
        ? letter.content.substring(0, 50) + '...' 
        : letter.content;
      
      card.innerHTML = `
        <p class="font-semibold text-gray-800 dark:text-gray-100 truncate text-sm sm:text-base">${preview}</p>
        <p class="text-xs text-gray-500 dark:text-gray-300 mt-1">${new Date(letter.createdAt).toLocaleDateString()}</p>
        ${!letter.isRead ? '<div class="w-2 h-2 bg-blue-500 rounded-full mt-1"></div>' : ''}
      `;
      
      // Add click handler for full-screen view
      card.addEventListener('click', () => {
        this.openFullscreenLetter(letter);
        this.letterManager.markAsRead(letter.id);
        // Update UI to remove unread indicator
        card.querySelector('.bg-blue-500')?.remove();
      });
      
      container.appendChild(card);
    });
    
    // Display first letter
    this.displayLetter(letters[0]);
  }

  /**
   * Display letter in reading pane
   */
  displayLetter(letter) {
    const readingPane = document.getElementById('letter-reading-pane');
    if (!readingPane) return;
    
    // Get decrypted content
    const displayLetter = this.letterManager.getLetter(letter.id, true);
    
    readingPane.innerHTML = `<div class="whitespace-pre-wrap">${displayLetter.content}</div>`;
    
    // Update active state
    document.querySelectorAll('#past-letters-container .list-card').forEach(c => 
      c.classList.remove('active')
    );
    const activeCard = document.querySelector(`[data-letter-id='${letter.id}']`);
    if (activeCard) activeCard.classList.add('active');
  }

  /**
   * Show notification
   */
  showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 z-50 p-3 rounded-lg text-white ${
      type === 'success' ? 'bg-green-500' : 
      type === 'error' ? 'bg-red-500' : 
      'bg-blue-500'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // Animate in
    this.transitionManager.fadeIn(notification, 300);
    
    // Remove after delay
    setTimeout(async () => {
      await this.transitionManager.fadeOut(notification, 300);
      notification.remove();
    }, 3000);
  }

  /**
   * Get app statistics
   */
  getStatistics() {
    return {
      memories: this.memoryManager.getStatistics(),
      letters: this.letterManager.getStatistics(),
      storage: this.stateManager.getStorageStats(),
      health: this.stateManager.healthCheck()
    };
  }

  /**
   * Export all data
   */
  exportAllData() {
    return this.stateManager.exportData();
  }

  /**
   * Import all data
   */
  async importAllData(jsonData) {
    return this.stateManager.importData(jsonData);
  }

  /**
   * Get module by name
   */
  getModule(name) {
    return this.modules[name];
  }

  /**
   * Check if app is ready
   */
  isReady() {
    return this.isInitialized;
  }

  /**
   * Open full-screen letter view
   */
  openFullscreenLetter(letter) {
    const modal = document.getElementById('letter-fullscreen-modal');
    const dateElement = document.getElementById('letter-fullscreen-date');
    const titleElement = document.getElementById('letter-fullscreen-title');
    const textElement = document.getElementById('letter-fullscreen-text');
    
    if (!modal || !letter) return;
    
    // Get decrypted content
    const displayLetter = this.letterManager.getLetter(letter.id, true);
    
    // Set content
    if (dateElement) {
      dateElement.textContent = new Date(letter.createdAt).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
    
    if (titleElement) {
      titleElement.textContent = letter.subject || 'Letter';
    }
    
    if (textElement) {
      textElement.textContent = displayLetter.content;
    }
    
    // Show modal
    modal.classList.add('active');
    
    // Prevent body scroll
    document.body.style.overflow = 'hidden';
  }

  /**
   * Close full-screen letter view
   */
  closeFullscreenLetter() {
    const modal = document.getElementById('letter-fullscreen-modal');
    
    if (!modal) return;
    
    // Hide modal
    modal.classList.remove('active');
    
    // Restore body scroll
    document.body.style.overflow = '';
  }
}

// Initialize app when script loads
let app;

// Ensure we don't initialize multiple times
if (!window.forYouApp) {
  app = new ForYouApp();
  window.forYouApp = app;
  window.app = app; // Short alias
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ForYouApp;
}
