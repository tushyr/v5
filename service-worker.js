/**
 * Service Worker for "For You" App
 * Provides offline functionality and caching strategies
 */

const CACHE_NAME = 'for-you-v1.0.0';
const STATIC_CACHE_NAME = 'for-you-static-v1.0.0';
const DYNAMIC_CACHE_NAME = 'for-you-dynamic-v1.0.0';

// Static assets to cache immediately
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/config.js',
  '/styles.css',
  '/script.js',
  '/src/core/state-manager.js',
  '/src/core/app.js',
  '/src/modules/memory.js',
  '/src/modules/letters.js',
  '/src/ui/transitions.js',
  '/manifest.json',
  '/resources/icons/bottle.svg',
  '/resources/icons/goodnight_button.svg',
  '/resources/icons/when_dark_mode.svg',
  '/resources/icons/when_light_mode.svg',
  '/resources/icons/origami.svg',
  '/resources/clouds/cloud.png'
];

// Network-first resources (always try network first)
const NETWORK_FIRST = [
  'https://api.openweathermap.org',
  'https://lottie.host'
];

// Cache-first resources (try cache first, fallback to network)
const CACHE_FIRST = [
  '/resources/',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
  'https://cdn.tailwindcss.com'
];

/**
 * Install event - cache static assets
 */
self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Caching static assets...');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('Static assets cached successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Failed to cache static assets:', error);
      })
  );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE_NAME && 
                cacheName !== DYNAMIC_CACHE_NAME) {
              console.log('Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker activated');
        return self.clients.claim();
      })
  );
});

/**
 * Fetch event - handle network requests with caching strategies
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests and chrome-extension requests
  if (request.method !== 'GET' || url.protocol === 'chrome-extension:') {
    return;
  }

  // Handle different caching strategies
  if (isNetworkFirst(request.url)) {
    event.respondWith(networkFirst(request));
  } else if (isCacheFirst(request.url)) {
    event.respondWith(cacheFirst(request));
  } else if (isStaticAsset(request.url)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request));
  }
});

/**
 * Network-first strategy for dynamic content
 */
async function networkFirst(request) {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      // Cache successful responses
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('Network failed, trying cache:', request.url);
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return offline fallback for weather API
    if (request.url.includes('openweathermap.org')) {
      return new Response(JSON.stringify({
        weather: [{ main: 'Clear', description: 'clear sky' }],
        main: { temp: 20 },
        name: 'Offline'
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }
    
    throw error;
  }
}

/**
 * Cache-first strategy for static assets
 */
async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    return cachedResponse;
  }
  
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.error('Failed to fetch:', request.url, error);
    
    // Return fallback for missing resources
    if (request.destination === 'image') {
      return new Response('', { status: 404 });
    }
    
    throw error;
  }
}

/**
 * Stale-while-revalidate strategy
 */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(DYNAMIC_CACHE_NAME);
  const cachedResponse = await cache.match(request);
  
  // Fetch in the background to update cache
  const fetchPromise = fetch(request).then((networkResponse) => {
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  }).catch(() => {
    // Silently fail background updates
  });
  
  // Return cached version immediately, or wait for network
  return cachedResponse || fetchPromise;
}

/**
 * Check if URL should use network-first strategy
 */
function isNetworkFirst(url) {
  return NETWORK_FIRST.some(pattern => url.includes(pattern));
}

/**
 * Check if URL should use cache-first strategy
 */
function isCacheFirst(url) {
  return CACHE_FIRST.some(pattern => url.includes(pattern));
}

/**
 * Check if URL is a static asset
 */
function isStaticAsset(url) {
  return STATIC_ASSETS.includes(new URL(url).pathname);
}

/**
 * Background sync for data persistence
 */
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync());
  }
});

/**
 * Background sync implementation
 */
async function doBackgroundSync() {
  try {
    // Get pending data from IndexedDB or localStorage
    const pendingData = await getPendingData();
    
    if (pendingData.length > 0) {
      // Sync data when online
      await syncData(pendingData);
      console.log('Background sync completed');
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

/**
 * Get pending data that needs to be synced
 */
async function getPendingData() {
  // Implementation would depend on your data structure
  // This is a placeholder for demonstration
  return [];
}

/**
 * Sync data to server or cloud storage
 */
async function syncData(data) {
  // Implementation would depend on your backend
  // This is a placeholder for demonstration
  console.log('Syncing data:', data);
}

/**
 * Handle push notifications
 */
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'You have a new message',
    icon: '/resources/icons/icon-192.png',
    badge: '/resources/icons/badge-72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'explore',
        title: 'Open App',
        icon: '/resources/icons/checkmark.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/resources/icons/xmark.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('For You', options)
  );
});

/**
 * Handle notification clicks
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'explore') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

/**
 * Message handling for communication with main thread
 */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/**
 * Periodic background sync for keeping cache fresh
 */
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'cache-refresh') {
    event.waitUntil(refreshCache());
  }
});

/**
 * Refresh cache with latest content
 */
async function refreshCache() {
  try {
    const cache = await caches.open(STATIC_CACHE_NAME);
    
    // Update static assets
    await Promise.all(
      STATIC_ASSETS.map(async (url) => {
        try {
          const response = await fetch(url);
          if (response.ok) {
            await cache.put(url, response);
          }
        } catch (error) {
          console.warn('Failed to refresh cache for:', url);
        }
      })
    );
    
    console.log('Cache refreshed successfully');
  } catch (error) {
    console.error('Failed to refresh cache:', error);
  }
}
