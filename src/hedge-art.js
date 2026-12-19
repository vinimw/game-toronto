// Spec 0076 (V10): a trimmed hedge (OSM barrier=hedge) as one continuous, swept shape instead of boxes or blobs.
// The cross-section is a clipped hedge: a little wider at the foot than at the top, the top edges rounded. It follows the mapped line
// (mitred at corners, closed at both ends), and a smooth 3D noise pushes the surface in and out so it reads as foliage, not a wall.
// The colour darkens towards the foot (self-shadow) and lightens on top (new growth); a tiling leaf picture adds the leaves.
// Sizes and colours ESTIMATED (Toronto Island hedges are privet/cedar, about 1.3 m tall).
import * as THREE from 'three';

// Smooth value noise in 3D (hash on the lattice, quintic fade), roughly -1..1.
function hash(x,y,z){let h=(x*374761393+y*668265263+z*1274126177)|0;h=(h^(h>>>13))*1103515245|0;return ((h^(h>>>16))&0x7fffffff)/0x3fffffff-1;}
const fade=t=>t*t*t*(t*(t*6-15)+10),lerp=(a,b,t)=>a+(b-a)*t;
export function noise3(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi,u=fade(xf),v=fade(yf),w=fade(zf);
  const c=(i,j,k)=>hash(xi+i,yi+j,zi+k);
  return lerp(lerp(lerp(c(0,0,0),c(1,0,0),u),lerp(c(0,1,0),c(1,1,0),u),v),lerp(lerp(c(0,0,1),c(1,0,1),u),lerp(c(0,1,1),c(1,1,1),u),v),w);
}

// The cross-section, from the left foot over the top to the right foot: [lateral, height, outward normal lateral, outward normal up].
export function hedgeProfile(width,height){
  const foot=width/2,top=width*.44,r=Math.min(.28,height*.25),out=[];
  const side=[[-foot,-.06],[-foot*.995,height*.28],[-foot*.97,height*.55],[-(top+(foot-top)*.25),height-r]];
  for(const [s,h] of side)out.push([s,h]);
  for(let k=1;k<=4;k++){const a=Math.PI-k/5*Math.PI/2;out.push([-top+r+Math.cos(a)*r,height-r+Math.sin(a)*r]);}
  out.push([-top*.45,height+.02],[0,height+.035],[top*.45,height+.02]);
  for(let k=4;k>=1;k--){const a=k/5*Math.PI/2;out.push([top-r+Math.cos(a)*r,height-r+Math.sin(a)*r]);}
  for(const [s,h] of [...side].reverse())out.push([-s,h]);
  // Outward normals from the neighbours of each point.
  return out.map((p,i)=>{
    const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    return [p[0],p[1],-dy/l,dx/l];
  });
}

function densify(points,step){
  const out=[points[0]];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step));
    for(let k=1;k<=n;k++)out.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);
  }
  return out.filter((p,i,all)=>i===0||Math.hypot(p[0]-all[i-1][0],p[1]-all[i-1][1])>.05);
}

// Vertex colours multiply the leaf picture: shadowed at the foot, full in the middle, sunlit and a little yellower on top.
const BASE=new THREE.Color(.86,.9,.82),TOP=new THREE.Color(1.18,1.16,.96),FOOT=new THREE.Color(.38,.44,.36);
// Writes the hedge into a Batch (its position/normal/color/uv arrays), with height(x,z) the ground.
export function sweepHedge(batch,points,{height=1.3,width=.9,ground,step=.35}={}){
  const pts=densify(points,step);if(pts.length<2)return 0;
  const profile=hedgeProfile(width,height),K=profile.length;
  // Frames along the line: a mitred side direction at each point.
  const frames=pts.map((p,i)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
    let nx=-tz,nz=tx,miter=1;
    if(i>0&&i<pts.length-1){const sx=pts[i][0]-pts[i-1][0],sz=pts[i][1]-pts[i-1][1],sl=Math.hypot(sx,sz)||1;miter=1/Math.max(.55,Math.abs(nx*(-sz/sl)+nz*(sx/sl)));}
    return {x:p[0],z:p[1],y:ground(p[0],p[1]),nx:nx*miter,nz:nz*miter,ux:-tz,uz:tx};
  });
  let along=0;
  const grid=frames.map((f,i)=>{
    if(i)along+=Math.hypot(f.x-frames[i-1].x,f.z-frames[i-1].z);
    let arc=0;
    return profile.map(([s,h,ns,nh],k)=>{
      if(k)arc+=Math.hypot(s-profile[k-1][0],h-profile[k-1][1]);
      const x0=f.x+f.nx*s,z0=f.z+f.nz*s,y0=f.y+h;
      // Foliage: two octaves of noise outward, little at the foot; a slow swell along the top.
      const lift=Math.min(1,Math.max(0,h/height)),n=noise3(x0*1.7,y0*1.7,z0*1.7)*.07+noise3(x0*4.3,y0*4.3,z0*4.3)*.03,swell=noise3(x0*.45,7.1,z0*.45)*.06*lift;
      const d=(n+.02)*(.3+.7*lift);
      const wx=f.ux*ns,wz=f.uz*ns;
      return {p:[x0+wx*d,y0+nh*d+swell*nh,z0+wz*d],uv:[along/.75,arc/.75],h:lift,shade:noise3(x0*.9,y0*.9+3,z0*.9)};
    });
  });
  // Smooth normals from the grid itself.
  const normal=(i,k)=>{
    const a=grid[Math.max(0,i-1)][k].p,b=grid[Math.min(grid.length-1,i+1)][k].p,c=grid[i][Math.max(0,k-1)].p,d=grid[i][Math.min(K-1,k+1)].p;
    const t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],q=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];
    const n=[t[1]*q[2]-t[2]*q[1],t[2]*q[0]-t[0]*q[2],t[0]*q[1]-t[1]*q[0]],l=Math.hypot(...n)||1;
    return [n[0]/l,n[1]/l,n[2]/l];
  };
  const colour=v=>{
    const c=BASE.clone().lerp(TOP,Math.pow(v.h,1.6)*.8);c.lerp(FOOT,Math.max(0,.35-v.h)*1.6);
    return c.multiplyScalar(.9+v.shade*.12);
  };
  // Each triangle is wound so its face points outward (the profile's own outward direction at that spot), checked per triangle.
  const out=(i,k)=>{const f=frames[i],[,,ns,nh]=profile[k];return [f.ux*ns,nh,f.uz*ns];};
  const emit=(tri)=>{
    const [A,B,C]=tri.map(([i,k])=>grid[i][k].p);
    const e1=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],e2=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
    const g=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    const o=tri.map(([i,k])=>out(i,k)).reduce((s,v)=>[s[0]+v[0],s[1]+v[1],s[2]+v[2]],[0,0,0]);
    const order=g[0]*o[0]+g[1]*o[1]+g[2]*o[2]<0?[tri[0],tri[2],tri[1]]:tri;
    for(const [i,k] of order){
      const v=grid[i][k],n=normal(i,k),o2=out(i,k),c=colour(v),sg=n[0]*o2[0]+n[1]*o2[1]+n[2]*o2[2]<0?-1:1;
      batch.position.push(...v.p);batch.normal.push(n[0]*sg,n[1]*sg,n[2]*sg);batch.color.push(c.r,c.g,c.b);batch.uv.push(...v.uv);
    }
  };
  let tris=0;
  for(let i=1;i<grid.length;i++)for(let k=1;k<K;k++){
    emit([[i-1,k-1],[i,k-1],[i,k]]);emit([[i-1,k-1],[i,k],[i-1,k]]);tris+=2;
  }
  // End caps: a fan from the middle of the section, wound to face away from the hedge, coloured like the sides.
  for(const [i,dir] of [[0,-1],[grid.length-1,1]]){
    const f=frames[i],o=[f.uz*dir,0,-f.ux*dir];
    const c0=grid[i].reduce((s,v)=>[s[0]+v.p[0]/K,s[1]+v.p[1]/K,s[2]+v.p[2]/K],[0,0,0]);
    for(let k=1;k<=K;k++){
      let tri=[c0,grid[i][k-1].p,grid[i][k%K].p]; // k===K closes the foot (last point back to the first)
      const e1=tri[1].map((x,j)=>x-tri[0][j]),e2=tri[2].map((x,j)=>x-tri[0][j]);
      const g=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
      if(g[0]*o[0]+g[2]*o[2]<0)tri=[tri[0],tri[2],tri[1]];
      for(const p of tri){const h=Math.min(1,Math.max(0,(p[1]-f.y)/height)),c=colour({h,shade:0});
        batch.position.push(...p);batch.normal.push(...o);batch.color.push(c.r,c.g,c.b);batch.uv.push((p[0]+p[2])/.75,(p[1]-f.y)/.75);}
      tris++;
    }
  }
  return tris;
}

// A tiling leaf picture: a dark interior under many small overlapping leaves in several greens. Null without a DOM.
let leafTexture=null;
export function hedgeTexture(){
  if(typeof document==='undefined')return null;
  if(leafTexture)return leafTexture;
  const N=256,canvas=document.createElement('canvas');canvas.width=canvas.height=N;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#2c4a24';ctx.fillRect(0,0,N,N);
  let s=91;const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  const leaf=(x,y,rx,ry,a,fill)=>{for(const ox of [-N,0,N])for(const oy of [-N,0,N]){ctx.save();ctx.translate(x+ox,y+oy);ctx.rotate(a);ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();ctx.restore();}};
  for(let i=0;i<260;i++)leaf(rand()*N,rand()*N,2+rand()*3,1.5+rand()*2,rand()*6,`rgba(20,38,18,${.5+rand()*.4})`);
  for(let i=0;i<1500;i++){
    const l=34+rand()*30,g=55+rand()*20;
    leaf(rand()*N,rand()*N,3+rand()*4.5,1.6+rand()*2.2,rand()*Math.PI,`hsl(${88+rand()*28},${g}%,${l}%)`);
  }
  for(let i=0;i<260;i++)leaf(rand()*N,rand()*N,2+rand()*2.5,1+rand()*1.2,rand()*Math.PI,`hsla(${80+rand()*20},60%,${62+rand()*14}%,.55)`);
  leafTexture=new THREE.CanvasTexture(canvas);leafTexture.wrapS=leafTexture.wrapT=THREE.RepeatWrapping;
  leafTexture.colorSpace=THREE.SRGBColorSpace;leafTexture.anisotropy=8;
  return leafTexture;
}
