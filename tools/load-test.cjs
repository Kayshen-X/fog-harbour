// Cold navigation to the first hand; URL, profile and viewport are explicit.
// No real telemetry: the benchmark profile opts out of analytics.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const live=process.argv.includes('--live'), args=process.argv.slice(2)
const folder=path.resolve(args.find(s=>!s.startsWith('--'))||'site-out')
const desktop=args.includes('--desktop'),offline=args.includes('--no-assets'),slow=args.includes('--slow')
const warm=args.includes('--warm')
const label=args.find(s=>s.startsWith('--label='))?.slice(8)||'test'
const out='qa/load/'
fs.mkdirSync(out,{recursive:true})
const base='/fog-harbour/'
let server
async function serve(){
  server=http.createServer((req,res)=>{
    const f=new URL(req.url,'http://localhost').pathname.slice(base.length)||'index.html'
    if(!/^[a-zA-Z0-9.-]+$/.test(f)||!fs.existsSync(path.resolve(folder,f))){res.writeHead(404);res.end();return}
    const data=fs.readFileSync(path.resolve(folder,f))
    const ext=f.split('.').pop()
    res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',webp:'image/webp'})[ext]||'application/octet-stream')
    const binary=/^(bin|jpg|webp|png)$/.test(ext)
    if(!binary){res.setHeader('Content-Encoding','gzip');res.end(require('node:zlib').gzipSync(data,{level:6}))}else res.end(data)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  return 'http://127.0.0.1:'+server.address().port+base
}
;(async()=>{
 const url=live?'https://kayshen-x.github.io'+base:await serve()
 const b=await chromium.launch({headless:true,...(process.env.CHROME_BIN||process.platform==='darwin'?{executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{channel:'chrome'}),args:['--disable-background-networking','--enable-unsafe-swiftshader','--no-first-run']})
 try{
  const p=await b.newPage({viewport:desktop?{width:1280,height:720}:{width:538,height:684},serviceWorkers:warm?'allow':'block'})
  const c=await p.context().newCDPSession(p)
  await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:!warm})
  if(slow)await c.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:250000,uploadThroughput:125000,connectionType:'cellular3g'})
  if(offline)await p.route('**/*',r=>r.request().resourceType()==='document'?r.continue():r.abort())
  p.on('pageerror',e=>console.log('page error',e.message.slice(0,160)))
  p.on('requestfailed',r=>!offline&&!warm&&console.log('failed',new URL(r.url()).pathname.slice(-48),r.failure()?.errorText))
  p.on('console',m=>{if(m.type()==='error'&&(!offline&&!warm||m.text().includes('Security Policy')))console.log(m.text().slice(0,145))})
  await p.addInitScript(()=>{
    try{localStorage.setItem('fog-harbour:analytics-v1','no')}catch{}
    const fn=CanvasRenderingContext2D.prototype.fillText
    window.bootTrace={}
    CanvasRenderingContext2D.prototype.fillText=function(t,...rest){
      if(this.canvas.id==='play'){
        if(String(t).includes('你先出')&&!bootTrace.hand)bootTrace.hand=performance.now()
        if(String(t).includes('报 1 张')&&!bootTrace.select)bootTrace.select=performance.now()
        if(String(t).includes('扣下了 1 张')&&!bootTrace.play)bootTrace.play=performance.now()
      }
      return fn.apply(this,[t,...rest])
    }
  })
  const go=await p.goto(url,{waitUntil:'commit',timeout:45000})
  console.log('navigation',go.status())
  await p.waitForFunction(()=>window.bootTrace?.hand,null,{timeout:90000})
  await p.keyboard.press('1')
  await p.waitForFunction(()=>window.bootTrace?.select,null,{timeout:30000})
  await p.screenshot({path:out+label+'-hand.png'})
  await p.keyboard.press('Space')
  await p.waitForFunction(()=>window.bootTrace?.play,null,{timeout:30000})
  if(!offline&&await p.locator('html[data-fleet]').count()){
    await p.waitForFunction(()=>['ready','fallback'].includes(document.documentElement.dataset.fleet),null,{timeout:90000})
  }
  if(offline&&await p.locator('html[data-fleet]').count()){
    await p.waitForFunction(()=>document.documentElement.dataset.fleet!=='preview',null,{timeout:15000})
  }
  const data=await p.evaluate(()=>{
    const nav=performance.getEntriesByType('navigation')[0], round=Math.round
    return {status:document.documentElement.dataset.fleet||'legacy',ttfb:round(nav.responseStart),html:round(nav.responseEnd),htmlBytes:nav.encodedBodySize,hand:round(bootTrace.hand),select:round(bootTrace.select),play:round(bootTrace.play),afterTTFB:round(bootTrace.hand-nav.responseStart),full:round(performance.getEntriesByName('fog-3d-ready')[0]?.startTime||0)||null,resources:performance.getEntriesByType('resource').map(r=>[r.name.split('/').at(-1),round(r.startTime),round(r.responseEnd),r.encodedBodySize])}
  })
  if(data.status!=='legacy'){
    if(data.resources.some(r=>r[0].startsWith('detail-')&&r[1]<data.hand-1))throw Error('Detail pack blocked startup')
    if(data.resources.some(r=>/^(room|report|poster)-/.test(r[0])))throw Error('Unexpected social pack on startup')
    if(offline&&data.status!=='fallback')throw Error('Missing 3D fallback')
    if(!live&&!offline&&data.status!=='ready')throw Error('Incomplete full-resolution scene')
  }
  await p.screenshot({path:out+label+'-after.png'})
  if(warm){
    await p.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:18000})
    await p.context().setOffline(true)
    const repeat=await p.reload({waitUntil:'domcontentloaded',timeout:10000})
    if(!repeat.fromServiceWorker())throw Error('Expected cached entry')
    await p.waitForFunction(()=>window.bootTrace?.hand,null,{timeout:10000})
    await p.keyboard.press('2')
    await p.waitForFunction(()=>window.bootTrace?.select,null,{timeout:30000})
    data.offlineRevisit=await p.evaluate(()=>Math.round(bootTrace.hand))
  }
  fs.writeFileSync(out+label+'.json',JSON.stringify(data,null,2));console.log(JSON.stringify(data))
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,370));process.exitCode=1}).finally(()=>server?.close())
