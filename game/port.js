(() => {
  'use strict';
  const $ = s=>document.querySelector(s), ui=$('#settings'), nav=$('#roster');
  const names=['','铜耳','白枭','老角'];
  const style=['','快嘴冒险，擅长诈唬','谨慎记牌，冷静试探','精打细算，敢于质疑'];
  const blank=()=>({protocol:'chat',on:false,base:'',model:'',secret:''});
  let profiles=[null,blank(),blank(),blank()], draft, focused=1, generation=0, pause=()=>{};
  const native=window.webkit?.messageHandlers?.harbour;
  const local=location.protocol==='http:'&&location.hostname==='127.0.0.1';
  const available=!!native||local;
  window.NovaPlatform={bind(cb){pause=cb},painted(){}};
  const note=(v,ok=false)=>{
    const msg=$('#msg');
    msg.textContent=v;msg.className=ok?'ok':v?'error':'';
    $('#probe').removeAttribute('aria-busy');
    $('#probe span').textContent='测试连接'
  };
  const field=k=>$('#'+k);
  const tags={chat:'Chat',responses:'Responses',anthropic:'Anthropic'};
  function portrait(id){
    return '<i class="portrait portrait'+id+'" aria-hidden="true"></i>'
  }
  function protocolUI(){
    const id=draft[focused].protocol;
    for(const b of ui.querySelectorAll('[data-api]')){
      b.setAttribute('aria-pressed',String(b.dataset.api===id));
      b.querySelector('code').textContent='/v1'+FogWire.paths[b.dataset.api]
    }
  }
  for(const b of document.querySelectorAll('[data-api]'))b.onclick=()=>{
    const old=draft[focused].protocol;
    const base=field('base'),p=base.value.trim().replace(/\/+$/,'');
    if(p.endsWith(FogWire.paths[old]))base.value=p.slice(0,-FogWire.paths[old].length)+FogWire.paths[b.dataset.api];
    draft[focused].protocol=b.dataset.api;read();protocolUI()
  };
  function check(c){
    if(!c.base||!c.model)throw Error('请填写接口地址和模型名称。');
    if(/[\r\n]/.test(c.secret))throw Error('密钥含有无效字符。');
    return FogWire.endpoint(c.base,c.protocol)
  }
  function tabs(){
    for(let seat=1;seat<=3;seat++){
      let b=nav.children[seat-1];
      if(!b){
        b=document.createElement('button');
        b.innerHTML=portrait(seat)+'<b>'+names[seat]+'</b><span></span>';
        b.onclick=()=>show(seat);
        nav.append(b);
      }
      const tag=b.querySelector('span');
      tag.textContent=draft[seat].on?tags[draft[seat].protocol]:'本地策略';
      tag.classList.toggle('enabled',draft[seat].on);
      b.setAttribute('aria-pressed',String(seat===focused));
      b.classList.toggle('active',seat===focused);
    }
  }
  function mask(revealed=false){
    const btn=$('#reveal');
    $('#secret').type=revealed?'text':'password';
    btn.setAttribute('aria-pressed',String(revealed));
    btn.title=revealed?'隐藏密钥':'显示密钥';
    btn.setAttribute('aria-label',btn.title)
  }
  $('#reveal').onclick=()=>mask($('#secret').type==='password');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)mask()});
  window.addEventListener('blur',()=>mask());
  function show(id){
    mask();
    focused=id;generation++;tabs();note('');
    protocolUI();$('#guest').textContent=names[id];$('#persona').textContent=style[id];$('#on').checked=draft[id].on;
    for(const k of ['base','model','secret'])field(k).value=draft[id][k];
    $('#probe').disabled=!available
  }
  function read(){
    for(const k of ['base','model','secret'])draft[focused][k]=field(k).value.trim();
    draft[focused].on=$('#on').checked;tabs();generation++;note('');$('#probe').disabled=!available
  }
  ui.querySelectorAll('input').forEach(q=>q.oninput=read);
  function open(){
    if(ui.open)return;
    pause(true);draft=profiles.map(c=>c&&{...c});show(focused);
    $('.offline').hidden=available;$('#copy').disabled=!available;
    ui.showModal();ui.scrollTop=0
  }
  function close(){
    generation++;mask();ui.close();draft=null;
    for(const k of ['base','model','secret'])field(k).value='';
    pause(false)
  }
  $('#x').onclick=close;
  ui.oncancel=e=>{e.preventDefault();close()};
  for(const type of ['keydown','keyup'])ui.addEventListener(type,e=>e.stopPropagation());
  $('#copy').onclick=()=>{
    read();
    try{check(draft[focused])}catch(e){return note(e.message)}
    for(let j=1;j<=3;j++)draft[j]={...draft[focused],on:true};
    show(focused);note('三席将使用同一接口和模型，应用后生效。',true)
  };
  $('#resetAll').onclick=()=>{
    profiles=[null,blank(),blank(),blank()];draft=profiles.map(c=>c&&{...c});
    stop();show(1);note('已清除三席的配置。',true)
  };
  $('#apply').onclick=()=>{
    read();
    for(let j=1;j<4;j++)if(draft[j].on){
      if(!available)return note('当前离线页面只支持本地策略。');
      try{check(draft[j])}catch(e){show(j);return note(e.message)}
    }
    profiles=draft;close()
  };
  const probeView=id=>({round:1,seat:id,rank:'船锚',hand:['船锚','弯月','罗盘'],ownDiscards:[],
    table:names.map((name,seat)=>({seat,name,left:seat===id?3:5,lamps:2,peekAvailable:true,exposedLies:0,reveals:0})),
    moves:[],last:null,glimpse:null,allowed:['play']});
  const system=id=>'你是雾港酒馆里的'+names[id]+'，'+style[id]+'。目标是保住自己的船灯，活到最后。每轮船锚、弯月、帆船各6张，罗盘2张，每人随机5张，rank为本轮真牌，罗盘百搭。play暗扣自己hand的1到3张牌，统一谎称是rank。challenge只可质疑last的出牌。含假牌则上家灭一灯，否则你灭一灯。有人打光手牌，下家自动验牌。灭灯后全桌重新发牌。glimpse若非空是你偷看上家的一张。只根据你收到的信息作决定。只回复一个JSON对象，不要解释。play格式 {"action":"play","cards":[0],"say":"我跟了"}，cards是hand中从0开始的不同下标。challenge格式 {"action":"challenge","say":"翻牌吧"}。必须选allowed里的行动，say写符合性格的中文短句，不超过12个字，不泄露底牌。';
  let controller;
  function stop(){if(controller)controller.abort();controller=null}
  async function transmit(cfg,view,isTest=false){
    check(cfg);
    const call=FogWire.encode(cfg,system(view.seat),view);
    const ctrl=new AbortController();if(!isTest)controller=ctrl;
    let t;
    try{
      const request=async()=>{
        let res;
        if(native)res=await native.postMessage(call);
        else{
          if(!local)throw Error('请通过本机启动器打开游戏。');
          const r=await fetch('/turn',{method:'POST',headers:{'Content-Type':'application/json','X-Fog-Game':'v1'},
            signal:ctrl.signal,body:JSON.stringify(call),cache:'no-store',redirect:'error'});
          if(!r.ok)throw Error('本机连接失败，请重启游戏。');res=await r.json()
        }
        if(res.status!==200)throw Error(res.status?'接口返回 HTTP '+Number(res.status)+'，请检查地址、密钥或模型。':'连接失败或超时，请检查接口。');
        let result;
        try{
          const raw=FogWire.decode(cfg.protocol,res.raw).trim().replace(/^```(?:json)?\s*|\s*```$/gi,'');
          result=JSON.parse(raw);
          const a=result.cards;
          if(!(result.action==='challenge'&&view.last)&&!(result.action==='play'&&Array.isArray(a)&&a.length>0&&a.length<=3&&new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&i>=0&&i<view.hand.length)))throw Error();
        }catch{throw Error('已连接，但模型没有返回合法的 JSON 牌局行动。')}
        return result
      };
      return await Promise.race([request(),new Promise((_,bad)=>{
        t=setTimeout(()=>{ctrl.abort();bad(Error('等待超过 12 秒，将由本地策略接管。'))},12000);
        ctrl.signal.onabort=()=>bad(Error('请求已取消或超时。'))
      })])
    }finally{clearTimeout(t);if(controller===ctrl)controller=null}
  }
  $('#probe').onclick=async()=>{
    read();const token=generation;
    try{
      check(draft[focused]);$('#probe').disabled=true;$('#probe').setAttribute('aria-busy','true');$('#probe span').textContent='连接中…';
      const v=await transmit(draft[focused],probeView(focused),true);
      if(token!==generation)return;
      $('#on').checked=draft[focused].on=true;tabs();
      note('连接成功，'+names[focused]+'已选 '+v.cards.length+' 张牌。',true)
    }catch(e){if(token===generation)note(e.message)}
    finally{if(token===generation)$('#probe').disabled=false}
  };
  // Original foley, synthesised on gesture. No external media or microphone.
  let ctx,muted=false;
  function unlock(){
    if(!muted)try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}
  }
  for(const key of ['pointerdown','keydown'])window.addEventListener(key,unlock,{capture:true});
  function sfx(name){
    if(!ctx||muted||ctx.state!=='running')return;
    const hit=(offset,duration,hz,vol,noise=false)=>{
      const t=ctx.currentTime+offset,env=ctx.createGain(),filter=ctx.createBiquadFilter();let src;
      if(noise){
        const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate),a=b.getChannelData(0);
        for(let k=0;k<a.length;k++)a[k]=Math.random()*2-1;
        src=ctx.createBufferSource();src.buffer=b;filter.type='bandpass';filter.frequency.value=hz
      }else{
        src=ctx.createOscillator();src.frequency.setValueAtTime(hz,t);src.frequency.exponentialRampToValueAtTime(hz*.69,t+duration);
        filter.frequency.value=4200
      }
      env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(vol,t+.006);
      env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      src.connect(filter);filter.connect(env);env.connect(ctx.destination);src.start(t);src.stop(t+duration+.01)
    };
    if(name==='deal'){for(let j=0;j<5;j++)hit(.054*j,.125,3100,.17,true)}
    if(name==='swish'||name==='flip'){hit(0,.24,3400,.23,true);hit(.19,.1,210,.07)}
    if(name==='tap'||name==='peek'){hit(0,.09,1960,.16,true);hit(0,.055,508,.042)}
    if(name==='call'){hit(0,.33,121,.23);hit(.08,.16,800,.21,true)}
    if(name==='win'||name==='lose'){hit(0,.25,840,.25,true);hit(.04,.43,name==='win'?740:99,.074)}
  }
  window.harbourHost={settings:open,busy:()=>ui.open,enabled:i=>!!profiles[i]?.on,count:()=>profiles.filter(c=>c?.on).length,
    decide:v=>transmit(profiles[v.seat],v),stop,sfx,muted:()=>muted,toggle(){muted=!muted;if(!muted){unlock();sfx('tap')}}};
})();
