// Installable app shell plus push notices. The push carries no data: the app's bell has the details.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("push", (e) => e.waitUntil(self.registration.showNotification("اکس بیوتی", { body: "درخواست یا پیام تازه دارید", icon: "brand/icon-192.png", tag: "exbeauty", renotify: true })));
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => (w.length ? w[0].focus() : self.clients.openWindow(self.registration.scope))));
});
