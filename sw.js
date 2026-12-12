// Сначала сеть, чтобы обновления приходили сразу; без интернета — из кеша.
const C='cert-v2', F=['./','index.html','app.css','filters.js','app.js','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cert-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{const c=await caches.open(C);
  try{const t=new AbortController(),id=setTimeout(()=>t.abort(),4000);const r=await fetch(e.request,{signal:t.signal,cache:'no-cache'});clearTimeout(id);if(r.ok)c.put(e.request,r.clone());return r}
  catch(x){return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'&&await c.match('index.html'))||Response.error()}
 })());
});
