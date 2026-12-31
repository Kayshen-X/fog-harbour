const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run']});
 let page;
 try{
  page=await browser.newPage({viewport:{width:1280,height:720}});let errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    const proto=CanvasRenderingContext2D.prototype,fn=proto.fillText;
    window.labels=[];window.observed=[];
    proto.fillText=function(...args){
      if(this.canvas.id==='play'){
        window.labels.push(String(args[0]));if(window.labels.length>120)window.labels.shift();
        if(!window.observed.includes(String(args[0])))window.observed.push(String(args[0]))
      }
      return fn.apply(this,args)
    };
  });
  const snap=async n=>page.screenshot({path:'qa/'+n+'.png'});
  const until=async label=>page.waitForFunction(s=>window.labels.some(x=>x.includes(s)),label,{timeout:24000});
  const click=(x,y)=>page.mouse.click(x,y);
  const go=async()=>{
    await page.goto(process.env.URL);await until('你先出');await page.waitForTimeout(800);
    await click(995,42);await page.waitForSelector('dialog[open]');
    await page.fill('#base','http://127.0.0.1:'+process.env.FOG_TEST_PORT+'/v1');
    await page.fill('#secret','fake-game-token');
  };
  const apply=async()=>{await page.click('#apply');await page.waitForSelector('dialog[open]',{state:'hidden'});await until('AI · ')};
  const act=async()=>{
    await click(419,608);await until('报 1 张');await click(1138,588);await until('扣下了 1 张');
  };
  await go();
  await page.fill('#base','');await page.fill('#secret','');await page.waitForTimeout(450);await snap('settings');
  await page.fill('#base','http://127.0.0.1:'+process.env.FOG_TEST_PORT+'/v1');await page.fill('#secret','fake-game-token');
  await page.fill('#model','seat1');await page.click('#probe');await page.waitForSelector('#msg.ok');await snap('connected');
  await page.click('#copy');
  for(let id=2;id<=3;id++){await page.click('#roster button:nth-child('+id+')');await page.click('[data-api='+(id===2?'responses':'anthropic')+']');await page.fill('#model','seat'+id)}
  await page.waitForTimeout(300);await snap('protocols');await apply();await act();await until('AI  潮来不等人。');await snap('said');
  await until('轮到你了');await click(119,627);await until('刚才偷看');await snap('glimpse');
  await click(1124,654);await until('下一轮');await snap('judge');
  await click(639,559);await until('第 02 轮');
  await go();await page.fill('#model','call');await page.check('#on');await apply();await act();await until('给我揭开');await until('下一轮');
  await go();await page.fill('#model','bad');await page.check('#on');await apply();await act();await until('托管  ');
  await go();await page.fill('#model','slow');await page.check('#on');await apply();await act();await until('AI 思考中');await until('托管  ');
  assert.deepEqual(errors,[]);console.log('UI + three models + peek + reveal + fallback/timeout OK');
 }catch(e){if(page){await page.screenshot({path:'qa/problem.png'});console.log(await page.evaluate(()=>[window.observed,document.querySelector('#msg')?.textContent]))}throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
