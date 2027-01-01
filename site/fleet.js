// Upgrade the same scene one group at a time, never the game state.
async function detailPass(groups,art){
  const html=document.documentElement
  if(!globalThis.DecompressionStream||navigator.connection?.saveData||!navigator.onLine||location.protocol==='file:'){html.dataset.fleet='fallback';return}
  const queue=[
    ...art.map(([index,url])=>async signal=>{
      const blob=await get(url,signal).then(r=>r.blob())
      const decoded=await createImageBitmap(blob)
      images[index]=decoded
    }),
    ...groups.map(([url,ids])=>async signal=>{
      const response=await get(url,signal)
      const decoded=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      const blocks=unpackMeshes(decoded,ids)
      for(const [id,mesh] of blocks){
        data.shapes[id]=mesh
        data.full.add(id)
      }
    })
  ]
  async function get(url,signal){
    const response=await fetch(url,{signal,priority:'low',credentials:'same-origin'})
    if(!response.ok)throw Error('detail HTTP '+response.status)
    return response
  }
  const retry=[]
  async function drain(jobs,failed){
    while(jobs.length){
      const next=jobs.shift()
      const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),19000)
      try{await next(ctrl.signal)}catch{failed.push(next)}finally{clearTimeout(timeout)}
    }
  }
  // Cap concurrency to leave bandwidth for joining an invitation or sharing.
  await Promise.all([drain(queue,retry),drain(queue,retry)])
  const missing=[]
  if(retry.length)await drain(retry,missing)
  html.dataset.fleet=missing.length?'fallback':'ready'
  if(!missing.length)performance.mark('fog-3d-ready')
}

// Undo byte-plane delta coding. No requantization; the result is the exact
// Nova mesh stream, including original vertex IDs used for facial animation.
function unpackMeshes(buffer,info){
  const input=new Uint8Array(buffer)
  let offset=0
  const meshes=[]
  for(const [id,count,length] of info){
    const output=new ArrayBuffer(length)
    const dst=new Uint8Array(output)
    new DataView(output).setUint32(0,count,true)
    for(let i=0;i<18;i++){
      let v=0
      for(let j=0,k=4+i;j<count;j++,k+=20){
        v=(v+input[offset++])&255
        dst[k]=v
      }
    }
    const index=new Uint16Array(output,4+count*20)
    let previous=0
    for(let i=0;i<index.length;i++){
      let value=input[offset++]
      if(value&128){
        const b=input[offset++]
        value=(value&127)|((b&127)<<7)
        if(b&128)value|=input[offset++]<<14
      }
      previous+=(value>>>1)^-(value&1)
      if(previous<0||previous>=count)throw Error('Invalid index')
      index[i]=previous
    }
    meshes.push([id,output])
  }
  if(offset!==input.length)throw Error('Truncated mesh')
  return meshes
}

function startFast(recipes,firstArt,groups,moreArt){
  const html=document.documentElement
  html.dataset.fleet='preview'
  data.full=new Set()
  resize()
  try{
    // The small atlases and procedural 3D meshes are in this document.
    // First input never depends on another HTTP request.
    const decoding=firstArt.map(([i,uri])=>{
      const im=new Image()
      im.src=uri
      return im.decode().then(()=>{images[i]=im})
    })
    data.shapes=starterMeshes(recipes)
    Promise.all(decoding).then(()=>{
      start()
      requestAnimationFrame(now=>{
        tick(now)
        const status=document.getElementById('status')
        if(status.dataset.error)return
        status.hidden=true
        performance.mark('fog-first-hand')
        document.dispatchEvent(new Event('fog-ready'))
        requestAnimationFrame(()=>detailPass(groups,moreArt).catch(()=>{html.dataset.fleet='fallback'}))
      })
    }).catch(fail)
  }catch(err){fail(err)}
}
