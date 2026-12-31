const {chromium}=require('playwright')
const path=require('node:path')
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-first-run']})
 try{
 const peers=await Promise.all([0,1].map(async i=>{
  const p=await b.newPage()
  p.on('console',msg=>{if(msg.type()==='error')console.log('ERR',msg.text().substring(0,100))})
  await p.route('https://room.test/',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Room network test</title>'}))
  await p.goto('https://room.test/')
  await p.addScriptTag({path:path.resolve('node_modules/peerjs/dist/peerjs.min.js')})
  const id=await p.evaluate(()=>new Promise(res=>{
    const a=window.a=new Peer('fog-test-'+crypto.randomUUID(),{debug:0})
    a.on('error',e=>res('error:'+e.type));a.on('open',id=>res(id))
    a.on('connection',c=>c.on('data',d=>c.send('echo '+d)))
    setTimeout(()=>res('error:timeout'),17000)
  }))
  console.log(i,id.startsWith('error')?id:'signaling OK')
  return {p,id}
 }))
 if(peers.some(a=>a.id.startsWith('error')))throw Error('Could not join signaling')
 const value=await peers[1].p.evaluate(id=>new Promise(res=>{
   const c=window.a.connect(id,{reliable:true,serialization:'json'})
   c.on('open',()=>c.send('fog')); c.on('data',res); c.on('error',e=>res(e.type));setTimeout(()=>res('timeout'),18000)
 }),peers[0].id)
 console.log('Data channel response',value)
 if(value!=='echo fog')throw Error('Data channel failed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
