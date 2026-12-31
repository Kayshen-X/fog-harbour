const cream='#fff0cc',gold='#eab766',muted='#c6b898',aqua='#84e8c8',blood='#ff926e',night='#100f19',black='#080b13ec';
function txt(g,v,x,y,n=18,c=cream,a='center',w=600){g.text(v,x,y,n,c,a,w)}
function diamond(g,x,y,r,c){g.poly([x,y-r,x+r,y,x,y+r,x-r,y],c)}
function hit(i,x,y,w,h){return Math.abs(i.mx-x)<=w/2&&Math.abs(i.my-y)<=h/2}
function icon(g,k,x,y,r,c,b,turn=0){
  const pt=(u,v)=>[x+r*(u*cos(turn)-v*sin(turn)),y+r*(u*sin(turn)+v*cos(turn))];
  function ln(a,b,u,v,h=.08,C=c){g.line(...pt(a,b),...pt(u,v),C,r*h)}
  function poly(pts,C=c){let a=[];for(let j=0;j<pts.length;j+=2)a.push(...pt(pts[j],pts[j+1]));g.poly(a,C)}
  function dot(a,b,s,C=c){g.circle(...pt(a,b),r*s,C)}
  function arc(a,b,d,p,q,h=.07,C=c){g.arc(...pt(a,b),r*d,p+turn,q+turn,C,r*h)}
  if(k===0){
    arc(0,-.68,.177,0,2*PI,.115);ln(0,-.55,0,.65,.14);ln(-.441,-.304,.441,-.304,.12);
    for(let m of [-1,1]){
      dot(.42*m,-.304,.081);arc(0,-.04,.694,m===-1?PI/2:.279,m===-1?PI-.279:PI/2,.149);
      poly([.816*m,-.046,.427*m,.202,.825*m,.345]);
    }
    poly([-.229,.565,0,.878,.229,.565])
  }else if(k===1){
    dot(-.076,.0,.81);dot(.271,-.208,.69,b);
    for(const [u,v,d] of [[.36,-.21,.23],[.727,.16,.088],[.048,-.533,.075]]){
      poly([u,v-d*1.4,u+.32*d,v,u,v+d*1.4,u-.32*d,v]);
      poly([u-d,v,u,v-.4*d,u+d,v,u,v+.4*d])
    }
  }else if(k===2){
    ln(-.09,-.9,-.09,.442,.07);poly([-.169,-.724,-.169,.17,-.766,.17]);
    poly([.006,-.577,.68,.173,.006,.173]);poly([-.069,-.911,.424,-.777,-.069,-.69]);
    poly([-.891,.262,.844,.262,.546,.563,-.63,.563]);
    for(let a=-1;a<=1;a++)arc(a*.465,.392,.33,.239*PI,.761*PI,.079);
  }else {
    arc(0,0,.7,0,2*PI,.052);arc(0,0,.575,0,2*PI,.027);
    for(let j=0;j<8;j++){
      let m=j*PI/4,l=j%2?.615:.985;poly([l*cos(m),l*sin(m),.243*cos(m-.511),.243*sin(m-.511),0,0,.243*cos(m+.511),.243*sin(m+.511)]);
    }
    dot(0,0,.186,b);dot(0,0,.112)
  }
}
function lamps(g,x,y,n,h,scale=1){
  for(let j=0;j<h;j++){
    let u=x+(j-(h-1)/2)*18*scale,k=scale,lit=j<n;
    if(lit)g.glow(u,y,15*k,'#f98f324d');
    g.poly([u-5*k,y-4*k,u+5*k,y-4*k,u+4*k,y+5*k,u-4*k,y+5*k],lit?'#ffb341':'#51454a');
    g.line(u-6*k,y-6*k,u+6*k,y-6*k,lit?gold:'#71605a',2*k);
    diamond(g,u,y-7*k,2.6*k,lit?gold:'#77625b');
    g.line(u-4*k,y+7*k,u+4*k,y+7*k,lit?gold:'#665453',1.5*k);
    if(lit)diamond(g,u,y+1,3.3*k,'#fffadd')
  }
}
function arrayLayout(j,n){
  let m=j-(n-1)*.5;
  return [640+m*106,609+m*m*3.52,m*.063]
}
function paper(g,k,x,y,a,scale,selected,key,flip=1){
  let r=scale,bg=selected?'#fff3ce':'#f4e5bf',c=ink[k],border=selected?'#ffda73':'#b88d55',w=54*r*flip,h=79*r;
  function pt(u,v){u*=flip;return [x+r*(u*cos(a)-v*sin(a)),y+r*(v*cos(a)+u*sin(a))]}
  function cut(w,h,d,dy,color){
    const p=[];for(const [u,v] of [[-w+d,-h],[w-d,-h],[w,-h+d],[w,h-d],[w-d,h],[-w+d,h],[-w,h-d],[-w,-h+d]])p.push(...pt(u,v+dy));g.poly(p,color)
  }
  if(hostPort||g.has("face0")){
    if(selected)g.glow(x,y,134*r,'#ffcc4faa');
    cut(54,82,7,5,'#05090dcb');cut(52,81,5,2,'#965b2d');
    if(selected)cut(54,83,5,0,'#ffea8a');
    g.sprite('face'+k,x,y,Math.max(.1,102*r*flip),161*r,a);
    if(flip>.81){
      if(key)txt(g,key,...pt(-34,-69),14.5*r,'#44200f','center',790);
      txt(g,['船 锚','弯 月','帆 船','罗 盘'][k],...pt(0,k>1?66.5:64.5),16.5*r,['#0e4647','#8e2718','#182e55','#774419'][k],'center',890)
    }
    if(selected){
      let u=y-83*r;
      g.circle(x,u,13*r,'#512607');g.circle(x,u,11*r,'#ffcd64');g.line(x-5,u,x-1,u+4,'#342320',2.7);g.line(x-1,u+4,x+6,u-4,'#342320',2.7)
    }
    return
  }
  if(selected)g.glow(x,y,133*r,'#fdaf3d6e');
  cut(56,80,8,6,'#070813ba');cut(54,79,6,3,'#996337');
  cut(54,79,6,0,border);cut(51.5,76.5,5,0,bg);
  if(flip<.75)return;
  cut(47.5,72,4,0,c);cut(46,70.5,3.5,0,bg);
  for(const m of [-1,1]){
    for(const j of [-1,1]){
      const p=pt(m*40,j*65);diamond(g,...p,2.9*r,c);
      g.line(...pt(m*44,j*58),...pt(m*33,j*69),c,1.3*r)
    }
    g.line(...pt(m*7,42),...pt(m*29,42),'#bb9157',1.2*r);
  }
  diamond(g,...pt(0,42),2.9*r,c);
  const q=pt(0,-6);
  g.ring(...q,34*r,'#c29964',.95*r);
  for(let j=0;j<24;j++){
    let b=PI*j/12;
    g.line(...pt(cos(b)*35,sin(b)*35-6),...pt(cos(b)*(j%3?36.5:39),sin(b)*(j%3?36.5:39)-6),c,1.05*r)
  }
  icon(g,k,...q,30*r,c,bg,a);
  icon(g,k,...pt(33,-54),8.2*r,c,bg,a);
  if(key)txt(g,key,...pt(-32,-55),16*r,c,'center',800);
  txt(g,['船 锚','弯 月','帆 船','罗 盘'][k],...pt(0,55),16*r,c,'center',800);
  if(selected){g.circle(x,y-h-4*r,13*r,'#fac865');g.ring(x,y-h-4*r,12*r,'#633d23',1.3);g.line(x-5,y-h-4*r,x-1,y-h,'#342320',2.7);g.line(x-1,y-h,x+6,y-h-8,'#342320',2.7)}
}
function brass(g,x,y,w,h,theme,hot=false,disabled=false){
  if(hot)g.glow(x,y,w*.58,'#ffc95147');
  if(hostPort||g.has('trim0')){
    g.sprite('trim'+theme,x,y+(hot?-1.5:0),w+(hot?4:0),h+(hot?2:0));
    if(disabled){
      const u=w*.445,v=h*.365;
      g.poly([x-u-3,y,x-u+7,y-v,x+u-7,y-v,x+u+3,y,x+u-7,y+v,x-u+7,y+v],'#060d16a0')
    }
  }else{
    function plaque(w,h,c){
      const l=x-w*.5,r=x+w*.5,t=y-h*.5,b=y+h*.5,k=h*.34;
      g.poly([l,y,l+k,t,r-k,t,r,y,r-k,b,l+k,b],c)
    }
    plaque(w,h,'#542c14');plaque(w-3,h-3,hot?'#fff1ab':'#d4a55a');
    plaque(w-8,h-7,disabled?'#263135':['#f1b74f','#922e29','#1e706b','#17252b','#201a2a','#f0deb8'][theme]);
    for(let m of [-1,1])diamond(g,x+m*(w/2-h*.36),y,h*.099,theme===0?'#77400f':'#f9d181')
  }
}
function button(g,i,x,y,w,h,label,key,typ,on=true,n=19){
  let hover=on&&hit(i,x,y,w,h);
  const theme=on?(typ===1?0:typ===2?1:2):typ===2?4:3;
  brass(g,x,y,w,h,theme,hover,!on);
  const color=!on?'#cbbda7':typ===1?'#351907':'#fff3d2';
  txt(g,label,x-(key?12:0),y+(hover?-1:0),n,color,'center',830);
  if(key){
    let cx=x+w*.267;
    const keyColor=!on?'#ac9f8e':typ===1?'#68320e':'#ffdb8f';
    g.line(cx-18,y-7,cx-18,y+7,keyColor+'80',1);
    txt(g,key,cx+(key.length>1?5:0),y+(hover?-1:0),key.length>1?13:14,keyColor,'center',650)
  }
  return hover&&i.click
}
function tile(g,x,y,w,h,c=black,edge='#a97e4cb0'){
  g.rect(x-w/2,y-h/2+3,w,h,'#0808117a',9);g.rect(x-w/2,y-h/2,w,h,c,9);
  g.strokeRect(x-w/2,y-h/2,w,h,edge,9,1.25)
}
function mast(g,i,x,w,label,key,id){
  const y=41,hover=hit(i,x,y,w,44),tint=hover?'#fff5cf':'#eac584',u=x-w*.5+21;
  if(hover)g.glow(x,y,w*.57,'#ffc96947');
  if(id===0){
    g.poly([u-9,37,u-5,37,u+1,31,u+1,51,u-5,45,u-9,45],tint);
    if(hostPort.muted()){g.line(u+4,37,u+12,45,gold,2);g.line(u+4,45,u+12,37,gold,2)}
    else for(let r of [7,11])g.arc(u,41,r,-.79,.79,tint,1.8)
  }else if(id===1){
    g.ring(u,y,8,tint,1.7);g.ring(u,y,3.1,tint,1.6);
    for(let j=0;j<8;j++)g.line(u+8*cos(j*PI/4),y+8*sin(j*PI/4),u+11*cos(j*PI/4),y+11*sin(j*PI/4),tint,2.7)
  }else if(id===2){
    g.strokeRect(u-9,y-9,17,18,tint,2,1.4);g.line(u-5,y-8,u-5,y+8,tint,1.3);
    for(let a of [-4,0,4])g.line(u-2,y+a,u+5,y+a,tint,1.1)
  }else{
    g.ring(u,y,10,tint,1.4);txt(g,'?',u,y,16,tint,'center',770)
  }
  if(label)txt(g,label,x+(id===1?14:9),y,16,hover?'#fff6d3':cream,'center',670);
  return (hover&&i.click)||i.hit[key]
}
function top(g,i){
  let s=state,k=s.target;
  g.glow(98,51,187,'#050c16ce');
  g.circle(64,58,40,'#080f16e8');g.ring(64,58,37,'#e9b970',2);g.ring(64,58,32,'#c28a46a6',1);
  for(let j=0;j<24;j++){
    const a=j*PI/12;
    if(j%6===0)diamond(g,64+37*cos(a),58+37*sin(a),4.6,'#ffde94');
    else g.line(64+34*cos(a),58+34*sin(a),64+36*cos(a),58+36*sin(a),'#cda35b',1.3)
  }
  icon(g,k,64,58,24,'#ffda87','#0a1219');
  txt(g,'第 '+String(s.round).padStart(2,'0')+' 轮',120,32,15,gold,'left',640);
  g.line(187,32,246,32,'#c3a16c88',1);diamond(g,247,32,2.8,gold);
  txt(g,'本轮认'+ranks[k],118,65,27,cream,'left',850);
  if(s.round===1&&!s.last)txt(g,'罗盘可以代替任意牌',119,96,14,'#e0c9a3','left',500);
  const left=hostPort?867:1048;

  brass(g,(left+1263)/2,41,1263-left,49,3);
  if(hostPort){
    if(mast(g,i,921,44,'','m',0))hostPort.toggle();
    if(mast(g,i,1001,112,hostPort.onlineDemo?'牌桌设置':s.online?'房间设置':hostPort.count()?'AI · '+hostPort.count()+' 席':'AI 接入','j',1)){
      if(s.online&&!hostPort.onlineDemo)friends.open();else hostPort.settings()
    }
    for(let x of [946,1055])g.line(x,33,x,49,'#dfae6180',1)
  }
  const dx=hostPort?0:6;
  if(mast(g,i,1100+dx,88,'牌谱','l',2))panel='log';
  g.line(1146+dx,33,1146+dx,49,'#dfae6180',1);
  if(mast(g,i,1191+dx,88,'规则','h',3))panel='help'
}
function seatsHUD(g){
  let s=state;
  for(let p of s.players.slice(1)){
    const id=p.i,cur=s.turn===id&&s.phase==='turn',q=g.project(...fromSeat(id,0,-.006,.683));
    const x=q.x+(id===1?23:id===3?-23:0),y=q.y+(id===2?14:20);
    const wide=Array.from(p.name).length>2, extra=wide?34:p.ai?21:0,w=156+s.hp*17+extra;
    if(!p.hp){brass(g,x,y,142,34,4);txt(g,p.name+'  ·  离桌',x,y,15,muted);continue}
    brass(g,x,y,w,39,cur?2:3,cur);
    txt(g,p.name,x-w/2+(wide?64:48),y,wide?15:17,cur?'#ffe3a3':cream,'center',830);
    if(p.ai)txt(g,'AI',x-w/2+79,y,12,aqua,'center',770);
    lamps(g,x+3+extra/2,y,p.hp,s.hp,.94);
    const qx=x+w*.5-54;
    g.line(qx-11,y-7,qx-11,y+7,'#c2a97789',1);
    g.strokeRect(qx,y-5,9,12,'#d2b47a',1.2,1.3);
    g.line(qx+3,y-8,qx+12,y-8,'#ebd19e',1);g.line(qx+12,y-8,qx+12,y+3,'#ebd19e',1);
    txt(g,p.hand.length,qx+23,y,16,cream);
    if(cur)diamond(g,x,y+20,4.2,'#ffcf68')
  }
}
function speak(g){
  let s=state,v=s.speech;
  if(!v||v.age>4.6||s.phase==='flip')return;
  if(!v.id)return;
  let x=[640,371,640,1050][v.id],y=[0,93,45,105][v.id];
  const tag=v.via==='api'?'AI  ':v.via==='fallback'?'托管  ':'';
  const w=Math.max(110,Math.min(318,(v.t.length+tag.length)*16+29));
  if(v.id===2){x=634;y=252}
  const h=v.id===2?-1:1;g.poly([x-8,y+h*17,x+8,y+h*17,x+(v.id===3?18:-16),y+h*28],'#edd8a5');
  brass(g,x,y,w+62,41,5);
  txt(g,tag+v.t,x,y,16,'#3a211c','center',700)
}
// The network host publishes a different, rotated view for each seat.
// Rendering clocks stay local. No peer may drive the dealer by advancing dt.
const friends=typeof globalThis!=='undefined'?globalThis.fogFriends:null;
const originalNames=names.slice();
let onlineKey='',soloSave=null,finishedGame='';
function syncView(dt){
  const snap=friends&&friends.current;
  if(!snap){
    if(soloSave){
      state=soloSave.state;timer=soloSave.timer;soloSave=null;onlineKey='';panel='';
      names.splice(0,4,...originalNames);noticeTime=0
    }
    return false
  }
  const v=snap.view,key=snap.game+'-'+v.revision;
  if(!soloSave){soloSave={state,timer};panel='';noticeTime=0}
  if(onlineKey!==key){
    const prev=state,same=onlineKey.startsWith(snap.game+'-'),repeat=same&&v.round===prev.round;
    const keep=repeat&&v.phase==='turn'&&prev.phase==='turn'&&v.turn===prev.turn;
    onlineKey=key;timer=0;
    state={...v,age:repeat?prev.age:.6,turnTime:0,selected:keep?prev.selected:[],
      rises:keep?prev.rises:[0,0,0,0,0],ai:null,
      flight:v.last?{by:v.last.by,age:v.phase==='flight'?0:1}:null};
    names.splice(0,4,...v.players.map(p=>p.name));
    if(!repeat)sound('deal');
    if(v.phase==='flight')sound('swish');
    if(v.phase==='call')sound('call');
    if(v.phase==='flip')sound('flip');
    if(v.phase==='result')sound(v.result.loser===0?'lose':'win');
    if(v.phase==='end'&&finishedGame!==snap.game){
      finishedGame=snap.game;panel='';metric('game_end',v.round,v.players[0].hp>0)
    }
    if(same&&prev.plays===0&&v.plays>0)metric('game_start');
    if(same&&v.scanned!==null&&prev.scanned===null){sound('peek');metric('peek_used',v.round)}
    if(same&&v.phase==='flip'&&!v.result.forced&&v.result.caller===0)metric('challenge_made',v.round,v.result.lie)
  }
  // A host can reconfigure an idle seat without changing the turn counter.
  state.players.forEach((p,i)=>{p.ai=v.players[i].ai});
  state.thinking=v.thinking;
  timer+=dt;noticeTime-=dt;state.age+=dt;state.turnTime+=dt;
  if(state.flight)state.flight.age+=dt;
  if(state.speech)state.speech.age+=dt;
  return true
}
function humanTurn(){return state.turn===0&&state.phase==='turn'&&!forced()&&(!state.online||(friends.table.ready&&!friends.table.pending))}
function doMove(type,ids){
  if(state.online){friends.send(type,ids);return}
  if(type==='peek')inspect();else if(type==='challenge')challenge();else play(ids)
}
function choose(j){
  if(!humanTurn())return;
  const s=state,p=s.players[0],a=s.selected,k=a.indexOf(j);
  if(j>=p.hand.length)return;
  if(k>=0)a.splice(k,1);
  else if(a.length<3)a.push(j);
  else {note('一次最多扣三张');return}
  noticeTime=0;sound('tap')
}
function hand(g,i,dt){
  const s=state,p=s.players[0],n=p.hand.length,ready=humanTurn();
  let hover=-1;
  for(let j=0;j<n;j++){
    let [x,y,a]=arrayLayout(j,n);
    let vv=spin(i.mx-x,i.my-y,0,0,0,-a);
    if(ready&&Math.abs(vv[0])<=54&&vv[1]>-78-s.rises[j]&&vv[1]<78)hover=j
  }
  for(let j=0;j<n;j++){
    if((i.click&&hover===j)||i.hit[String(j+1)])choose(j);
    const sel=s.selected.includes(j);
    s.rises[j]=mix(s.rises[j],sel?29:hover===j?12:0,1-Math.exp(-23*dt));
    let [x,y,a]=arrayLayout(j,n),k=p.hand[j],dy=s.round===1?0:1-ease((s.age-.042*j)/.4);
    paper(g,k,x+dy*99,y-s.rises[j]+dy*195,a+.07*dy,1,sel,j+1)
  }
  let sel=s.selected.length;
  g.glow(70,662,193,'#030a12df');
  txt(g,'我的船灯',55,568,18,cream,'left',790);lamps(g,178,568,p.hp,s.hp,1.42);
  const canPeek=ready&&!!s.last&&p.peek;
  if(button(g,i,137,628,215,57,p.peek?'窥 潮  ·  1':s.scanned!==null?'窥见'+ranks[s.scanned]:'窥潮已用','E',0,canPeek,17)||i.hit.e&&canPeek)doMove('peek');
  txt(g,s.scanned!==null?'刚才偷看的是「'+ranks[s.scanned]+'」':p.peek?'每局可偷看一张暗牌':'本局已使用窥潮',137,676,14,s.scanned!==null?aqua:muted);
  const playOk=ready&&sel>0,callOk=ready&&!!s.last;
  let tryPlay=button(g,i,1138,579,226,62,sel?'扣 '+sel+' 张':'出 牌','空格',1,playOk,22)||i.hit.space&&playOk;
  let tryCall=button(g,i,1138,647,226,60,'质 疑','Q',2,callOk,20)||i.hit.q&&callOk;
  if(tryPlay)doMove('play',s.selected);else if(tryCall)doMove('challenge')
}
function banner(g){
  const s=state,cnt=s.selected.length;
  let str,accent=cream;
  if(noticeTime>0){str=notice;accent=blood}
  else if(s.phase==='call'){str=names[s.result.caller]+(s.result.forced?' 验末手':' 提出质疑')+'　·　翻牌';accent=gold}
  else if(s.phase==='flight')str=names[s.last.by]+' 扣下了 '+s.last.cards.length+' 张牌';
  else if(forced()){str=names[s.last.by]+' 手牌出尽　·　自动验牌';accent=gold}
  else if(s.online&&!s.players[0].hp){str='观战中　·　'+names[s.turn]+'行动'}
  else if(s.online&&s.thinking){str=names[s.turn]+' · AI 思考中　'+friends.remaining()+' 秒';accent=aqua}
  else if(s.online&&s.turn&&s.players[s.turn].human){str=names[s.turn]+' 正在考虑　'+friends.remaining()+' 秒'}
  else if(s.turn){
    if(s.scanned!==null&&s.turnTime<1.14)str=names[s.turn]+' 正在窥潮';
    else str=s.ai&&s.ai.via==='wait'?names[s.turn]+' · AI 思考中 '+Math.floor(s.turnTime)+'s':names[s.turn]+' 正在考虑'+'.'.repeat(1+Math.floor(s.turnTime*3)%3);
  }else if(cnt){
    const lie=s.selected.some(k=>!isTrue(s.players[0].hand[k]));
    str='报 '+cnt+' 张'+ranks[s.target]+'　·　'+(lie?'这手有诈':'全是真牌');accent=lie?blood:aqua
  }else if(s.last)str='轮到你了　·　跟牌或质疑';
  else str='你先出　·　任选 1–3 张暗扣';
  if(s.online&&humanTurn())str+='　'+friends.remaining()+'s';
  if(s.online&&friends.table.pending)str='正在同步…';
  const y=cnt?465:482,w=Array.from(str).length*17+42;
  g.glow(640,y,175,'#06121a70');
  g.line(640-w/2-19,y,640-w/2-4,y,'#e6c58880',1);g.line(640+w/2+4,y,640+w/2+19,y,'#e6c58880',1);
  diamond(g,640-w/2,y,3.6,gold);diamond(g,640+w/2,y,3.6,gold);
  txt(g,str,640,y+2,18,'#071317');txt(g,str,640,y,18,accent,'center',650);
  if(s.last&&s.phase!=='flight'){
    const str=names[s.last.by]+' 报 '+s.last.cards.length+' 张'+ranks[s.target];
    brass(g,640,386,Array.from(str).length>10?218:188,31,4);txt(g,str,640,386,15.8,gold)
  }
}
function overlay(g,i){
  const log=panel==='log';
  g.rect(0,0,1280,720,'#040710b9');
  tile(g,640,360,640,562,'#101a21fa','#ebb863');
  g.strokeRect(329,88,622,544,'#976d3f99',6,1);
  if(hostPort||g.has('badge'))g.sprite('badge',520,135,57,57);
  txt(g,log?'今 夜 牌 谱':'雾 港 夜 局',(hostPort||g.has('badge'))?675:640,137,35,gold,'center',800);
  if(log){
    txt(g,'最近的十条公开记录',640,179,16,muted);
    for(let j=0;j<Math.min(10,state.log.length);j++){
      let q=state.log[j];txt(g,'第'+q.round+'轮',374,224+32*j,15,gold,'left');
      txt(g,q.t,449,224+32*j,16,j===0?cream:muted,'left')
    }
  }else{
    txt(g,'留下最后一盏船灯，就能赢走今晚的赌注。',640,180,17,cream);
    for(let j=0;j<4;j++){
      let x=431+j*139;
      icon(g,j,x,238,29,gold,'#101a21');
      txt(g,ranks[j]+(j===3?' · 百搭':' × 6'),x,281,16,j===3?aqua:cream)
    }
    const entries=[
      ['发牌','每轮每人五张，认一种牌。两张罗盘都可以当它用。'],
      ['暗扣','出 1–3 张，统一报本轮牌名。混入别的牌就是诈唬。'],
      ['质疑','只翻上家刚扣的牌。有假，上家灭一灯。全真，你灭一灯。'],
      ['窥潮','每局一次，随机偷看上家刚扣的一张。别人看不到结果。'],
      ['末手','打空手牌会被下家自动验牌。每次验牌后都重新发牌。'],
      ['离桌','灯灭光就出局。输家先出，若已离桌则顺延给下家。']
    ];
    entries.forEach(([a,b],j)=>{let y=332+j*36;txt(g,a,367,y,16,gold,'left',700);txt(g,b,426,y,15.8,cream,'left',500)})
  }
  if(button(g,i,640,579,202,48,'回到牌桌','',1)||i.hit.space||i.hit.h||i.hit.l||i.click&&!hit(i,640,360,640,562)){
    panel='';sound('tap')
  }
}
function result(g,i){
  const s=state,r=s.result,show=s.phase==='result',n=s.last.cards.length,person=names[r.loser],out=!s.players[r.loser].hp;
  g.rect(0,0,1280,720,'#08081486');
  tile(g,640,384,568,444,'#111922f4','#daa758');g.strokeRect(365,171,550,426,'#a4754288',7,1);
  txt(g,names[r.caller]+(r.forced?' 验末手':' 质疑')+'　·　'+names[r.by]+' 报 '+n+' 张'+ranks[s.target],640,208,19,gold);
  s.last.cards.forEach((k,j)=>{
    let x=640+(j-(n-1)/2)*139;
    let f=show?1:clamp((timer-.125*j)/.48);
    if(f<.5){let w=(1-2*f)*104;tile(g,x,325,w+1,158,'#223543',gold);if(w>59)icon(g,3,x,325,w*.27,gold,'#223543')}
    else paper(g,k,x,325,0,1,false,0,(f-.5)*2);
    if(show)txt(g,k===3?'百搭':isTrue(k)?'真牌':'假牌',x,426,16,isTrue(k)?aqua:blood)
  });
  if(!show)return;
  txt(g,r.lie?'谎言被识破':'全部属实',640,468,30,r.lie?blood:aqua,'center',800);
  txt(g,person+'熄灭一盏灯'+(out?'，离开牌桌。':'，还剩 '+s.players[r.loser].hp+' 盏。'),640,506,17,cream);
  if(s.online){
    const last=live().length===1,owner=friends.table.owner;
    if(owner){
      if(button(g,i,640,557,221,45,(last?'查看结局':'下一轮')+' · '+friends.remaining(),'空格',1,true,17)||i.hit.space)friends.send('advance')
    }else txt(g,friends.remaining()+' 秒后'+(last?'查看结局':'自动进入下一轮'),640,555,17,gold)
  }else if(button(g,i,640,557,198,45,over()?'查看结局':'下一轮','空格',1)||i.hit.space)advance(g)
}
function finishPanel(g,i){
  let s=state,won=s.players[0].hp>0;
  g.rect(0,0,1280,720,'#080915a3');tile(g,640,365,545,413,'#111923f7',gold);
  if(hostPort||g.has('badge'))g.sprite('badge',640,220,102,102);else icon(g,3,640,224,38,gold,'#111923');
  txt(g,won?'灯火长明':'船灯已熄',640,295,39,won?gold:cream,'center',800);
  txt(g,s.online?'好友局　·　'+(won?'你':s.winner)+' 赢下本局':won?'雾散了，只有你还坐在牌桌前。':'第 '+s.round+' 轮，你离开了雾港的牌桌。',640,349,18,muted);
  ['参加轮数','识破谎言','诈唬过关'].forEach((a,j)=>{
    let x=490+j*150;txt(g,[s.round,s.hits+' / '+s.checks,s.escaped+' / '+s.bluffs][j],x,410,26,cream);txt(g,a,x,444,15,gold)
  });
  if(friends&&button(g,i,531,510,184,51,'分享战绩','',0)){
    friends.showScore({online:!!s.online,won,round:s.round,hits:s.hits,checks:s.checks,escaped:s.escaped,bluffs:s.bluffs})
  }
  if(button(g,i,friends?740:640,510,196,51,s.online?'返回房间':'再来一局','空格',1)||i.hit.space){
    if(s.online)friends.lobby();else advance(g)
  }
}
function frame(dt,i,g){
  if(!state)newGame(g);
  if(hostPort&&hostPort.busy()){dt=0}
  sceneTime+=dt;
  if(!syncView(dt)&&!panel)update(dt);
  world(g,dt,i);
  if(panel){overlay(g,i);return}
  const s=state;
  if(friends&&(button(g,i,343,42,145,47,s.online?'房间 · '+(friends.table.owner?'房主':'好友'):'好友房','',0,true,17)||i.hit.f)){
    friends.open()
  }
  if(s.phase==='end'){finishPanel(g,i);return}
  if(s.phase==='result'||s.phase==='flip'){result(g,i);return}
  top(g,i);seatsHUD(g);speak(g);banner(g);if(!panel)hand(g,i,dt)
}
