const fs=require('fs'),vm=require('vm');
const game=JSON.parse(fs.readFileSync('project/plan.json')).plan.game;
vm.runInNewContext(game.code+'\n'+`
let seed=1354;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
for(let strategy of ['safe','mixed','bold']){
 let total=0,storms=0,count=0;
 for(let k=0;k<500;k++){
   newGame({param:(id,n)=>n});
   while(state.phase!=='end'){
     let s=state;
     if(s.turn===0&&s.phase==='turn'&&!forced()){
       count++;
       if(s.last&&s.players[0].peek&&(s.round>2||s.last.cards.length>=2))inspect();
       const v=privateView(),yes=[],no=[];
       for(let [j,r] of v.hand.entries())(r===v.rank||r==='罗盘'?yes:no).push(j);
       const lie=v.glimpse&&v.glimpse!==v.rank&&v.glimpse!=='罗盘';
       if(v.last&&(v.glimpse?lie:(!yes.length||v.last.count>=3||v.last.count===2&&strategy==='bold'))) challenge();
       else if(!no.length)play(yes.slice(0,3));
       else if(yes.length===0)play(no.slice(0,1));
       else if(strategy==='mixed'&&Math.random()<.5||strategy==='bold')play(no.slice(0,1));
       else play(yes.slice(0,1))
     }else if(s.phase==='result')advance();else update(3)
   }
   total+=state.round;storms+=state.players[0].hp>0
 }
 console.log(strategy,'wins',storms/500,'rounds',total/500,'player decisions',count/500)
}
`,{console})
