/**
 * Progressive Loading System for "For You" App
 * Handles lazy loading, skeleton screens, image preloading, and loading states
 */

class ProgressiveLoader {
  constructor() {
    this.loadingStates = new Map();
    this.imageCache = new Map();
    this.observers = new Map();
    this.config = {
      imageQuality: 0.8,
      maxImageSize: 1024,
      preloadDistance: 3, // Number of memories to preload ahead
      skeletonDuration: 800,
      fadeInDuration: 300
    };
    
    this.init();
  }

  /**
   * Initialize progressive loader
   */
  init() {
    this.setupIntersectionObserver();
    this.createSkeletonStyles();
    console.log('ProgressiveLoader initialized');
  }

  /**
   * Create skeleton loading styles
   */
  createSkeletonStyles() {
    const style = document.createElement('style');
    style.textContent = `
      /* Skeleton loading animations */
      .skeleton {
        background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
        background-size: 200% 100%;
        animation: skeleton-loading 1.5s infinite;
      }
      
      .dark .skeleton {
        background: linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%);
        background-size: 200% 100%;
      }
      
      @keyframes skeleton-loading {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }
      
      .skeleton-text {
        height: 1rem;
        border-radius: 4px;
        margin-bottom: 0.5rem;
      }
      
      .skeleton-text:last-child {
        width: 60%;
      }
      
      .skeleton-image {
        border-radius: 8px;
        height: 200px;
        width: 100%;
      }
      
      .skeleton-button {
        height: 2.5rem;
        border-radius: 6px;
        width: 120px;
      }
      
      /* Fade in animation for loaded content */
      .fade-in {
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
      }
      
      .fade-in.loaded {
        opacity: 1;
      }
      
      /* Loading spinner */
      .loading-spinner {
        display: inline-block;
        width: 20px;
        height: 20px;
        border: 3px solid rgba(255, 255, 255, 0.3);
        border-radius: 50%;
        border-top-color: #fff;
        animation: spin 1s ease-in-out infinite;
      }
      
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
      
      /* Progressive image loading */
      .progressive-image {
        position: relative;
        overflow: hidden;
      }
      
      .progressive-image img {
        transition: opacity 0.3s ease;
      }
      
      .progressive-image .placeholder {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: #f0f0f0;
        filter: blur(5px);
        transform: scale(1.1);
      }
      
      .dark .progressive-image .placeholder {
        background-color: #374151;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Setup Intersection Observer for lazy loading
   */
  setupIntersectionObserver() {
    this.observers.set('images', new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.loadImage(entry.target);
            this.observers.get('images').unobserve(entry.target);
          }
        });
      },
      { rootMargin: '50px' }
    ));

    this.observers.set('content', new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            this.loadContent(entry.target);
            this.observers.get('content').unobserve(entry.target);
          }
        });
      },
      { rootMargin: '100px' }
    ));
  }

  /**
   * Create skeleton screen for memory card
   */
  createMemorySkeleton() {
    return `
      <div class="skeleton-memory">
        <div class="skeleton skeleton-image mb-4"></div>
        <div class="skeleton skeleton-text"></div>
        <div class="skeleton skeleton-text"></div>
        <div class="skeleton skeleton-text"></div>
      </div>
    `;
  }

  /**
   * Create skeleton screen for letter list
   */
  createLetterSkeleton() {
    return `
      <div class="skeleton-letter">
        <div class="skeleton skeleton-text"></div>
        <div class="skeleton skeleton-text"></div>
        <div class="skeleton skeleton-button mt-2"></div>
      </div>
    `;
  }

  /**
   * Show loading state for an element
   */
  showLoading(element, type = 'spinner') {
    const loadingId = Math.random().toString(36).substr(2, 9);
    this.loadingStates.set(element, loadingId);

    if (type === 'skeleton') {
      const skeletonContent = this.createSkeleton(element);
      element.innerHTML = skeletonContent;
      element.classList.add('loading-skeleton');
    } else if (type === 'spinner') {
      const originalContent = element.innerHTML;
      element.innerHTML = `
        <div class="flex items-center justify-center">
          <div class="loading-spinner mr-2"></div>
          Loading...
        </div>
      `;
      element.dataset.originalContent = originalContent;
    }

    return loadingId;
  }

  /**
   * Hide loading state
   */
  hideLoading(element, content = null) {
    if (!this.loadingStates.has(element)) return;

    this.loadingStates.delete(element);
    element.classList.remove('loading-skeleton');

    if (content) {
      element.innerHTML = content;
    } else if (element.dataset.originalContent) {
      element.innerHTML = element.dataset.originalContent;
      delete element.dataset.originalContent;
    }

    // Fade in effect
    element.classList.add('fade-in');
    setTimeout(() => {
      element.classList.add('loaded');
    }, 10);
  }

  /**
   * Lazy load image with progressive enhancement
   */
  async loadImage(img) {
    if (img.dataset.loaded === 'true') return;

    const src = img.dataset.src || img.src;
    if (!src) return;

    try {
      // Check cache first
      if (this.imageCache.has(src)) {
        const cachedImage = this.imageCache.get(src);
        img.src = cachedImage.src;
        img.dataset.loaded = 'true';
        img.classList.add('loaded');
        return cachedImage;
      }

      // Show placeholder while loading
      this.showImagePlaceholder(img);

      // Load image
      const loadedImage = await this.preloadImage(src);
      
      // Cache the loaded image
      this.imageCache.set(src, loadedImage);

      // Update the img element
      img.src = loadedImage.src;
      img.dataset.loaded = 'true';
      
      // Fade in effect
      this.hideImagePlaceholder(img);

      return loadedImage;
    } catch (error) {
      console.error('Failed to load image:', src, error);
      this.showImageError(img);
    }
  }

  /**
   * Preload image and return promise
   */
  preloadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      
      img.onload = () => resolve(img);
      img.onerror = reject;
      
      // Add loading timeout
      setTimeout(() => {
        reject(new Error('Image load timeout'));
      }, 10000);
      
      img.src = src;
    });
  }

  /**
   * Show image placeholder
   */
  showImagePlaceholder(img) {
    const container = img.parentElement;
    if (!container.classList.contains('progressive-image')) {
      container.classList.add('progressive-image');
    }

    // Create low-res placeholder if data-placeholder exists
    if (img.dataset.placeholder) {
      const placeholder = document.createElement('div');
      placeholder.className = 'placeholder';
      placeholder.style.backgroundImage = `url(${img.dataset.placeholder})`;
      placeholder.style.backgroundSize = 'cover';
      placeholder.style.backgroundPosition = 'center';
      container.appendChild(placeholder);
    }
  }

  /**
   * Hide image placeholder
   */
  hideImagePlaceholder(img) {
    const container = img.parentElement;
    const placeholder = container.querySelector('.placeholder');
    
    if (placeholder) {
      placeholder.style.opacity = '0';
      setTimeout(() => {
        placeholder.remove();
      }, 300);
    }

    img.style.opacity = '1';
  }

  /**
   * Show image error state
   */
  showImageError(img) {
    img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCxzYW5zLXNlcmlmIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTk5IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+SW1hZ2UgTm90IEZvdW5kPC90ZXh0Pjwvc3ZnPg==';
    img.dataset.loaded = 'error';
  }

  /**
   * Preload memory images
   */
  async preloadMemoryImages(memories, currentIndex = 0) {
    const preloadPromises = [];
    
    // Preload current and next few images
    for (let i = 0; i < this.config.preloadDistance; i++) {
      const index = (currentIndex + i) % memories.length;
      const memory = memories[index];
      
      if (memory && memory.image && !this.imageCache.has(memory.image)) {
        preloadPromises.push(
          this.preloadImage(memory.image)
            .then(img => this.imageCache.set(memory.image, img))
            .catch(error => console.warn('Failed to preload:', memory.image, error))
        );
      }
    }

    try {
      await Promise.all(preloadPromises);
      console.log(`Preloaded ${preloadPromises.length} memory images`);
    } catch (error) {
      console.warn('Some images failed to preload:', error);
    }
  }

  /**
   * Load content with skeleton screen
   */
  async loadContent(element) {
    const contentType = element.dataset.contentType;
    const loadingId = this.showLoading(element, 'skeleton');

    try {
      // Simulate loading delay for demonstration
      await this.wait(this.config.skeletonDuration);

      // Load actual content based on type
      let content = '';
      switch (contentType) {
        case 'memory':
          content = await this.loadMemoryContent(element);
          break;
        case 'letter':
          content = await this.loadLetterContent(element);
          break;
        default:
          content = element.innerHTML;
      }

      // Only hide loading if this is still the current loading state
      if (this.loadingStates.get(element) === loadingId) {
        this.hideLoading(element, content);
      }
    } catch (error) {
      console.error('Failed to load content:', error);
      this.hideLoading(element, '<p>Failed to load content</p>');
    }
  }

  /**
   * Load memory content
   */
  async loadMemoryContent(element) {
    // This would integrate with your memory system
    const memoryId = element.dataset.memoryId;
    if (window.app && window.app.memoryManager) {
      const memory = window.app.memoryManager.getMemory(memoryId);
      if (memory) {
        return `
          <div class="memory-content">
            <img src="${memory.image}" alt="Memory" class="fade-in" />
            <p class="mt-2">${memory.text}</p>
          </div>
        `;
      }
    }
    return '<p>Memory not found</p>';
  }

  /**
   * Load letter content
   */
  async loadLetterContent(element) {
    // This would integrate with your letter system
    const letterId = element.dataset.letterId;
    if (window.app && window.app.letterManager) {
      const letter = window.app.letterManager.getLetter(letterId);
      if (letter) {
        return `
          <div class="letter-content">
            <p>${letter.content}</p>
            <small class="text-gray-500">${new Date(letter.createdAt).toLocaleDateString()}</small>
          </div>
        `;
      }
    }
    return '<p>Letter not found</p>';
  }

  /**
   * Create skeleton based on element type
   */
  createSkeleton(element) {
    const contentType = element.dataset.contentType;
    
    switch (contentType) {
      case 'memory':
        return this.createMemorySkeleton();
      case 'letter':
        return this.createLetterSkeleton();
      default:
        return '<div class="skeleton skeleton-text"></div>';
    }
  }

  /**
   * Optimize image for storage
   */
  async optimizeImage(file, maxWidth = this.config.maxImageSize) {
    return new Promise((resolve) => {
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
        
        canvas.toBlob(
          (blob) => resolve(blob),
          'image/jpeg',
          this.config.imageQuality
        );
      };

      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * Batch load multiple elements
   */
  async batchLoad(elements, batchSize = 3) {
    const batches = [];
    
    for (let i = 0; i < elements.length; i += batchSize) {
      batches.push(elements.slice(i, i + batchSize));
    }

    for (const batch of batches) {
      await Promise.all(
        batch.map(element => this.loadContent(element))
      );
      
      // Small delay between batches to prevent overwhelming
      await this.wait(100);
    }
  }

  /**
   * Clear image cache
   */
  clearImageCache() {
    this.imageCache.clear();
    console.log('Image cache cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      imagesCached: this.imageCache.size,
      loadingStates: this.loadingStates.size,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  /**
   * Estimate memory usage of cached images
   */
  estimateMemoryUsage() {
    let totalSize = 0;
    this.imageCache.forEach((img) => {
      // Rough estimation: width * height * 4 bytes per pixel
      totalSize += (img.width || 300) * (img.height || 300) * 4;
    });
    return this.formatBytes(totalSize);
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
   * Utility method to wait
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Destroy progressive loader
   */
  destroy() {
    // Clear observers
    this.observers.forEach(observer => observer.disconnect());
    this.observers.clear();
    
    // Clear caches
    this.imageCache.clear();
    this.loadingStates.clear();
  }
}

// Export for global use
window.ProgressiveLoader = ProgressiveLoader;
