// Service Worker for KSRTC Fleet Management System
const CACHE_NAME = 'ksrtc-fleet-v2';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/home.html',
    '/login.html',
    '/dockposition.html',
    '/claims.html',
    '/enhanced-dashboard.html',
    '/css/style.css',
    '/css/dashboard.css',
    '/css/buslist.css',
    '/css/transfer.css',
    '/css/dockposition.css',
    '/css/claims.css',
    '/js/config.js',
    '/js/utils.js',
    '/js/api.js',
    '/js/auth.js',
    '/js/main.js',
    '/js/buslist.js',
    '/js/transfer.js',
    '/js/usermanager.js',
    '/js/dockposition.js',
    '/js/claims.js',
    '/js/enhanced-features.js',
    '/manifest.json'
];

// Install event - cache static assets
self.addEventListener('install', event => {
    console.log('[SW] Installing...');
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            console.log('[SW] Caching static assets');
            return cache.addAll(STATIC_ASSETS);
        })
    );
    self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
    console.log('[SW] Activating...');
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== CACHE_NAME)
                    .map(key => {
                        console.log('[SW] Deleting old cache:', key);
                        return caches.delete(key);
                    })
            );
        })
    );
    return self.clients.claim();
});

// Fetch event - network first with cache fallback
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    
    // Skip non-GET requests
    if (event.request.method !== 'GET') return;
    
    // Skip API calls
    if (url.pathname.includes('/api/') || url.pathname.includes('/backend/')) return;
    
    event.respondWith(
        fetch(event.request)
            .then(response => {
                // Cache successful responses
                if (response && response.status === 200) {
                    const responseToCache = response.clone();
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return response;
            })
            .catch(() => {
                // Fallback to cache
                return caches.match(event.request)
                    .then(cachedResponse => {
                        if (cachedResponse) {
                            return cachedResponse;
                        }
                        // Return offline page for navigation requests
                        if (event.request.mode === 'navigate') {
                            return caches.match('/index.html');
                        }
                        return new Response('Offline - Please check your connection', {
                            status: 503,
                            statusText: 'Service Unavailable'
                        });
                    });
            })
    );
});

// Background sync for offline actions
self.addEventListener('sync', event => {
    console.log('[SW] Background sync event:', event.tag);
    if (event.tag === 'sync-claims') {
        event.waitUntil(syncClaims());
    }
});

function syncClaims() {
    return new Promise((resolve, reject) => {
        console.log('[SW] Syncing pending claims...');
        // Implement sync logic here
        resolve();
    });
}