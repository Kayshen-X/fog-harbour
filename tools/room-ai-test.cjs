// The model endpoints below are intercepted in memory. --live only fetches
// the published game and uses PeerJS signalling. Never pass a provider key.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'), path=require('node:path'),fs=require('node:fs')
const live=process.argv.includes('--live'),local=process.argv.includes('--local')
const home=local?'http://127.0.0.1:48020/':'https://kayshen-x.github.io/fog-harbour/'
const dest=path.resolve('qa',live?'host-live':local?'host-local':'host-pages')
fs.mkdirSync(dest,{recursive:true})
const sleepUntil=(p,fn,timeout=40000)=>p.waitForFunction(fn,null,{timeout})
const shot=(p,name)=>p.screenshot({path:path.join(dest,name+'.png')})
const failures=[],requests=[]
const roles=['','chat','responses','anthropic']
const ends=['','/v1/chat/completions','/v1/responses','/v1/messages']
const secret='not-a-real-key-'
function stub(r,isHost){
 const req=r.request()
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, content-type, x-api-key, anthropic-version','Access-Control-Allow-Methods':'POST, OPTIONS'}
 if(req.method()==='OPTIONS')return r.fulfill({status:204,headers})
 const params=req.postDataJSON()
 const body=local?params.body:params,url=local?params.url:req.url()
 const id=Number(body.model.slice(-1)),p=ends[id]
 const v=JSON.parse(id===2?body.input:body.messages.at(-1).content)
 const key=local?params.key:id===3?req.headers()['x-api-key']:req.headers().authorization?.replace('Bearer ','')
 requests.push({id,v})
 try{
   assert(isHost)
   assert.equal(url,'https://gateway-'+id+'.test'+p)
   assert.equal(v.seat,id)
   assert.equal(key,secret+id)
   assert(!JSON.stringify(v).match(/房主甲|访客乙|token|secret|gateway-|roomCode/))
   assert(v.table.every(s=>!('hand'in s)&&!('used'in s)))
   assert(!v.last||!('cards'in v.last))
   if(id===3&&!local)assert.equal(req.headers()['anthropic-version'],'2023-06-01')
 }catch(e){failures.push(e.message)}
 const move=v.last&&id===3?{action:'challenge',say:'来翻牌！'}:{action:'play',cards:[0],say:'随你看。'}
 const text=JSON.stringify(move)
 const raw=id===3?{content:[{type:'text',text}]}:id===2?{output:[{type:'message',content:[{type:'output_text',text}]}]}:{choices:[{message:{content:text}}]}
 return r.fulfill({headers,json:local?{status:200,raw:JSON.stringify(raw)}:raw})
}
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 let host,guest
 async function page(isHost,url){
  const p=await b.newPage({serviceWorkers:'block',viewport:{width:1280,height:720}})
  p.on('pageerror',e=>failures.push(e.message.slice(0,150)))
  p.on('console',m=>{if(m.type()==='error')console.log('console:',m.text().slice(0,170))})
  await p.addInitScript(()=>{try{localStorage.setItem('fog-harbour:analytics-v1','no')}catch{}})
  if(!live)await p.route(home+'**',r=>{
    if(local&&r.request().url().endsWith('/turn'))return stub(r,isHost)
    const f=new URL(r.request().url()).pathname.slice(new URL(home).pathname.length)||'index.html'
    if(!/^[a-z0-9.-]+$/i.test(f))return r.abort()
    return r.fulfill({path:path.resolve(local?'game':'site-out',f)})
  })
  await p.route('https://gateway-*.test/**',r=>stub(r,isHost))
  await p.goto(url,{waitUntil:'commit',timeout:75000})
  await sleepUntil(p,()=>window.harbourHost&&window.fogFriends&&document.getElementById('status').hidden,125000)
  return p
 }
 try{
  host=await page(true,home)
  await host.evaluate(()=>fogFriends.open())
  await host.fill('#nick','房主甲');await host.click('#host-room')
  await sleepUntil(host,()=>fogFriends.table?.ready)
  const editor=local?host:host.frameLocator('#npc-window iframe')
  const open=async id=>{
    await host.click('#friends-list button[data-seat="'+id+'"]')
    await editor.locator('#settings[open][data-seat="'+id+'"]').waitFor({timeout:24000})
    await editor.locator('#settings').evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))
  }
  const configure=async id=>{
    await open(id)
    assert(!await editor.locator('#on').isChecked())
    const proto=editor.locator('[data-api='+roles[id]+']')
    await proto.click()
    await editor.locator('[data-api='+roles[id]+'][aria-pressed=true]').waitFor({timeout:2500})
    await editor.locator('#base').fill('https://gateway-'+id+'.test/v1')
    await editor.locator('#model').fill('test-seat-'+id)
    await editor.locator('#secret').fill(secret+id)
    await editor.locator('#probe').click()
    await editor.locator('#msg.ok').waitFor({timeout:5000})
    if(id===3){await host.waitForTimeout(350);await shot(host,'config')}
    await editor.locator('#apply').click()
    await host.waitForFunction(i=>fogFriends.table.usesAI(i),id)
  }
  assert.equal(await host.locator('#friends-list button:has-text("普通人机")').count(),3)
  assert.equal(requests.length,0)
  for(const id of [1,2,3])await configure(id)
  console.log('All three independent protocols tested')
  await open(1);await editor.locator('#resetAll').click()
  await sleepUntil(host,()=>!fogFriends.table.usesAI(1))
  await open(2)
  assert.equal(await editor.locator('#model').inputValue(),'test-seat-2')
  await editor.locator('#x').click()
  await shot(host,'mixed')
  const invite=await host.inputValue('#link-out')
  guest=await page(false,local?home+'#room='+invite.split('#room=')[1]:invite)
  await guest.fill('#nick','访客乙');await guest.click('#join-room')
  for(let attempt=0;attempt<3;attempt++){
    await sleepUntil(guest,()=>fogFriends.table?.ready||fogFriends.table?.error)
    if(await guest.evaluate(()=>fogFriends.table?.ready))break
    console.log('Retry after:',await guest.textContent('#room-message'))
    if(attempt===2)throw Error('Signaling failed')
    await guest.click('#room-retry')
  }
  await sleepUntil(host,()=>!document.getElementById('room-start').disabled)
  assert.equal(await guest.locator('#friends-list button').count(),0)
  assert.equal(await guest.locator('#friends-list .ai-seat').count(),2)
  assert.equal(await guest.evaluate(()=>fogFriends.table.seat),1)
  await shot(host,'lobby')
  await host.click('#room-start')
  await sleepUntil(host,()=>fogFriends.current?.view.turn===0)
  await host.evaluate(()=>fogFriends.send('play',[0]))
  await sleepUntil(guest,()=>fogFriends.current?.view.phase==='turn'&&fogFriends.current.view.turn===0)
  await guest.evaluate(()=>fogFriends.send('play',[0]))
  await sleepUntil(host,()=>fogFriends.current?.view.phase==='result')
  await sleepUntil(guest,()=>fogFriends.current?.view.phase==='result')
  for(const p of [host,guest]){
    const state=await p.evaluate(()=>({people:fogFriends.table.roster(),view:fogFriends.current.view,session:JSON.stringify(sessionStorage)}))
    assert(!JSON.stringify(state).match(/not-a-real-key|gateway-|test-seat-/))
    assert.equal(state.view.log.filter(x=>x.t.includes('[AI]')).length,2)
    assert.equal(state.view.players.filter(q=>q.ai).length,2)
  }
  assert.deepEqual(requests.map(q=>q.id),[1,2,3,2,3])
  assert.deepEqual(failures,[])
  console.log('Human + two AI actions, guest cannot configure, no credential in seat data or recovery snapshots')
  await host.evaluate(()=>fogFriends.table.close())
 }catch(e){
   console.log(failures,requests.map(v=>v.id))
   if(guest)console.log('guest',await guest.textContent('#room-message'))
   if(host){
     console.log('Current panel',await host.evaluate(()=>[document.querySelector('dialog[open]')?.id,document.querySelector('#room-message')?.textContent,window.fogFriends?.current?.view.phase]))
     await shot(host,'issue')
   }
   throw e
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
