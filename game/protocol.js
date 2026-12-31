// The two transports use the same URL rules, request encoding and reply parser.
(() => {
  const paths = {chat:'/chat/completions',anthropic:'/messages',responses:'/responses'};
  function endpoint(s,protocol) {
    if(!Object.hasOwn(paths,protocol))throw Error('请选择接口协议。')
    let url;
    try{url=new URL(s.trim())}catch{throw Error('请填写完整网址，包含 https:// 或 http://。')}
    if((url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))||
       url.username||url.password||url.search||url.hash)throw Error('请填写 HTTPS 接口地址，本机服务可使用 HTTP。');
    const p=url.pathname.replace(/\/+$/,'');
    const full=Object.values(paths).find(t=>p.endsWith(t));
    if(full&&full!==paths[protocol])throw Error('地址尾部与所选协议不一致，请使用基础地址或对应的完整端点。');
    url.pathname=full?p:(p||'/v1')+paths[protocol];
    return url.href
  }
  function encode(cfg,prompt,view) {
    const {protocol,base,model,secret:key}=cfg,input=JSON.stringify(view);
    const body={model,stream:false};
    const msg={role:'user',content:input};
    const url=endpoint(base,protocol);
    if(protocol==='anthropic')Object.assign(body,{system:prompt,max_tokens:640,messages:[msg]});
    else if(protocol==='responses')Object.assign(body,{instructions:prompt,input,store:false});
    else body.messages=[{role:'system',content:prompt},msg];
    return {protocol,url,key,body}
  }
  function blocks(a,type) {
    if(!Array.isArray(a))return '';
    return a.filter(v=>v?.type===type&&typeof v.text==='string').map(v=>v.text).join('');
  }
  function decode(protocol,raw) {
    const obj=JSON.parse(raw);
    if(protocol==='anthropic')return blocks(obj.content,'text');
    if(protocol==='responses'){
      if(obj.status==='incomplete'||obj.status==='failed'||obj.error)throw Error();
      const text=Array.isArray(obj.output)?obj.output.filter(m=>m?.type==='message'&&(!m.role||m.role==='assistant'))
        .map(m=>blocks(m.content,'output_text')).join(''):'';
      return text||(typeof obj.output_text==='string'?obj.output_text:'')
    }
    const content=obj.choices?.[0]?.message?.content;
    return typeof content==='string'?content:blocks(content,'text')
  }
  globalThis.FogWire=Object.freeze({paths,endpoint,encode,decode});
})();
