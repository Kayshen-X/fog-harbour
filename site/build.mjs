// Only the files below go to Pages. The optional host editor is served
// separately and is sandboxed away from analytics and peer messages.
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {socialChunks,minify} from './chunks.mjs'
import { geometry,encodeArt } from './pack.mjs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs'
const require = createRequire(import.meta.url)
const {buildSync} = require('esbuild')
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out=join(root,'site-out')
const load=name=>readFileSync(join(root,name),'utf8')
const put=(name,data)=>writeFileSync(join(out,name),data)
const key=process.env.FIREBASE_WEB_API_KEY || ''
if(key && !/^AIza[A-Za-z0-9_-]{35}$/.test(key))throw Error('Invalid Firebase Web client configuration')
if(process.env.GITHUB_REPOSITORY==='Kayshen-X/fog-harbour' && !key)throw Error('Missing public Firebase Web configuration')
const assets=['badge.png','settings.png','portraits.png','logbook.png','insignia.png']
const script=load('game/game.js')
const [fleet,social]=await Promise.all([geometry(script,root),socialChunks(root)])
const chunks={...fleet.files,...social.files}
const webp=name=>name.replace(/\.png$/,'.webp')
const trim=Object.keys(chunks).find(f=>f.startsWith('detail-plates-'))
if(!trim)throw Error('No high-resolution trim')
const swapArt=s=>assets.reduce((source,name)=>source.replaceAll(name,webp(name)),s.replaceAll('plates.png',trim))
const files=['SOCIAL-LICENSES.txt']
mkdirSync(out,{recursive:true})
const allowed=new Set(['sw.js','npc.html','npc-frame.css','npc-frame.js','npc-host.js','npc-port.js','protocol.js',...files,...assets.map(webp),...Object.keys(chunks),'index.html','game.css','analytics.js','Firebase-LICENSE.txt','LICENSE','OP-Nova-LICENSE.txt','.nojekyll'])
// Retire only generated files with known names; never publish stray files.
for(const f of readdirSync(out)) if(!allowed.has(f)){
  if(assets.includes(f)||['plates.webp','faces.webp','runtime.js','game.js','pages.js','social.js'].includes(f)||
    /^asset[0-9]+\.jpg$/.test(f)||/^(fleet|detail-\w+|room|report|poster)-[0-9a-f]{14}\.(js|bin|webp)$/.test(f)) unlinkSync(join(out,f))
  else throw Error('Unexpected file in Pages output: '+f)
}
for(const f of files)cpSync(join(root,'game',f),join(out,f))
await Promise.all(assets.map(async name=>put(webp(name),await encodeArt(join(root,'game',name)))))
for(const [file,bytes] of Object.entries(chunks))put(file,bytes)
for(const f of ['LICENSE','OP-Nova-LICENSE.txt'])cpSync(join(root,f),join(out,f))
cpSync(join(root,'site/Firebase-LICENSE.txt'),join(out,'Firebase-LICENSE.txt'))
// No network permissions are added to the main game for model APIs.
// The sandbox performs requests itself. Only the operator's HTTPS gateway
// can receive an authorization header, and redirects are rejected.
const npcPolicy="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self'; img-src 'self'; style-src 'self'; connect-src https:"
const markup=load('bridge/panel.html').split('<div class="rotate">')[0]
put('npc.html',swapArt(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${npcPolicy}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="./game.css?v=${trim}">
<link rel="stylesheet" href="./npc-frame.css"><title>配置空位</title></head>
<body data-room-gateway="true">${markup}
<script src="protocol.js"></script><script src="npc-port.js"></script><script src="npc-frame.js"></script>
</body></html>`))
put('protocol.js',load('bridge/protocol.js'))
put('npc-port.js',load('bridge/port.js'))
for(const name of ['npc-frame.css','npc-frame.js','npc-host.js'])put(name,load('site/'+name))
const base='https://kayshen-x.github.io/fog-harbour/'
const sound=load('bridge/port.js').match(/  \/\/ Original foley,[\s\S]+?(?=  window\.harbourHost=)/)?.[0]
if(!sound)throw Error('Missing local sound effects')
const boot=minify(load('site/pages.js').replace('/* NOVA_SFX */',sound).replace('HAS_FIREBASE_CONFIG',String(!!key)))
const scriptTag=parts=>parts.join(';\n').replace(/<\/script/gi,'<\\/script')
const bootJS=scriptTag([minify(load('site/npc-host.js')),social.entry,boot,fleet.entry])
const baseCSS=swapArt(load('game/game.css')+'\n'+load('site/pages.css'))
const inlineCSS=minify(baseCSS+'\n'+load('site/launch.css'),'css')
const digest=s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'"
const policy=[
  "default-src 'none'", "frame-src 'self'", "base-uri 'none'", "form-action 'none'", "style-src 'self' "+digest(inlineCSS),
  "script-src 'self' https://www.googletagmanager.com "+digest(bootJS),
  "img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com",
  "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://firebase.googleapis.com https://firebaseinstallations.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com"
].join('; ')
const html=`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  <meta name="theme-color" content="#0b191f">
  <meta name="fog-shell" content="1">
  <meta name="description" content="坐进雾港酒馆，和三个各怀心思的牌手玩一局。OP Nova 3D 诈唬游戏，可直接在线试玩。">
  <meta property="og:title" content="雾港夜局 · Fog Harbour">
  <meta property="og:image" content="${base}badge.webp">
  <link rel="icon" type="image/webp" href="${fleet.badge}">
  <title>雾港夜局 · Fog Harbour</title>
  <style>${inlineCSS}</style>
</head>
<body>
  <main>
    <canvas id="play" aria-label="雾港夜局。按数字 1 到 5 选牌，空格出牌，Q 质疑，E 窥潮，H 查看规则。"></canvas>
    <div id="status" role="status">
      <img src="${fleet.badge}" width="58" height="58" alt="">
      <strong>雾 港 夜 局</strong><span>正在发牌…</span>
      <noscript>请为此页面启用 JavaScript。</noscript>
    </div>
  </main>
  ${load('social/panel.html').split('<script')[0]}
  ${load('site/panel.html').split('<script')[0].replace('src="badge.png"', 'src="'+fleet.badge+'"')}
  <script>${bootJS}</script>
</body></html>`
const compressed=gzipSync(html).length
console.log('First deal (gzip):',compressed,'bytes; optional packs:',Object.keys(chunks).length)
if(compressed>155*1024)throw Error('First-deal transfer budget exceeded')
put('index.html',html)
put('sw.js',load('site/sw.js').replace('__BUILD__',createHash('sha256').update(html).digest('hex').slice(0,14)))
put('.nojekyll','')
put('game.css',baseCSS)
const {outputFiles}=buildSync({
  entryPoints:[join(root,'site/analytics.mjs')],bundle:true,platform:'browser',format:'esm',target:'es2020',
  write:false, minify:true, legalComments:'inline',
  nodePaths:[dirname(dirname(require.resolve('firebase/package.json')))],
  define:{FIREBASE_WEB_API_KEY:JSON.stringify(key)}
})
put('analytics.js',outputFiles[0].contents)
for(const name of allowed) if(!existsSync(join(out,name)))throw Error('Incomplete site: '+name)
console.log('Pages ready. Firebase Web configuration: '+(key?'present':'off for local build'))
