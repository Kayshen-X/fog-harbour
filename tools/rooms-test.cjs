// Opt-in integration test. Uses two isolated browser profiles and the real
// PeerJS signaling service, never the user's browser data or real invitees.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
const output=path.join('qa',process.argv.includes('--live')?'live-rooms':'local-rooms')
require('node:fs').mkdirSync(output,{recursive:true})
async function decode(file){
 const {data,info}=await require('sharp')(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 return require('jsqr')(new Uint8ClampedArray(data),info.width,info.height)?.data
}
const live=process.argv.includes('--live'),url='https://kayshen-x.github.io/fog-harbour/'
const wait=(p,test,timeout=36000)=>p.waitForFunction(test,null,{timeout})
async function shot(p,name){await p.screenshot({path:path.join(output,name+'.png')})}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true,args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking']})
 const errors=[],clients=[]
 async function get(link){
  const p=await b.newPage({serviceWorkers:'block',viewport:{width:1280,height:720},permissions:['clipboard-read','clipboard-write']})
  clients.push(p)
  p.on('requestfailed',req=>{if(live)console.log('resource',new URL(req.url()).pathname.slice(-40),req.failure()?.errorText)})
  p.on('pageerror',e=>errors.push(e.message.slice(0,240)))
  p.on('console',m=>{if(m.type()==='error')console.log('browser:',m.text().replace(/[A-Z2-9]{16,}/ig,'...').slice(0,126))})
  if(!live)await p.route(url+'**',r=>{
   const f=new URL(r.request().url()).pathname.slice('/fog-harbour/'.length)||'index.html'
   if(!/^[a-z0-9.-]+$/i.test(f))return r.abort()
   return r.fulfill({path:path.resolve('site-out',f)})
  })
  await p.addInitScript(()=>{
    let clipboard='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{clipboard=t},readText:async()=>clipboard}})
    localStorage.setItem('fog-harbour:analytics-v1','no')
    const draw=CanvasRenderingContext2D.prototype.fillText
    window.words=[]
    CanvasRenderingContext2D.prototype.fillText=function(t,...args){
      if(this.canvas.id==='play'){window.words.push(String(t));if(window.words.length>85)window.words.shift()}
      return draw.apply(this,[t,...args])
    }
  })
  await p.goto(link,{waitUntil:'commit',timeout:55000})
  await wait(p,()=>window.fogFriends,45000)
  if(!link.includes('#room='))await wait(p,()=>document.getElementById('status').hidden,110000)
  return p
 }
 try{
  const host=await get(url)
  await wait(host,()=>window.words.includes('好友房'))
  await host.mouse.click(343,42)
  await host.fill('#nick','阿灯')
  await host.click('#host-room')
  await wait(host,()=>fogFriends.table?.ready)
  assert(await host.isDisabled('#room-start'))
  const link=await host.inputValue('#link-out')
  assert(link.startsWith(url+'#room=')&&link.length===url.length+22)
  await host.click('#copy-link')
  assert.equal(await host.evaluate(()=>navigator.clipboard.readText()),link)
  console.log('room created and invitation copied')
  const guest=await get(link)
  await guest.waitForSelector('#friends[open]')
  assert.equal(await guest.evaluate(()=>location.hash),'')
  assert.equal((await guest.inputValue('#room-code')).replaceAll('-',''),link.split('=')[1])
  await guest.fill('#nick','小七')
  await guest.click('#join-room')
  await wait(guest,()=>fogFriends.table?.ready&&fogFriends.table.seat===1)
  await wait(host,()=>!document.getElementById('room-start').disabled)
  console.log('linked host and guest')
  await wait(guest,()=>document.getElementById('status').hidden,110000)
  await shot(host,'friends-lobby')
  assert.equal(await decode(path.join(output,'friends-lobby.png')),link)
  await host.click('#room-start')
  await wait(guest,()=>fogFriends.current?.view.phase==='turn')
  const snapshots=async()=>Promise.all([host,guest].map(p=>p.evaluate(()=>fogFriends.current.view)))
  let [a,c]=await snapshots()
  assert.equal(a.turn,0);assert.equal(c.turn,3)
  for(const v of [a,c]){
    assert.equal(v.players[0].hand.length,5)
    assert(v.players.slice(1).every(q=>q.hand.every(k=>k===null)))
    assert(!JSON.stringify(v).includes('token'))
  }
  assert.equal(await guest.evaluate(()=>fogFriends.table.model),null)
  await host.mouse.click(430,613)
  await wait(host,()=>window.words.some(t=>t.includes('报 1 张')))
  await host.mouse.click(1137,576)
  await wait(guest,()=>fogFriends.current.view.turn===0&&fogFriends.current.view.phase==='turn')
  await wait(guest,()=>window.words.some(t=>t.includes('轮到你')))
  await shot(guest,'friends-table')
  await guest.mouse.click(136,627)
  await wait(guest,()=>fogFriends.current.view.scanned!==null)
  ;[a,c]=await snapshots()
  assert.equal(a.scanned,null);assert.deepEqual(c.last.cards,[null])
  assert.equal(typeof c.scanned,'number')
  const oldHand=c.players[0].hand,peek=c.scanned
  await guest.reload({waitUntil:'domcontentloaded',timeout:60000})
  await wait(guest,()=>window.fogFriends?.current?.view.turn===0&&!document.querySelector('#friends').open&&window.words.some(t=>t.includes('轮到你')))
  assert.deepEqual((await snapshots())[1].players[0].hand,oldHand)
  console.log('private peek and guest rejoin OK')
  await guest.mouse.click(1137,647)
  await wait(host,()=>fogFriends.current.view.phase==='result')
  await wait(guest,()=>fogFriends.current.view.phase==='result')
  ;[a,c]=await snapshots()
  assert.equal(a.last.cards[0],peek);assert.deepEqual(a.last.cards,c.last.cards)
  assert.equal(c.checks,1);assert.equal(a.checks,0)
  await host.reload({waitUntil:'domcontentloaded',timeout:60000})
  await wait(host,()=>window.fogFriends?.current&&fogFriends.table?.ready)
  await wait(guest,()=>window.fogFriends?.table?.ready&&fogFriends.current?.view.round>=2,45000)
  console.log('challenge and host rejoin OK')
  // Accelerate remaining timers in this test instance only.
  await host.evaluate(()=>{
    const r=fogFriends.table
    clearTimeout(r.job)
    for(let i=0;i<250&&r.model.delay();i++)r.model.tick()
    r.publish()
  })
  await wait(guest,()=>window.words.includes('分享战绩'))
  await guest.mouse.click(531,510)
  await guest.waitForSelector('#score-sheet[open]')
  await wait(guest,()=>!document.getElementById('save-score').disabled)
  await shot(guest,'score-preview')
  const dl=guest.waitForEvent('download')
  await guest.click('#save-score')
  const download=await dl;await download.saveAs(path.join(output,'friends-report.png'))
  assert.equal(await decode(path.join(output,'friends-report.png')),url)
  await guest.click('#copy-score')
  const text=await guest.evaluate(()=>navigator.clipboard.readText())
  assert(text.includes(url)&&!text.includes('#room')&&!text.includes(link.split('=')[1]))
  await guest.click('#score-close')
  await host.evaluate(()=>fogFriends.lobby())
  await wait(guest,()=>!fogFriends.current&&document.getElementById('friends').open)
  await host.click('#room-leave');await host.click('#room-leave')
  await wait(guest,()=>fogFriends.table?.error)
  assert.deepEqual(errors,[])
  console.log('rematch, report PNG, redacted share and room close OK')
 }catch(e){
   for(let j=0;j<clients.length;j++){
     const p=clients[j]
     console.log('state',j,await p.evaluate(()=>({info:window.fogFriends?.table?.info,phase:window.fogFriends?.current?.view.phase,turn:window.fogFriends?.current?.view.turn,dialog:document.querySelector('dialog[open]')?.id,status:document.getElementById('status')?.textContent})).catch(()=>null))
     await shot(p,'room-issue-'+j).catch(()=>{})
   }
   console.log(errors);throw e
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
