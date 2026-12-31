async function loadFleet(url, lengths) {
  const status = document.getElementById('status')
  if (!globalThis.DecompressionStream) throw Error('请使用新版浏览器打开好友房')
  for (let attempt=0; attempt<3; attempt++) {
    const timeout = new AbortController()
    const clock = setTimeout(()=>timeout.abort(),45000)
    try {
      if(attempt) status.textContent = '正在重新连接雾港…'
      const response = await fetch(url, {credentials:'same-origin',signal:timeout.signal,cache:attempt?'reload':'default'})
      if(!response.ok)throw Error(String(response.status))
      const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      if(raw.byteLength!==lengths.reduce((a,b)=>a+b,0)) throw Error('模型数据不完整')
      let offset=0
      data.shapes=lengths.map(n=>{
        const buffer=raw.slice(offset,offset+n)
        offset+=n
        return buffer
      })
      return
    } catch (err) {
      if(attempt===2)throw Error('模型下载失败，请刷新重试')
    } finally {clearTimeout(clock)}
  }
}
