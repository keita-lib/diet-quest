// オフラインでも開けるように、静的ファイルをキャッシュする
const C = "dietquest-v4";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon.svg", "audio.js", "char3d.js", "story.js", "foods.json", "legal.html"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES))));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
));
// ネットワーク優先、失敗したらキャッシュ（更新が反映されやすい）
self.addEventListener("fetch", e => e.respondWith(
  fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request))
));
