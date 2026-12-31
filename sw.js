/* Praca bez internetu. Strona otwiera się od razu z pamięci, a w tle sprawdza, czy jest nowa wersja. */
const CACHE='dziennik-pliki',FONTS='dziennik-czcionki';
const CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
const FONT_CSS='https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Sofia+Sans:wght@400;600;800&display=swap';
async function fonts(){
  try{
    const c=await caches.open(FONTS),r=await fetch(FONT_CSS,{mode:'cors'});if(!r.ok)return;
    const css=await r.clone().text();await c.put(FONT_CSS,r);
    await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(async m=>{const f=await fetch(m[1]);if(f.ok)await c.put(m[1],f)}));
  }catch(e){}
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);await c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})));await fonts();await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function refresh(){
  try{
    const c=await caches.open(CACHE),old=await c.match('./'),r=await fetch('./',{cache:'no-cache'});
    if(!r.ok||r.redirected)return;const txt=await r.clone().text();if(!txt.includes('dziennik-treningowy'))return;
    const same=old&&await old.text()===txt;if(same)return;
    await c.put('./',r);if(old)for(const w of await self.clients.matchAll({type:'window'}))w.postMessage('nowa');
  }catch(e){}
}
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);if(q.method!=='GET')return;
  if(q.mode==='navigate'&&u.origin===location.origin){
    const up=refresh();e.waitUntil(up);
    e.respondWith(caches.open(CACHE).then(c=>c.match('./')).then(r=>r||fetch(q)));return;
  }
  const font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font)return;
  e.respondWith((async()=>{
    const hit=await caches.match(q.url,{ignoreVary:true});if(hit)return hit;
    const r=await fetch(q);if(font&&(r.ok||r.type==='opaque'))(await caches.open(FONTS)).put(q.url,r.clone());return r;
  })());
});