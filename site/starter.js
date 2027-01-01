// Small procedural meshes use the same object coordinates as the full OP
// Nova export. All seats, poses, animation and game state are shared.
function starterMeshes(recipes) {
  const {sin,cos,PI}=Math, tau=2*PI
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
  const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const unit=a=>mul(a,1/(Math.hypot(...a)||1))
  const from=a=>a.map(v=>v/10000)
  const id=[1,0,0,0,1,0,0,0,1],zero=[0,0,0]
  const mat=(m,[x,y,z])=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]
  const basis=v=>v?from(v):id
  function curve(pts,t) {
    const a=pts.slice()
    for(let k=a.length-3;k>0;k-=3)for(let i=0;i<k;i++)a[i]+=t*(a[i+3]-a[i])
    return a.slice(0,3)
  }
  function build(role){
    let count=0
    const raw=new ArrayBuffer(4+65535*20),floats=new Float32Array(raw),bytes=new Uint8ClampedArray(raw),idx=[]
    function vertex(p,n,c,shade=1){
      const i=4+count*20
      floats[i/4]=p[0];floats[i/4+1]=p[1];floats[i/4+2]=p[2]
      for(let j=0;j<3;j++){
        bytes[i+12+j]=Math.round(n[j]*127)&255
        bytes[i+15+j]=(c>>(16-8*j)&255)*shade
      }
      return count++
    }
    function poly(list,c){
      const n=unit(cross(sub(list[1],list[0]),sub(list[2],list[0]))),start=count
      for(let i=0;i<list.length;i++){
        vertex(list[i],n,c)
        if(i>=2)idx.push(start,start+i-1,start+i)
      }
    }
    function emit(name,origin=zero,orientation=id,size=1){
      const place=p=>add(origin,mul(mat(orientation,p),size))
      // A surface is a sequence of rings specified by centre and two radial vectors.
      function skin(rings,k,cap){
        const start=count,K=rings.length
        const grid=rings.map(([p,u,v])=>Array.from({length:k},(_,i)=>{
          const a=tau*i/k
          return place(add(p,add(mul(u,cos(a)),mul(v,sin(a)))))
        }))
        for(let j=0;j<K;j++){
          const row=grid[j],lo=grid[Math.max(j-1,0)],hi=grid[Math.min(j+1,K-1)]
          for(let t=0;t<k;t++){
            const i=start+j*k+t,u=start+j*k+(t+1)%k
            const n=unit(cross(sub(hi[t],lo[t]),sub(row[(t+1)%k],row[(t+k-1)%k])))
            vertex(row[t],n,rings[j][3],rings[j][4])
            if(j)idx.push(i-k,i,u,u,u-k,i-k)
          }
        }
        if(cap){poly(grid[0],rings[0][3]);poly(grid[K-1].reverse(),rings[K-1][3])}
      }
      function pipe(pts,width,c,k,flat=1){
        const rings=[]
        let guide=[0,0,1]
        for(let j=0;j<pts.length;j++){
          const t=unit(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(j-1,0)]))
          if(Math.abs(t[0]*guide[0]+t[1]*guide[1]+t[2]*guide[2])>.985)guide=Math.abs(t[0])<.9?[1,0,0]:[0,1,0]
          const u=unit(cross(t,guide)),v=unit(cross(u,t))
          if(flat===1)guide=v
          rings.push([pts[j],mul(u,width[j]),mul(v,width[j]*flat),Array.isArray(c)?c[j]:c])
        }
        skin(rings,k,k>4)
      }
      for(const [op,c,encoded,a,b,m,offset] of recipes[name]){
        const v=from(encoded)
        if(op==='i'){
          const [x,y,z,s,r]=v
          emit(c,[x,y,z],[cos(r),0,sin(r),0,1,0,-sin(r),0,cos(r)],s)
        }else if(op==='f'){
          const list=[]
          for(let j=0;j<v.length;j+=3)list.push(place(v.slice(j,j+3)))
          poly(list,c)
        }else if(op==='a'){
          const [r,R,y,Y]=v
          const ring=(radius,y,col)=>[[0,y,0],[radius,0,0],[0,0,radius],col]
          skin([ring(R,Y,a),ring(r,y,c)],64,false)
        }else if(op==='o'){
          const [x,y,z,w,h,d]=v,T=basis(a)
          const k=w>.065?16:w>.02?12:8,n=Math.ceil(k*.55),rings=[]
          for(let i=0;i<=n;i++){
            const t=3.10*(i/n-.5),s=cos(t)
            rings.push([add([x,y,z],mat(T,[0,h*sin(t),0])),mat(T,[s*w,0,0]),mat(T,[0,0,s*d]),c,.86+.14*s+.1*sin(t)])
          }
          skin(rings,k,false)
        }else if(op==='l'){
          const T=basis(m),o=from(offset),rings=[]
          for(let j=0;j<v.length;j+=5){
            rings.push([add(o,mat(T,v.slice(j,j+3))),mat(T,[v[j+3],0,0]),mat(T,[0,0,v[j+4]]),c[j/5]])
          }
          skin(rings,a,b)
        }else if(op==='c'){
          const [x,y,z,r,w,aspect]=v,T=basis(a)
          const pts=Array.from({length:21},(_,j)=>add([x,y,z],mat(T,[aspect*r*cos(j*tau/20),r*sin(j*tau/20),0])))
          pipe(pts,pts.map(()=>w),c,4)
        }else if(op==='t'){
          const pts=[]
          for(let j=0;j<v.length;j+=3)pts.push(v.slice(j,j+3))
          pipe(pts,from(a),c,pts.length>30||a[0]>450?14:5)
        }else{
          const [w,d]=from(a),plume=op==='p',n=plume?7:5,pts=[],radii=[]
          for(let j=0;j<=n;j++){
            const t=j/n
            pts.push(curve(v,t))
            radii.push(plume?w*(.013+(.48+.99*sin(PI*t))*(1-t)**.58):w+(d-w)*t)
          }
          pipe(pts,radii,c,plume?8:5,plume?d:1)
        }
      }
    }
    emit(role)
    if(count>65535||!count)throw Error('Invalid starter mesh '+role)
    const end=4+count*20,buffer=new ArrayBuffer(end+idx.length*2)
    new DataView(raw).setUint32(0,count,true)
    new Uint8Array(buffer).set(new Uint8Array(raw,0,end))
    new Uint16Array(buffer,end).set(idx)
    return buffer
  }
  const result=[]
  for(const [role,key] of Object.entries(data.roles)){
    if(recipes[role])result[data.files[key].mesh.parts[0][0]]=build(role)
  }
  return result
}
