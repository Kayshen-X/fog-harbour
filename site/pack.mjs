// Pages only. Keep the native and local exports independent of this packer.
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import sharp from 'sharp'
import {hash,minify} from './chunks.mjs'

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const loader=read('./fleet.js'),starter=read('./starter.js')
const recipes=JSON.parse(read('./preview.json'))
const decode=runInNewContext(loader+'\nunpackMeshes')

// A byte plane per vertex field compresses repetitive data particularly well.
// Encode each index as a signed delta. Reject any export we can't round-trip.
function packMesh(buf){
  const n=buf.readUInt32LE()
  const start=4+n*20
  if(n>65535||start>buf.length)throw Error('Unexpected Nova vertex buffer')
  const bytes=Buffer.alloc(buf.length*2)
  let offset=0
  for(let i=0;i<18;i++){
    let prev=0
    for(let j=4+i;j<start;j+=20){
      bytes[offset++]=buf[j]-prev
      prev=buf[j]
    }
  }
  let prev=0
  for(let j=start;j<buf.length;j+=2){
    const value=buf.readUInt16LE(j),diff=value-prev
    let signed=(diff<<1)^(diff>>31)
    while(signed>=128){bytes[offset++]=128|(signed&127);signed>>>=7}
    bytes[offset++]=signed
    prev=value
  }
  return bytes.subarray(0,offset)
}
function groups(data,files){
  const raw=data.shapes.map(v=>Buffer.from(v,'base64'))
  const ids=new Set()
  const output=[]
  for(const roles of [['card','owlcoat','owlpaw'],['owl'],['lynx','lynxcoat','lynxpaw'],['ram'],['ramcoat','rampaw'],['table']]){
    const parts=roles.map(role=>data.files[data.roles[role]].mesh.parts[0][0])
    const meta=parts.map(i=>[i,raw[i].readUInt32LE(),raw[i].length])
    const bytes=gzipSync(Buffer.concat(parts.map(i=>packMesh(raw[i]))),{level:9})
    const check=gunzipSync(bytes)
    for(const [id,result] of decode(check.buffer.slice(check.byteOffset,check.byteOffset+check.length),meta)){
      if(!raw[id].equals(Buffer.from(result)))throw Error('Failed lossless mesh comparison for '+id)
      ids.add(id)
    }
    const f='detail-'+roles[0]+'-'+hash(bytes)+'.bin'
    files[f]=bytes
    output.push([f,meta])
  }
  if(ids.size!==raw.length)throw Error('Unassigned model')
  return output
}
export async function geometry(script,root){
  const marker='})(null,window.NovaRuntime,'
  const before=script.indexOf(marker),after=script.indexOf(',function(){return (',before)
  if(before<0||after<0)throw Error('Unrecognized Nova export')
  const data=JSON.parse(script.slice(before+marker.length,after))
  const files={},chunks=groups(data,files)
  // No pre-baked humanoid movement or story-board runtime in this title.
  delete data.rigs
  delete data.shapes
  const poses=runInNewContext(starter+'\nstarterMeshes(recipes)',{data,recipes})
  if(poses.length!==11||!Array.from(poses).every(b=>b&&b.byteLength>100))throw Error('Missing starter geometry')
  const begin=script.indexOf('resize();\nPromise.all(')
  if(begin<0||begin>=before)throw Error('Expected Nova asset loader')
  let source=script.slice(0,begin)
  function patch(a,b){
    if(!source.includes(a))throw Error('Unrecognized Nova runtime: '+a)
    source=source.replace(a,()=>b)
  }
  patch('step = create() || level(data, runtime, W, H);','step = create();')
  patch('if (!shapes.has(id)) {',`const cached=shapes.get(id)
    if(cached&&cached.source!==data.shapes[id]){
      gl.deleteBuffer(cached.v);gl.deleteBuffer(cached.i)
      shapes.delete(id);active=null
    }
    if (!shapes.has(id)) {`)
  patch('decode(data.shapes[id])','data.shapes[id]')
  patch('shapes.set(id, {','shapes.set(id, {source:bytes,')
  patch('if(faceId)gl.uniform2f(wave,livingTime,-faceId);','if(faceId&&data.full.has(model.mesh.parts[0][0]))gl.uniform2f(wave,livingTime,-faceId);')
  patch('msg.hidden = false;', "msg.dataset.error='true';msg.hidden=false;")
  patch('ctx.drawImage(image,...region.uv,-w/2,-h/2,w,h);',`const [sx,sy,sw,sh]=region.uv
    const ratio=image.width/(card?1024:1254)
    ctx.drawImage(image,sx*ratio,sy*ratio,sw*ratio,sh*ratio,-w/2,-h/2,w,h);`)
  const first=[],more=[]
  const bg=data.files[data.roles.harbour].url
  const texture=(name,width,quality)=>sharp(root+'/game/'+name).resize({width,withoutEnlargement:true}).webp({quality,alphaQuality:72,effort:5}).toBuffer()
  const sprites=[[bg,600,54,1500,85],['badge.png',56,72],['faces.png',256,59,616,89],['plates.png',280,54,812,87]]
  const atlas=JSON.parse(read('../bridge/atlas.json'))
  let extra=data.files.length
  for(const [name,w,q,W,Q] of sprites){
    const key=name===bg?data.roles.harbour:extra++
    if(name===bg)delete data.files[key].url
    if(name==='faces.png')extra+=atlas[0][2].length
    const mini=await texture(name,w,q)
    first.push([key,'data:image/webp;base64,'+mini.toString('base64')])
    if(W){
      const bytes=await texture(name,W,Q),file='detail-'+name.split('.')[0]+'-'+hash(bytes)+'.webp'
      files[file]=bytes
      more.push([key,file])
    }
  }
  // Region entries point to atlas indices. Sprite URLs are supplied separately.
  source=source.replace('data.files.push({url})','data.files.push({})')
  source+=starter+'\n'+loader+'\nstartFast('+[recipes,first,chunks,more].map(v=>JSON.stringify(v)).join(',')+');\n'
  source+='})(null,null,'+JSON.stringify(data)+script.slice(after)
  return {files,entry:minify(source),badge:first[1][1]}
}
export function encodeArt(file){
  return sharp(file).webp({quality:89,alphaQuality:100,smartSubsample:true}).toBuffer()
}
