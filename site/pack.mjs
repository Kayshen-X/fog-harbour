// Ship Nova's exact packed vertex/index buffers as compressed binary, outside
// the parser-blocking game script. Do not re-quantize any of the models.
import { gzipSync, gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
export function geometry(script){
  const start=script.indexOf('"shapes":[')+9
  const end=script.indexOf(']',start)+1
  if(start<10||!end)throw Error('Missing Nova mesh pool')
  const shapes=JSON.parse(script.slice(start,end)).map(s=>Buffer.from(s,'base64'))
  const raw=Buffer.concat(shapes)
  const bytes=gzipSync(raw,{level:9})
  if(!gunzipSync(bytes).equals(raw))throw Error('Mesh pack verification failed')
  const file='fleet-'+createHash('sha256').update(bytes).digest('hex').slice(0,14)+'.bin'
  let source=script.slice(0,start)+'[]'+script.slice(end)
  const patch=(before,after)=>{
    if(!source.includes(before))throw Error('Unrecognized Nova runtime: '+before)
    source=source.replace(before,after)
  }
  patch('decode(data.shapes[id])','data.shapes[id]')
  const loader=readFileSync(new URL('./fleet.js',import.meta.url),'utf8')
  const task='loadFleet('+JSON.stringify(file)+','+JSON.stringify(shapes.map(x=>x.length))+')'
  patch('resize();\nPromise.all(\n  data.files.map(',loader+'\nresize();\nPromise.all(['+task+', ...data.files.map(')
  patch('  )\n)\n  .then(() => {','  )\n])\n  .then(() => {')
  return {source,file,bytes}
}
export function encodeArt(file){
  return sharp(file).webp({quality:89,alphaQuality:100,smartSubsample:true}).toBuffer()
}
