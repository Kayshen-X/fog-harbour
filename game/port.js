(() => {
  'use strict';
  const $ = s=>document.querySelector(s), ui=$('#settings'), nav=$('#roster');
  const names=['','铜耳','白枭','老角'];
  const style=['','快嘴冒险，擅长诈唬','谨慎记牌，冷静试探','精打细算，敢于质疑'];
  const blank=()=>({protocol:'chat',on:false,base:'',model:'',secret:''});
  let profiles=[null,blank(),blank(),blank()], draft, focused=1, generation=0, pause=()=>{};
  const native=window.webkit?.messageHandlers?.harbour;
  const local=location.protocol==='http:'&&location.hostname==='127.0.0.1';
  const direct=document.body.dataset.roomGateway==='true'&&window.parent!==window;
  const available=!!native||local||direct;
  let editing=0, prior=1, finishEdit=null;
  let roomConfig=[null,blank(),blank(),blank()];
  const foot=$('#settings footer span'),footText=foot.textContent;
  const originalCopy=$('#copy').innerHTML,originalReset=$('#resetAll').innerHTML,originalApply=$('#apply').innerHTML;
  function mode(){
    ui.classList.toggle('room-editor',!!editing);ui.dataset.seat=String(editing);
    $('#heading').textContent=editing?'好友房 · '+names[editing]:'牌手设置';
    $('#resetAll').innerHTML=editing?'改回普通人机':originalReset;
    $('#apply').innerHTML=editing?'应用到此席':originalApply;
    $('#copy').hidden=!!editing&&(direct||!profiles[editing]?.model);
    if(editing)$('#copy').textContent='沿用该席单人配置';
    else $('#copy').innerHTML=originalCopy;
    $('#roster').hidden=!!editing;
    $('#secret').placeholder=direct?'仅用短期令牌':'仅本次运行有效';
    $('label[for=secret] small').textContent=direct?'按网关要求填写':'本机可留空';
    $('#on').setAttribute('aria-label',editing?'启用 AI 模型':'启用 AI');
    $('#base').placeholder=direct?'https://你的模型网关/v1':'https://你的服务地址/v1';
    foot.textContent=!editing?footText:direct?
      '仅用可信的 HTTPS 网关和限额短期令牌，网关需允许浏览器跨域。请求可能收费。刷新后恢复普通人机。':
      '只向模型发送此席可见的牌局，不提供好友昵称。请求可能收费。解散房间或刷新后清除配置。'
  }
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
    const url=FogWire.endpoint(c.base,c.protocol);
    if(direct&&!url.startsWith('https://'))throw Error('在线好友房请使用支持跨域的 HTTPS 网关。');
    return url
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
    const last=draft[focused].base,next=$('#base').value.trim();
    if(last&&last!==next&&draft[focused].secret){
      // Never carry a saved credential to a different provider by accident.
      let same=false;
      try{same=new URL(last).origin===new URL(next).origin}catch{}
      if(!same)$('#secret').value='';
    }
    for(const k of ['base','model','secret'])draft[focused][k]=field(k).value.trim();
    draft[focused].on=$('#on').checked;tabs();generation++;note('');$('#probe').disabled=!available;
    if(editing&&!draft[focused].on&&draft[focused].model){
      $('#msg').textContent='普通人机不调用模型。启用开关或测试成功后再应用。'
    }
  }
  ui.querySelectorAll('input').forEach(q=>q.oninput=read);
  function open(id=0,done=null){
    if(ui.open)return;
    editing=id;prior=focused;finishEdit=done;mode();
    pause(true);draft=(editing?roomConfig:profiles).map(c=>c&&{...c});show(editing||focused);
    $('.offline').hidden=available;$('#copy').disabled=!available;
    ui.showModal();ui.scrollTop=0
  }
  function close(applied=false){
    const callback=finishEdit;
    if(editing)focused=prior;
    editing=0;finishEdit=null;
    generation++;mask();ui.close();draft=null;
    for(const k of ['base','model','secret'])field(k).value='';
    pause(false);
    if(callback)callback(applied)
  }
  $('#x').onclick=()=>close();
  ui.oncancel=e=>{e.preventDefault();close()};
  for(const type of ['keydown','keyup'])ui.addEventListener(type,e=>e.stopPropagation());
  $('#copy').onclick=()=>{
    if(editing){
      draft[editing]={...profiles[editing],on:true};show(editing);
      return note('已带入单人配置，应用后生效。',true)
    }
    read();
    try{check(draft[focused])}catch(e){return note(e.message)}
    for(let j=1;j<=3;j++)draft[j]={...draft[focused],on:true};
    show(focused);note('三席将使用同一接口和模型，应用后生效。',true)
  };
  $('#resetAll').onclick=()=>{
    if(editing){roomConfig[editing]=blank();close(true);return}
    profiles=[null,blank(),blank(),blank()];draft=profiles.map(c=>c&&{...c});
    stop();show(1);note('已清除三席的配置。',true)
  };
  $('#apply').onclick=()=>{
    read();
    if(editing){
      const seat=draft[editing];
      if(seat.on){
        if(!available)return note('请从 Mac 应用、本机服务或在线好友房配置。')
        try{check(seat)}catch(e){return note(e.message)}
      }
      roomConfig[editing]=seat.on?{...seat}:blank();
      close(true);return
    }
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
        if(direct){
          const headers={'Content-Type':'application/json','Accept':'application/json'};
          if(call.protocol==='anthropic'){
            headers['anthropic-version']='2023-06-01';
            if(call.key)headers['x-api-key']=call.key
          }else if(call.key)headers.Authorization='Bearer '+call.key;
          let response;
          try{
            response=await fetch(call.url,{method:'POST',headers,body:JSON.stringify(call.body),
              cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal})
          }catch{throw Error('连接失败。请检查网关的跨域设置，或使用 Mac / 本机版。')}
          const raw=response.ok?await response.text():'';
          if(raw.length>262144)throw Error('接口返回内容过长。');
          res={raw,status:response.status}
        }
        else if(native)res=await native.postMessage(call);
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
  // Per-room settings never alias solo profiles. No method returns a key,
  // URL or model name to either the room transport or the game renderer.
  const roomBots={
    enabled(id){return !!roomConfig[id]?.on},
    edit(id,done){if([1,2,3].includes(id))open(id,done)},
    decide(view){
      const cfg=roomConfig[view.seat];
      if(!cfg?.on)return Promise.reject(Error('普通人机'));
      return transmit(cfg,view)
    },
    stop,cancelEdit(){if(editing)close()},
    clear(id){
      roomConfig[id]=blank();
      if(editing===id)close()
    },
    destroy(){
      if(editing)close();
      stop();roomConfig=[null,blank(),blank(),blank()]
    }
  };
  window.fogNPCs=roomBots;
  if(direct)return;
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
