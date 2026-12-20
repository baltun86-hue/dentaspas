'use strict';
const version = "1.3.4";
const prefix = 'dentaspas-shell-'+self.registration.scope+'@';
const current = prefix + version + '-hypo-adults-1';
const files = ['./','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-32.png','icon-512.png'];
const pathFor = name => new URL(name, self.registration.scope).href;
const urls = files.map(pathFor);
async function verified(file) {
  const response = await fetch(pathFor(file),{cache:'reload',credentials:'same-origin'});
  if(!response.ok || response.redirected || response.type!=='basic')throw Error('Asset unavailable');
  if(file==='./' && !(await response.clone().text()).includes('name="dentaspas-build" content="hypo-adults-1"'))throw Error('Unexpected page');
  if(file.endsWith('png') && !(response.headers.get('Content-Type')||'').includes('image/png'))throw Error('Invalid image');
  if(file==='manifest.webmanifest' && (await response.clone().json()).name!=='ДентаСпас')throw Error('Invalid manifest');
  return response;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const results=await Promise.all(files.map(verified));
  const cache=await caches.open(current);
  await Promise.all(results.map((r,i)=>cache.put(urls[i],r)));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==current).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);u.search='';u.hash='';
  const href=u.href===pathFor('index.html') ? urls[0] : u.href;
  const i=urls.indexOf(href);
  if(i<0)return;
  event.respondWith((async()=>{
    try {
      const cache=await caches.open(current);
      const saved=await cache.match(href);
      if(saved)return saved;
      const response=await verified(files[i]);
      await cache.put(href,response.clone());
      return response;
    } catch {return fetch(event.request);}
  })());
});
self.addEventListener('message',e=>{
  if(e.data!=='offline-status'||!e.ports[0])return;
  e.waitUntil((async()=>{
    try{
      const c=await caches.open(current);
      const results=await Promise.all(urls.map(url=>c.match(url)));
      e.ports[0].postMessage({version,complete:results.every(Boolean)});
    }catch{e.ports[0].postMessage({version,complete:false});}
  })());
});

