import {build,transformSync} from 'esbuild'
import {engineSource} from '../social/engine.mjs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

export const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,14)
export const minify=(source,loader='js')=>transformSync(source,{
  loader, minify:true, legalComments:'none',target:'es2020',...(loader==='js'?{format:'iife'}:{})
}).code.trim()

export async function socialChunks(root){
  const opts={absWorkingDir:root,platform:'browser',target:'es2020',bundle:true,
    write:false,minify:true,legalComments:'inline',format:'esm'}
  const art=await sharp(root+'/美术/report.png').webp({quality:89}).toBuffer()
  const image='poster-'+hash(art)+'.webp'
  const room=await build({...opts,entryPoints:['social/room.mjs'],plugins:[{
    name:'fog-engine',setup(b){
      b.onResolve({filter:/^fog:engine$/},args=>({path:args.path,namespace:'fog'}))
      b.onLoad({filter:/.*/,namespace:'fog'},()=>({contents:engineSource()}))
    }
  }]})
  const report=await build({...opts,entryPoints:['social/report.mjs'],define:{REPORT_ART:JSON.stringify(image)}})
  const files={[image]:art},paths={}
  for(const [name,result] of Object.entries({room,report})){
    const bytes=result.outputFiles[0].contents
    const file=name+'-'+hash(bytes)+'.js'
    paths['./'+name+'.mjs']='./'+file
    files[file]=bytes
  }
  const shell=await build({...opts,format:'iife',entryPoints:['social/client.mjs'],plugins:[{
    name:'fog-lazy',setup(b){
      b.onResolve({filter:/^\.\/(room|report)\.mjs$/},a=>{
        if(a.kind!=='dynamic-import')throw Error('Social bundle must stay lazy')
        return {path:paths[a.path],external:true}
      })
    }
  }]})
  return {files,entry:shell.outputFiles[0].text}
}
