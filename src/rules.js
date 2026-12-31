// 雾港夜局 · one copy of the rules for QuickJS and the Web export.
const hostPort = typeof globalThis !== "undefined" ? globalThis.harbourHost : null;
const PI=Math.PI, sin=Math.sin, cos=Math.cos, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const ease=t=>1-(1-clamp(t))**3, mix=(a,b,t)=>a+(b-a)*t;
const names=['你','铜耳','白枭','老角'], animals=['','lynx','owl','ram'];
const ranks=['船锚','弯月','帆船','罗盘'], ink=['#226471','#ad4231','#39558a','#975c1f'];
const lines=[
  [],
  ['这把就赌你不敢。','码头上都认这手。','别眨眼，看好了。','敢跟就跟。'],
  ['等风的人最有耐心。','潮水从不说谎。','这手，随你看。','顺风，正好。'],
  ['账上又多一笔。','这点数还算得清。','老买卖，老规矩。','仔细数，别漏了。']
];
const calls=['我来翻牌。','少来，给我翻开！','风向不对。翻牌。','这笔账对不上。'];
const choice=a=>a[Math.floor(Math.random()*a.length)];
let state, timer=0, sceneTime=0, panel='', notice='',noticeTime=0, focusX=0,focusY=0, focusZoom=0;
const sound=name=>{if(hostPort)hostPort.sfx(name)};
// Fixed scalars only. Offline and desktop hosts have no telemetry sink.
function metric(name,round,flag){
  if(hostPort&&hostPort.event)try{hostPort.event(name,round,flag)}catch{}
}
function note(s,t=1.65){notice=s;noticeTime=t}
function newGame(g){
  if(hostPort)hostPort.stop();
  const hp=g.param('lights',2);
  state={players:names.map((name,i)=>({name,i,hp,hand:[],peek:true,caught:0,shown:0,used:[]})),
    hp,pace:g.param('pace',14)/10,round:0,log:[],plays:0,checks:0,hits:0,bluffs:0,escaped:0};
  panel='';noticeTime=0;
  deal(0)
}
function live(){return state.players.filter(p=>p.hp>0)}
function nextSeat(id){for(let k=1;k<=4;k++){let q=(id+k)%4;if(state.players[q].hp>0)return q}}
function record(t){state.log.unshift({round:state.round,t});if(state.log.length>32)state.log.pop()}
function phase(k){state.phase=k;timer=0}
function deal(first){
  const s=state;s.round++;s.age=0;
  let deck=[];
  for(let i=0;i<18;i++)deck.push(i%3);
  deck.push(3,3);
  for(let k=19;k>0;k--){const m=Math.floor(Math.random()*(k+1));[deck[k],deck[m]]=[deck[m],deck[k]]}
  s.target=choice([0,1,2].filter(r=>r!==s.target));
  s.players.forEach(p=>{p.hand=p.hp?deck.splice(0,5).sort():[];p.used=[]});
  s.history=[];s.last=null;s.result=null;s.speech=null;s.flight=null;
  s.turn=first;s.selected=[];s.scanned=null;s.ai=null;s.turnTime=0;s.rises=[0,0,0,0,0];
  noticeTime=0;record('本轮认「'+ranks[s.target]+'」，'+names[first]+'先出。');phase('turn');sound('deal')
}
function legalCards(a,n){return Array.isArray(a)&&a.length>=1&&a.length<=3&&new Set(a).size===a.length&&a.every(x=>Number.isInteger(x)&&x>=0&&x<n)}
function isTrue(r){return r===state.target||r===3}
function forced(){return !!state.last&&!state.players[state.last.by].hand.length}
function inspect(){
  const s=state,p=s.players[s.turn];
  if(!p.peek||!s.last||forced())return;
  if(p.i===0)metric('peek_used',s.round);
  p.peek=false;s.scanned=choice(s.last.cards);s.history.push({seat:s.turn,move:'peek'});
  record(p.name+'用了窥潮，偷看了一张。');sound('peek');
}
// Deliberate whitelist. Do not send a reference to the round, deck, last.cards or other hands.
function privateView(){
  const s=state,id=s.turn,p=s.players[id];
  return {round:s.round,seat:id,rank:ranks[s.target],hand:p.hand.map(r=>ranks[r]),ownDiscards:p.used.map(r=>ranks[r]),
    table:s.players.map(q=>({name:q.name,seat:q.i,lamps:q.hp,left:q.hand.length,peekAvailable:q.peek,exposedLies:q.caught,reveals:q.shown})),
    moves:s.history.map(m=>({...m})),last:s.last?{seat:s.last.by,count:s.last.cards.length}:null,
    glimpse:s.scanned===null?null:ranks[s.scanned],allowed:s.last?['play','challenge']:['play']};
}
// Offline seats receive precisely the same information as remote seats.
function decide(v){
  let id=v.seat,good=x=>x===v.rank||x===ranks[3],yes=[],no=[];
  v.hand.forEach((r,i)=>(good(r)?yes:no).push(i));
  if(v.last){
    let q=v.table[v.last.seat],cards=v.last.count;
    let known=yes.length+v.ownDiscards.filter(good).length;
    let distrust=[0,.20,.13,.26][id]+.14*(cards-1)+.075*(known-2)+.08*(q.left<=1)+.21*((q.exposedLies+1)/(q.reveals+2)-.5);
    if(!yes.length)distrust+=.17;
    if(v.glimpse!==null)distrust=good(v.glimpse)?(cards===1?0:distrust*.32):1;
    if(Math.random()<distrust)return {action:'challenge',say:calls[id]};
  }
  const chance=[0,.64,.32,.43][id];
  let chosen=[];
  if(no.length&&(!yes.length||Math.random()<chance)){
    chosen.push(no.shift());
    if(no.length&&Math.random()<.31)chosen.push(no.shift());
    if(yes.length>1&&Math.random()<.38)chosen.push(yes.pop());
  } else {
    chosen=yes.slice(0,no.length?1+(yes.length>2?1:0):3);
  }
  return {action:'play',cards:chosen,say:choice(lines[id])}
}
function accept(move,v){
  if(!move||typeof move!=='object')return null;
  const say=typeof move.say==='string'?Array.from(move.say.replace(/[\u0000-\u001f\u007f-\u009f<>]/g,'')).slice(0,15).join(''):'';
  if(move.action==='challenge'&&v.last)return {action:'challenge',say:say||calls[v.seat]};
  if(move.action==='play'&&legalCards(move.cards,v.hand.length))return {action:'play',cards:move.cards.slice(),say:say||choice(lines[v.seat])};
  return null
}
function startBot(){
  let s=state,p=s.players[s.turn];
  if(s.last&&p.peek&&s.last.cards.length>1&&(Math.random()<.25||p.hp===1||s.round>=4))inspect();
  const v=privateView(),bot=s.ai={v,move:null,via:'local',delay:s.pace*(.86+.32*Math.random())};
  if(hostPort&&hostPort.enabled(p.i)){
    bot.via='wait';
    // A stale reply belongs only to its own turn.
    hostPort.decide(v).then(m=>{
      if(state!==s||s.ai!==bot||bot.via!=='wait')return;
      bot.move=accept(m,v);bot.via=bot.move?'api':'fallback'
    }).catch(()=>{if(s.ai===bot&&bot.via==='wait')bot.via='fallback'})
  }
}
function say(id,t,via){
  state.speech={id,t,via,age:0}
}
function play(a,line,via){
  const s=state,by=s.turn,p=s.players[by];
  if(s.phase!=='turn'||forced()||!legalCards(a,p.hand.length))return;
  if(s.last&&s.last.by===0&&s.last.cards.some(x=>!isTrue(x)))s.escaped++;
  const cards=a.map(i=>p.hand[i]);
  if(by===0){if(s.plays===0)metric('game_start');s.plays++;if(cards.some(r=>!isTrue(r)))s.bluffs++}
  p.used.push(...cards);p.hand=p.hand.filter((_,i)=>!a.includes(i));
  s.history.push({seat:by,move:'play',count:cards.length});
  s.last={by,cards};s.flight={by,age:0};s.selected=[];s.rises.fill(0);
  s.scanned=null;s.ai=null;s.turn=nextSeat(by);s.turnTime=0;
  record((via==='api'?'[AI] ':via==='fallback'?'[托管] ':'')+p.name+'报了 '+cards.length+' 张'+ranks[s.target]+'，还剩 '+p.hand.length+' 张。');
  s.speech=null;if(by)say(by,line,via);
  noticeTime=0;phase('flight');sound('swish')
}
function challenge(line,via){
  let s=state;
  if(!s.last||s.phase!=='turn')return;
  const by=s.last.by,caller=s.turn,lie=s.last.cards.some(r=>!isTrue(r)),loser=lie?by:caller;
  s.result={by,caller,lie,loser,via,forced:forced()};
  s.players[by].shown++;if(lie)s.players[by].caught++;
  if(!caller){if(!s.result.forced)metric('challenge_made',s.round,lie);s.checks++;if(lie)s.hits++}
  s.ai=null;s.selected=[];s.scanned=null;noticeTime=0;
  say(caller,line||calls[caller],via);phase('call');sound('call')
}
function settle(){
  const s=state,r=s.result,p=s.players[r.loser];
  p.hp--;
  if(over())metric('game_end',s.round,s.players[0].hp>0);
  record((r.via==='api'?'[AI] ':r.via==='fallback'?'[托管] ':'')+names[r.caller]+(r.forced?'验末手':'质疑')+'，翻出'+s.last.cards.map(k=>ranks[k]).join('、')+'。'+p.name+'灭灯'+(!p.hp?'出局':'')+'。');
  s.speech=null;
  phase('result');sound(r.loser===0?'lose':'win')
}
function over(){return !state.players[0].hp||live().length===1}
function advance(g){
  const s=state;
  if(s.phase==='result'){
    if(over()){phase('end');sound(s.players[0].hp?'win':'lose')}
    else {let id=s.result.loser;deal(s.players[id].hp?id:nextSeat(id))}
  }else if(s.phase==='end')newGame(g)
}
function update(dt){
  const s=state;timer+=dt;s.age+=dt;
  noticeTime-=dt;
  if(s.speech)s.speech.age+=dt;
  if(s.flight)s.flight.age+=dt;
  if(s.phase==='flight'&&timer>.53){phase('turn')}
  if(s.phase==='turn'){
    s.turnTime+=dt;
    if(forced()){
      if(s.turnTime>1.34)challenge('末手亮牌，见分晓。','forced');
    }else if(s.turn){
      if(!s.ai)startBot();
      const b=s.ai;
      if(b.via==='wait'&&s.turnTime>13){b.via='fallback';hostPort.stop()}
      if(s.turnTime>b.delay&&b.via!=='wait'){
        const move=b.move||decide(b.v);
        if(move.action==='challenge')challenge(move.say,b.via);
        else play(move.cards,move.say,b.via)
      }
    }
  }else if(s.phase==='call'&&timer>1.25) {phase('flip');sound('flip')}
  else if(s.phase==='flip'&&timer>.84)settle()
}
