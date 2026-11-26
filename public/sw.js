// Minimal service worker: makes the app installable ("Add to Home screen").
// Always uses the network; the app needs a connection to save data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
