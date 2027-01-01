// Only the files below go to Pages. The optional host editor is served
// separately and is sandboxed away from analytics and peer messages.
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
const art = JSON.parse(load('bridge/atlas.json')).map(a=>a[1])
const assets=['badge.png','settings.png','portraits.png','logbook.png','insignia.png',...art]
const script=load('game/game.js')
const background=script.match(/"url":"(asset\d+\.jpg)"/)?.[1]
if(!background)throw Error('Expected Nova backdrop')
const fleet=geometry(script)
const webp=name=>name.replace(/\.png$/,'.webp')
const swapArt=s=>assets.reduce((source,name)=>source.replaceAll(name,webp(name)),s)
const files=[background,'social.js','SOCIAL-LICENSES.txt','runtime.js']
mkdirSync(out,{recursive:true})
const allowed=new Set(['npc.html','npc-frame.css','npc-frame.js','npc-host.js','npc-port.js','protocol.js',...files,...assets.map(webp),fleet.file,'game.js','index.html','game.css','pages.js','analytics.js','Firebase-LICENSE.txt','LICENSE','OP-Nova-LICENSE.txt','.nojekyll'])
// Retire only generated files with known names; never publish stray files.
for(const f of readdirSync(out)) if(!allowed.has(f)){
  if(assets.includes(f)||/^fleet-[0-9a-f]{14}\.bin$/.test(f)) unlinkSync(join(out,f))
  else throw Error('Unexpected file in Pages output: '+f)
}
for(const f of files)cpSync(join(root,'game',f),join(out,f))
await Promise.all(assets.map(async name=>put(webp(name),await encodeArt(join(root,'game',name)))))
put(fleet.file,fleet.bytes)
put('game.js',swapArt(fleet.source))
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
<link rel="stylesheet" href="./game.css?v=131">
<link rel="stylesheet" href="./npc-frame.css"><title>配置空位</title></head>
<body data-room-gateway="true">${markup}
<script src="protocol.js"></script><script src="npc-port.js"></script><script src="npc-frame.js"></script>
</body></html>`))
put('protocol.js',load('bridge/protocol.js'))
put('npc-port.js',load('bridge/port.js'))
for(const name of ['npc-frame.css','npc-frame.js','npc-host.js'])put(name,load('site/'+name))
const base='https://kayshen-x.github.io/fog-harbour/'
const policy=[
  "default-src 'none'", "frame-src 'self'", "base-uri 'none'", "form-action 'none'", "style-src 'self'",
  "script-src 'self' https://www.googletagmanager.com",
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
  <meta name="description" content="坐进雾港酒馆，和三个各怀心思的牌手玩一局。OP Nova 3D 诈唬游戏，可直接在线试玩。">
  <meta property="og:title" content="雾港夜局 · Fog Harbour">
  <meta property="og:image" content="${base}badge.png">
  <link rel="preload" as="fetch" href="${fleet.file}" crossorigin="anonymous">
  <link rel="preload" as="image" href="faces.webp">
  <link rel="preload" as="image" href="plates.webp">
  <link rel="icon" type="image/webp" href="./badge.png">
  <title>雾港夜局 · Fog Harbour</title>
  <link rel="stylesheet" href="./game.css?v=131">
</head>
<body>
  <main>
    <canvas id="play" aria-label="雾港夜局。按数字 1 到 5 选牌，空格出牌，Q 质疑，E 窥潮，H 查看规则。"></canvas>
    <p id="status" role="status">正在点亮雾港的船灯…</p>
  </main>
  <script src="npc-host.js"></script>
  ${load('social/panel.html').replace('src="social.js"','src="social.js?v=131"')}
  ${load('site/panel.html')}
  <script src="runtime.js"></script>
  <script src="game.js?v=13-${fleet.file}"></script>
</body></html>`
put('index.html',swapArt(html))
put('.nojekyll','')
put('game.css',swapArt(load('game/game.css')+'\n'+load('site/pages.css')))
const sound=load('bridge/port.js').match(/  \/\/ Original foley,[\s\S]+?(?=  window\.harbourHost=)/)?.[0]
if(!sound)throw Error('Missing local sound effects')
put('pages.js',load('site/pages.js').replace('/* NOVA_SFX */',sound).replace('HAS_FIREBASE_CONFIG',String(!!key)))
const {outputFiles}=buildSync({
  entryPoints:[join(root,'site/analytics.mjs')],bundle:true,platform:'browser',format:'esm',target:'es2020',
  write:false, minify:true, legalComments:'inline',
  nodePaths:[dirname(dirname(require.resolve('firebase/package.json')))],
  define:{FIREBASE_WEB_API_KEY:JSON.stringify(key)}
})
put('analytics.js',outputFiles[0].contents)
for(const name of allowed) if(!existsSync(join(out,name)))throw Error('Incomplete site: '+name)
console.log('Pages ready. Firebase Web configuration: '+(key?'present':'off for local build'))
