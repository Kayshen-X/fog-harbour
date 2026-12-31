// Only the files below go to GitHub Pages. No server, test fixtures, API
// forms or native bridge are part of the public runtime.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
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
const files=[background,...assets,'social.js','SOCIAL-LICENSES.txt','runtime.js','game.js']
mkdirSync(out,{recursive:true})
const allowed=new Set([...files,'index.html','game.css','pages.js','analytics.js','Firebase-LICENSE.txt','LICENSE','OP-Nova-LICENSE.txt','.nojekyll'])
for(const f of readdirSync(out)) if(!allowed.has(f))throw Error('Unexpected file in Pages output: '+f)
for(const f of files)cpSync(join(root,'game',f),join(out,f))
for(const f of ['LICENSE','OP-Nova-LICENSE.txt'])cpSync(join(root,f),join(out,f))
cpSync(join(root,'site/Firebase-LICENSE.txt'),join(out,'Firebase-LICENSE.txt'))
const base='https://kayshen-x.github.io/fog-harbour/'
const policy=[
  "default-src 'none'", "base-uri 'none'", "form-action 'none'", "style-src 'self'",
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
  <link rel="icon" type="image/png" href="./badge.png">
  <title>雾港夜局 · Fog Harbour</title>
  <link rel="stylesheet" href="./game.css">
</head>
<body>
  <main>
    <canvas id="play" aria-label="雾港夜局。按数字 1 到 5 选牌，空格出牌，Q 质疑，E 窥潮，H 查看规则。"></canvas>
    <p id="status" role="status">正在点亮雾港的船灯…</p>
  </main>
  ${load('social/panel.html')}
  ${load('site/panel.html')}
  <script src="runtime.js"></script>
  <script src="game.js"></script>
</body></html>`
put('index.html',html)
put('.nojekyll','')
put('game.css',load('game/game.css')+'\n'+load('site/pages.css'))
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
