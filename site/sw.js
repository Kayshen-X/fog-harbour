/* Only cache the public game entry. Never cache analytics, room requests,
   credentials, URL parameters or files outside this Pages project. */
const scopeURL=new URL(self.registration.scope)
const entry=scopeURL.href
const bucket='fog-entry:'+scopeURL.pathname
const rev='__BUILD__'
async function store(response){
  if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))return
  const html=await response.text()
  if(!html.includes('name="fog-shell"')||!html.trimEnd().endsWith('</html>'))return
  const h=new Headers(response.headers)
  for(const k of ['content-encoding','content-length','transfer-encoding'])h.delete(k)
  h.set('X-Fog-Cached',rev)
  await (await caches.open(bucket)).put(entry,new Response(html,{headers:h}))
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    try{
      const cached=await (await caches.open(bucket)).match(entry)
      if(!cached)await store(await fetch(entry,{cache:'force-cache',credentials:'omit'}))
    }catch{}
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
  if(e.request.mode!=='navigate'||e.request.method!=='GET')return
  const url=new URL(e.request.url)
  if(url.origin!==scopeURL.origin||url.search||
      ![scopeURL.pathname,scopeURL.pathname+'index.html'].includes(url.pathname))return
  const cache=caches.open(bucket).then(c=>c.match(entry)).catch(()=>null)
  const fresh=fetch(e.request)
  e.waitUntil(fresh.then(r=>store(r.clone())).catch(()=>{}))
  e.respondWith((async()=>{
    const local=await cache
    if(!local)return fresh
    // Give a newer release a chance to arrive. On a slow or offline route
    // the previous complete hand can start without waiting for a timeout.
    return Promise.race([
      fresh.then(r=>r.ok?r:local).catch(()=>local),
      new Promise(ok=>setTimeout(()=>ok(local),420))
    ])
  })())
})
