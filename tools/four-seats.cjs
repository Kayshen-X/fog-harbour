const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path')
const root='https://kayshen-x.github.io/fog-harbour/'
const wait=(p,fn)=>p.waitForFunction(fn,null,{timeout:40000})
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--enable-unsafe-swiftshader']})
 try{
  async function seat(url,i){
    const p=await b.newPage({serviceWorkers:'block',viewport:i===3?{width:390,height:844}:{width:960,height:540}})
    await p.route(root+'**',r=>{
      const file=new URL(r.request().url()).pathname.slice('/fog-harbour/'.length)||'index.html'
      if(!/^[a-z0-9.-]+$/i.test(file))return r.abort()
      return r.fulfill({path:path.resolve('site-out',file)})
    })
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await wait(p,()=>window.fogFriends)
    if(!i)await p.evaluate(()=>fogFriends.open())
    await p.fill('#nick','好友'+(i+1));await p.click(i?'#join-room':'#host-room')
    if(i===4) {
      await wait(p,()=>fogFriends.table?.error)
      assert.match(await p.textContent('#room-message'),/坐满/)
    }else await wait(p,()=>fogFriends.table?.ready)
    return p
  }
  const owner=await seat(root,0),invite=await owner.inputValue('#link-out')
  const all=[owner,...await Promise.all([1,2,3].map(i=>seat(invite,i)))]
  await wait(owner,()=>fogFriends.table.connections.size===3)
  const last=await seat(invite,4)
  await last.close()
  console.log('4 seats filled, overflow rejected')
  await all[3].screenshot({path:'qa/mobile-seat.png'})
  await owner.click('#room-start')
  const me=await Promise.all(all.map(async p=>{
    await wait(p,()=>fogFriends.current?.view.phase==='turn')
    return p.evaluate(()=>fogFriends.table.seat)
  }))
  assert.equal(new Set(me).size,4)
  for(let j=0;j<4;j++){
    const p=all[me.indexOf(j)]
    await wait(p,()=>fogFriends.current?.view.turn===0&&fogFriends.current.view.phase==='turn')
    const seats=await p.evaluate(()=>fogFriends.current.view.players)
    assert(seats.every(q=>q.human))
    assert(seats.slice(1).every(q=>q.hand.every(k=>k===null)))
    await p.evaluate(()=>fogFriends.send('play',[0]))
  }
  await wait(owner,()=>fogFriends.current.view.players.every(p=>p.hand.length===4))
  console.log('four distinct private views; full turn order and remaining counts OK')
  await owner.evaluate(()=>fogFriends.table.close())
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
