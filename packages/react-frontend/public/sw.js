// FormFlow service worker: keeps the app shell available offline and makes
// the app installable. Only the app shell and built files are cached; API
// responses never are.
const CACHE = 'formflow-v2'
const SHELL = [
    '/',
    '/manifest.webmanifest',
    '/favicon.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
    )
})

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    )
})

self.addEventListener('fetch', (event) => {
    const { request } = event
    const url = new URL(request.url)
    if (request.method !== 'GET' || url.origin !== self.location.origin) return

    // Pages: use the network so a new version shows up, and fall back to the
    // cache when offline. Only the app itself (/) is stored as the shell.
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (url.pathname === '/' && response.ok) {
                        const copy = response.clone()
                        caches.open(CACHE).then((cache) => cache.put('/', copy))
                    }
                    return response
                })
                .catch(() => caches.match(url.pathname === '/' ? '/' : request).then(
                    (cached) => cached || caches.match('/')
                ))
        )
        return
    }

    // Built files have a content hash in their name, so a cached copy never goes stale.
    if (url.pathname.startsWith('/assets/') || SHELL.includes(url.pathname)) {
        event.respondWith(
            caches.match(request).then(
                (cached) =>
                    cached ||
                    fetch(request).then((response) => {
                        if (response.ok) {
                            const copy = response.clone()
                            caches.open(CACHE).then((cache) => cache.put(request, copy))
                        }
                        return response
                    })
            )
        )
    }
})
