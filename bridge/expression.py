"""Small vertex rigs for three faces in the Nova WebGL 2 renderer."""
import json
from pathlib import Path
def inject(edit):
    rigs=json.loads(Path(__file__).with_name('eyes.json').read_text())
    src=['#if __VERSION__ >= 300','  if(swim.y<0.){','    float t=swim.x;']
    for i,(name,centre) in enumerate(zip(['lynx','owl','ram'],[.013,.015,.001]),1):
        (l,liris,lend),(r,riris,rend)=rigs[name]
        src.append(f"""
        if(swim.y=={-i}.0){{
          int j=gl_VertexID;
          if((j>={l}&&j<{lend})||(j>={r}&&j<{rend})){{
            float cycle=mod(t+{i*.679:.3f},{[3.17,4.52,3.98][i-1]});
            float blink=1.-smoothstep(.013,.113,abs(cycle-.341));
            float squint={['.08+.055*sin(t*1.9)','.1','0.111+.048*sin(t*2.)'][i-1]};
            if((j>={liris} && j<{lend})||(j>={riris}&&j<{rend})){{
              float aim=tanh(3.*sin(t*1.9+{i}.))*.006+sin(t*.72)*.003;
              p.x+=aim;
              p.y+=tanh(2.4*sin(t*1.47+{i}.))*.005-.004;
              p.z-=aim*sign(p.x)*.24;
            }}
            p.y={centre}+(p.y-{centre})*(1.-squint)*(1.-.91*blink)-.013*blink;
            p.z-=.006*blink;
          }}
        }}
""")
    src+=['  }','#endif']
    edit('vec3 worldPoint(vec3 p) {','vec3 worldPoint(vec3 p) {\n'+'\n'.join(src))
    edit('function emitGeometry(commands, dt, advance) {','let livingTime=0;\n  function emitGeometry(commands, dt, advance) {')
    edit('const [, x, y, z, tx, ty, tz, fov, ortho] = camera;','livingTime+=dt; const [, x, y, z, tx, ty, tz, fov, ortho] = camera;')
    edit('const sc = c[5] / model.scale;', '''const sc = c[5] / model.scale;
        const faceId = c[1]==='lynx'?1:c[1]==='owl'?2:c[1]==='ram'?3:0;
        if(faceId)gl.uniform2f(wave,livingTime,-faceId);''')
    edit('if (k === "swim") gl.uniform2f(wave, 0, 0);','if (faceId || k === "swim") gl.uniform2f(wave, 0, 0);')
