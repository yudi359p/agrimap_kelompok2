// Service worker AgriMap: berkas statis disimpan agar aplikasi tetap terbuka saat sinyal lemah.
const CACHE = "agrimap-v1";
const ASET = ["./", "index.html", "style.css", "data.js", "script.js", "fitur.js", "manifest.json",
    "data/petak_lahan_petani.geojson", "data/citra_rgb.png", "data/citra_ndvi.png"];

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASET))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))));
self.addEventListener("fetch", e => {
    if (e.request.method !== "GET" || e.request.url.includes("open-meteo.com")) return;
    // Jaringan lebih dulu agar pembaruan terbaca; cadangan dari cache saat offline.
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
        .catch(() => caches.match(e.request)));
});
