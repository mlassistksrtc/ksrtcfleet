// ==================== SERVICE WORKER - PWA SUPPORT ====================

const CACHE_NAME = 'ksrtc-fleet-v3';
const STATIC_CACHE_NAME = 'ksrtc-static-v3';
const API_CACHE_NAME = 'ksrtc-api-v3';

// Assets to cache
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
    '/manifest.json',
    '/favicon.ico'
];

// Install event - cache static assets
self.addEventListener('install', event => {
    console.log('[SW] Installing...');
    event.waitUntil(
        Promise.all([
            caches.open(STATIC_CACHE_NAME).then(cache => {
                console.log('[SW] Caching static assets');
                return cache.addAll(STATIC_ASSETS);
            }),
            caches.open(CACHE_NAME)
        ])
    );
    self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
    console.log('[SW] Activating...');
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.filter(cacheName => {
                    return cacheName !== STATIC_CACHE_NAME && 
                           cacheName !== CACHE_NAME && 
                           cacheName !== API_CACHE_NAME;
                }).map(cacheName => {
                    console.log('[SW] Deleting old cache:', cacheName);
                    return caches.delete(cacheName);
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
    
    // API calls - network only, don't cache
    if (url.pathname.includes('/api/') || url.pathname.includes('/backend/')) {
        event.respondWith(
            fetch(event.request).catch(() => {
                return new Response(JSON.stringify({
                    success: false,
                    offline: true,
                    error: 'You are offline. Please check your connection.'
                }), {
                    headers: { 'Content-Type': 'application/json' }
                });
            })
        );
        return;
    }
    
    // Static assets - cache first
    if (STATIC_ASSETS.some(asset => url.pathname.endsWith(asset) || url.pathname === asset)) {
        event.respondWith(
            caches.match(event.request).then(cachedResponse => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                return fetch(event.request).then(response => {
                    if (response && response.status === 200) {
                        const responseToCache = response.clone();
                        caches.open(STATIC_CACHE_NAME).then(cache => {
                            cache.put(event.request, responseToCache);
                        });
                    }
                    return response;
                });
            }).catch(() => {
                // Return offline page for navigation
                if (event.request.mode === 'navigate') {
                    return caches.match('/index.html');
                }
                return new Response('Offline - Please check your connection', {
                    status: 503,
                    statusText: 'Service Unavailable'
                });
            })
        );
        return;
    }
    
    // Everything else - network first
    event.respondWith(
        fetch(event.request).then(response => {
            // Cache successful responses
            if (response && response.status === 200) {
                const responseToCache = response.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, responseToCache);
                });
            }
            return response;
        }).catch(() => {
            return caches.match(event.request).then(cachedResponse => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                if (event.request.mode === 'navigate') {
                    return caches.match('/index.html');
                }
                return new Response('Offline - Content not available', {
                    status: 503,
                    statusText: 'Service Unavailable'
                });
            });
        })
    );
});

// Background sync for offline actions
self.addEventListener('sync', event => {
    console.log('[SW] Background sync:', event.tag);
    
    if (event.tag === 'sync-dock-entries') {
        event.waitUntil(syncDockEntries());
    } else if (event.tag === 'sync-claims') {
        event.waitUntil(syncClaims());
    }
});

async function syncDockEntries() {
    console.log('[SW] Syncing pending dock entries...');
    // Implement sync with IndexedDB
    const db = await openDB();
    const pendingEntries = await db.getAll('pendingDockEntries');
    
    for (const entry of pendingEntries) {
        try {
            const response = await fetch('/backend/api.php?action=dock_bus', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry.data)
            });
            
            if (response.ok) {
                await db.delete('pendingDockEntries', entry.id);
            }
        } catch(e) {
            console.error('Sync failed for entry:', entry.id, e);
        }
    }
}

async function syncClaims() {
    console.log('[SW] Syncing pending claims...');
    // Similar implementation for claims
}

// IndexedDB helper
async function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('KSRTCSyncDB', 1);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('pendingDockEntries')) {
                db.createObjectStore('pendingDockEntries', { keyPath: 'id', autoIncrement: true });
            }
            if (!db.objectStoreNames.contains('pendingClaims')) {
                db.createObjectStore('pendingClaims', { keyPath: 'id', autoIncrement: true });
            }
        };
    });
}

// Push notification support
self.addEventListener('push', event => {
    const data = event.data.json();
    
    const options = {
        body: data.body,
        icon: '/icon-192.png',
        badge: '/badge.png',
        vibrate: [200, 100, 200],
        data: {
            url: data.url || '/'
        }
    };
    
    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        clients.openWindow(event.notification.data.url)
    );
});