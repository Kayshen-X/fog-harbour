// Default run serves the built site at its actual project subpath in an
// isolated browser. Firebase and Google tag requests are stubbed. --live
// performs one real visit and verifies the collection request and response.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const live=process.argv.includes('--live')
const url='https://kayshen-x.github.io/fog-harbour/'
const home=path.resolve('site-out')
const chrome=process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined)
;(async()=>{
  const b=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,
    args:['--disable-background-networking','--enable-unsafe-swiftshader','--no-first-run']})
  try{
    const page=await b.newPage({serviceWorkers:'block',viewport:{width:1280,height:720}})
    const problems=[],counts=[],responses=[]
    let moduleLoaded=0
    page.on('pageerror',e=>problems.push(e.message))
    page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Content Security Policy'))problems.push('CSP error: '+m.text().slice(0,140))})
    page.on('request',request=>{
      const u=new URL(request.url())
      if(u.pathname.endsWith('/analytics.js'))moduleLoaded++
      assert(!u.pathname.endsWith('/turn'))
      if(u.pathname.endsWith('/g/collect')){
        const record=request.postData()||''
        for(const line of record.split('\n')){
          const params=new URLSearchParams(u.search.slice(1)+'&'+line)
          if(params.get('tid')==='G-PJP8X1ETZV')counts.push(params.get('en'))
        }
      }
    })
    page.on('response',response=>{
      const u=new URL(response.url())
      if(u.pathname.endsWith('/g/collect')||u.hostname.includes('googleapis.com')||u.hostname.includes('googletagmanager.com')){
        responses.push([u.hostname,response.status()])
        if(live)console.log('status',u.hostname,response.status())
      }
    })
    if(!live)await page.route('**/*',async r=>{
      const address=r.request().url(),u=new URL(address)
      if(address.startsWith(url)){
        const file=u.pathname.slice('/fog-harbour/'.length)||'index.html'
        if(!/^[a-zA-Z0-9.-]+$/.test(file))return r.abort()
        return r.fulfill({path:path.join(home,file)})
      }
      if(u.host==='www.googletagmanager.com')return r.fulfill({contentType:'text/javascript',body:'/* no data leaves this test */'})
      const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'}
      if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204})
      if(u.host==='firebase.googleapis.com')return r.fulfill({headers,json:{appId:'1:22792411634:web:228063b01df6da01f0736b',measurementId:'G-PJP8X1ETZV'}})
      if(u.host==='firebaseinstallations.googleapis.com')return r.fulfill({headers,json:{fid:'c111111111111111111111',authToken:{token:'fixture',expiresIn:'3600s'},refreshToken:'fixture'}})
      return r.abort()
    })
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.fillText
      window.words=new Set()
      CanvasRenderingContext2D.prototype.fillText=function(text,...rest){
        if(this.canvas.id==='play')window.words.add(text)
        return draw.apply(this,[text,...rest])
      }
    })
    const word=async s=>page.waitForFunction(t=>[...window.words].some(s=>s.includes(t)),s,{timeout:30000})
    const begin=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
    assert.equal(begin.status(),200)
    await word('你先出')
    assert.equal(await page.locator('input[type=password]').count(),0)
    assert.equal(await page.locator('#status').isVisible(),false)
    const profile='https://x.com/kayshen_xu'
    const creator=page.locator('#table-creator a')
    await creator.waitFor({state:'visible'})
    const links=await page.locator('.creator-link').evaluateAll(list=>list.map(a=>[a.href,a.target,a.rel,a.referrerPolicy]))
    assert.deepEqual(links,Array.from({length:3},()=>[profile,'_blank','noopener noreferrer','no-referrer']))
    if(!live){
      // Check the actual anchor activation, without contacting X.
      await page.context().route('https://x.com/**',r=>r.fulfill({contentType:'text/plain',body:'Profile link test'}))
      // Observe the isolated page at the browser context level. An opener-free
      // tab doesn't always report a popup event on its originating page.
      const point=await creator.evaluate(a=>{
        const r=a.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
        if(!a.contains(document.elementFromPoint(x,y)))throw Error('Creator link is covered')
        return {x,y}
      })
      const [popup]=await Promise.all([
        page.context().waitForEvent('page',{timeout:60000}),
        page.mouse.click(point.x,point.y)
      ])
      await popup.waitForURL(profile,{waitUntil:'domcontentloaded',timeout:30000})
      assert.equal(popup.url(),profile)
      assert.equal(await popup.evaluate(()=>window.opener===null&&!document.referrer),true)
      await popup.close()
      await page.bringToFront()
    }
    const on=page.locator('#on')
    const instrumented=await on.isEnabled()
    if(live)assert.ok(instrumented,'expected Analytics in production')
    if(instrumented)assert.ok(await on.isChecked())
    if(live)await page.screenshot({path:'qa/pages.png'})
    await page.keyboard.press('1');await word('报 1 张')
    await page.keyboard.press('Space');await word('扣下了 1 张')
    if(instrumented){
      await page.waitForFunction(()=>window.dataLayer?.some(x=>x[0]==='event'&&x[1]==='game_start'),null,{timeout:20000})
      const events=await page.evaluate(()=>window.dataLayer.filter(x=>x[0]==='event').map(x=>x[1]))
      assert.equal(events.filter(k=>k==='page_view').length,1)
      assert.equal(events.filter(k=>k==='game_start').length,1)
      console.log('SDK events',events)
      if(live){
        for(let i=0;i<30&&(!counts.includes('game_start')||!responses.some(([h,s])=>h.includes('google-analytics.com')&&s===204));i++)await new Promise(r=>setTimeout(r,500))
        console.log('collection events',counts)
        assert.ok(counts.includes('game_start')&&counts.includes('page_view'))
        assert.ok(responses.some(([h,s])=>h.includes('google-analytics.com')&&s===204))
      }
    }
    // Reset to a playable turn so the settings action is always visible.
    if(!live){
      await page.reload({waitUntil:'domcontentloaded'});await word('你先出')
      await page.mouse.click(998,41);await page.waitForSelector('dialog[open]')
      assert.ok(await page.locator('#settings .creator-link').isVisible())
      assert.equal(await creator.isVisible(),false)
      if(instrumented)await on.uncheck()
      await page.click('#apply')
      await page.evaluate(()=>window.words.clear());await word('好友房')
      await page.mouse.click(343,42)
      await page.waitForSelector('#friends[open]')
      await page.click('#room-close')
      // Exercise the actual sandbox used by the room owner, without signaling.
      await page.evaluate(()=>window.fogNPCs.edit(2,()=>{}))
      const frame=page.frameLocator('#npc-window iframe')
      await frame.locator('#settings[open]').waitFor()
      assert.equal(await frame.locator('#on').isChecked(),false)
      await frame.locator('#base').fill('https://mock-fog.test/v1')
      await frame.locator('#model').fill('mock-owl')
      await frame.locator('#secret').fill('local-fixture-only')
      await frame.locator('#on').check()
      await frame.locator('#apply').click()
      await page.waitForFunction(()=>fogNPCs.enabled(2))
      assert.equal(await page.evaluate(()=>fogNPCs.enabled(1)||fogNPCs.enabled(3)),false)
      assert.equal(await page.evaluate(()=>document.querySelector('#npc-window iframe').contentDocument),null)
      assert.equal(await page.evaluate(()=>JSON.stringify(sessionStorage).includes('local-fixture-only')),false)
      await page.evaluate(()=>fogNPCs.destroy())
      await page.evaluate(()=>window.fogFriends.showScore({online:false,won:true,round:5,hits:1,checks:2,escaped:2,bluffs:3}))
      await page.waitForSelector('#score-sheet[open] #save-score:enabled')
      assert.ok(await page.locator('#score-sheet .creator-link').isVisible())
      const png=await page.evaluate(()=>document.getElementById('score-card').toDataURL('image/png'))
      const {data,info}=await require('sharp')(Buffer.from(png.split(',')[1],'base64')).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      assert.equal(require('jsqr')(new Uint8ClampedArray(data),info.width,info.height)?.data,url)
      await page.click('#score-close')
      const before=moduleLoaded
      await page.setViewportSize({width:844,height:390})
      await page.reload({waitUntil:'domcontentloaded'});await word('你先出')
      assert.equal(moduleLoaded,before,'opt out must survive reload')
      assert.equal(await on.isChecked(),false)
      await page.mouse.click(844/2-390/720*212,390/720*612)
      await word('报 1 张')
    }
    assert.deepEqual(problems,[])
    console.log('Pages smoke OK',live?'live':'offline fixture')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
