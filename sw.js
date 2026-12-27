const CACHE='ella-word-lab-v1.1.0';
const SHELL=['./','./index.html','./style.css?v=1.1.0','./core.js?v=1.1.0','./storage.js?v=1.1.0','./import.js?v=1.1.0','./ai.js?v=1.1.0','./theme.js?v=1.1.0','./app.js?v=1.1.0','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ella-word-lab-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{let u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(u.pathname.endsWith('/config.js')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(async r=>{if(r.ok)(await caches.open(CACHE)).put(e.request,r.clone());return r}).catch(async()=>await caches.match(e.request)||Response.error()));return}
 if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(async c=>await c.match('./index.html')||fetch(e.request)));return}
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(e.request)||fetch(e.request)));
});
