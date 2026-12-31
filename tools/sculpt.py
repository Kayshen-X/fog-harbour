"""Bake original low-poly geometry and vertex-painted finishes into 3D Nova assets."""
from pathlib import Path
import numpy as np
import math, json, struct, random
from math import cos, sin, pi
A=np.array
root=Path(__file__).resolve().parents[1]
random.seed(33451)
U, V, Z = np.eye(3)
def unit(a):return a/max(np.linalg.norm(a),1e-10)
def rgb(c):
    if isinstance(c,str):return np.array(list(bytes.fromhex(c)))/255.
    return A(c)
def rot(a,b=0,d=0):
    return A([[cos(a),0,sin(a)],[0,1,0],[-sin(a),0,cos(a)]]) @ A([[1,0,0],[0,cos(b),-sin(b)],[0,sin(b),cos(b)]]) @ A([[cos(d),-sin(d),0],[sin(d),cos(d),0],[0,0,1]])
pos=[];norm=[];col=[];idx=[];dims={};eyes=[];rigs={}
def face(ps,c,reverse=False,ns=None):
    ps=np.array(ps)
    n=np.cross(ps[1]-ps[0],ps[2]-ps[0])
    if np.linalg.norm(n)<1e-10:return
    l=len(ps);j=len(pos)
    n=unit(n)*(-1 if reverse else 1)
    pos.extend(ps)
    norm.extend([n]*l if ns is None else ns)
    c=rgb(c);col.extend([c]*l if c.ndim==1 else c)
    for m in range(1,l-1):idx.extend([j,j+m+1,j+m] if reverse else [j,j+m,j+m+1])
def loft(c,rows,k=16,T=None,at=(0,0,0),cap=True,phase=0):
    # y, width, depth, optional offsets, optional tint
    rings=[];colors=[]
    for row in rows:
        y,w,h,x,z,t=(list(row)+[0,0,1][len(row)-3:])
        a=phase+np.arange(k)*2*pi/k
        p=A([x+w*np.cos(a),np.full(k,y),z+h*np.sin(a)]).T
        rings.append((p if T is None else p@T.T)+at);colors.append(rgb(c)*t)
    # Tangents follow the real silhouette, including non-circular and
    # offset sections. Keep cap edges crisp for brass bands and hems.
    R=np.array(rings)
    N=np.cross(np.gradient(R,axis=0),np.roll(R,-1,axis=1)-np.roll(R,1,axis=1))
    N/=np.maximum(1e-8,np.linalg.norm(N,axis=2,keepdims=True))
    for j,(a,b) in enumerate(zip(rings,rings[1:])):
        for i in range(k):
            u=(i+1)%k
            face([a[i],b[i],b[u],a[u]],[colors[j],colors[j+1],colors[j+1],colors[j]],ns=[N[j,i],N[j+1,i],N[j+1,u],N[j,u]])
    if cap:
        for j in (0,-1):face(rings[j],colors[j],j==-1)
def orb(c,x,y,z,w,h=None,d=None,k=12,r=7,T=None):
    if h==None:h=w
    if d==None:d=w
    if max(w,h,d)>.062:k=max(k,24);r=max(r,14)
    loft(c,[(h*sin(a),w*cos(a),d*cos(a),0,0,.86+.14*cos(a)+.1*sin(a)) for a in np.linspace(-1.55,1.55,r+1)],k,T,(x,y,z))
def rod(c,a,b,w,d=None,k=9):
    if d is None:d=w
    a=A(a);v=A(b)-a;y=unit(v);x=unit(np.cross(y,Z if abs(y[2])<.91 else U))
    loft(c,[(0,w,w),(np.linalg.norm(v),d,d)],k,A([x,y,np.cross(x,y)]).T,a)
def path(c,pts,w=.009,k=7):
    for a,b in zip(pts,pts[1:]):rod(c,a,b,w,k=k)
def patch(c,pts,t=.01):
    # Small faceted leather or feather plate, front facing
    hub=np.mean(pts,axis=0)+[0,0,t]
    for a,b in zip(pts,pts[1:]+pts[:1]):
        face([hub,a,b],c,np.cross(A(a)-hub,A(b)-hub)[2]<0)
def box(c,x,y,z,w,h,d,T=None):
    cube=np.array([[u*w,v*h,s*d] for u in (-.5,.5) for v in (-.5,.5) for s in (-.5,.5)])
    if T is not None:cube=cube@T.T
    for f in [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]:
        face(cube[f]+[x,y,z],c)
def circle(c,x,y,z,r,w,rx=1,T=None,k=32):
    a=np.linspace(0,2*pi,k+1);p=np.array([np.cos(a)*r*rx,np.sin(a)*r,np.zeros(k+1)]).T
    path(c,list((p if T is None else p@T.T)+[x,y,z]),w,5)
def tube(c,points,width,k=10,shine=0):
    # A transported cross section keeps spiral horns and metal rims continuous.
    p=A(points);v=np.gradient(p,axis=0)
    v/=np.linalg.norm(v,axis=1,keepdims=True)
    ref=U if abs(v[0,2])>.86 else Z
    ring=[];N=[]
    for i,axis in enumerate(v):
        u=unit(np.cross(axis,ref));ref=unit(np.cross(u,axis))
        ns=A([ref*cos(a)+u*sin(a) for a in np.arange(k)*2*pi/k])
        N.append(ns);ring.append(p[i]+ns*(width[i] if isinstance(width,(list,np.ndarray)) else width))
    for j,(a,b) in enumerate(zip(ring,ring[1:])):
        for i in range(k):
            l=(i+1)%k
            cc=rgb(c if isinstance(c,str) else c[j])*(1+shine*cos((i-1)*pi*2/k))
            face([a[i],a[l],b[l],b[i]],cc,ns=[N[j][i],N[j][l],N[j+1][l],N[j+1][i]])
    face(ring[0],c if isinstance(c,str) else c[0],True);face(ring[-1],c if isinstance(c,str) else c[-1])
def curl(c,pts,w=.008,end=None,steps=14,k=7):
    points=[]
    for t in np.linspace(0,1,steps):
        v=A(pts)
        while len(v)>1:v=(1-t)*v[:-1]+t*v[1:]
        points.append(v[0])
    tube(c,points,np.linspace(w,end if end is not None else w,steps),k)
def shade(p,n,c,idx):
    # Vertex occlusion from multiple orthographic views. Fill sparse areas of
    # each depth map using triangle centres, edge samples and a 1-pixel dilation.
    cells=140
    tri=p[np.array(idx).reshape(-1,3)]
    samples=np.vstack([p,tri.mean(1),(tri[:,0]+tri[:,1])/2,(tri[:,0]+tri[:,2])/2,(tri[:,1]+tri[:,2])/2])
    s=(p.max(0)-p.min(0)).max()
    samples=(samples-(p.max(0)+p.min(0))*.5)/s
    ao=np.zeros(len(p));wt=np.zeros(len(p))
    for i in range(24):
        y=(i+.5)/12-1;a=2.39996323*i
        f=A([cos(a)*math.sqrt(1-y*y),y,sin(a)*math.sqrt(1-y*y)])
        u=unit(np.cross(f,V));v=np.cross(f,u)
        q=samples@A([u,v,f]).T
        x,z=np.clip(((q[:,:2]+1)*cells).astype(int),1,cells*2-2).T
        depth=np.full((2*cells,2*cells),-3.)
        np.maximum.at(depth,(x,z),q[:,2])
        depth=np.maximum.reduce([depth,np.roll(depth,1,0),np.roll(depth,-1,0),np.roll(depth,1,1),np.roll(depth,-1,1)])
        gap=depth[x[:len(p)],z[:len(p)]]-q[:len(p),2]
        light=np.maximum(0,(n*f).sum(1))**1.2
        ao+=light*np.clip((gap-.015)*65,0,1)*np.clip(1.35-gap*2,0,1)
        wt+=light
    dark=(ao/np.maximum(wt,.01))[:,None]
    return np.clip(c*(1-dark*[.61,.71,.69]),0,1)
def save(name,description):
    p=np.array(pos,dtype='<f4');n=A(norm,dtype='<f4')
    c=np.clip(A(col),0,1)
    if name not in ('table','card','lamp'):
        lit=shade(p,n,c,idx)
        for start,rim,end in eyes:
            lit[start:end]=c[start:end]*.91+lit[start:end]*.09
        c=lit
    # Index identical vertices instead of duplicating a vertex per quad.
    values=np.hstack([p,n,c]).round(6)
    _,keep,remap=np.unique(values,axis=0,return_index=True,return_inverse=True)
    order=np.argsort(keep);keep=keep[order]
    p=p[keep];n=n[keep];c=c[keep];indices=np.argsort(order)[remap.ravel()[A(idx)]]
    if eyes:
        rigs[name]=[np.searchsorted(keep,segment).tolist() for segment in eyes]
        eyes.clear()
    c=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4).astype('<f4')
    lo=p.min(0);hi=p.max(0);size=(hi-lo).max()
    dims[name]=[round(float(v),6) for v in [*((hi+lo)/2),size]]
    views=[];acc=[];binary=b''
    for a in [p,n,c,np.array(indices,dtype='<u4')]:
        block=a.tobytes()
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(block),target=34963 if a.ndim==1 else 34962))
        acc.append(dict(bufferView=len(acc),componentType=5125 if a.ndim==1 else 5126,count=len(a),type='SCALAR' if a.ndim==1 else 'VEC3'))
        binary+=block
    acc[0].update(min=lo.tolist(),max=hi.tolist())
    doc=dict(asset=dict(version='2.0',generator='Fog Harbour Workshop'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=description)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,COLOR_0=2),indices=3,material=0)])],materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.8))],buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=acc)
    s=json.dumps(doc,separators=(',',':')).encode();s+=b' '*(-len(s)%4)
    (root/'project'/(name+'.glb')).write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(s)+len(binary),len(s),0x4e4f534a)+s+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(name,len(idx)//3,dims[name]);pos.clear();norm.clear();col.clear();idx.clear()
gold='e7ad55';glint='ffe8a4';brass='a06533';ivory='ffe2b4';ink='1b1521';white='fff8d9'
sides=(-1,1)
def eye(x,y,z,r,s,iris,pupil=.54):
    x*=s;T=rot(.235*s)
    start=len(pos)
    def eyeOrb(c,u,v,t,w,h,d,k=20,rows=9):
        xyz=A([x,y,z])+T@(A([u,v,t])*r)
        orb(c,*xyz,w*r,h*r,d*r,k,rows,T)
    eyeOrb('311c20',0,0,.03,1.21,1.19,.54)
    eyeOrb('150f1a',0,0,.19,1.14,1.1,.52)
    eyeOrb('e6ba82',0,-.055,.279,1.044,.94,.46)
    rim=len(pos)
    eyeOrb('170f17',0,0,.346,1.035,1.012,.454)
    palette={'7edfc1':['085166','18ad99','89ffd6'],'ffb630':['ab4920','f6a11f','fff68a'],'efae43':['664428','b27535','ffcc74']}[iris]
    # Three nested iris rings, radial highlights and corneal reflections.
    eyeOrb(palette[0],0,0,.478,.975,.955,.343)
    eyeOrb(palette[1],0,-.083,.528,.88,.854,.344)
    eyeOrb(palette[2],0,-.185,.637,.766,.675,.25)
    eyeOrb('120f1c',0,.034,.693,pupil,.712,.264)
    def pt(a,b,d):return A([x,y,z])+T@(A([a,b,d])*r)
    for i in range(9):
        a=pi*(1.145+.088*i)
        rod(palette[1],pt(.639*cos(a),.718*sin(a),.795),pt(.78*cos(a),.828*sin(a),.77),r*.013,k=4)
    eyeOrb('faffff',-.233,.256,.955,.157,.167,.068,12,7)
    eyeOrb('ffffc9',.123,.505,.892,.077,.081,.05,9,6)
    eyeOrb('ffe4a3',.38,-.394,.91,.085,.064,.029,9,5)
    eyes.append([start,rim,len(pos)])
def plume(c,points,width,depth,lean=0):
    # A softly convex, curved feather with tapered tips and a raised shaft.
    arc=np.linspace(0,1,13)
    curve=[]
    for t in arc:
        v=A(points)
        while len(v)>1:v=(1-t)*v[:-1]+t*v[1:]
        curve.append(v[0])
    path=A(curve)
    axis=np.gradient(path,axis=0);axis/=np.linalg.norm(axis,axis=1,keepdims=True)
    b=np.cross(axis,Z);b/=np.linalg.norm(b,axis=1,keepdims=True)
    h=np.cross(b,axis)
    rings=[];normals=[]
    for j,t in enumerate(arc):
        radius=width*(.013+(.48+.99*sin(pi*t))*(1-t)**.58)
        a=np.arange(12)*pi/6+lean
        n=np.cos(a)[:,None]*b[j]+np.sin(a)[:,None]*h[j]
        rings.append(path[j]+(np.cos(a)[:,None]*b[j]+depth*np.sin(a)[:,None]*h[j])*radius)
        normals.append(n)
    for j in range(len(rings)-1):
        for i in range(12):
            u=(i+1)%12
            f=[(j,i),(j,u),(j+1,u),(j+1,i)]
            face([rings[v][m] for v,m in f],[rgb(c)*(.78+.36*arc[v]) for v,m in f],ns=[normals[v][m] for v,m in f])
    face(rings[0],c)
def cat():
    loft('d46a2b',[(-.31,.1,.13,0,0,.66),(-.24,.286,.248,0,0,.91),(-.16,.362,.294),(-.08,.393,.316),(0,.384,.33),(.10,.357,.313,0,0,1.09),(.176,.331,.26,0,-.013,1.14),(.25,.242,.2),(.29,.05,.07)],32)
    # Weathered vermilion silk and knot tied behind the left ear.
    for y,h,shadeC in [(.151,.091,'8d2031'),(.176,.046,'b7292d'),(.228,.012,'efad4e'),(.151,.009,'fbc983')]:
        u=.41-(y-.15)*.61;v=.349-(y-.15)*.66
        lift={'8d2031':0,'b7292d':.006,'efad4e':.009,'fbc983':.009}[shadeC]
        loft(shadeC,[(y,u+lift,v+lift),(y+h,u-.61*h+lift,v-.66*h+lift)],48,rot(0,0,.088),cap=False)
    for j in range(9):
        a=(j-4)*.269;u=.392*cos(.5*a)
        orb('ef9852',.389*sin(a),.195+.033*sin(a),.329*cos(a),.008,.012,.008,7,5)
    orb('aa252e',-.352,.136,.128,.077,.068,.071)
    for j in range(2):
        curl(['9e252e','cc382d'][j],[(-.37,.136,.128),(-.52,.203-j*.14,.12),(-.506,.007-j*.13,.097),(-.63+.055*j,.072-j*.139,.025)],.049,.003)
    for s in sides:
        def pt(x,y,z):return (s*x,y,z)
        # triangular ears, russet tufts and pale ruff
        loft('b64a25',[(.092,.177,.156,.244*s,-.022,1),(.26,.125,.11,.286*s,-.031,1.12),(.444,.04,.04,.347*s,-.05,.48),(.503,.005,.008,.366*s,-.06,.24)],10)
        patch('5a2430',[pt(.167,.19,.126),pt(.36,.408,.011),pt(.39,.144,.086)],.023)
        patch('f79469',[pt(.19,.166,.138),pt(.339,.343,.06),pt(.358,.174,.106)])
        for n in range(3):
            rod('301c20',pt(.33+.016*n,.402,.0),pt(.35+.039*n,.543-.024*n,-.042),.021,.001)
        for n in range(3):
            a=.11-n*.083
            patch(['de6127','f79d53','fff1c9'][n],[pt(.235,a,.218),pt(.46-n*.025,a-.078,.053),pt(.316,a-.138,.14),pt(.212,a-.112,.254)],.031)
        for n in range(3):
            x=.055+n*.111
            curl('74311f',[pt(x,.151,.30-.036*n),pt(x+.006,.12,.324-.037*n),pt(x-.028,.081,.325-.036*n)],.022,.001)
        for j in range(4):
            curl(['c85525','e37127','f9a750','ffe6b7'][j],[pt(.259,.08-j*.071,.175),pt(.383,.061-j*.066,.211),pt(.411+.021*sin(j*2),.052-j*.079,.179),pt(.477-.017*j,.08-j*.112,.104)],.064,.002,11,9)
        for i in (0,1):
            patch('57212b',[pt(.39,.018-i*.084,.085),pt(.411,-.021-i*.084,.119),pt(.248,-.04-i*.075,.253)])
        patch('ffdda1',[pt(.033,-.088,.319),pt(.138,-.102,.338),pt(.357,-.077,.239),pt(.407,-.199,.121),pt(.218,-.281,.152),pt(.09,-.254,.277)],.041)
        eye(.153,.013,.291,.093,s,'7edfc1',.39)
        p=[pt(.047,.055,.365),pt(.128,.064,.364),pt(.257,.131,.271),pt(.201,.144,.302),pt(.079,.104,.354)]
        curl('442027',[pt(.051,.068+.01*s,.363),pt(.125,.057+.019*s,.397),pt(.224,.114+.014*s,.334),pt(.293,.102,.241)],.027,.007)
        curl('ffe0a2',[pt(.075,.097,.325),pt(.162,.105,.339),pt(.251,.142,.241)],.015,.002)
        orb('ffe4b4',s*.082,-.157,.338,.125,.084,.092,14,7)
        for i in range(3):
            rod('ffe4af',pt(.139,-.133-i*.027,.403),pt(.412+i*.029,-.108-i*.073,.36-i*.037),.005,.0015,5)
            orb('834832',s*(.111+.024*(i%2)),-.132-.023*i,.426-.008*(i%2),.0065,k=6,r=3)
    orb('f5cb97',0,-.223,.301,.128,.053,.077)
    loft('381524',[(-.172,.009,.012,0,.444),(-.14,.056,.029,0,.443),(-.112,.067,.027,0,.438),(-.10,.049,.015,0,.428)],18)
    curl('4a2030',[(0,-.156,.45),(0,-.182,.427),(0,-.2,.414)],.008,.005)
    for s in sides:
        curl('4d1e27',[(0,-.191,.419),(.056*s,-.225,.42),(.093*s,-.217,.416),(.125*s,-.182+.018*s,.41)],.008,.003)
    orb('fff7cf',-.039,-.111,.46,.014,.005,.006,k=8,r=4)
    rod('803e38',(-.048,-.112,.444),(.033,-.112,.448),.006)

    # One curved ivory tooth shows in the lopsided grin.
    rod('fff9da',(.088,-.212,.409),(.087,-.246,.399),.015,.002,10)
    circle(gold,-.401,.136,.172,.07,.013,.75)
    for s in sides:
        for i in range(3):
            x=.244+i*.054
            curl('833d22',[(s*x,-.046-i*.041,.247-i*.031),(s*(x+.077),-.017-i*.052,.229-i*.03),(s*(x+.11),-.005-i*.064,.14)],.015,.002,9,6)
        for j in range(4):
            plume(['fff1d2','f7cd90'][j%2],[(.16*s,-.138-j*.024,.292-j*.018),(.25*s,-.15-j*.037,.314-j*.016),((.389-j*.018)*s,-.156-j*.049,.188-j*.015)],.043,.56)

    orb('fff1a7',-.397,.189,.177,.019)
    orb('42d8ba',-.401,.037,.172,.016,.028,.016)
    rod(gold,(-.401,.068,.172),(-.401,.012,.172),.016,.002)
    save('lynx','Copper · lynx')
def owl():
    orb('d1a26d',0,.004,-.018,.419,.319,.313,28,15)
    for s in sides:
        def pt(x,y,z):return(s*x,y,z)
        orb('edc18c',s*.142,.005,.116,.224,.257,.174,18,10,rot(.24*s,0,-s*.24))
        orb('fff1cb',s*.14,.006,.139,.194,.224,.159,18,9,rot(.22*s,0,-s*.24))
        orb('ffe6bd',s*.14,-.143,.171,.189,.115,.118,20,10)
        eye(.153,.015,.264,.116,s,'ffb630',.57)
        # Cheek fans, one scalloped row under each eye, downy brow.
        for j in range(6):
            h=.036-.036*j
            plume(['e6bc89','f8d69e','fff2cb'][j%3],[pt(.193,h,.138),pt(.331,h-.042,.211),pt(.404+.04*sin(pi*j/5)-.013*j,h-.046,.072)],.061,.61)
        for j in range(6):
            xx=.094+.029*j
            plume(['ffe5b4','fff4d9'][j%2],[pt(xx-.04,-.096-.009*j,.309-.014*j),pt(xx,-.211+.004*j,.293-.007*j),pt(xx+.092,-.286+.011*j,.217-.011*j)],.046,.65)
        for j in range(4):
            y=.159+.044*j
            plume(['cf9661','f2c98b','fff1cd','ffe9c1'][j],[pt(.018,.035+.014*j,.386),pt(.143,.132+.003*j,.421),pt(.264,.069+.031*j,.328),pt(.424-.028*j,y,.209)],.053,.56)
        plume('fff6db',[pt(.013,.052,.384),pt(.175,.198,.368),pt(.269,.114,.341),pt(.365,.198,.275)],.041,.52)
        plume('fff6db',[pt(.015,-.07,.339),pt(.17,-.121,.36),pt(.262,-.144,.34),pt(.344,-.061,.237)],.037,.61)
        for j in range(3):
            plume('ffdfb1',[pt(.077+j*.051,-.213,.233),pt(.106+j*.062,-.323,.212),pt(.139+j*.066,-.326+.019*j,.165)],.044,.61)
    loft('f2a02a',[(-.194,.003,.009,0,.387,.52),(-.126,.04,.051,0,.393,.83),(-.05,.077,.076,0,.364),(-.004,.048,.04,0,.346,1.3),(.029,.006,.012,0,.328)],18)
    rod('ffcb61',(0,.011,.369),(0,-.068,.444),.009,.004)
    # Lacquered captain's bicorne with two swept wings
    hat='24304a'
    loft(hat,[(.185,.432,.323),(.242,.402,.326),(.434,.288,.244),(.484,.14,.12)],18)
    for s in sides:
        def pt(x,y,z):return(s*x,y,z)
        # Swept bicorne, fully dimensional rather than a thin front sheet.
        brim=[];edge=[]
        for t in np.linspace(0,1,29):
            x=.609*t
            z=.367-.222*t*t
            y=.522-.256*(sin(t*pi*.56)**2)+.048*t**6
            brim.append(pt(x,y,z))
            edge.append(pt(x*.954,.197-.066*t*t,z+.014))
        for j in range(28):
            a,b,c,d=brim[j],brim[j+1],edge[j+1],edge[j]
            face([a,b,c,d],[rgb(v) for v in ['263153','212845','171f36','1c2039']],s>0)
            face([a,b,A(b)-[0,0,.076],A(a)-[0,0,.076]],'403246',s<0)
        tube('f9c664',brim,.016,9)
        tube('cf8035',edge,.013,8)
        tube('ffe3a3',[A(v)+[0,-.021,.008] for v in brim],.004,6)
        curl(gold,[brim[-1],pt(.647,.172,.158),edge[-1]],.017)
        for j in range(3):
            curl('e8b762',[pt(.388,.194,.314),pt(.388+.02*j,.258,.309),pt(.302+.049*j,.283,.304)],.005,.002)
    for j in range(3):
        curve=[(-.292,.404-.038*j,.19),(-.138,.442-.047*j,.33),(.138,.442-.047*j,.33),(.292,.404-.038*j,.19)]
        curl('eaa94e',curve,.006,k=6)
    orb(brass,0,.319,.373,.09,.09,.028)
    orb('852635',0,.319,.393,.068,.068,.019)
    for s in sides:
        patch(glint,[(0,.399,.416),(.024*s,.34,.416),(.071*s,.32,.416),(.019*s,.303,.416),(0,.238,.416)])
    for s in sides:
        for i in range(5):
            x=(.122+.045*i)*s;y=.316-.002*i;z=.396-.018*i
            curl('ca8e39',[(x,y,z),(x+.018*s,y+.04,z),(x+.046*s,y+.066,z-.023)],.012,.002,6,6)
            curl('e4ac54',[(x,y,z),(x+.03*s,y-.035,z),(x+.063*s,y-.045,z-.026)],.011,.001,6,6)
        curl('f3c561',[(.085*s,.31,.405),(.254*s,.311,.345),(.39*s,.333,.261)],.006,.003)
    circle(gold,0,.319,.395,.087,.009)
    orb('dc1237',0,.318,.424,.039)
    orb('feebb4',-.008,.334,.446,.008)
    for j in range(8):
        a=j*pi/4
        rod('ffd365',(.029*cos(a),.318+.029*sin(a),.417),(.071*cos(a),.318+.071*sin(a),.413),.011,.001,7)
    curl(gold,[(.264,.291,.192),(.347,.449,.193),(.488,.553,.165),(.59,.546,.1)])
    for i in range(6):
        x=.292+.039*i;y=.345+.063*i-.005*i*i
        patch(['ca3035','f55235'][i%2],[(x,y,.18),(x+.064,y+.056,.182),(x+.086,y+.163-.014*i,.15),(x+.013,y+.084,.17)],.012)
    for j in range(13):
        t=j/13
        x=.30+.27*t;y=.349+.362*t-.179*t*t
        curl(['f45b39','ae2531','e04232'][j%3],[(x,y,.176),(x+.014,y+.084,.18),(x+.083,y+.103-.078*t,.157)],.022,.002,8,7)
    for j in range(5):
        plume(['a51231','dc2542','cf1537','ff435a','e51e34'][j],[(.344,.267,.121),(.345,.5,.195),(.526,.661-j*.019,.104),(.646-j*.026,.484-.017*j,.101)],.042,.65)
    save('owl','Tide · owl')
def ram():
    loft('514153',[(-.349,.127,.174),(-.243,.215,.241),(-.067,.319,.285),(.134,.337,.283),(.25,.266,.202),(.309,.146,.145)],18)
    for s in sides:
        def pt(x,y,z):return(s*x,y,z)
        patch('967065',[pt(.24,.048,.1),pt(.526,.057,-.08),pt(.455,-.065,.029),pt(.285,-.114,.073)])
        # ridged spiral horns
        def arc(a):
            r=.276-.031*a
            return pt(.345+r*cos(2.81-a),.091+r*sin(2.81-a),-.012+.035*a)
        route=np.linspace(0,5.91,111)
        width=(.139-.0203*route)*(1-.056*np.cos(25*route))
        colors=[rgb('c28342')*(.99+.13*cos(t*25+1.6)+.11*sin(t*4)) for t in route]
        tube(colors,[arc(t) for t in route],width,18,.17)
        for t in [1.32,1.47,3.55]:
            v=np.linspace(t,t+.084,5)
            tube(['93572a','ffd26a','ffc251','8c4b26'],[arc(k) for k in v],[(.139-.0203*k)*1.12 for k in v],18)
        for j in range(5):
            x=.231-j*.041
            orb(['d7ba94','eacfa5','f7e3c2'][j%3],x*s,.25+.042*sin(j*1.3),.172+.019*sin(j),.071,.079,.066,14,9)
            plume(['e0b48d','ffdfaa'][j%2],[pt(x,.306,.197),pt(x+.082,.301+.056*cos(j),.269),pt(x-.025,.198+.021*sin(j*3),.257)],.05,.82)
        for i in range(3):
            x=.051+i*.082
            orb('d7bba4',s*x,.231+.026*cos(i*2),.147,.112,.108,.087,10,6)
        eye(.146,.001,.235,.081,s,'efae43',.597)
        patch('e8cba3',[pt(.056,.074,.344),pt(.188,.123,.297),pt(.29,.12,.202),pt(.177,.067,.326),pt(.081,.042,.348)],.017)
        circle('86401d',.148*s,-.013,.349,.112,.014,1,rot(.275*s),36)
        circle(glint,.148*s,-.013,.36,.112,.0078,1,rot(.275*s),36)
        curl('fff0bd',[pt(.049,.067+.01*s,.346),pt(.127,.151+.031*s,.352),pt(.258,.135+.023*s,.281),pt(.301,.09,.211)],.025,.002)
        curl('d9af8a',[pt(.072,.081,.346),pt(.145,.172,.322),pt(.264,.167,.244)],.028,.002)
        for j in range(5):
            plume(['c59973','dfa772','ddbb8a','f1d8a1','fff2d6'][j],[pt(.161-.025*j,-.199,.295),pt(.183-.022*j,-.305,.275+.013*j),pt(.076+.03*j,-.385,.285+.013*j),pt(.173-.026*j,-.356-.027*j,.297)],.057,.63)
        curl('d4ac8b',[pt(.005,-.186,.398),pt(.091,-.177,.412),pt(.155,-.295,.351),pt(.222,-.166,.259)],.037,.003)
        curl('f6e1bb',[pt(.006,-.174,.408),pt(.109,-.172,.432),pt(.16,-.271,.351),pt(.257,-.168,.278)],.024,.001)
        if s==1:
            for j in range(12):orb(gold,.254+.015*sin(j*.46),-.032-.022*j,.316-.008*j,.011,k=7,r=4)
        rod(brass,pt(.25,-.006,.304),pt(.34,.058,.086),.012)
        for n in range(3):
            xx=n*.048
            patch(['ead5b4','d3b39a','ae907f'][n],[pt(.0+xx,-.211,.324),pt(.13+xx,-.171,.263),pt(.043+xx*1.23,-.475+xx,.242)],.034)
    curl(gold,[(-.044,-.008,.389),(0,.038,.394),(.044,-.008,.389)],.011)
    orb('80616a',0,-.156,.278,.171,.13,.129)
    for s in sides:orb('201a2b',s*.055,-.145,.395,.035,.019,.014,T=rot(0,0,-s*.39))
    path(ink,[(-.099,-.221,.371),(0,-.212,.39),(.099,-.221,.371)],.008)
    save('ram','Ledger · ram')
def torso(kind,coat,lapel,shirt):
    loft(coat,[(-.46,.435,.272,0,0,.4),(-.01,.432,.291,0,0,.86),(.287,.504,.286),(.384,.434,.254),(.46,.235,.167)],16)
    loft(shirt,[(.017,.141,.046,0,.263),(.386,.22,.094,0,.227),(.493,.171,.134,0,.151)],12)
    for s in sides:
        def p(x,y,z):return (x*s,y,z)
        edge=[p(.073,-.024,.306),p(.359,.273,.229),p(.244,.319,.319),p(.391,.437,.217),p(.253,.542,.203)]
        patch(lapel,edge,.038)
        path(gold,edge,.009)
        curl('e0a550',[p(.11,-.013,.331),p(.215,.195,.319),p(.312,.347,.257),p(.181,.47,.252)],.006,.004)
        for j in range(6):
            v=.12+.031*j;z=.333-.009*j
            curl('dfb577',[p(v,.051+j*.042,z),p(v+.053,.063+j*.042,z+.026),p(v+.029,.088+j*.042,z+.004)],.005,.002,5,5)
        for j in range(3):
            orb(gold,s*(.194+j*.046),.037+j*.062,.303-.024*j,.022,.022,.012,8,5)
        if kind=='owl':
            orb(brass,*p(.461,.37,.038),.201,.059,.203)
            orb(gold,*p(.461,.4,.044),.185,.043,.189)
            for j in range(9):
                a=j*.33
                x=.461+.18*cos(a);z=.038+.194*sin(a)
                rod(gold,p(x,.375,z),p(x+.032*cos(a),.253,z+.026*sin(a)),.022,.012,6)
        if kind=='ram' or kind=='lynx':
            patch('a52c34' if kind=='ram' else '3d1730',[p(0,.324,.351),p(.156,.41,.338),p(.138,.261,.346)],.047)
    orb(gold,0,.323,.363,.069,.077,.039)
    orb('33c8be' if kind!='owl' else 'e03a38',0,.325,.389,.044,.05,.024)
    if kind=='owl':
        loft('aa122c',[(.31,.114,.184,0,.152),(.397,.246,.243,0,.11),(.493,.287,.22,0,.081)],24)
        for s in sides:
            for j in range(3):
                curl(['ab2335','b5292d','ef6445'][j],[(s*.24,.492-j*.018,.16),(s*.232,.365-j*.011,.383),(s*.093,.414-j*.022,.361),(s*.018,.39-.034*j,.346)],.033,.021)
        for i in range(3):
            patch('bb2c3a',[(-.064,.297-.06*i,.346),(.064,.297-.06*i,.346),(.094,.203-.06*i,.359),(0,.159-.06*i,.372),(-.094,.203-.06*i,.359)],.024)
    if kind=='ram':
        path(gold,[(.083,.24,.367),(.161,.149,.338),(.242,.103,.319),(.31,.141,.287),(.373,.24,.237)],.012)
    if kind=='lynx':
        for m in (-1,1):
            for j in range(4):
                plume(['f3cd95','ffe3b4'][j%2],[(.151*m,.47-j*.022,.212),(.261*m,.41-j*.032,.271),(.13*m,.363-j*.066,.326)],.041,.61)
            curl('0b363b',[(m*.365,.372,.128),(m*.154,.33,.324),(m*.082,.026,.356)],.061,.014)
    if kind=='owl':
        for i in range(2):
            curl('d4a557',[(.453,.411,.199),(.358,.19-i*.09,.362),(.223,.217-i*.123,.366),(.138,.335,.329)],.008)
    if kind=='ram':
        for i in range(12):orb(gold,.163+.017*i,.12-.068*sin(i*.27),.309-i*.006,.011,k=7,r=5)
    save(kind+'coat',kind+' coat')
def table():
    # velvet, walnut end grain and brass marquetry
    loft('6f3225',[(-.21,1.954,1.954,0,0,.51),(-.157,1.99,1.99),(-.067,2,2),(-.031,1.991,1.991)],96,cap=False)
    def point(r,a,h):return (r*cos(a),h,r*sin(a))
    def ann(r1,r2,y,c,d=None,h=None,k=112,noise=0):
        h=y if h is None else h
        for i in range(k):
            a=i*2*pi/k;b=(i+1)*2*pi/k
            v=1+random.uniform(-noise,noise)
            ca=rgb(c)*v;cb=rgb(d if d is not None else c)*v
            face([point(r1,a,y),point(r1,b,y),point(r2,b,h),point(r2,a,h)],[ca,ca,cb,cb])
    rings=[(.0001,'327277'),(.37,'276666'),(.67,'225a59'),(1.04,'19494a'),(1.45,'153738'),(1.65,'0c252e')]
    for (a,c),(b,d) in zip(rings,rings[1:]):ann(a,b,0,c,d,noise=.017)
    for i in range(29):
        r=1.65+i*.011;ann(r,r+.011,.016,'81442d',rgb('83442d')*random.uniform(.69,1.12),k=56,noise=.12)
    ann(1.969,1.991,.016,'b3633a','49202a',-.031)
    ann(1.625,1.651,.001,'62452d','fcc684',.017)
    ann(1.65,1.683,.018,'d39957','75452e')
    ann(1.893,1.903,.02,'e7b564')
    ann(1.943,1.974,.02,'e3a861','995c2d')
    for i in range(52):
        a=i*2*pi/52
        orb('e6ac62',*point(1.839,a,.018),.018,.009,.018,7,3)
        if i%2==0: path('48252a',[point(1.684,a,.018),point(1.89,a+.04,.018)],.005,4)
    for r,w in [(1.544,.007),(1.516,.003),(.719,.005),(.743,.002),(.428,.004),(.142,.009)]:ann(r,r+w,.003,'a58953')
    for j in range(64):
        a=j*2*pi/64
        w=.008 if j%4 else .019
        face([point(1.544,a,.005),point(1.456 if j%4 else 1.374,a,.005),point(1.493,a+w,.005)],'ae905a')
        face([point(.72,a-w,.005),point(.72,a+w,.005),point(.659 if j%4 else .612,a,.005)],'887952')
    for i in range(16):
        a=i*pi/8;r=.69 if i%4==0 else .524 if i%2==0 else .361
        for s in sides:
            face([point(0,a,.004),point(r,a,.004),point(.136,a+s*pi/16,.004)],'987f4e' if s==1 else '365454',s==1)
    save('table','Midnight rose · brass inlay')
def playingcard():
    box('fbdfaa',0,0,0,.204,.008,.302)
    box('172c3d',0,.0046,0,.19,.002,.288)
    for s in sides:
        box(gold,s*.086,.006,0,.003,.001,.268)
        box(gold,0,.006,s*.133,.174,.001,.003)
        for j in sides:
            box(gold,s*.069,.0067,j*.114,.019,.001,.019,rot(.785))
        for i in range(5):
            x=.015*i
            rod('cc9643',(x-.07,.0063,.022*s),(x-.025,.0063,.084*s),.0018,k=4)
            rod('cc9643',(.07-x,.0063,.022*s),(.025-x,.0063,.084*s),.0018,k=4)
    circle(gold,0,.009,0,.056,.003,T=rot(0,pi/2),k=18)
    for i in range(8):
        a=i*pi/4
        def p(r,b):return (r*cos(b),.012,r*sin(b))
        face([p(.024,a-.42),p(.093 if i%2==0 else .053,a),p(.024,a+.42)],glint,True)
    orb(gold,0,.009,0,.016,.005,.016,k=8,r=3)
    save('card','Mariner playing card')
def goblet():
    # Oak staves, hoops, scroll handle, head of foam and spilled bubbles.
    loft('a35729',[(.005,.101,.101),(.019,.113,.113),(.113,.121,.121),(.209,.115,.115),(.265,.103,.103)],28)
    for i in range(14):
        a=i*pi/7
        def stave(r,y):return (r*cos(a),y,r*sin(a))
        curl('562819',[stave(.109,.015),stave(.133,.128),stave(.106,.262)],.0029,k=5)
        for h in (.06,.238):orb('ffd28e',*stave(.12 if h<.1 else .114,h),.005,k=6,r=4)
    for y,r,h in [(0,.117,.027),(.046,.121,.026),(.218,.119,.028),(.26,.114,.019)]:
        loft('cc913f',[(y,r-.006,r-.006,0,0,.53),(y+.004,r,r,0,0,.89),(y+h*.64,r,r,0,0,1.05),(y+h,r-.004,r-.004,0,0,1.42)],28)
    curl('b57536',[(-.095,.203,0),(-.247,.289,0),(-.226,.036,0),(-.092,.074,0)],.021,k=10)
    curl('ffe19f',[(-.105,.223,.014),(-.213,.257,.012),(-.207,.11,.019),(-.15,.087,.013)],.004,k=6)
    orb('ffdb84',0,.274,0,.103,.021,.103)
    for i in range(42):
        a=i*2.399;r=.098*math.sqrt(i/42);h=.025+.01*sin(a*7)
        orb(['fff1d2','f5c074','fff2c5','ffdf92'][i%4],r*cos(a),.292+.007*sin(a*3),r*sin(a),h,h*.71,h,9,6)
    for a,h in [(1.2,.087),(1.44,.032),(2.6,.063)]:
        curl('fff0bf',[(.083*cos(a),.297,.083*sin(a)),(.127*cos(a),.304,.127*sin(a)),(.122*cos(a),.285-h,.122*sin(a))],.018,.009,k=8)
        orb('fff0bf',.122*cos(a),.286-h,.122*sin(a),.012,.018,.012,k=8,r=6)

def bottle():
    loft('18514d',[(.003,.077,.077,0,0,.4),(.017,.097,.097,0,0,.62),(.042,.101,.101),(.286,.101,.101),(.322,.097,.097),(.353,.082,.082),(.373,.053,.053),(.397,.039,.039,0,0,.74),(.443,.035,.035),(.543,.034,.034),(.55,.044,.044),(.579,.043,.043),(.584,.034,.034)],24)
    loft('9b5b39',[(.573,.026,.026),(.607,.03,.03),(.619,.028,.028,0,0,1.48)],13)
    for y,r,h in [(.032,.104,.01),(.091,.103,.012),(.252,.103,.012),(.44,.037,.058),(.552,.046,.023)]:
        loft('be8538',[(y,r,r,0,0,.6),(y+.005,r+.003,r+.003),(y+h,r,r,0,0,1.25)],24)
    loft('eed299',[(.104,.103,.103),(.252,.103,.103)],24)
    for a in [-.73,-.60,.55]:
        def edge(r,y):return (r*sin(a),y,r*cos(a))
        curl('81b7a2' if a<0 else '36786e',[edge(.101,.27),edge(.111,.337),edge(.094,.349),edge(.047,.38)],.003,.008,k=6)
        rod('79ab8a',edge(.038,.396),edge(.036,.431),.0025,k=5)
    orb('8e2722',0,.176,.103,.061,.061,.014)
    circle(gold,0,.176,.116,.048,.0025,k=22)
    for i in range(8):
        a=pi*i/4
        rod('ffeab9',(0,.176,.117),(.039*cos(a),.176+.039*sin(a),.118),.008,.0004,k=5)
    for i in range(2):
        curl('591e29',[(0,.49,.038),(-.063,.456,.04),(-.095+.021*i,.402,.074),(-.077+.038*i,.347,.081)],.01,.003)
    orb('ce4131',0,.48,.042,.026,.026,.009)

def lantern():
    loft('99632e',[(0,.12,.12),(.024,.123,.123),(.052,.089,.089),(.071,.095,.095)],10)
    loft('ffb54e',[(.066,.074,.074),(.136,.083,.083,0,0,1.5),(.242,.069,.069)],10)
    loft('6e4126',[(.222,.095,.095),(.247,.106,.106,0,0,1.9),(.276,.061,.061),(.295,.041,.041),(.31,.051,.051)],10)
    for i in range(5):
        x=.085*cos(i*pi*.4);z=.085*sin(i*pi*.4)
        rod('87542f',(x,.052,z),(x,.239,z),.009)
    for y in (.075,.214,.253):
        circle('cc9744',0,y,0,.096,.006,T=rot(0,pi/2),k=18)
    for i in range(6):
        a=i*pi/3
        curl('915f2b',[(.091*cos(a),.083,.091*sin(a)),(.093*cos(a+.53),.176,.093*sin(a+.53)),(.091*cos(a+1.05),.22,.091*sin(a+1.05))],.003,k=5)
    circle('cb9148',0,.345,0,.048,.009,k=14)

def arrangement():
    # Keep one draw call for stationary props. The three free asset slots
    # are used for independent articulated grips.
    elements=[
        (lantern,[(-1.14,.024,-1.25,1.23,.31),(1.185,.024,-1.213,1.1,.31),(-1.544,.024,.98,1.36,.31)]),
        (bottle,[(1.484,.012,.911,1.09,-.42),(-1.305,.026,-1.132,.83,.3)]),
        (goblet,[(-1.194,.01,.953,1.06,.08),(1.181,.01,.991,1.15,-.04)])]
    for draw,items in elements:
        i=len(pos);j=len(idx)
        draw()
        P=A(pos[i:]);N=A(norm[i:]);C=col[i:];I=A(idx[j:])-i
        del pos[i:],norm[i:],col[i:],idx[j:]
        for x,y,z,k,a in items:
            idx.extend(I+len(pos));pos.extend(P@rot(a).T*k+[x,y,z]);norm.extend(N@rot(a).T);col.extend(C)
    table()
def grip(role):
    # Local +X follows curling fingers. Cards sit in the clearance between
    # the thumb and distal knuckles. The opposite paw rotates about Z.
    cat=role=='lynx';owl=role=='owl'
    skin={'lynx':'be5a25','owl':'e5b16a','ram':'735566'}[role]
    cuff={'lynx':'1a7269','owl':'253658','ram':'99283d'}[role]
    back=A([-.064,0,-.102]);front=A([-.039,0,-.053])
    rod('4d1f24',back,front,.102,.107,22)
    for t in (0,.81):
        rod(gold,back*(1-t)+front*t,back*(.87-t)+front*(t+.13),.106,.108,24)
    rod(cuff,back*.81+front*.19,back*.28+front*.72,.105,.106,26)
    orb(skin,-.013,.003,-.002,.097,.097,.087,21,11,rot(.37))
    for j in range(7):
        a=j*pi/6
        x=-.048-.062*sin(a);y=.083*cos(a)
        plume((['b45421','e88b40','cd7229'] if cat else ['d6bd8b','fff1cd','ffe6ba'] if owl else ['664557','664455','7f5666'])[j%3],[(x,y,-.066),(x-.028,y*1.04,-.003),(x-.012,y*.85,.051),(x+.047,y*.72,.078)],.024,.58)
    # Opposing inner digit curves behind the card
    curl(skin,[(.012,.013,-.019),(.086,.042,-.081),(.127,.051,-.076),(.154,.069,-.042)],.048,.023,13,11)
    orb(skin,.154,.069,-.042,.024,.024,.026)
    if cat:
        for j in (-1,0,1):
            y=j*.051;u=.145-.025*abs(j)
            curl('e79348',[(.001,y*.86,.024),(.057,y*1.08,.102),(.109,y*1.12,.099),(u,y+.012,.065)],.041,.029,k=12)
            orb('ffd795',u-.007,y+.009,.076,.037,.031,.034,14,9,rot(.15))
            curl('fff0c8',[(u+.008,y+.008,.08),(u+.039,y+.012,.079),(u+.044,y+.01,.038)],.013,.002,10,9)
            curl('ffce7e',[(.003,y,.083),(.053,y+.005,.095),(.092,y+.011,.085)],.005,.002,k=6)
        for j in range(3):plume('643029',[(-.072,.048-.031*j,.027),(-.052,.057-.031*j,.076),(.002,.047-.031*j,.083)],.011,.42)
    if owl:
        for j in (-1,0,1):
            y=j*.052;u=.127-.014*abs(j)
            curl('e7a54a',[(.004,y*.88,.013),(.056,y*.92,.096),(.095,y*1.1,.102),(u,y+.008,.08)],.035,.023,k=11)
            orb('fabd66',u-.018,y+.004,.082,.031,.025,.024,12,7)
            for x in [.05,.068,.084]:
                curl('af5623',[(x,y+.019,.086),(x,y,.11),(x,y-.017,.086)],.003,.002,6,5)
            curl('392334',[(u-.004,y+.006,.087),(u+.04,y+.014,.119),(u+.054,y+.016,.06),(u+.048,y+.002,.026)],.021,.001,14,9)
            curl('dcac6a',[(u+.004,y+.005,.103),(u+.037,y+.016,.119),(u+.041,y+.015,.078)],.004,.0008,k=6)
        for j in range(5):
            y=(j-2)*.031
            plume(['fae9c2','f6deb3'][j%2],[(-.06,y,-.017),(-.055,y,.087),(.01,y+.012,.117),(.061-.009*abs(j-2),y,.077)],.027,.69)
    if role=='ram':
        for j in (-1,1):
            y=j*.041
            curl('825b61',[(0,y,.003),(.052,y,.07),(.093,y+.008,.085),(.125,y+.012,.063)],.049,.036,k=14)
            orb('392736',.121,y+.011,.066,.059,.039,.043,18,11,rot(.51))
            curl('985e52',[(.09,y+.008,.109),(.133,y+.009,.121),(.162,y+.009,.079)],.004,.001,k=6)
            curl('e4ac67',[(.082,y+.044,.071),(.069,y+.005,.129),(.079,y-.039,.082)],.006,.005,k=7)
        orb('df973c',.037,.044,.099,.022,.023,.012)
        orb('49bbb4',.038,.045,.112,.014,.015,.007)
    save(role+'paw',role+' · grip')
if __name__=='__main__':
    cat();owl();ram()
    torso('lynx','195051','2d8178','ffe2bc')
    torso('owl','192943','3c5274','edd3a8')
    torso('ram','6f2038','af3940','eece9b')
    arrangement();playingcard()
    for role in ['lynx','owl','ram']:grip(role)
    (root/'bridge/eyes.json').write_text(json.dumps(rigs,indent=2))
    (root/'src/dims.js').write_text('const dims='+json.dumps(dims,indent=1)+';\n')
