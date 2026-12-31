import test from 'node:test'
import assert from 'node:assert/strict'
import {engineSource} from './engine.mjs'
const {makeDealer}=await import('data:text/javascript;base64,'+Buffer.from(engineSource()).toString('base64'))
const seats=['墨客','小七','南风','老角'].map((name,i)=>({name,human:i!==3,token:'private-seat-'+i}))
test('private views, action authority, saved host state, reveal and peek',()=>{
 let d=makeDealer(seats)
 assert.equal(d.action(2,{type:'play',cards:[1]},0),false)
 assert.equal(d.action(0,{type:'play',cards:[2,2]},0),false)
 assert.equal(d.action(0,{type:'play',cards:[0,2]},0),true)
 d.tick()
 const r=d.view(1).revision
 assert.equal(d.action(1,{type:'peek'},r),true)
 assert.equal(d.action(1,{type:'challenge'},r),false)
 d=makeDealer(seats,JSON.parse(JSON.stringify(d.snapshot())))
 assert.notEqual(d.view(1).scanned,null)
 for(let i=0;i<4;i++){
   const v=d.view(i)
   assert.equal(v.players[0].hand.some(k=>k===null),false)
   assert(v.players.slice(1).every(p=>p.hand.every(k=>k===null)))
   assert.deepEqual(v.last.cards,[null,null])
   if(i!==1)assert.equal(v.scanned,null)
   assert(!JSON.stringify(v).includes('private-seat'))
   assert(!('used'in v.players[0])&&!('history'in v))
 }
 assert(d.action(1,{type:'challenge'},d.view(1).revision))
 assert(!('loser'in d.view(0).result))
 d.tick()
 assert(d.view(3).last.cards.every(r=>Number.isInteger(r)))
 d.tick()
 assert.equal(d.view(1).checks,1)
 assert(!d.action(1,{type:'advance'},d.view(1).revision))
})
test('timed transitions finish with one winner even after the host is eliminated',()=>{
 let hostLost=false
 for(let m=0;m<120;m++){
   const d=makeDealer(seats)
   let n=0
   while(d.delay()!==0){
     assert(d.tick());assert(++n<200)
     if(!d.view(0).players[0].hp&&d.view(0).phase==='turn')hostLost=true
   }
   assert.equal(d.view(0).phase,'end')
   assert.equal(d.view(0).players.filter(p=>p.hp>0).length,1)
   assert.equal(new Set(seats.map((_,i)=>d.view(i).winner)).size,1)
 }
 assert(hostLost)
})
