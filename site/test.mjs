import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {eventData} from './events.mjs'
test('only bounded counts and booleans can be submitted',()=>{
  assert.equal(eventData('api_key','token'),null)
  assert.equal(eventData('peek_used','token'),null)
  assert.equal(eventData('game_end',1,'private'),null)
  assert.equal(eventData('game_end',13,true),null)
  assert.deepEqual(eventData('game_start',{hand:[1]}),{})
  assert.deepEqual(eventData('challenge_made',3,false),{round_number:3,success:0})
  assert.deepEqual(eventData('game_end',4,true),{rounds_played:4,result:'win'})
})
test('an actual match sends a single start and terminal result, independent of replay',()=>{
  const events=[]
  const ctx=vm.createContext({harbourHost:{event:(...event)=>events.push(event),enabled:()=>false,stop(){},sfx(){}},assert})
  const code=JSON.parse(readFileSync('project/plan.json')).plan.game.code
  vm.runInContext(code+`
    const table={param:(_,f)=>f}
    newGame(table)
    for(let tick=0;tick<350&&state.phase!=='end';tick++){
      if(state.phase==='result'){advance(table);continue}
      if(humanTurn()){if(!state.last)play([0]);else {inspect();challenge()}}
      update(3)
    }
    assert.equal(state.phase,'end')
    advance(table);play([0])
  `,ctx)
  assert.deepEqual(events.filter(e=>['game_start','game_end'].includes(e[0])).map(e=>e[0]),['game_start','game_end','game_start'])
  for(const e of events)assert.notEqual(eventData(...e),null)
})
test('Web export, QuickJS project and authoring source agree',()=>{
  const read=f=>readFileSync(f,'utf8')
  const source=['dims','rules','world','hud'].map(n=>read('src/'+n+'.js')).join('\n')
  const project=JSON.parse(read('project/plan.json'))
  assert.equal(project.plan.game.code,source)
  assert.ok(read('game/game.js').includes(source))
  assert.equal(project.source,read('project/game.md'))
  for(const f of ['port.js','protocol.js'])assert.equal(read('bridge/'+f),read('game/'+f))
  for(const name of Object.values(project.art))assert.ok(readFileSync('project/'+name).length)
  assert.ok(!read('game/index.html').includes('analytics.js'))
})
