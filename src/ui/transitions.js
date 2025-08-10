/**
 * Advanced Transition System for "For You" App
 * Handles smooth transitions, weather changes, memory navigation, and modal animations
 */

class TransitionManager {
  constructor() {
    this.activeTransitions = new Map();
    this.config = CONFIG.animations.transitions;
    this.isTransitioning = false;
    
    this.init();
  }

  init() {
    // Create transition CSS if not exists
    this.injectTransitionCSS();
    console.log('TransitionManager initialized');
  }

  /**
   * Inject necessary CSS for transitions
   */
  injectTransitionCSS() {
    const style = document.createElement('style');
    style.textContent = `
      /* Smooth transition classes */
      .transition-opacity {
        transition: opacity ${this.config.fadeTime}ms cubic-bezier(0.4, 0, 0.2, 1);
      }
      
      .transition-transform {
        transition: transform ${this.config.fadeTime}ms cubic-bezier(0.4, 0, 0.2, 1);
      }
      
      .transition-all {
        transition: all ${this.config.fadeTime}ms cubic-bezier(0.4, 0, 0.2, 1);
      }

      /* Memory transition states */
      .memory-entering {
        opacity: 0;
        transform: translateX(30px);
      }
      
      .memory-entering-active {
        opacity: 1;
        transform: translateX(0);
      }
      
      .memory-exiting {
        opacity: 1;
        transform: translateX(0);
      }
      
      .memory-exiting-active {
        opacity: 0;
        transform: translateX(-30px);
      }

      /* Weather transition states */
      .weather-crossfade-enter {
        opacity: 0;
      }
      
      .weather-crossfade-enter-active {
        opacity: 1;
        transition: opacity 1s ease-in-out;
      }
      
      .weather-crossfade-exit {
        opacity: 1;
      }
      
      .weather-crossfade-exit-active {
        opacity: 0;
        transition: opacity 1s ease-in-out;
      }

      /* Modal transitions */
      .modal-entering {
        opacity: 0;
        transform: scale(0.9) translateY(20px);
      }
      
      .modal-entering-active {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
      
      .modal-exiting {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
      
      .modal-exiting-active {
        opacity: 0;
        transform: scale(0.9) translateY(20px);
      }

      /* Stagger animation for multiple elements */
      .stagger-item {
        opacity: 0;
        transform: translateY(20px);
        animation: stagger-in 0.6s ease forwards;
      }

      @keyframes stagger-in {
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      /* Slide transitions */
      .slide-left-enter {
        transform: translateX(100%);
      }
      
      .slide-left-enter-active {
        transform: translateX(0);
        transition: transform 0.3s ease;
      }
      
      .slide-right-enter {
        transform: translateX(-100%);
      }
      
      .slide-right-enter-active {
        transform: translateX(0);
        transition: transform 0.3s ease;
      }

      /* Fade and scale combined */
      .fade-scale-enter {
        opacity: 0;
        transform: scale(0.95);
      }
      
      .fade-scale-enter-active {
        opacity: 1;
        transform: scale(1);
        transition: opacity 0.3s ease, transform 0.3s ease;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Memory transition with smooth crossfade
   */
  async transitionMemory(direction = 'next', newContent = null) {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    const textElement = document.getElementById('changing-text');
    const gifElement = document.getElementById('changing-gif');
    const container = document.querySelector('.glass-ui');

    try {
      // Phase 1: Fade out current content
      await this.fadeOut([textElement, gifElement], this.config.fadeTime / 2);

      // Phase 2: Update content
      if (newContent) {
        if (newContent.text) textElement.textContent = newContent.text;
        if (newContent.gif) gifElement.src = newContent.gif;
      }

      // Phase 3: Slide animation for container
      container.style.transform = direction === 'next' ? 'translateX(-20px)' : 'translateX(20px)';
      container.style.opacity = '0.8';

      // Phase 4: Fade in new content with slide
      await Promise.all([
        this.fadeIn([textElement, gifElement], this.config.fadeTime / 2),
        this.animateElement(container, {
          transform: 'translateX(0)',
          opacity: '1'
        }, this.config.fadeTime / 2)
      ]);

    } finally {
      this.isTransitioning = false;
    }
  }

  /**
   * Weather crossfade transition
   */
  async crossfadeWeather(fromWeather, toWeather) {
    const weatherElements = document.querySelectorAll('[data-weather]');
    const background = document.body;
    
    // Create transition overlay
    const overlay = document.createElement('div');
    overlay.className = 'weather-transition-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 5;
      opacity: 0;
      transition: opacity 1s ease-in-out;
    `;
    
    document.body.appendChild(overlay);

    try {
      // Fade overlay in
      overlay.style.opacity = '0.3';
      
      // Wait for halfway point
      await this.wait(500);
      
      // Update weather classes and elements
      this.updateWeatherClasses(background, fromWeather, toWeather);
      
      // Fade overlay out
      overlay.style.opacity = '0';
      
      // Wait for completion
      await this.wait(500);
      
    } finally {
      // Remove overlay
      overlay.remove();
    }
  }

  /**
   * Modal transition with backdrop blur
   */
  async openModal(modalElement, options = {}) {
    const { backdrop = true, scale = true } = options;
    
    modalElement.classList.remove('hidden');
    
    // Set initial state
    modalElement.style.opacity = '0';
    modalElement.style.transform = scale ? 'scale(0.95)' : 'translateY(20px)';
    
    if (backdrop) {
      modalElement.style.backdropFilter = 'blur(0px)';
    }

    // Force reflow
    modalElement.offsetHeight;

    // Animate to visible state
    return this.animateElement(modalElement, {
      opacity: '1',
      transform: scale ? 'scale(1)' : 'translateY(0)',
      backdropFilter: backdrop ? 'blur(8px)' : undefined
    }, this.config.modalTime);
  }

  /**
   * Close modal transition
   */
  async closeModal(modalElement, options = {}) {
    const { backdrop = true, scale = true } = options;
    
    // Animate to hidden state
    await this.animateElement(modalElement, {
      opacity: '0',
      transform: scale ? 'scale(0.95)' : 'translateY(20px)',
      backdropFilter: backdrop ? 'blur(0px)' : undefined
    }, this.config.modalTime);
    
    modalElement.classList.add('hidden');
  }

  /**
   * Stagger animation for multiple elements
   */
  async staggerIn(elements, delay = this.config.staggerDelay) {
    const promises = [];
    
    elements.forEach((element, index) => {
      const promise = new Promise(resolve => {
        setTimeout(async () => {
          element.style.opacity = '0';
          element.style.transform = 'translateY(20px)';
          
          await this.animateElement(element, {
            opacity: '1',
            transform: 'translateY(0)'
          }, this.config.fadeTime);
          
          resolve();
        }, index * delay);
      });
      
      promises.push(promise);
    });
    
    return Promise.all(promises);
  }

  /**
   * Ripple effect animation
   */
  createRipple(element, event) {
    const rect = element.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    const ripple = document.createElement('div');
    ripple.style.cssText = `
      position: absolute;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.3);
      transform: scale(0);
      animation: ripple 0.6s ease-out;
      left: ${x}px;
      top: ${y}px;
      width: ${size}px;
      height: ${size}px;
      pointer-events: none;
    `;
    
    element.style.position = 'relative';
    element.style.overflow = 'hidden';
    element.appendChild(ripple);
    
    // Remove ripple after animation
    setTimeout(() => {
      ripple.remove();
    }, 600);
  }

  /**
   * Slide transition for navigation
   */
  async slideTransition(element, direction = 'left', distance = '100%') {
    const isLeft = direction === 'left';
    const translateValue = isLeft ? `-${distance}` : distance;
    
    // Slide out
    await this.animateElement(element, {
      transform: `translateX(${translateValue})`
    }, 200);
    
    // Reset position (opposite side)
    element.style.transform = `translateX(${isLeft ? distance : `-${distance}`})`;
    
    // Slide in
    return this.animateElement(element, {
      transform: 'translateX(0)'
    }, 200);
  }

  /**
   * Parallax scroll effect
   */
  applyParallax(elements, scrollY) {
    elements.forEach((element, index) => {
      const speed = 0.5 + (index * 0.1);
      const yPos = -(scrollY * speed);
      element.style.transform = `translateY(${yPos}px)`;
    });
  }

  /**
   * Elastic bounce animation
   */
  bounce(element, intensity = 1) {
    const keyframes = [
      { transform: 'scale(1)', offset: 0 },
      { transform: `scale(${1 + 0.1 * intensity})`, offset: 0.3 },
      { transform: `scale(${1 - 0.05 * intensity})`, offset: 0.6 },
      { transform: 'scale(1)', offset: 1 }
    ];
    
    return element.animate(keyframes, {
      duration: 500,
      easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
    }).finished;
  }

  /**
   * Morphing loader animation
   */
  createLoader(container, type = 'dots') {
    const loader = document.createElement('div');
    loader.className = 'transition-loader';
    
    if (type === 'dots') {
      loader.innerHTML = `
        <div class="flex space-x-1">
          <div class="w-2 h-2 bg-current rounded-full animate-pulse"></div>
          <div class="w-2 h-2 bg-current rounded-full animate-pulse" style="animation-delay: 0.2s;"></div>
          <div class="w-2 h-2 bg-current rounded-full animate-pulse" style="animation-delay: 0.4s;"></div>
        </div>
      `;
    }
    
    container.appendChild(loader);
    return loader;
  }

  /**
   * Core animation method
   */
  animateElement(element, properties, duration = 300, easing = 'ease') {
    return new Promise(resolve => {
      const keyframes = [{}];
      const currentStyles = getComputedStyle(element);
      
      // Get starting values
      Object.keys(properties).forEach(prop => {
        keyframes[0][prop] = currentStyles[prop] || '0';
      });
      
      // Set ending values
      keyframes.push(properties);
      
      const animation = element.animate(keyframes, {
        duration,
        easing,
        fill: 'forwards'
      });
      
      animation.onfinish = () => {
        // Apply final styles
        Object.assign(element.style, properties);
        resolve();
      };
    });
  }

  /**
   * Fade out elements
   */
  fadeOut(elements, duration = this.config.fadeTime) {
    const elementsArray = Array.isArray(elements) ? elements : [elements];
    
    return Promise.all(
      elementsArray.map(element => 
        this.animateElement(element, { opacity: '0' }, duration)
      )
    );
  }

  /**
   * Fade in elements
   */
  fadeIn(elements, duration = this.config.fadeTime) {
    const elementsArray = Array.isArray(elements) ? elements : [elements];
    
    return Promise.all(
      elementsArray.map(element => 
        this.animateElement(element, { opacity: '1' }, duration)
      )
    );
  }

  /**
   * Update weather classes
   */
  updateWeatherClasses(element, fromWeather, toWeather) {
    // Remove old weather classes
    element.classList.remove(`weather-${fromWeather}`);
    
    // Add new weather classes
    element.classList.add(`weather-${toWeather}`);
    
    // Trigger any weather-specific animations
    this.triggerWeatherEffects(toWeather);
  }

  /**
   * Trigger weather-specific effects
   */
  triggerWeatherEffects(weather) {
    const effectMap = {
      'thunderstorm': () => this.createLightningFlash(),
      'rain': () => this.enhanceRainEffect(),
      'snow': () => this.enhanceSnowEffect(),
      'clear': () => this.enhanceSunEffect()
    };
    
    const effect = effectMap[weather.toLowerCase()];
    if (effect) effect();
  }

  /**
   * Lightning flash effect
   */
  createLightningFlash() {
    const flash = document.createElement('div');
    flash.className = 'lightning-flash';
    document.body.appendChild(flash);
    
    setTimeout(() => flash.remove(), 200);
  }

  /**
   * Enhanced rain effect
   */
  enhanceRainEffect() {
    // Add more rain particles or intensify existing ones
    window.dispatchEvent(new CustomEvent('weather:enhance', { 
      detail: { type: 'rain' } 
    }));
  }

  /**
   * Enhanced snow effect
   */
  enhanceSnowEffect() {
    // Add more snow particles
    window.dispatchEvent(new CustomEvent('weather:enhance', { 
      detail: { type: 'snow' } 
    }));
  }

  /**
   * Enhanced sun effect
   */
  enhanceSunEffect() {
    // Add sun rays or glow effect
    window.dispatchEvent(new CustomEvent('weather:enhance', { 
      detail: { type: 'sun' } 
    }));
  }

  /**
   * Utility method to wait
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Check if element is in viewport
   */
  isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= window.innerHeight &&
      rect.right <= window.innerWidth
    );
  }

  /**
   * Intersection Observer for lazy animations
   */
  observeElements(elements, callback) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          callback(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    elements.forEach(element => observer.observe(element));
    return observer;
  }
}

// Export for global use
window.TransitionManager = TransitionManager;
