const P='electrical-',C=P+'v16';
const SHELL=['./','index.html','config.js','stock.json','photos.json','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
// only this app's own caches: the motors app shares the same origin
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(async c=>{
    try{const r=await fetch(e.request.url,{cache:'no-cache'});if(r.ok)c.put(e.request,r.clone());return r}
    catch(x){return (await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'?c.match('index.html'):Promise.reject(x))}
  }));
});
