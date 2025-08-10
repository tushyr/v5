/**
 * Advanced Touch Gesture System for Mobile Devices
 * Handles swipes, pinch, long press, and other touch interactions
 */

class GestureManager {
  constructor(element = document) {
    this.element = element;
    this.gestures = new Map();
    this.activeGestures = new Set();
    this.config = {
      swipeThreshold: 50,
      swipeTimeout: 300,
      longPressDelay: 500,
      pinchThreshold: 10,
      tapTimeout: 200,
      doubleTapTimeout: 300
    };
    
    this.touchState = {
      startTime: 0,
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      touches: [],
      lastTap: 0,
      tapCount: 0
    };
    
    this.init();
  }

  /**
   * Initialize gesture system
   */
  init() {
    this.setupEventListeners();
    console.log('GestureManager initialized');
  }

  /**
   * Set up touch event listeners
   */
  setupEventListeners() {
    // Prevent default touch behaviors that interfere with gestures
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: false });
    
    // Mouse events for desktop testing
    this.element.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.element.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.element.addEventListener('mouseup', this.handleMouseUp.bind(this));
  }

  /**
   * Register a gesture handler
   */
  register(gestureType, handler, options = {}) {
    if (!this.gestures.has(gestureType)) {
      this.gestures.set(gestureType, []);
    }
    
    this.gestures.get(gestureType).push({
      handler,
      options,
      id: Math.random().toString(36).substr(2, 9)
    });
  }

  /**
   * Unregister a gesture handler
   */
  unregister(gestureType, handlerId) {
    if (this.gestures.has(gestureType)) {
      const handlers = this.gestures.get(gestureType);
      this.gestures.set(gestureType, handlers.filter(h => h.id !== handlerId));
    }
  }

  /**
   * Handle touch start
   */
  handleTouchStart(event) {
    const touch = event.touches[0];
    const now = Date.now();
    
    this.touchState.startTime = now;
    this.touchState.startX = touch.clientX;
    this.touchState.startY = touch.clientY;
    this.touchState.currentX = touch.clientX;
    this.touchState.currentY = touch.clientY;
    this.touchState.touches = Array.from(event.touches);
    
    // Handle tap detection
    if (now - this.touchState.lastTap < this.config.doubleTapTimeout) {
      this.touchState.tapCount++;
    } else {
      this.touchState.tapCount = 1;
    }
    
    // Start long press timer
    this.longPressTimer = setTimeout(() => {
      this.triggerGesture('longpress', {
        x: this.touchState.startX,
        y: this.touchState.startY,
        target: event.target
      });
    }, this.config.longPressDelay);
    
    // Handle multi-touch
    if (event.touches.length > 1) {
      this.handleMultiTouch(event);
    }
  }

  /**
   * Handle touch move
   */
  handleTouchMove(event) {
    if (event.touches.length === 0) return;
    
    const touch = event.touches[0];
    this.touchState.currentX = touch.clientX;
    this.touchState.currentY = touch.clientY;
    
    // Clear long press timer on movement
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
    
    // Handle pan gesture
    const deltaX = this.touchState.currentX - this.touchState.startX;
    const deltaY = this.touchState.currentY - this.touchState.startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    if (distance > 10) { // Minimum movement threshold
      this.triggerGesture('pan', {
        deltaX,
        deltaY,
        distance,
        startX: this.touchState.startX,
        startY: this.touchState.startY,
        currentX: this.touchState.currentX,
        currentY: this.touchState.currentY,
        target: event.target
      });
    }
    
    // Handle multi-touch gestures
    if (event.touches.length > 1) {
      this.handleMultiTouch(event);
    }
  }

  /**
   * Handle touch end
   */
  handleTouchEnd(event) {
    const now = Date.now();
    const duration = now - this.touchState.startTime;
    const deltaX = this.touchState.currentX - this.touchState.startX;
    const deltaY = this.touchState.currentY - this.touchState.startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    // Clear long press timer
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
    
    // Determine gesture type
    if (duration < this.config.swipeTimeout && distance > this.config.swipeThreshold) {
      // Swipe gesture
      const direction = this.getSwipeDirection(deltaX, deltaY);
      this.triggerGesture('swipe', {
        direction,
        deltaX,
        deltaY,
        distance,
        velocity: distance / duration,
        target: event.target
      });
      
      // Specific direction swipes
      this.triggerGesture(`swipe${direction}`, {
        deltaX,
        deltaY,
        distance,
        velocity: distance / duration,
        target: event.target
      });
      
    } else if (distance < 10 && duration < this.config.tapTimeout) {
      // Tap gesture
      this.touchState.lastTap = now;
      
      this.triggerGesture('tap', {
        x: this.touchState.startX,
        y: this.touchState.startY,
        tapCount: this.touchState.tapCount,
        target: event.target
      });
      
      // Double tap
      if (this.touchState.tapCount === 2) {
        this.triggerGesture('doubletap', {
          x: this.touchState.startX,
          y: this.touchState.startY,
          target: event.target
        });
      }
    }
    
    // Reset touch state
    this.touchState.touches = Array.from(event.touches);
  }

  /**
   * Handle touch cancel
   */
  handleTouchCancel(event) {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
    
    this.touchState.touches = [];
  }

  /**
   * Handle multi-touch gestures
   */
  handleMultiTouch(event) {
    if (event.touches.length === 2) {
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      
      const distance = Math.sqrt(
        Math.pow(touch2.clientX - touch1.clientX, 2) +
        Math.pow(touch2.clientY - touch1.clientY, 2)
      );
      
      if (!this.pinchStartDistance) {
        this.pinchStartDistance = distance;
      } else {
        const scale = distance / this.pinchStartDistance;
        const delta = distance - this.pinchStartDistance;
        
        if (Math.abs(delta) > this.config.pinchThreshold) {
          this.triggerGesture('pinch', {
            scale,
            delta,
            distance,
            centerX: (touch1.clientX + touch2.clientX) / 2,
            centerY: (touch1.clientY + touch2.clientY) / 2,
            target: event.target
          });
        }
      }
    } else {
      this.pinchStartDistance = null;
    }
  }

  /**
   * Get swipe direction
   */
  getSwipeDirection(deltaX, deltaY) {
    const absDeltaX = Math.abs(deltaX);
    const absDeltaY = Math.abs(deltaY);
    
    if (absDeltaX > absDeltaY) {
      return deltaX > 0 ? 'Right' : 'Left';
    } else {
      return deltaY > 0 ? 'Down' : 'Up';
    }
  }

  /**
   * Trigger gesture handlers
   */
  triggerGesture(gestureType, gestureData) {
    if (this.gestures.has(gestureType)) {
      const handlers = this.gestures.get(gestureType);
      
      handlers.forEach(({ handler, options }) => {
        try {
          // Check if gesture meets option requirements
          if (this.validateGestureOptions(gestureData, options)) {
            handler(gestureData);
          }
        } catch (error) {
          console.error(`Error in ${gestureType} handler:`, error);
        }
      });
    }
  }

  /**
   * Validate gesture against options
   */
  validateGestureOptions(gestureData, options) {
    // Check target element
    if (options.target && !options.target.contains(gestureData.target)) {
      return false;
    }
    
    // Check minimum distance
    if (options.minDistance && gestureData.distance < options.minDistance) {
      return false;
    }
    
    // Check maximum distance
    if (options.maxDistance && gestureData.distance > options.maxDistance) {
      return false;
    }
    
    // Check velocity
    if (options.minVelocity && gestureData.velocity < options.minVelocity) {
      return false;
    }
    
    return true;
  }

  /**
   * Mouse event handlers for desktop testing
   */
  handleMouseDown(event) {
    this.mouseDown = true;
    this.handleTouchStart({
      touches: [{ clientX: event.clientX, clientY: event.clientY }],
      target: event.target,
      preventDefault: () => event.preventDefault()
    });
  }

  handleMouseMove(event) {
    if (!this.mouseDown) return;
    
    this.handleTouchMove({
      touches: [{ clientX: event.clientX, clientY: event.clientY }],
      target: event.target,
      preventDefault: () => event.preventDefault()
    });
  }

  handleMouseUp(event) {
    if (!this.mouseDown) return;
    this.mouseDown = false;
    
    this.handleTouchEnd({
      touches: [],
      target: event.target,
      preventDefault: () => event.preventDefault()
    });
  }

  /**
   * Enable/disable gesture types
   */
  enableGesture(gestureType) {
    this.activeGestures.add(gestureType);
  }

  disableGesture(gestureType) {
    this.activeGestures.delete(gestureType);
  }

  /**
   * Check if gesture is enabled
   */
  isGestureEnabled(gestureType) {
    return this.activeGestures.has(gestureType);
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Destroy gesture manager
   */
  destroy() {
    // Remove event listeners
    this.element.removeEventListener('touchstart', this.handleTouchStart);
    this.element.removeEventListener('touchmove', this.handleTouchMove);
    this.element.removeEventListener('touchend', this.handleTouchEnd);
    this.element.removeEventListener('touchcancel', this.handleTouchCancel);
    
    this.element.removeEventListener('mousedown', this.handleMouseDown);
    this.element.removeEventListener('mousemove', this.handleMouseMove);
    this.element.removeEventListener('mouseup', this.handleMouseUp);
    
    // Clear timers
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
    }
    
    // Clear data
    this.gestures.clear();
    this.activeGestures.clear();
  }
}

// Export for global use
window.GestureManager = GestureManager;
