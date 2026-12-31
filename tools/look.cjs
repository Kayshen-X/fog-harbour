const {chromium}=require('playwright'),path=require('path');
const url=process.env.URL||'file://'+path.resolve('game/index.html');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),headless:true,args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking']});
try{
const page=await b.newPage({viewport:{width:1280,height:720}});
page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
page.on('pageerror',e=>console.log(e));
await page.goto(url);
const grab=async name=>{await page.waitForTimeout(450);await page.screenshot({path:'qa/'+name+'.png'});console.log(name,await page.locator('#status').isVisible()?await page.locator('#status').textContent():'OK')};
await grab('table');
for(const raw of process.argv.slice(2)){
 if(raw.startsWith('@'))await grab(raw.slice(1));
 else if(raw.includes(','))await page.mouse.click(...raw.split(',').map(Number));
 else if(raw.startsWith('~'))await page.waitForTimeout(+raw.slice(1));
 else await page.keyboard.press(raw)
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
