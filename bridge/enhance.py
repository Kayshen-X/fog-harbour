"""Add the local bridge, candle lighting and higher-resolution canvas to a clean Nova Web build."""
import pathlib,shutil,subprocess
src=pathlib.Path(__file__).parent
out=src.parent/'game'
social=src.parent/'social'
subprocess.run(['node',src.parent/'tools/bundle-social.mjs'],check=True)
p=out/'index.html'
p.write_text(p.read_text().replace("img-src 'self';","img-src 'self' data:;").replace("default-src 'none';","default-src 'none'; connect-src 'self' https://0.peerjs.com wss://0.peerjs.com;").replace('<title>OP Nova</title>','<title>雾港夜局</title><link rel="icon" type="image/png" href="badge.png">').replace('<script src="runtime.js"></script>',(social/'panel.html').read_text()+(src/'panel.html').read_text()+'<script src="runtime.js"></script>'))
q=out/'game.css'
q.write_text(q.read_text()+(src/'panel.css').read_text()+(social/'panel.css').read_text())
for file in ('port.js','protocol.js','badge.png'):shutil.copy2(src/file,out/file)
p=out/'game.js'
s=p.read_text()
def edit(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
edit('out vec3 N,C,LND;', 'out vec3 N,C,LND,worldPos;')
edit('vec3 lq=wp-lEye;', 'worldPos=wp; vec3 lq=wp-lEye;')
edit('in vec3 N,C,LND;', 'in vec3 N,C,LND,worldPos;')
edit('vec3 c=C*(ambient+(1.1-ambient)*d*(1.-sh));','''vec3 c=C*(ambient*vec3(.81,.80,.96)+(1.13-ambient)*d*(1.-sh)*vec3(1.11,1.03,.96));
        vec3 w=worldPos;
        vec3 view=normalize(vec3(0.,1.6,3.42)-w);
        float fEdge=pow(1.-max(0.,dot(view,n)),3.);
        vec3 tint=vec3(1.,.44,.12);
        float cool=clamp(-.7*n.x-.7*n.z+.14,0.,1.);
        c+=fEdge*cool*vec3(.068,.18,.21);
        c+=fEdge*max(0.,n.x-n.z)*vec3(.16,.064,.024);
        for(int i=0;i<3;i++){
          vec3 lamp=i==0?vec3(-1.14,.24,-1.25):i==1?vec3(1.185,.22,-1.213):vec3(-1.544,.24,.98);
          vec3 q=lamp-w;
          float e=1./(.21+3.8*dot(q,q));
          float reflected=max(0.,dot(n,normalize(q)));
          c+=tint*e*(.13+.53*reflected)*(.21+.8*C);
          c+=tint*e*.18*pow(max(0.,dot(n,normalize(q+view))),19.);
        }
        if(w.y<.047) {
          vec2 a=w.xz;
          float radial=length(a);
          float shade=0.;
          shade+=exp(-60.*dot(a-vec2(-1.21,.88),a-vec2(-1.21,.88)));
          shade+=exp(-48.*dot(a-vec2(1.187,.918),a-vec2(1.187,.918)));
          shade+=exp(-46.*dot(a-vec2(1.47,.92),a-vec2(1.47,.92)));
          shade+=exp(-42.*dot(a-vec2(.76,.04),a-vec2(.76,.04)));
          c*=1.-.69*shade;
          c*=1.-.20*smoothstep(1.13,1.7,radial);
          float grain=fract(sin(dot(floor(a*511.),vec2(12.9898,78.233)))*43758.5453);
          c+=vec3(.013,.013,.011)*(grain-.5);
        }''')
edit('Math.max(12, Math.min(34,','Math.max(3.55, Math.min(5,')
edit('Math.min(2, (host ? m.pixelRatio : window.devicePixelRatio) || 1, 2048 /','Math.min(2, Math.max(1.35, (host ? m.pixelRatio : window.devicePixelRatio) || 1), 2048 /')
for check in ('if (hidden || e.altKey','if (e.altKey'):
    if check in s:
        edit(check,'if (hidden || window.fogFriends?.busy() || e.altKey')
        break
edit('if (!hidden && !end) {','if (!hidden && !end && !window.harbourHost.busy() && (!window.fogFriends?.busy() || last==null)) {')
edit('window.addEventListener("blur", clear);','window.addEventListener("blur", clear); window.addEventListener("fog-modal", clear);')
from expression import inject
inject(edit)
import json
packs=json.loads((src/'atlas.json').read_text())
for art in [p[1] for p in packs]+['settings.png','portraits.png','logbook.png','insignia.png']:
    shutil.copy2(src.parent/'美术'/art,out/art)
# Define virtual texture regions for the game without modifying Nova itself.
edit('const W = data.portrait','''const atlas=Object.create(null);
function sheet(name,url,regions){
  const source=data.files.length;data.files.push({url});data.roles[name]=source;
  regions.forEach((uv,index)=>{
    const id=data.files.length;data.roles[name+index]=id;
    atlas[id]={source,uv};data.files.push({});
  });
}
sheet("badge","badge.png",[]);
for(const [role,url,frames] of ''' +json.dumps(packs)+''')sheet(role,url,frames);
const W = data.portrait''')
edit('let image = images[id];','const region=atlas[id]; let image = images[region?region.source:id];')
edit('ctx.drawImage(image, -w / 2, -h / 2, w, h);','''if(region){
    const card=region.source===data.roles.face;
    if(card) {
      ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,6);ctx.clip();
    }
    ctx.drawImage(image,...region.uv,-w/2,-h/2,w,h);
  } else ctx.drawImage(image, -w/2,-h/2,w,h);''')
edit(' + size + "px sans-serif";', ''' + size + ((weight>=730||size>=24) ? 'px "Songti SC","STSong","Noto Serif CJK SC",serif' : 'px "PingFang SC",system-ui,sans-serif');''')
p.write_text(s)
