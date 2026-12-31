(() => {
  // The page only learns whether an individual slot is enabled. The editor
  // and the HTTPS request both live in an opaque-origin child document.
  const popup=document.createElement('dialog')
  popup.id='npc-window'
  popup.setAttribute('aria-label','好友房 · 配置牌手')
  document.body.append(popup)
  const flags=new Set(), pending=new Map()
  let session, seq=0, opened, watchdog
  function error(){
    const msg=document.getElementById('room-message')
    msg.textContent='配置页未加载成功。请重试，或让普通人机上桌。'
  }
  function close(){
    opened=null
    clearTimeout(watchdog)
    if(popup.open)popup.close()
  }
  function destroy(){
    close()
    session?.channel.close()
    session?.frame.remove()
    session=null
    flags.clear()
    for(const resolve of pending.values())resolve(null)
    pending.clear()
  }
  function prepare(){
    if(session)return session
    const frame=document.createElement('iframe')
    frame.title='配置当前 AI 空位'
    frame.setAttribute('sandbox','allow-scripts')
    frame.referrerPolicy='no-referrer'
    const pair=new MessageChannel()
    const channel=pair.port1
    let loaded
    const active=session={frame,channel,ready:new Promise(ok=>{loaded=ok})}
    channel.onmessage=ev=>{
      if(session!==active)return
      const data=ev.data
      if(data.ready){loaded();return}
      if(opened?.id===data.id){
        const {seat,done}=opened
        if(data.applied){
          if(data.enabled)flags.add(seat)
          else flags.delete(seat)
        }
        close()
        if(data.applied)done(true)
      }else if(pending.has(data.id)){
        pending.get(data.id)(data.reply);pending.delete(data.id)
      }
    }
    frame.onload=()=>{
      if(session===active)frame.contentWindow.postMessage('fog-npc-v1','*',[pair.port2])
    }
    frame.src='./npc.html'
    popup.append(frame)
    return session
  }
  function cancelEdit(){
    if(opened)session?.channel.postMessage({cmd:'cancel'})
    close()
  }
  popup.oncancel=e=>{e.preventDefault();cancelEdit()}
  window.fogNPCs={
    enabled:seat=>flags.has(seat),
    edit(seat,done){
      if(opened)return
      const s=prepare(),id=++seq
      opened={seat,id,done}
      if(!popup.open)popup.showModal()
      watchdog=setTimeout(()=>{if(!flags.size)destroy();else close();error()},18000)
      s.ready.then(()=>{
        clearTimeout(watchdog)
        if(session===s&&opened?.id===id)s.channel.postMessage({cmd:'edit',seat,id})
      })
    },
    decide(view){
      if(!flags.has(view.seat)||!session)return Promise.resolve(null)
      return new Promise(resolve=>{
        const id=++seq
        pending.set(id,resolve)
        session.channel.postMessage({cmd:'decide',id,view})
      })
    },
    stop(){
      session?.channel.postMessage({cmd:'stop'})
      for(const resolve of pending.values())resolve(null)
      pending.clear()
    },
    clear(seat){
      if(opened?.seat===seat)cancelEdit()
      flags.delete(seat)
      session?.channel.postMessage({cmd:'clear',seat})
    },
    cancelEdit,destroy
  }
})()
