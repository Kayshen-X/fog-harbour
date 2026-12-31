// Bundled inside a fresh copy of the same rules.js closure that the solo
// game uses. Only the host creates a dealer. snapshot() is never sent.
const config={param:(_,v)=>v}
names.splice(0,4,...seats.map(s=>s.name))
let stats, revision=0
if(saved) {
  ;({stats,state,revision}=saved)
} else {
  stats=seats.map(()=>({plays:0,checks:0,hits:0,bluffs:0,escaped:0}))
  newGame(config)
}
function action(seat,move,rev,mode='friend') {
  if(rev!==revision||!Number.isInteger(seat)||!move||typeof move!=='object')return false
  const s=state,auto=mode!=='friend'
  if(!auto&&!seats[seat]?.human)return false
  if(move.type==='advance'&&s.phase==='result'&&seat===0){
    if(live().length===1)phase('end')
    else {const l=s.result.loser;deal(s.players[l].hp?l:nextSeat(l))}
  }else{
    if(seat!==s.turn||s.phase!=='turn'||!s.players[seat].hp||forced()&&!auto)return false
    const p=s.players[seat],score=stats[seat],via=mode
    if(move.type==='peek'){
      if(!p.peek||!s.last||forced())return false
      inspect()
    }else if(move.type==='play'&&!forced()&&legalCards(move.cards,p.hand.length)){
      if(s.last&&s.last.cards.some(r=>!isTrue(r)))stats[s.last.by].escaped++
      score.plays++
      if(move.cards.some(i=>!isTrue(p.hand[i])))score.bluffs++
      play(move.cards,auto?move.say||choice(lines[seat]||[])||'我跟。':'我出 '+move.cards.length+' 张。',via)
    }else if(move.type==='challenge'&&s.last){
      score.checks++
      if(s.last.cards.some(r=>!isTrue(r)))score.hits++
      challenge(forced()?'末手验牌。':auto&&move.say||'翻开看看。',via)
    }else return false
  }
  revision++
  return true
}
// Only a genuine empty seat on a voluntary turn can make a model request.
// Replace user nicknames, including the owner's, before exposing the view.
function plan(){
  if(state.phase!=='turn'||forced()||seats[state.turn].human)return null
  const view=privateView()
  for(const q of view.table)if(seats[q.seat].human)q.name='玩家'+(q.seat+1)
  const peek=!!(state.last&&state.last.cards.length>1&&state.players[state.turn].peek&&Math.random()<.42)
  return {seat:state.turn,rev:revision,peek,view}
}
function resolve(job,reply=null,requested=false){
  if(!job||job.rev!==revision||state.turn!==job.seat||state.phase!=='turn'||seats[job.seat].human||forced())return false
  if(job.peek)return action(job.seat,{type:'peek'},revision,'local')
  const legal=requested&&accept(reply,job.view)
  const m=legal||decide(job.view)
  return action(job.seat,{type:m.action,cards:m.cards,say:m.say},revision,legal?'api':requested?'fallback':'local')
}
function tick(){
  const id=state.turn
  switch(state.phase){
    case 'flight':phase('turn');break
    case 'turn': {
      if(forced())return action(id,{type:'challenge'},revision,'forced')
      if(!seats[id].human)return resolve(plan())
      const v=privateView()
      if(!id)v.seat=1
      const bot=decide(v)
      return action(id,{type:bot.action,cards:bot.cards,say:bot.say},revision,'fallback')
    }
    case 'call':phase('flip');break
    case 'flip':settle();break
    case 'result':return action(0,{type:'advance'},revision,'local')
    default:return false
  }
  revision++
  return true
}
function delay(){
  if(state.phase==='turn')return forced()?1450:seats[state.turn].human?45000:1600
  return {flight:650,call:1050,flip:950,result:7000,end:0}[state.phase]
}
function view(seat,ai=()=>false){
  const s=state, rel=i=>(i-seat+4)%4
  const revealed=['flip','result','end'].includes(s.phase)
  const players=Array.from({length:4},(_,i)=>{
    const id=(seat+i)%4,p=s.players[id]
    return {i,avatar:id||seat,name:i?p.name:'你',hp:p.hp,peek:p.peek,human:seats[id].human,ai:!seats[id].human&&ai(id),
      hand:i?Array(p.hand.length).fill(null):p.hand.slice()}
  })
  const last=s.last?{by:rel(s.last.by),cards:revealed?s.last.cards.slice():Array(s.last.cards.length).fill(null)}:null
  const r=s.result
  const result=r?{by:rel(r.by),caller:rel(r.caller),forced:r.forced,
      ...(revealed?{lie:r.lie,loser:rel(r.loser)}:{})}:null
  const speech=s.speech&&s.phase!=='turn'?{id:rel(s.speech.id),age:0,t:s.speech.t,via:s.speech.via}:null
  return {online:true,revision,phase:s.phase,round:s.round,target:s.target,hp:s.hp,turn:rel(s.turn),
    players,log:s.log.slice(0,10).map(q=>({round:q.round,t:q.t})),last,result,speech,
    scanned:s.turn===seat?s.scanned:null, ...stats[seat],winner:s.phase==='end'?live()[0].name:null}
}
return {action,tick,delay,view,plan,resolve,snapshot:()=>({state,stats,revision})}
