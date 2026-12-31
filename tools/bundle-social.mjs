import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {engineSource} from '../social/engine.mjs'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// Package the poster as an embedded texture, so the canvas stays exportable
// when loaded directly from disk or inside a file-origin WKWebView.
const art = await sharp('美术/report.png').jpeg({quality:91}).toBuffer()
const result=await build({
  entryPoints:['social/client.mjs'],bundle:true,outfile:'game/social.js',format:'iife',
  minify:true,legalComments:'inline',metafile:true,target:'es2020',
  define:{REPORT_ART:JSON.stringify('data:image/jpeg;base64,'+art.toString('base64'))},
  plugins:[{name:'fog-engine',setup(b){
    b.onResolve({filter:/^fog:engine$/},args=>({path:args.path,namespace:'fog'}))
    b.onLoad({filter:/.*/,namespace:'fog'},()=>({contents:engineSource()}))
  }}]
})
const pkgs=new Set(Object.keys(result.metafile.inputs).filter(k=>k.startsWith('node_modules/')).map(k=>k.split('/').slice(0,k.startsWith('node_modules/@')?3:2).join('/')))
let licenses=[]
for(const pkg of pkgs){
 const meta=JSON.parse(readFileSync(pkg+'/package.json'))
 const message=meta.name+' '+meta.version+' ('+meta.license+')'
 let license=''
 for(const file of ['LICENSE','license','LICENSE.md','LICENSE.txt','License','LICENSE-MIT']){
   try{license=readFileSync(pkg+'/'+file,'utf8');break}catch{}
 }
 if(!license)console.log('Check license:',message)
 licenses.push(message+'\n'+license)
}
writeFileSync('game/SOCIAL-LICENSES.txt',licenses.join('\n\n'))
