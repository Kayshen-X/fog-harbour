"""Compile the sculpting commands to a small 3D first-deal mesh recipe.

Run after changing sculpt.py. No geometry libraries or Python are needed on
the web server. Full-resolution meshes are still exported by OP Nova.
"""
import json
import numpy as np
import sculpt as s

def tint(c):
    return int.from_bytes(np.round(np.clip(s.rgb(c),0,1)*255).astype('uint8').tobytes(),'big')
def vec(v):
    return np.round(np.array(v).reshape(-1)*10000).astype(int).tolist()

def geometry():
    recipes={};ops=[]
    def save(name,*_):
        recipes[name]=ops.copy()
        ops.clear()
    def face(ps,c,reverse=False,ns=None):
        if np.ndim(c)>1:c=np.mean(c,axis=0)
        ops.append(['f',tint(c),vec(ps[::-1] if reverse else ps)])
    def orb(c,x,y,z,w,h=None,d=None,k=12,r=7,T=None):
        if w<.0025:return
        ops.append(['o',tint(c),vec([x,y,z,w,h or w,d or w]),vec(T) if T is not None else 0])
    def rod(c,a,b,w,d=None,k=9):
        if w<.0015:return
        ops.append(['t',tint(c),vec([a,b]),vec([w,d if d is not None else w])])
    def loft(c,rows,k=16,T=None,at=(0,0,0),cap=True,phase=0):
        coords=[];colors=[]
        for row in rows:
            y,w,h,x,z,t=list(row)+[0,0,1][len(row)-3:]
            coords.extend([x,y,z,w,h]);colors.append(tint(s.rgb(c)*t))
        ops.append(['l',colors,vec(coords),min(48, max(8,k*2//3)),int(cap),vec(T) if T is not None else 0,vec(at)])
    def tube(c,points,width,k=10,shine=0):
        n=len(points)
        widths=np.broadcast_to(width,n)
        pick=np.linspace(0,n-1,min(n,86)).round().astype(int)
        col=tint(c) if isinstance(c,str) else [tint(c[min(len(c)-1,i)]) for i in pick]
        ops.append(['t',col,vec(np.array(points)[pick]),vec(widths[pick])])
    def curl(c,pts,w=.008,end=None,steps=14,k=7):
        ops.append(['b',tint(c),vec(pts),vec([w,end if end is not None else w])])
    def plume(c,points,width,depth,lean=0):
        ops.append(['p',tint(c),vec(points),vec([width,depth])])
    def circle(c,x,y,z,r,w,rx=1,T=None,k=32):
        ops.append(['c',tint(c),vec([x,y,z,r,w,rx]),vec(T) if T is not None else 0])
    def ann(r1,r2,y,c,d=None,h=None,k=112,noise=0):
        ops.append(['a',tint(c),vec([r1,r2,y,y if h is None else h]),tint(c if d is None else d)])
    handlers=[orb,loft,tube,plume,rod,curl,ann,face,save,circle]
    old={fn.__name__:getattr(s,fn.__name__) for fn in handlers}
    try:
        for fn in handlers:setattr(s,fn.__name__,fn)
        s.cast()
        for draw,items in s.prop_layout():
            draw()
            primitives=ops.copy();ops.clear()
            recipes[draw.__name__]=primitives
        for draw,items in s.prop_layout():
            for pose in items:ops.append(['i',draw.__name__,vec(pose)])
        s.table()
    finally:
        for key,fn in old.items():setattr(s,key,fn)
    return recipes
if __name__=='__main__':
    table=geometry()
    output=s.root/'site'/'preview.json'
    output.write_text(json.dumps(table,separators=(',',':'))+'\n')
    print(output,output.stat().st_size)
