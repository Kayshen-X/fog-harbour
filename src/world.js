// Positions use authored pivots. Nova recentres each GLB by its bounds.
function spin(x,y,z,a=0,b=0,c=0){
  const u=x*cos(c)-y*sin(c),v=x*sin(c)+y*cos(c),w=v*sin(b)+z*cos(b);
  return [u*cos(a)+w*sin(a),v*cos(b)-z*sin(b),w*cos(a)-u*sin(a)]
}
function mesh(g,id,x,y,z,k=1,yaw=0,pitch=0,roll=0){
  if(!g.has(id))return;
  const d=dims[id],v=spin(d[0],d[1],d[2],yaw,pitch,roll);
  g.model(id,x+k*v[0],y+k*v[1],z+k*v[2],k*d[3],yaw,pitch,roll)
}
const seats=[ [0,1.97,PI,1],[-1.94,-.43,.94,1],[0,-2.05,0,1.16],[1.94,-.43,-.94,.96] ];
const arms=['','#17615d','#20324f','#811c36'];
function fromSeat(id,x,y,z){
  const [X,Z,a,k]=seats[id];
  return [X+(x*cos(a)+z*sin(a))*k,y*k,Z+(z*cos(a)-x*sin(a))*k]
}
function modelGuest(g,p){
  const id=p.i,avatar=p.avatar||id,role=animals[avatar],t=sceneTime, [x,z,a,k]=seats[id],s=state;
  const doomed=s.phase==='result'&&s.result.loser===id;
  const drop=doomed?ease((timer-.3)/1.1):0;
  const dead=!p.hp&&(!doomed||drop>.996);
  // studded high-back seats remain at the table when a player leaves
  g.box(...fromSeat(id,0,.032,-.356),1.02*k,1.14*k,.13,'#4d2825',a);
  g.box(...fromSeat(id,0,.022,-.272),.91*k,1.05*k,.06,'#6c3031',a);
  for(const m of [-1,1]){
    g.cylinder(...fromSeat(id,.512*m,.015,-.353),.047,1.262*k,'#643627');
    for(let y of [.51,.58,.618])g.cylinder(...fromSeat(id,.512*m,y,-.353),.056,.017*k,'#c48944');
    g.sphere(...fromSeat(id,.512*m,.664,-.353),.066,'#dea757')
  }
  if(dead)return;
  const beat=sin(t*1.95+id*2.1),think=s.turn===id&&s.phase==='turn',looking=s.last&&s.last.by,off=!p.hp?drop*1.65:0;
  const move=s.flight&&s.flight.by===id?sin(clamp(s.flight.age/.7)*PI):0;
  const talks=s.speech&&s.speech.id===id&&s.speech.age<1.28;
  const nod=talks?sin(s.speech.age*11)*.048:0;
  const eye=(think?.09+.074*sin(3*t):.028*sin(t*1.55+id))-.035;
  const inspectMotion=think&&s.scanned!==null?sin(clamp(s.turnTime/1.2)*PI):0;
  const lean=think?.054+.17*inspectMotion:0;
  const yy=.76+.009*beat-off-.105*drop-.076*inspectMotion;
  mesh(g,role+'coat',...fromSeat(id,0,.012*beat-off,.031+lean),k,a,.018+.09*drop);
  let dir=looking===id||!looking?0:(looking-id)*.112;
  if(id===1)dir-=.255;if(id===3)dir+=.255;
  mesh(g,role,...fromSeat(id,.024*sin(t+id),yy,.103+lean+.048*move),k,a+dir+.07*sin(t*.8+id),eye+nod+.292*drop+.32*inspectMotion-.065*move,.035*sin(t*1.4+id)+.085*move);
  const n=p.hand.length,fan=(n-1)*.5;
  const release=s.flight&&s.flight.by===id?s.flight.age:9;
  const reach=release<.35?ease(release/.35):1-ease((release-.35)/.48);
  const pick=release<.27?sin(PI*release/.27):0;
  let handHeight=.17+.007*beat-off+.024*inspectMotion;
  for(const m of [-1,1]){
    const give=m===1?reach:0;
    const fingerX=m*(.187+Math.max(0,fan)*.061)-.131*give-.084*pick*(m===1?1:0);
    const fingerZ=.612+m*fan*.011+.41*give;
    const fingerY=handHeight+.106*give+.064*pick*(m===1?1:0)+.004*sin(2*t+m);
    const ex=m*.51,ez=.164+.189*give,ey=.139+.043*give-off;
    const wx=fingerX+.064*m,wz=fingerZ-.067,wy=fingerY;
    const dx=wx-ex,dy=wy-ey,dz=wz-ez,angle=Math.atan2(dx,dz),pitch=-Math.atan2(dy,Math.hypot(dx,dz));
    g.ellipsoid(...fromSeat(id,m*.487,.219-off,.083+.105*give),.178*k,.205*k,.187*k,arms[avatar],a,-.54,.1*m);
    g.ellipsoid(...fromSeat(id,ex,ey,ez),.143*k,.133*k,.143*k,arms[avatar],a);
    const span=Math.hypot(dx,dy,dz);
    g.ellipsoid(...fromSeat(id,ex+.456*dx,ey+.456*dy,ez+.456*dz),.123*k,.115*k,(.078+.5*span)*k,arms[avatar],a+angle,pitch);
    const cuff=(dist,radius,len,color)=>{
      let d=1-dist/span;
      g.cylinder(...fromSeat(id,ex+d*dx,ey+d*dy,ez+d*dz),radius*k,len*k,color,a+angle,PI/2+pitch)
    };
    cuff(.072,.115,.109,['','#0d3e42','#19253f','#622031'][avatar]);
    cuff(.113,.121,.014,'#eab65d');cuff(.096,.119,.006,'#91623c');
    cuff(.027,.112,.012,'#f3ba62');
    mesh(g,role+'paw',...fromSeat(id,fingerX,fingerY,fingerZ),k*.974,a-.122*m,-.12+.57*give,(m===1?PI:0)+.08*m-.22*give)
  }
  for(let j=0;j<n;j++){
    const d=j-fan,b=1.332,u=-d*.19+.032*beat;
    // Rotate within the face of the card, then tilt the whole fan.
    const yaw=Math.atan2(sin(u)*sin(b),cos(b));
    mesh(g,'card',...fromSeat(id,d*.079,.073+handHeight-.012*d*d,.551+d*.012),1.08*k,
      a+yaw,Math.asin(cos(u)*sin(b)),Math.atan2(sin(u),cos(u)*cos(b)))
  }
}
function deco(g){
  // lanterns / sealing-wax counters / stout bottle and pewter mug
  for(const [x,z,k] of [[-1.14,-1.25,1.23],[1.185,-1.213,1.1],[-1.544,.98,1.36]]){
    const p=g.project(x,.023+.157*k,z),r=p.scale*k;
    g.glow(p.x,p.y,.56*r,'#ff601235');g.glow(p.x,p.y,.281*r,'#ff922979');
    g.glow(p.x,p.y,.136*r*(1+.042*sin(12*sceneTime+x)),'#fff3a7fa')
  }
  for(const [x,z,n,col] of [[-.913,.58,4,'#a03629'],[-.787,.595,2,'#a03629'],[.866,-.825,3,'#2a5077'],[-.719,-.929,2,'#266854'],[.958,.61,5,'#b63227'],[.834,.689,2,'#234a75']]){
    for(let j=0;j<n;j++){
      g.cylinder(x,.024+j*.028,z,.058,.027,col);
      g.cylinder(x,.038+j*.028,z,.059,.006,'#ebbf75')
    }
    g.cylinder(x,.013+n*.028,z,.04,.007,col);
    for(let u=0;u<8;u++){
      let angle=u*PI/4;
      g.box(x+.051*cos(angle),.018+n*.028,z+.051*sin(angle),.015,.007,.012,'#fae2ad',-angle)
    }
  }
}
function world(g,dt,i){
  let s=state,zoom=s.phase==='flip'||s.phase==='result'||s.phase==='end'?1:0;
  const smooth=1-Math.exp(-5*dt);
  focusX=mix(focusX,clamp(i.mx/640-1,-1,1),smooth);
  focusY=mix(focusY,clamp(i.my/360-1,-1,1),smooth);
  focusZoom=mix(focusZoom,zoom,smooth);
  let t=sceneTime;
  g.gradient(0,0,1280,720,'#143340','#291617');
  if(g.has('harbour'))g.sprite('harbour',640-focusX*5,332-focusY*2,1356,762);
  g.gradient(0,0,1280,610,'#0f0c1831','#080d1a8a');
  for(let j=0;j<30;j++){
    let x=(j*375.93+13*sin(t*.47+j))%1280,y=(j*193.146+4000-10*t)%400;
    g.circle(x,y,.65+j%3*.45,j%2?'#f6d18079':'#fff4ca45')
  }
  const bob=.009*sin(t*1.27);
  g.camera(.114*focusX,1.62+bob-.036*focusY+focusZoom*.344,3.42-.392*focusZoom,0,.309-.151*focusZoom,0,46);
  g.light(-.39,.92,.69,.53,'#493139',23);
  if(g.has('table'))mesh(g,'table',0,0,0);
  else g.cylinder(0,-.082,0,2,.16,'#1e5050');
  for(let p of s.players.slice(1))modelGuest(g,p);
  deco(g);
  if(s.last){
    const a=s.last,ratio=clamp((s.flight.age-(a.by?.17:0))/.395),u=ease(ratio);
    const grasp=clamp(s.flight.age/.26);
    const [x,y,z]=fromSeat(a.by,a.by?.07:0,a.by?.24+.036*grasp:.36,a.by?.563+.457*ease(grasp):.53);
    a.cards.forEach((_,i)=>{
      const delta=i-(a.cards.length-1)/2;
      mesh(g,'card',mix(x,delta*.256,u),mix(y,.019+i*.005,u)+.25*sin(PI*ratio),mix(z,-.064+delta*.028,u),1.18,seats[a.by][2]*(1-u)-delta*.15-.14,(a.by?1.31-.82*ease(grasp):.45)*(1-u),sin(PI*u)*.47)
    });
  }
  for(let j=0;j<5;j++)mesh(g,'card',.76,.015+j*.017,.039,1.025,.35+.015*j);
  g.gradient(0,0,1280,130,'#080914ae','#08091400');
  g.gradient(0,467,1280,253,'#08091100','#080710ec');
  g.gradient(0,0,110,720,'#070b1372','#070b1300',0);
  g.gradient(1170,0,110,720,'#070b1300','#070b1372',0)
}
