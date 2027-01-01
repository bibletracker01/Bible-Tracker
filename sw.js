/* Aplikácia sa otvorí aj bez internetu: najprv sieť (vždy najnovšia verzia), pri výpadku uložená kópia.
   Volania na Supabase a Gemini sa neukladajú. */
const CACHE='bible-tracker-v8';
const SHELL=['./','web/supabase-js.js','web/backend.js','web/extras.js','web/lifeos.js','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  const own=u.origin===location.origin,font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!own&&!font)return;
  const key=own&&r.mode==='navigate'?'./':r;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    if(font){const hit=await c.match(r);if(hit)return hit}
    try{
      const res=await fetch(r);
      if(res.ok||res.type==='opaque')e.waitUntil(c.put(key,res.clone()));
      return res;
    }catch(err){
      const hit=await c.match(key);
      if(hit)return hit;
      throw err;
    }
  })());
});

/* pripomienka na čítanie: správa zo servera pri zatvorenej appke a ťuknutie na ňu */
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(err){}
  e.waitUntil(self.registration.showNotification(d.title||'Bible Tracker',{body:d.body||'',icon:'icons/icon-192.png',tag:d.tag||'bt-remind'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L[0]?L[0].focus():self.clients.openWindow('./')))});
