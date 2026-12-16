// Minimaler Service Worker: macht die App installierbar, speichert bewusst nichts zwischen
// (so ist nach jedem Hochladen sofort die neue Version da).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
