(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const dialog = $('settings'), opt = $('on')
  const key = 'fog-harbour:analytics-v1'
  const canonical = location.origin === 'https://kayshen-x.github.io' && /^\/fog-harbour\/(index\.html)?$/.test(location.pathname)
  const supported = canonical && HAS_FIREBASE_CONFIG && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1'
  let decision, loading, paused = () => {}
  try { decision = localStorage.getItem(key) } catch {}
  function save(yes) {
    decision = yes && supported ? 'yes' : 'no'
    try { localStorage.setItem(key, decision) } catch {}
    opt.checked = decision === 'yes'
    if (opt.checked) {
      loading ??= new Promise(resolve=>{
        document.addEventListener('fog-ready',resolve,{once:true})
        if(document.getElementById('status').hidden)resolve()
      }).then(()=>opt.checked?import('./analytics.js'):null).catch(()=>null)
      loading.then(m => { if (opt.checked) m?.enable() })
    } else {
      loading?.then(m => { if (!opt.checked) m?.disable() })
      loading=null
    }
  }
  function event(name,round,flag) {
    if (opt.checked) loading?.then(m=>{ if (opt.checked) m?.track(name,round,flag) })
  }
  opt.disabled = !supported
  if (!supported) $('status-text').textContent = '当前浏览器或部署环境已停用统计。'
  if (supported && decision !== 'no') save(true)
  if('serviceWorker' in navigator && location.pathname.startsWith('/fog-harbour/')){
    document.addEventListener('fog-ready',()=>{
      navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{})
    },{once:true})
  }
  opt.onchange = () => save(opt.checked)
  window.addEventListener('storage', e => {
    if (e.key === key && supported && e.newValue !== decision && e.newValue === 'no') save(false)
  })
  $('guide').onclick = () => event('ai_guide_open')
  for (const type of ['keydown','keyup']) dialog.addEventListener(type,e=>e.stopPropagation())
  function settings(){paused(true);dialog.showModal()}
  dialog.onclose=()=>paused(false)
  $('x').onclick=$('apply').onclick=()=>dialog.close()
  window.NovaPlatform={bind(cb){paused=cb},painted(){}}
  /* NOVA_SFX */
  window.harbourHost=Object.freeze({
    onlineDemo:true,settings,busy:()=>dialog.open,enabled:()=>false,count:()=>0,stop(){},event,
    sfx,muted:()=>muted,toggle(){muted=!muted;if(!muted){unlock();sfx('tap')}}
  })
})()
