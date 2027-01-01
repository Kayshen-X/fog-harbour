import {installCreator} from './creator.mjs'
import {parseCode, savedRoom, base, summary} from './identity.mjs'
let qr,joining=false

const $=id=>document.getElementById(id)
const modal=$('friends'),card=$('score-sheet'),msg=$('room-message')
const native=window.webkit?.messageHandlers?.harbour
let room, latest, score, file, noticeId, askedLeave=false,wasOffline=false
const field=$('room-code')
const invite=parseCode(location.hash)
// The room secret never goes in a request path, referrer, result card or
// analytics parameter. Recover the seat from this tab instead of the URL.
if(location.hash.startsWith('#room=')||location.hash==='#friends'){
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function open(){
  if(card.open)return
  if(!modal.open){window.dispatchEvent(new Event("fog-modal"));modal.showModal();modal.scrollTop=0}
  askedLeave=false
  updateLobby()
}
function status(text){
  msg.textContent=text
  clearTimeout(noticeId)
  noticeId=setTimeout(()=>{msg.textContent=room?.info||''},4000)
}
function inviteURL(){
  return base+'#room='+room.code
}
function updateLobby(){
  $('room-entry').hidden=!!room
  $('room-live').hidden=!room
  $('room-title').textContent=room?'雾港好友房':'和好友同桌'
  msg.textContent=room?.info||''
  if(!room){$('link-out').hidden=true;return}
  const q=$('room-qr')
  if(q.dataset.code!==room.code){
    q.dataset.code=room.code
    qr(q,inviteURL(),320)
    $('link-out').value=inviteURL()
    $('code-print').textContent=room.code.match(/.{4}/g).join('-')
  }
  const people=room.owner?room.roster():room.people
  const active=people.filter(p=>p.human&&p.online).length
  $('seat-count').textContent=room.ready?active+' / 4 人在线':'正在连接'
  const inGame=!!room.view,ended=room.view?.phase==='end'
  $('room-state').textContent=!room.ready?'等待连接':ended?'本局已结束':inGame?'对局进行中':'扫码入座 · 仅分享给好友'
  for(const k of ['copy-link','send-link'])$(k).disabled=!room.ready||inGame&&!ended
  $('friends-list').replaceChildren(...people.map((p,i)=>{
    const canEdit=room.owner&&room.ready&&!p.human
    const item=document.createElement(canEdit?'button':'div')
    const title=document.createElement('strong'),detail=document.createElement('small')
    item.className='place '+(p.online?'online':p.human?'offline-seat':p.ai?'ai-seat':'bot-seat')
    title.textContent=p.human?p.name+(i===room.seat?' · 你':''):p.name
    detail.textContent=p.human?(!p.online?'离线':i===0?'房主':'好友'):p.ai?'AI 模型':'普通人机'
    if(!p.human){
      const portrait=document.createElement('i')
      portrait.className='portrait portrait'+i
      item.append(portrait)
    }
    item.append(title,detail)
    if(canEdit){
      const gear=document.createElement('span')
      gear.textContent='配置'
      item.setAttribute('aria-label','配置'+p.name+' · '+detail.textContent)
      item.dataset.seat=i
      item.append(gear)
      item.onclick=()=>room?.configure(i)
    }
    return item
  }))
  $('room-tip').textContent=!room.ready?'保持当前页面打开，连接成功后再邀请好友。':
    inGame?ended?'房主可重开牌桌，再次邀请朋友。':'每手限时 45 秒，超时由电脑代打。房主请保持在线，刷新本标签页可重连。':
    room.owner?'两人即可开始。空位默认是普通人机，可点「配置」逐席接入 AI。':'已经入座，等房主开局。请保持此页面在线。'
  $('ai-notice').hidden=!people.some(p=>!p.human&&p.ai)
  if(room.owner&&active===4&&!inGame)$('room-tip').textContent='四位牌手已到齐，随时可以开局。'
  $('room-start').hidden=!room.owner||!room.ready||(inGame&&!ended)
  $('room-start').textContent=ended?'重开牌桌':active<2?'等待好友入座':'开始对局'
  $('room-start').disabled=!ended&&active<2
  $('room-retry').hidden=!room.error
  $('room-resume').hidden=!inGame||!room.ready
  $('room-leave').textContent=askedLeave?'确认'+(room.owner?'解散':'离开')+'？再点一次':room.owner?'解散房间':'离开房间'
  $('room-close').hidden=!!room&&(!inGame||!room.ready)
}
function sync(r){
  if(room!==r)return
  const was=latest, old=was?.view
  latest=r.view?{game:r.roundId,view:r.view}:null
  if(r.view&&r.ready){
    if(!old||was.game!==r.roundId||wasOffline){
      if(modal.open)modal.close()
      if(card.open)card.close()
      window.harbourHost?.stop()
    }
  }else if(!modal.open&&!card.open)open()
  wasOffline=!r.ready
  if(modal.open)updateLobby()
}
async function enter(opts){
  if(room||joining)return
  joining=true
  if(!modal.open)open()
  $('host-room').disabled=$('join-room').disabled=true
  clearTimeout(noticeId)
  msg.textContent='正在准备联机…'
  try{
    const [{Room},art]=await Promise.all([import('./room.mjs'),import('./report.mjs')])
    if(!modal.open)return
    qr=art.qr
    // On a reload the room can be recovered before the local AI scripts
    // have finished loading. Resolve their entry points only on use.
    const bots=opts.owner?{
      enabled:i=>window.fogNPCs?.enabled(i)===true,
      edit:(i,done)=>window.fogNPCs?.edit(i,done),
      decide:view=>window.fogNPCs.decide(view),
      clear:i=>window.fogNPCs?.clear(i),
      cancelEdit:()=>window.fogNPCs?.cancelEdit(),
      stop:()=>window.fogNPCs?.stop(),
      destroy:()=>window.fogNPCs?.destroy()
    }:null
    room=new Room({...opts,bots},sync)
    latest=null
    open()
  }catch{status('联机组件未能载入，请检查网络后重试。')}
  finally{joining=false;$('host-room').disabled=$('join-room').disabled=false}
}
function leave(){
  wasOffline=false;room?.close();room=null;latest=null;askedLeave=false
  field.value=''
  $('link-out').value=''
  $('room-qr').dataset.code=''
  updateLobby();modal.close()
}
$('host-room').onclick=()=>enter({owner:true,nick:$('nick').value})
$('join-room').onclick=()=>{
  const code=parseCode(field.value)
  if(!code){status('请粘贴完整的邀请链接或 16 位房间码。');field.focus();return}
  enter({code,nick:$('nick').value})
}
$('room-start').onclick=()=>{
  if(room?.view?.phase==='end')room.lobby()
  else room?.start()
}
$('room-close').onclick=$('room-resume').onclick=()=>modal.close()
$('room-retry').onclick=()=>room?.connect()
$('room-leave').onclick=()=>{
  if(!room.ready||askedLeave)return leave()
  askedLeave=true;updateLobby()
  setTimeout(()=>{askedLeave=false;if(modal.open)updateLobby()},4600)
}
modal.oncancel=e=>{if(room&&(!room.view||!room.ready))e.preventDefault()}
for(const el of [modal,card]){
  for(const t of ['keydown','keyup'])el.addEventListener(t,e=>e.stopPropagation())
}
for(const field of [$('nick'),$('room-code')]) field.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing)$(field.id==='room-code'||$('room-code').value?'join-room':'host-room').click()
})
async function copy(text,output,ok){
  try{await navigator.clipboard.writeText(text);ok('已复制，可以发给好友了。')}
  catch{output.value=text;output.hidden=false;output.focus();output.select();ok('长按或按复制快捷键，复制选中的内容。')}
}
$('copy-link').onclick=()=>copy(inviteURL(),$('link-out'),status)
$('send-link').onclick=async()=>{
  const url=inviteURL()
  if(navigator.share)try{
    await navigator.share({title:'雾港夜局',text:'我在雾港等你，点链接来同桌玩一局！',url});return
  }catch(e){if(e.name==='AbortError')return}
  await copy('来雾港夜局，和我同桌玩一局！ '+url,$('link-out'),status)
}
const scoreNote=text=>$('score-message').textContent=text
async function showScore(input){
  if(card.open||modal.open)return
  score=input;file=null
  const canvas=$('score-card')
  canvas.getContext('2d').clearRect(0,0,1024,1536)
  $('score-caption').textContent=summary(score)
  $('score-out').hidden=true
  $('save-score').disabled=$('send-score').disabled=true
  scoreNote('正在绘制战报…')
  window.dispatchEvent(new Event("fog-modal"));card.showModal();card.scrollTop=0
  try{
    const {report}=await import('./report.mjs')
    const blob=await report(canvas,score)
    file=new File([blob],'雾港夜局-'+(input.won?'灯火长明':'船灯已熄')+'.png',{type:'image/png'})
    $('save-score').disabled=$('send-score').disabled=false
    scoreNote('')
  }catch{scoreNote('图片生成失败，仍可复制文字战绩。')}
}
$('score-close').onclick=()=>card.close()
$('copy-score').onclick=()=>copy(summary(score)+' '+base,$('score-out'),scoreNote)
$('save-score').onclick=async()=>{
  if(!file)return
  if(native){
    try{
      const res=await native.postMessage({saveReport:$('score-card').toDataURL('image/png')})
      scoreNote(res.saved?'战报图已保存。':'')
    }catch{scoreNote('未能保存，可复制文字战绩。')}
    return
  }
  const a=document.createElement('a')
  a.download=file.name;a.href=URL.createObjectURL(file);document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  scoreNote('已请求保存 PNG 战报。')
}
$('send-score').onclick=async()=>{
  if(!file)return
  const data={files:[file]}
  try{
    if(native){
      await native.postMessage({shareReport:$('score-card').toDataURL('image/png')});return
    }
    if(navigator.share){
      if(navigator.canShare?.(data))await navigator.share(data)
      else await navigator.share({title:'雾港夜局',text:summary(score),url:base})
      return
    }
    if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
      await navigator.clipboard.write([new ClipboardItem({'image/png':file})])
      scoreNote('战报图已复制，可粘贴给好友。');return
    }
  }catch(e){if(e.name==='AbortError')return}
  $('copy-score').click()
}
window.fogFriends={
  open,showScore,
  busy:()=>modal.open||card.open,
  get table(){return room},
  get current(){return latest},
  send:(type,cards)=>room?.play(type,cards),
  remaining:()=>Math.max(0,Math.ceil(((room?.deadline||0)-Date.now())/1000)),
  lobby(){if(room?.owner)room.lobby();open()}
}
// The settings markup is parsed after this bundle.
document.addEventListener('DOMContentLoaded',installCreator,{once:true})
const old=savedRoom()
if(invite){
  field.value=invite.match(/.{4}/g).join('-')
  if(old&&old.code===invite)enter(old)
  else{open();$('nick').focus();status('收到好友的邀请，填好称呼即可入座。')}
}else if(old)enter(old)
