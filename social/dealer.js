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
function action(seat,move,rev,auto=false) {
  if(rev!==revision||!Number.isInteger(seat)||!move||typeof move!=='object')return false
  const s=state
  if(move.type==='advance'&&s.phase==='result'&&seat===0){
    if(live().length===1)phase('end')
    else {const l=s.result.loser;deal(s.players[l].hp?l:nextSeat(l))}
  }else{
    if(seat!==s.turn||s.phase!=='turn'||!s.players[seat].hp||forced()&&!auto)return false
    const p=s.players[seat],score=stats[seat],via=auto?'fallback':'friend'
    if(move.type==='peek'){
      if(!p.peek||!s.last||forced())return false
      inspect()
    }else if(move.type==='play'&&!forced()&&legalCards(move.cards,p.hand.length)){
      if(s.last&&s.last.cards.some(r=>!isTrue(r)))stats[s.last.by].escaped++
      score.plays++
      if(move.cards.some(i=>!isTrue(p.hand[i])))score.bluffs++
      play(move.cards,auto?choice(lines[seat]||[])||'我跟。':'我出 '+move.cards.length+' 张。',via)
    }else if(move.type==='challenge'&&s.last){
      score.checks++
      if(s.last.cards.some(r=>!isTrue(r)))score.hits++
      challenge(forced()?'末手验牌。':'翻开看看。',via)
    }else return false
  }
  revision++
  return true
}
function tick(){
  const id=state.turn
  switch(state.phase){
    case 'flight':phase('turn');break
    case 'turn': {
      if(forced())return action(id,{type:'challenge'},revision,true)
      if(!seats[id].human&&state.last&&state.last.cards.length>1&&state.players[id].peek&&Math.random()<.42)
        return action(id,{type:'peek'},revision,true)
      const v=privateView()
      if(!id)v.seat=1
      const bot=decide(v)
      return action(id,{type:bot.action,cards:bot.cards},revision,true)
    }
    case 'call':phase('flip');break
    case 'flip':settle();break
    case 'result':return action(0,{type:'advance'},revision,true)
    default:return false
  }
  revision++
  return true
}
function delay(){
  if(state.phase==='turn')return forced()?1450:seats[state.turn].human?45000:1600
  return {flight:650,call:1050,flip:950,result:7000,end:0}[state.phase]
}
function view(seat){
  const s=state, rel=i=>(i-seat+4)%4
  const revealed=['flip','result','end'].includes(s.phase)
  const players=Array.from({length:4},(_,i)=>{
    const id=(seat+i)%4,p=s.players[id]
    return {i,avatar:id||seat,name:i?p.name:'你',hp:p.hp,peek:p.peek,human:seats[id].human,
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
return {action,tick,delay,view,snapshot:()=>({state,stats,revision})}
