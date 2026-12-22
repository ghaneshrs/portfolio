/* Saycost · © 2026 Ghanesh RS */
const C="kaasu-v60"; const FILES=["./","./index.html","./parse.js?v=27","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{ if(e.request.method!=="GET") return;
  /* Always ask the server first (no stale browser cache), fall back to the saved copy offline. */
  const same=new URL(e.request.url).origin===location.origin;
  e.respondWith((same?fetch(e.request.url,{cache:"no-cache"}):fetch(e.request)).then(r=>{ if(r.ok&&new URL(e.request.url).origin===location.origin){const cp=r.clone(); caches.open(C).then(c=>c.put(e.request,cp));} return r; }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("./index.html"))));});
