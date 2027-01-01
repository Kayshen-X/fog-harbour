import {handle} from './creator.mjs'
import QRCode from 'qrcode'
export const base='https://kayshen-x.github.io/fog-harbour/'
export function qr(canvas,url,w=200){
  // Render the modules directly. A fixed four-module margin works at any DPI.
  const code=QRCode.create(url,{errorCorrectionLevel:'M'}).modules
  canvas.width=canvas.height=w
  const c=canvas.getContext('2d')
  c.fillStyle='#fff4d6';c.fillRect(0,0,w,w)
  const cell=Math.floor(w/(code.size+8)),start=Math.floor((w-code.size*cell)/2)
  c.fillStyle='#092023'
  for(let y=0;y<code.size;y++)for(let x=0;x<code.size;x++)if(code.get(y,x))c.fillRect(start+x*cell,start+y*cell,cell,cell)
}
export async function report(canvas,s){
  const image=new Image()
  image.src=REPORT_ART
  await image.decode()
  canvas.width=1024;canvas.height=1536
  const c=canvas.getContext('2d')
  c.drawImage(image,0,0,1024,1536)
  const gold='#ffcf79',cream='#fff0ca',grey='#b5d2ca'
  const song='"Songti SC",STSong,"Noto Serif CJK SC",serif'
  function text(label,x,y,size,color=cream,font=song,align='center',weight=700){
    c.fillStyle=color;c.font=weight+' '+size+'px '+font;c.textAlign=align;c.textBaseline='middle'
    c.fillText(label,x,y)
  }
  function line(x,y,r,h=1){c.fillStyle='#e7b66f98';c.fillRect(x,y,r,h)}
  c.strokeStyle='#ffce8585';c.lineWidth=3;c.strokeRect(20,20,984,1496)
  c.strokeStyle='#efc89170';c.lineWidth=1;c.strokeRect(29,29,966,1478)
  text('雾 港 夜 局    ·    '+(s.online?'好 友 局':'单 人 局'),512,776,34,gold)
  line(120,776,135,2);line(769,776,135,2)
  const ink=c.createLinearGradient(0,820,0,942)
  ink.addColorStop(0,'#fff4cf');ink.addColorStop(.65,s.won?'#ffdb8b':'#ffbd8d');ink.addColorStop(1,s.won?'#df9446':'#cb6746')
  text(s.won?'灯 火 长 明':'船 灯 已 熄',512,882,96,ink,song,'center',900)
  text(s.won?'最后一盏灯，还亮在我面前。':'这一局我先离桌，下次换你猜。',512,975,32,grey,'system-ui','center',500)
  line(93,1032,838);line(93,1226,838)
  const score=[s.round+'',[s.hits,s.checks].join(' / '),[s.escaped,s.bluffs].join(' / ')]
  for(let j=0;j<3;j++){
    let x=230+282*j
    text(score[j],x,1102,60,cream,'Georgia,serif')
    text(['参加轮数','识破 / 质疑','过关 / 诈唬'][j],x,1176,27,gold,'system-ui','center',500)
    if(j<2)line(x+141,1079,1,100)
  }
  const q=document.createElement('canvas');qr(q,base,178)
  c.drawImage(q,752,1274)
  text('来雾港，和我赌一局胆量。',94,1325,43,cream,song,'left')
  text('扫码试玩   /   FOG HARBOUR',94,1394,27,gold,'system-ui','left',600)
  text('在 X 上关注作者  '+handle,94,1446,26,grey,'system-ui','left',500)
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('无法生成战报')),'image/png'))
}
export const summary=s=>'《雾港夜局》'+(s.online?'好友局':'单人局')+' · '+(s.won?'赢到最后':'船灯已熄')+'｜共 '+s.round+' 轮，识破 '+s.hits+'/'+s.checks+'，诈唬过关 '+s.escaped+'/'+s.bluffs+'。要不要来一局？'
