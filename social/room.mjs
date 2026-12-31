// PeerServer does discovery only. The host runs the dealer locally and
// transmits an individually projected view over each ordered data channel.
import {Peer} from 'peerjs'
import {makeDealer} from 'fog:engine'

const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const randomId=(n=16)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>alphabet[v%32]).join('')
export function parseCode(value){
  const raw=value.trim().split('#room=').at(-1).replace(/[-\s]/g,'').toUpperCase()
  return raw.length===16&&[...raw].every(c=>alphabet.includes(c))?raw:''
}
const clean=name=>Array.from(String(name||'').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'')).slice(0,4).join('')
const storage='fog:friends:v1'
export function savedRoom(){
  try{
    const s=JSON.parse(sessionStorage.getItem(storage))
    if(s&&parseCode(s.code)&&s.at>Date.now()-2*60*60*1000)return s
  }catch{}
  return null
}
function store(value){
  try{if(value)sessionStorage.setItem(storage,JSON.stringify({...value,at:Date.now()}));else sessionStorage.removeItem(storage)}catch{}
}
function send(c,m){
  if(c?.open)try{c.send(m);return true}catch{}
  return false
}
function bot(i){return {human:false,name:['港主','铜耳','白枭','老角'][i]}}
export class Room {
  constructor(opts,notify){
    this.notify=notify
    this.code=opts.code||randomId()
    this.owner=!!opts.owner
    this.bots=this.owner?opts.bots:null
    this.thinking=null
    this.nick=clean(opts.nick)||(this.owner?'港主':'水手')
    this.token=opts.token||randomId(32)
    this.people=opts.people||[{human:true,name:this.nick},bot(1),bot(2),bot(3)]
    this.seat=this.owner?0:-1
    this.ready=false
    this.pending=false
    this.connections=new Map()
    this.tickets=new Set()
    this.roundId=opts.roundId||''
    this.model=opts.model&&this.owner?makeDealer(this.people,opts.model):null
    this.recovering=!!opts.token
    this.retries=0
    this.alive=Date.now()
    this.clock=setInterval(()=>this.heartbeat(),4000)
    this.connect()
  }
  status(text,error=false){
    this.info=text
    this.error=error
    this.notify(this)
  }
  save(){
    if(!this.ready)return
    store({code:this.code,owner:this.owner,nick:this.nick,token:this.token,roundId:this.roundId,
      ...(this.owner?{people:this.people,model:this.model?.snapshot()}: {})})
  }
  connect(){
    if(this.closed)return
    clearTimeout(this.retryTimer);clearTimeout(this.joinTimer)
    const old=this.peer
    this.peer=null
    old?.destroy()
    this.ready=false
    this.status(this.recovering?'正在重新连回牌桌…':this.owner?'正在创建房间…':'正在联系房主…')
    let peer
    try{
      const id='fog2-'+(this.owner?this.code.toLowerCase():'guest-'+randomId(20).toLowerCase())
      peer=this.peer=new Peer(id,{host:'0.peerjs.com',port:443,secure:true,debug:0})
    }catch{return this.fail('此浏览器不支持 WebRTC，请换用新版浏览器。')}
    this.joinTimer=setTimeout(()=>this.retry('连接超时，请检查网络或请房主重新邀请。'),20000)
    peer.on('open',()=>{
      if(peer!==this.peer)return
      if(this.owner){
        this.connected()
        if(this.model&&!this.deadline)this.schedule()
        this.publish()
      }else{
        const channel=this.channel=peer.connect('fog2-'+this.code.toLowerCase(),{serialization:'json',reliable:true})
        channel.on('open',()=>send(channel,{type:'join',name:this.nick,token:this.token}))
        channel.on('data',msg=>{if(peer===this.peer&&channel===this.channel)this.receive(msg)})
        const onLost=()=>{if(peer===this.peer&&channel===this.channel)this.retry('已断开，等待房主重新连接。')}
        channel.on('close',onLost);channel.on('error',onLost)
      }
    })
    peer.on('connection',c=>this.owner&&peer===this.peer?this.admit(c):c.close())
    peer.on('call',call=>call.close())
    peer.on('error',e=>{
      if(peer!==this.peer||this.closed)return
      if(this.ready&&['peer-unavailable','webrtc','network','socket-error'].includes(e.type))return
      this.retry(e.type==='peer-unavailable'?'找不到房间。请核对房间码，并确认房主在线。':'未能连接信令服务，请检查网络后重试。')
    })
    peer.on('disconnected',()=>{
      if(peer!==this.peer||this.closed)return
      if(!this.ready)return this.retry('信令服务暂时不可用。')
      this.status('正在恢复邀请通道，已连接的牌手可继续对局。')
      try{peer.reconnect()}catch{}
    })
  }
  connected(){
    this.ready=true;this.recovering=true;this.retries=0
    this.error=false;this.info='';this.alive=Date.now()
    clearTimeout(this.joinTimer);clearTimeout(this.retryTimer)
    this.save()
  }
  fail(text){
    const p=this.peer
    this.ready=false;this.peer=null;this.channel=null
    clearTimeout(this.retryTimer);clearTimeout(this.joinTimer)
    p?.destroy()
    this.status(text,true)
  }
  retry(text){
    if(this.closed)return
    this.fail(text)
    if(this.recovering&&this.retries++<6){
      this.error=false
      this.status('连接中断，正在重连（'+this.retries+'/6）…')
      this.retryTimer=setTimeout(()=>this.connect(),Math.min(6000,1000*this.retries))
    }
  }
  heartbeat(){
    if(this.closed||!this.ready)return
    if(this.peer?.disconnected)try{this.peer.reconnect()}catch{}
    if(!this.owner){
      if(Date.now()-this.alive>30000||!send(this.channel,{type:'ping'}))this.retry('房主连接已断开。')
      return
    }
    for(const c of this.connections.values()){
      if(Date.now()-c.last>45000)c.close()
      else send(c,{type:'ping'})
    }
  }
  admit(c){
    if(this.tickets.size>=8)return c.close()
    this.tickets.add(c)
    let id=-1,lastInput=0
    const decline=message=>{send(c,{type:'reject',message});setTimeout(()=>c.close(),450)}
    const grace=setTimeout(()=>{if(id<0)c.close()},12000)
    const release=()=>{
      clearTimeout(grace);this.tickets.delete(c)
      if(this.connections.get(id)!==c)return
      this.connections.delete(id)
      if(!this.model)this.people[id]=bot(id)
      if(!this.closed)this.publish()
    }
    c.on('close',release);c.on('error',release)
    c.on('data',packet=>{
      if(this.closed||!packet||typeof packet!=='object')return
      c.last=Date.now()
      if(id<0){
        if(packet.type!=='join'||typeof packet.token!=='string'||!/^[A-Z2-9]{32}$/.test(packet.token)||
            typeof packet.name!=='string'||packet.name.length>32)return c.close()
        id=this.people.findIndex((s,j)=>j>0&&s.token===packet.token)
        if(id<0){
          if(this.model)return decline('本局已经开始，请等房主重开房间。')
          // Seat new friends in regular slots before displacing a configured NPC.
          id=this.people.findIndex((s,j)=>j>0&&!s.human&&!this.usesAI(j))
          if(id<0)id=this.people.findIndex((s,j)=>j>0&&!s.human)
          if(id<0)return decline('房间已经坐满了。')
          let name=clean(packet.name)||'水手'
          if(['你','港主','铜耳','白枭','老角',...this.people.map(p=>p.name)].includes(name))name='船员'+id
          this.people[id]={human:true,name,token:packet.token}
          this.bots?.clear(id)
        }
        const prev=this.connections.get(id)
        this.connections.set(id,c)
        if(prev&&prev!==c)prev.close()
        this.tickets.delete(c);clearTimeout(grace)
        this.publish();return
      }
      if(this.connections.get(id)!==c)return
      if(packet.type==='ping')return send(c,{type:'pong'})
      if(packet.type==='pong')return
      if(packet.type==='leave'){
        if(this.model)this.people[id].left=true
        c.close();release();return
      }
      if(packet.type!=='move'||Date.now()-lastInput<80)return
      lastInput=Date.now()
      if(packet.game!==this.roundId||!this.move(id,packet.action,packet.rev))this.transmit(id)
    })
  }
  receive(m){
    if(!m||typeof m!=='object')return
    this.alive=Date.now()
    if(m.type==='ping')return void send(this.channel,{type:'pong'})
    if(m.type==='reject'){this.recovering=false;store(null);this.fail(String(m.message).slice(0,50));return}
    if(m.type!=='sync'||!Number.isInteger(m.seat)||m.seat<1||m.seat>3||!Array.isArray(m.people)||m.people.length!==4)return
    if(m.view&&(!Array.isArray(m.view.players)||m.view.players.length!==4||!m.view.players.every(p=>Array.isArray(p.hand)&&p.hand.length<=5)))return
    this.seat=m.seat;this.people=m.people
    this.roundId=m.game;this.view=m.view;this.pending=false
    this.deadline=Date.now()+m.remaining
    this.connected()
    this.notify(this)
  }
  usesAI(id){
    return !!(this.owner&&id>0&&!this.people[id]?.human&&this.bots?.enabled(id))
  }
  configure(id){
    if(!this.owner||this.closed||!this.ready||!this.people[id]||this.people[id].human||!this.bots)return
    this.bots.edit(id,applied=>{
      if(!applied||this.closed||this.people[id].human)return
      // A changed seat must not execute a reply from its former provider.
      if(this.thinking?.seat===id){
        const task=this.thinking
        this.thinking=null
        this.bots.stop()
        if(this.model?.resolve(task.job,null,false))this.schedule()
      }
      this.publish()
    })
  }
  privateState(id){
    if(!this.model)return null
    const v=this.model.view(id,i=>this.usesAI(i))
    v.thinking=!!this.thinking
    return v
  }
  roster(){
    return this.people.map(({name,human},i)=>({name,human,ai:this.usesAI(i),online:i===0?this.ready:this.connections.has(i)}))
  }
  transmit(i){
    send(this.connections.get(i),{type:'sync',game:this.roundId,seat:i,people:this.roster(),
      view:this.privateState(i),remaining:Math.max(0,(this.deadline||0)-Date.now())})
  }
  publish(){
    this.save()
    this.view=this.privateState(0)
    for(const i of this.connections.keys())this.transmit(i)
    this.notify(this)
  }
  start(){
    if(!this.owner||!this.ready||this.model||!this.connections.size)return
    this.bots?.cancelEdit()
    this.roundId=randomId(10)
    this.model=makeDealer(this.people)
    this.schedule();this.publish()
  }
  lobby(){
    if(!this.owner||this.view?.phase!=='end')return
    this.model=null;this.roundId=''
    this.people.forEach((_,i)=>{if(i&&!this.connections.has(i))this.people[i]=bot(i)})
    this.publish()
  }
  schedule(){
    clearTimeout(this.job)
    const delay=this.model.delay()
    this.deadline=delay?Date.now()+delay:0
    if(!delay)return
    const job=this.model.plan()
    if(job&&!job.peek&&this.usesAI(job.seat)){
      this.ask(job)
      return
    }
    this.job=setTimeout(()=>{
      if(this.closed||!this.model)return
      if(job?this.model.resolve(job):this.model.tick()){this.schedule();this.publish()}
    },delay)
  }
  async ask(job){
    const model=this.model
    const task=this.thinking={seat:job.seat,job}
    const started=Date.now()
    this.deadline=started+12000
    let timer,answer
    // A hung network, malformed JSON or an invalid choice costs at most one
    // thinking window. Never retry a billable request on another seat.
    try{
      answer=await Promise.race([
        this.bots.decide(job.view),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),12000)})
      ])
    }catch{answer=null}
    finally{clearTimeout(timer)}
    const rest=1150-(Date.now()-started)
    if(rest>0)await new Promise(r=>setTimeout(r,rest))
    if(this.closed||this.model!==model||this.thinking!==task)return
    this.thinking=null
    if(!answer)this.bots.stop()
    if(model.resolve(job,answer,true)){this.schedule();this.publish()}
  }
  move(i,cmd,rev){
    if(!this.owner||!this.model||!this.model.action(i,cmd,rev))return false
    this.schedule();this.publish()
    return true
  }
  play(type,cards){
    if(!this.view||!this.ready||this.pending)return
    const action={type,cards},rev=this.view.revision
    if(this.owner)this.move(0,action,rev)
    else {
      this.pending=send(this.channel,{type:'move',action,rev,game:this.roundId})
      clearTimeout(this.ack)
      this.ack=setTimeout(()=>{if(this.pending)this.retry('网络连接不稳定，请重新入座。')},8500)
    }
  }
  close(){
    this.closed=true;this.thinking=null;this.bots?.destroy();clearInterval(this.clock)
    for(const h of [this.ack,this.job,this.retryTimer,this.joinTimer])clearTimeout(h)
    if(this.owner){
      for(const c of this.connections.values())send(c,{type:'reject',message:'房主已解散牌桌。'})
    }else send(this.channel,{type:'leave'})
    this.ready=false;this.view=null
    store(null)
    const p=this.peer;this.peer=null
    setTimeout(()=>p?.destroy(),350)
  }
}
