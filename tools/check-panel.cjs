const { chromium }=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  let errors=[];
  try{
    const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2});
    p.on('pageerror',x=>errors.push(String(x)))
    await p.route('**/*',r=>{
      const url=new URL(r.request().url())
      if(url.hostname!=='127.0.0.1')return r.abort()
      if(url.pathname==='/turn')return r.fulfill({status:200,json:{status:200,raw:JSON.stringify({content:[{type:'text',text:'{"action":"play","cards":[0]}'}]})}})
      return r.fulfill({path:path.resolve('game',url.pathname.slice(1))})
    });
    await p.goto('http://127.0.0.1:48726/index.html')
    await p.waitForFunction(()=>window.harbourHost&&document.querySelector('#status').hidden);
    await p.evaluate(()=>window.harbourHost.settings())
    await p.waitForSelector('#settings[open]')
    await p.click('#roster button:nth-child(3)')
    await p.click('[data-api=anthropic]')
    await p.fill('#base','http://127.0.0.1:52889/v1')
    await p.fill('#model','seat3')
    await p.fill('#secret','mock-only')
    await p.check('#on')
    await p.click('#reveal')
    assert.equal(await p.getAttribute('#secret','type'),'text')
    await p.click('#roster button:first-child')
    assert.equal(await p.getAttribute('#secret','type'),'password')
    await p.click('#roster button:nth-child(3)')
    assert.equal(await p.inputValue('#model'),'seat3')
    assert.equal(await p.getAttribute('[data-api=anthropic]','aria-pressed'),'true')
    await p.focus('#model')
    await p.mouse.move(10,10)
    const shot=async name=>{await p.waitForTimeout(350);await p.screenshot({path:'qa/'+name+'.png'})};
    await shot('player-settings')
    await p.locator('.ledger').screenshot({path:'qa/ledger.png'})
    await p.click('#probe')
    await p.waitForSelector('#msg.ok')
    await shot('player-connected')
    for(const [width,height] of [[1280,720],[1060,760],[800,600],[640,700],[390,844],[320,650]]){
      await p.setViewportSize({width,height})
      const dims=await p.evaluate(()=>{
        const get=id=>document.querySelector(id),box=get('#settings');
        const overflow=Array.from(box.querySelectorAll('button,code,nav,.sheet,.ledger,.pair')).filter(el=>el.scrollWidth>el.clientWidth+1)
            .map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]);
        return {horizontal:box.scrollWidth-box.clientWidth,vertical:box.scrollHeight-box.clientHeight,overflow}
      })
      console.log(width,dims);assert.equal(dims.horizontal,0);assert.deepEqual(dims.overflow,[]);if(width>=1060)assert.equal(dims.vertical,0)
      if(width===390)await shot('player-mobile')
    }
    await p.click('#resetAll')
    assert.equal(await p.inputValue('#secret'),'')
    assert.equal(await p.isChecked('#on'),false)
    await p.keyboard.press('Escape')
    assert.equal(await p.isVisible('dialog'),false)
    assert.deepEqual(errors,[])
  } finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
