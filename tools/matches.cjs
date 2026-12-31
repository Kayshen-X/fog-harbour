const fs=require('fs'),vm=require('node:vm'),assert=require('assert').strict;
const spec=JSON.parse(fs.readFileSync('project/plan.json','utf8')).plan.game;
const ctx=vm.createContext({assert,console});
vm.runInContext(spec.code+'\n'+`
let seed=39088;
Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
let played=0,checks=0,turns=0,minRounds=1000,maxRounds=0,wins=0,peeks=0;
for(let k=0;k<1200;k++){
  const hp=k%3+1;
  const g={param:(n,f)=>n==='lights'?hp:f};
  newGame(g);let cnt=0;
  while(state.phase!=='end'){
    const s=state;
    assert(++cnt<500);
    assert(s.round<=4*hp);
    assert(s.players.every(p=>p.hp>=0&&p.hp<=hp));
    if(s.phase==='turn'){
      turns++;
      assert(s.players[s.turn].hp>0);
      if(forced()){update(1.5);assert.equal(s.phase,'call');continue}
      if(s.last&&Math.random()<.25&&s.players[s.turn].peek){inspect();peeks++}
      if(s.turn!==0){update(3);assert.notEqual(s.phase,'turn');continue}
      const v=privateView();
      assert(!v.table.some(p=>'hand' in p||'used' in p));assert(!v.last||!('cards'in v.last));
      assert.equal(accept({action:'play',cards:[0,0]},v),null);
      assert.equal(accept({action:'play',cards:[0,1,2,3]},v),null);
      assert.equal(accept({action:'play',cards:[v.hand.length]},v),null);
      if(!s.last)assert.equal(accept({action:'challenge'},v),null);
      if(s.last&&(v.glimpse!==null?![ranks[3],v.rank].includes(v.glimpse):Math.random()<.45))challenge();
      else {
        const hand=s.players[0].hand;
        let order=hand.map((r,i)=>i);
        if(Math.random()<.58)order.sort((a,b)=>Number(isTrue(hand[a]))-Number(isTrue(hand[b])));
        play(order.slice(0,1+Math.floor(Math.random()*3)));played++
      }
    }
    if(s.phase==='flight'){assert(s.last.cards.length>=1&&s.last.cards.length<=3);update(.6)}
    if(s.phase==='call'){
      const r=s.result,prev=s.players.map(p=>p.hp);
      const fake=s.last.cards.some(k=>k!==3&&k!==s.target);
      assert.equal(r.loser,fake?r.by:r.caller);update(1.3);update(1);
      assert.equal(s.phase,'result');assert.equal(s.players[r.loser].hp,prev[r.loser]-1);checks++
    }
    if(s.phase==='result')advance(g)
  }
  minRounds=Math.min(minRounds,state.round);maxRounds=Math.max(maxRounds,state.round);
  if(state.players[0].hp>0){wins++;assert.equal(live().length,1)}
}
console.log(JSON.stringify({matches:1200,turns,checks,played,peeks,minRounds,maxRounds,wins},null,2))
`,ctx)
