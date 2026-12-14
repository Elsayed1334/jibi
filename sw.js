const CACHE='jibi-v18';
const SHELL=[
  './','./index.html','./style.css?v=12','./app.js?v=11','./manifest.json',
  './statement.js?v=5','./statement-ui.js?v=3','./lib/pdf.min.js','./lib/pdf.worker.min.js','./lib/xlsx.full.min.js',
  './img/icon-192.png','./img/icon-512.png',
  './fonts/cairo-400.woff2','./fonts/cairo-700.woff2'
];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
});
