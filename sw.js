const P='electrical-',C=P+'v76',X=P+'ext';
const SHELL=['./','index.html','config.js','stock.json','photos.json','manifest.webmanifest','icons/icon-192.png'];
// outside files the page needs to start with no connection: Firebase scripts and the font
const EXT=['www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net','storage.googleapis.com','tfhub.dev','www.kaggle.com'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))));self.skipWaiting()});
// only this app's own caches: the motors app shares the same origin
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith(P)&&x!==C&&x!==X).map(x=>caches.delete(x)))));self.clients.claim()});
// cache first: the app, the stock and the photos open with no connection; a new version comes with a new cache name (C)
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;const u=new URL(e.request.url);
  // Smartsheet orders: from the network when there is one, else the last copy
  if(u.origin===location.origin&&/\/(sam|last)\.json$/.test(u.pathname)){const f=u.pathname.split('/').pop();e.respondWith(caches.open(C).then(async c=>{try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)c.put(f,r.clone());return r}catch{return await c.match(f)||Response.error()}}));return}
  if(u.origin===location.origin)e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match('index.html'):null);if(hit)return hit;
    const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));
  else if(EXT.includes(u.hostname))e.respondWith(caches.open(X).then(async c=>{
    const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}));
});
// a tap on a notification opens the issue log
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async l=>{
  const w=l.find(x=>x.url.startsWith(self.registration.scope));
  if(w){await w.focus();return w.navigate?w.navigate(self.registration.scope+'#log').catch(()=>{}):0}
  return self.clients.openWindow(self.registration.scope+'#log')}))});
