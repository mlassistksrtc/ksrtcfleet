// Service Worker for PWA Support
const CACHE_NAME = 'ksrtc-fleet-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/home.html',
    '/login.html',
    '/dockposition.html',
    '/css/style.css',
    '/css/dashboard.css',
    '/css/buslist.css',
    '/css/transfer.css',
    '/css/dockposition.css',
    '/js/config.js',
    '/js/utils.js',
    '/js/api.js',
    '/js/auth.js',
    '/js/main.js',
    '/js/buslist.js',
    '/js/transfer.js',
    '/js/usermanager.js',
    '/js/dockposition.js',
    '/js/enhanced-features.js',
    '/manifest.json'
];

// Install event - cache assets
self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function(cache) {
            console.log('Opened cache');
            return cache.addAll(urlsToCache);
        })
    );
});

// Fetch event - serve from cache then network
self.addEventListener('fetch', function(event) {
    event.respondWith(
        caches.match(event.request).then(function(response) {
            if (response) {
                return response;
            }
            return fetch(event.request).then(function(response) {
                if (!response || response.status !== 200 || response.type !== 'basic') {
                    return response;
                }
                const responseToCache = response.clone();
                caches.open(CACHE_NAME).then(function(cache) {
                    cache.put(event.request, responseToCache);
                });
                return response;
            });
        })
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', function(event) {
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(function(cacheNames) {
            return Promise.all(
                cacheNames.map(function(cacheName) {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});