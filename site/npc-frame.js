// Loaded only by the sandboxed host settings document. It has no room
// transport or analytics script. Talk to its opener on a private port.
(() => {
  const bots=window.fogNPCs
  if(!bots||parent===window)return
  function bind(e){
    if(e.source!==parent||e.origin!==new URL(location.href).origin||e.data!=='fog-npc-v1'||!e.ports[0])return
    removeEventListener('message',bind)
    const channel=e.ports[0]
    channel.onmessage=async ev=>{
      const {cmd,seat,view,id}=ev.data
      if(cmd==='edit'&&[1,2,3].includes(seat)){
        bots.edit(seat,applied=>channel.postMessage({id,applied,enabled:bots.enabled(seat)}))
      }else if(cmd==='clear')bots.clear(seat)
      else if(cmd==='cancel')bots.cancelEdit()
      else if(cmd==='stop')bots.stop()
      else if(cmd==='decide'&&bots.enabled(view?.seat)){
        try{
          const m=await bots.decide(view)
          // Never pass through any provider metadata, exception or extra field.
          const reply={action:m.action,cards:m.action==='play'?m.cards:[],
            say:typeof m.say==='string'?Array.from(m.say).slice(0,15).join(''):''}
          channel.postMessage({id,reply})
        }catch{channel.postMessage({id,reply:null})}
      }
    }
    channel.postMessage({ready:true})
  }
  addEventListener('message',bind)
})()
