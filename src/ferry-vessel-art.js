// Spec 0074 (V8): the ferry's looks. Original geometry (a lofted hull, framed cabins with window bays,
// cambered roofs, stairs, rails that follow the hull, funnels, boats, fittings) and procedural canvas
// textures (planked deck, painted steel with seams, tinted glass): no external asset is shipped.
// The reference is the City of Toronto's island ferry: a dark hull with a red boot-top, white two-deck
// superstructure, red funnels with black tops, an orange lifeboat rack on the upper roof.
import * as THREE from 'three';

export const VESSEL={length:32,beam:9.2,deckY:1.45,waterline:0};
const L=VESSEL.length,HALF=L/2;
const color=hex=>new THREE.Color(hex);
export const C={hull:color(0x1b2f45),hullLow:color(0x14212f),boot:color(0xa8322a),white:color(0xfbfaf6),trim:color(0xe6e2d6),dark:color(0x252a31),
  inner:color(0x3b4452),funnel:color(0xb23a2e),funnelTop:color(0x1b1d21),band:color(0xf3f1ea),rail:color(0xeceae2),orange:color(0xe8742a),
  rubber:color(0x1a1b1e),bench:color(0xffffff),seat:color(0x4c6a85),steel:color(0x8b939c),red:color(0xc8281f),green:color(0x1f9a4a),lamp:color(0xfff2c4),
  gate:color(0xa8322a),deckWhite:color(0xe9e5d8)};

// Plan half-beam at station u (-1 .. 1): full amidships, pointed at both ends (the boat is double-ended).
export const halfBeam=u=>VESSEL.beam/2*Math.pow(Math.max(0,1-Math.pow(Math.abs(u),3.4)),.55);
// The deck edge rises toward both ends.
export const sheer=u=>VESSEL.deckY+.75*Math.pow(Math.abs(u),2.4);
export const hbAt=z=>halfBeam(z/HALF);
// Height of the main deck's planks at a point on the boat's centre line (z along the boat).
export const deckAt=z=>sheer(z/HALF)+.0;

// ---------------------------------------------------------------- textures
function canvas(w,h){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);
  if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  return null;
}
function noise(ctx,w,h,count,alpha,size=1.6){
  for(let i=0;i<count;i++){const v=Math.random()<.5?0:255;ctx.fillStyle=`rgba(${v},${v},${v},${alpha*Math.random()})`;ctx.fillRect(Math.random()*w,Math.random()*h,size*(.5+Math.random()),size*(.5+Math.random()));}
}
const toTexture=(c,repeat=true)=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.generateMipmaps=true;return t;};

// Painted steel: near white (it is tinted by the vertex colour) with plate seams, welds and faint weathering.
export function steelTexture(){
  const c=canvas(256,256);if(!c)return null;const g=c.getContext('2d');
  g.fillStyle='#ffffff';g.fillRect(0,0,256,256);
  const grad=g.createLinearGradient(0,0,0,256);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(30,30,40,.06)');g.fillStyle=grad;g.fillRect(0,0,256,256);
  noise(g,256,256,900,.07,1.4);
  g.strokeStyle='rgba(40,45,55,.16)';g.lineWidth=1.4;
  for(const y of [0,128]){g.beginPath();g.moveTo(0,y+.5);g.lineTo(256,y+.5);g.stroke();}
  for(const x of [0,170]){g.beginPath();g.moveTo(x+.5,0);g.lineTo(x+.5,256);g.stroke();}
  g.fillStyle='rgba(40,45,55,.14)';
  for(let x=6;x<256;x+=12){g.fillRect(x,3,2,2);g.fillRect(x,131,2,2);}
  for(let y=6;y<256;y+=12){g.fillRect(3,y,2,2);g.fillRect(173,y,2,2);}
  // streaks under fittings
  for(let i=0;i<14;i++){const x=Math.random()*256;const s=g.createLinearGradient(0,0,0,70);s.addColorStop(0,'rgba(60,50,40,.16)');s.addColorStop(1,'rgba(60,50,40,0)');g.save();g.translate(x,Math.random()*190);g.fillStyle=s;g.fillRect(0,0,2.2,70);g.restore();}
  return toTexture(c);
}
// Teak-like deck planks (each tile holds 10 planks across u, running along v).
export function deckTexture(){
  const c=canvas(256,256);if(!c)return null;const g=c.getContext('2d');
  const planks=10,pw=256/planks;
  for(let i=0;i<planks;i++){
    const base=[168,128,86],tint=(Math.random()-.5)*26;
    g.fillStyle=`rgb(${base[0]+tint},${base[1]+tint*.8},${base[2]+tint*.6})`;g.fillRect(i*pw,0,pw,256);
    for(let k=0;k<7;k++){g.strokeStyle=`rgba(80,50,26,${.07+Math.random()*.1})`;g.lineWidth=.8;const x=i*pw+3+Math.random()*(pw-6);g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+3,80,x-3,170,x+1,256);g.stroke();}
    // butt joints
    const j=Math.random()*256;g.fillStyle='rgba(40,24,12,.55)';g.fillRect(i*pw,j,pw,1.6);
    if(Math.random()<.5){g.fillStyle='rgba(70,44,22,.35)';g.beginPath();g.ellipse(i*pw+pw/2,Math.random()*256,3,5,0,0,6.3);g.fill();}
  }
  g.fillStyle='rgba(25,15,8,.65)';for(let i=0;i<=planks;i++)g.fillRect(i*pw-.7,0,1.5,256);
  noise(g,256,256,500,.05,1.2);
  return toTexture(c);
}
// Tinted glass: a soft sky reflection with diagonal highlights (tinted by the vertex colour).
export function glassTexture(){
  const c=canvas(128,128);if(!c)return null;const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#dfeeff');grad.addColorStop(.55,'#8fb0c8');grad.addColorStop(1,'#46586a');g.fillStyle=grad;g.fillRect(0,0,128,128);
  g.fillStyle='rgba(255,255,255,.26)';for(const x of [10,58]){g.beginPath();g.moveTo(x,0);g.lineTo(x+22,0);g.lineTo(x-26,128);g.lineTo(x-48,128);g.closePath();g.fill();}
  return toTexture(c);
}

// ---------------------------------------------------------------- geometry accumulator
// Positions, normals, colours and metric UVs (one texture tile = `tile` metres) in one buffer.
export function mesher(tile=3){
  const p=[],n=[],c=[],uv=[],ix=[];
  const uvOf=(pt,nm)=>{
    const ax=Math.abs(nm[0]),ay=Math.abs(nm[1]),az=Math.abs(nm[2]);
    if(ay>=ax&&ay>=az)return [pt[0]/tile,pt[2]/tile];
    return ax>=az?[pt[2]/tile,pt[1]/tile]:[pt[0]/tile,pt[1]/tile];
  };
  const push=(pos,norm,col)=>{const base=p.length/3;for(let i=0;i<pos.length;i++){p.push(...pos[i]);n.push(...norm[i]);c.push(col.r,col.g,col.b);uv.push(...uvOf(pos[i],norm[i]));}return base;};
  const api={
    quad(a,b,cc,d,col,hint=null){
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
      let nm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...nm)||1;nm=nm.map(x=>x/l);
      if(hint&&nm[0]*hint[0]+nm[1]*hint[1]+nm[2]*hint[2]<0)[b,d]=[d,b],nm=nm.map(x=>-x);
      const base=push([a,b,cc,d],[nm,nm,nm,nm],col);
      ix.push(base,base+1,base+2,base,base+2,base+3);
    },
    // Axis-aligned box centred at (x,z), y is the bottom.
    box(x,y,z,w,h,d,col,{top=true,bottom=true}={}){
      const x0=x-w/2,x1=x+w/2,y0=y,y1=y+h,z0=z-d/2,z1=z+d/2;
      if(top)api.quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],col,[0,1,0]);
      if(bottom)api.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],col,[0,-1,0]);
      api.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],col,[0,0,1]);
      api.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],col,[0,0,-1]);
      api.quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],col,[1,0,0]);
      api.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,[-1,0,0]);
    },
    // Vertical elliptical cylinder; the top is closed (cap=true).
    ecyl(x,y,z,rx,rz,h,col,seg=12,{cap=true}={}){
      for(let i=0;i<seg;i++){
        const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,m=(a0+a1)/2;
        const p0=[x+Math.cos(a0)*rx,y,z+Math.sin(a0)*rz],p1=[x+Math.cos(a1)*rx,y,z+Math.sin(a1)*rz];
        api.quad(p0,p1,[p1[0],y+h,p1[2]],[p0[0],y+h,p0[2]],col,[Math.cos(m)/rx,0,Math.sin(m)/rz]);
        if(cap)api.quad([x,y+h,z],[p0[0],y+h,p0[2]],[p1[0],y+h,p1[2]],[x,y+h,z],col,[0,1,0]);
      }
    },
    cyl(x,y,z,r,h,col,seg=10,o){api.ecyl(x,y,z,r,r,h,col,seg,o);},
    // A tube between two points (rails, davits, pipes).
    tube(a,b,r,col,seg=6){
      const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,t=d.map(v=>v/l);
      const ref=Math.abs(t[1])<.9?[0,1,0]:[1,0,0];
      let u=[t[1]*ref[2]-t[2]*ref[1],t[2]*ref[0]-t[0]*ref[2],t[0]*ref[1]-t[1]*ref[0]];const ul=Math.hypot(...u)||1;u=u.map(v=>v/ul);
      const w=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]];
      const ring=(o,k)=>{const an=k/seg*Math.PI*2,cs=Math.cos(an),sn=Math.sin(an);return [o[0]+(u[0]*cs+w[0]*sn)*r,o[1]+(u[1]*cs+w[1]*sn)*r,o[2]+(u[2]*cs+w[2]*sn)*r];};
      for(let k=0;k<seg;k++){const an=(k+.5)/seg*Math.PI*2;api.quad(ring(a,k),ring(a,k+1),ring(b,k+1),ring(b,k),col,[u[0]*Math.cos(an)+w[0]*Math.sin(an),u[1]*Math.cos(an)+w[1]*Math.sin(an),u[2]*Math.cos(an)+w[2]*Math.sin(an)]);}
    },
    // A flat ring (life ring) in the plane with normal `axis` ('x' or 'z').
    ring(cx,cy,cz,r,thick,axis,col,seg=14){
      const pt=(ang,rr,off)=>axis==='x'?[cx+off,cy+Math.sin(ang)*rr,cz+Math.cos(ang)*rr]:[cx+Math.cos(ang)*rr,cy+Math.sin(ang)*rr,cz+off];
      for(let i=0;i<seg;i++){
        const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,hint=axis==='x'?[1,0,0]:[0,0,1];
        for(const s of [-1,1])api.quad(pt(a0,r-thick,s*.05),pt(a1,r-thick,s*.05),pt(a1,r,s*.05),pt(a0,r,s*.05),col,axis==='x'?[s,0,0]:[0,0,s]);
        void hint;
        api.quad(pt(a0,r,-.05),pt(a1,r,-.05),pt(a1,r,.05),pt(a0,r,.05),col,[Math.cos((a0+a1)/2)*(axis==='z'?1:0),Math.sin((a0+a1)/2),Math.cos((a0+a1)/2)*(axis==='x'?1:0)]);
      }
    },
    get count(){return p.length/3;},
    geometry(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeBoundingSphere();return g;
    },
  };
  return api;
}

// ---------------------------------------------------------------- hull
export function hull(m,deck,glass,{detail=true}={}){
  const N=detail?40:20,stations=Array.from({length:N+1},(_,i)=>-1+2*i/N);
  // Cross-section: keel, chine, waterline, boot-top, flared topside, gunwale.
  const ring=u=>{const b=halfBeam(u),z=u*HALF,top=sheer(u);
    return [[-b*.3,-1.55,z],[-b*.82,-.8,z],[-b*.96,-.15,z],[-b*.99,.3,z],[-b*1.03,top-.45,z],[-b*1.05,top,z]];};
  const rings=stations.map(ring);
  const mirror=r=>r.map(([x,y,z])=>[-x,y,z]);
  const bands=[C.hullLow,C.hullLow,C.boot,C.hull,C.trim];
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i],am=mirror(a),bm=mirror(b);
    for(let k=0;k<5;k++){
      m.quad(a[k],b[k],b[k+1],a[k+1],bands[k],[1,0,0]);
      m.quad(am[k],bm[k],bm[k+1],am[k+1],bands[k],[-1,0,0]);
    }
    m.quad(a[0],b[0],bm[0],am[0],C.hullLow,[0,-1,0]);
    // Main deck planking between the two gunwales.
    deck.quad([a[5][0]*.99,a[5][1]+.01,a[5][2]],[b[5][0]*.99,b[5][1]+.01,b[5][2]],[-b[5][0]*.99,b[5][1]+.01,b[5][2]],[-a[5][0]*.99,a[5][1]+.01,a[5][2]],C.white,[0,1,0]);
  }
  // Gunwale cap and a rubber rub rail along both flanks.
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    const rub=(r,s,y0,y1,out)=>{const k=5,x=Math.abs(r[k][0])+out,top=r[k][1];return [[s*x,top+y0,r[k][2]],[s*x,top+y1,r[k][2]]];};
    for(const s of [-1,1]){
      const pa=rub(a,s,-.62,-.36,.07),pb=rub(b,s,-.62,-.36,.07);
      m.quad(pa[0],pb[0],pb[1],pa[1],C.rubber,[s,0,0]);
      const ga=rub(a,s,.0,.05,.03),gb=rub(b,s,.0,.05,.03);
      m.quad(ga[0],gb[0],gb[1],ga[1],C.white,[s,0,0]);
    }
  }
  if(!detail)return;
  // Portholes along both flanks (dark glass discs with a pale rim).
  for(let z=-HALF*.62;z<=HALF*.62+.01;z+=2.4){
    const u=z/HALF,b=Math.abs(halfBeam(u))*1.01,top=sheer(u),y=top-1.05;
    for(const s of [-1,1]){
      const seg=8,r=.16;
      for(let k=0;k<seg;k++){
        const a0=k/seg*Math.PI*2,a1=(k+1)/seg*Math.PI*2;
        const P=(ang,rad)=>[s*(b+.03),y+Math.sin(ang)*rad,z+Math.cos(ang)*rad];
        glass.quad(P(a0,0),P(a0,r),P(a1,r),P(a1,0),C.dark,[s,0,0]);
        m.quad(P(a0,r),P(a0,r+.04),P(a1,r+.04),P(a1,r),C.trim,[s,0,0]);
      }
    }
  }
  // Bollards, fairleads and a stem post at each end; a push-bumper on each point.
  for(const e of [-1,1]){
    const zb=e*(HALF-1.7);
    for(const x of [-1.1,1.1]){
      m.cyl(x,deckAt(zb)+.02,zb,.17,.42,C.dark,8);m.cyl(x,deckAt(zb)+.44,zb,.23,.1,C.dark,8);
    }
    const zt=e*(HALF-.25);
    m.box(0,deckAt(zt)-.55,zt,.34,1.3,.4,C.rubber);
    m.box(0,deckAt(zt)-.55,e*(HALF+.05),.5,.65,.2,C.rubber);
  }
  // Midship fenders: black rubber blocks at the waterline both sides.
  for(const s of [-1,1])for(const z of [-3,0,3])m.box(s*(hbAt(z)*1.02+.1),.15,z,.2,.55,.5,C.rubber);
}

// ---------------------------------------------------------------- superstructure
// A cabin with a band of windows: solid sill and header, a dark tinted core, glass set back, mullions every bay.
function cabin(m,glass,{hx,hz,y,h,sill=.55,head=.55,bay=1.6,gaps=[],col=C.white,doors=null}){
  m.box(0,y,0,2*hx,sill,2*hz,col,{bottom:false});
  m.box(0,y+h-head,0,2*hx,head,2*hz,col,{bottom:false});
  m.box(0,y+sill,0,2*hx-.3,h-sill-head,2*hz-.3,C.inner,{top:false,bottom:false});
  const gy0=y+sill+.04,gy1=y+h-head-.04;
  for(const s of [-1,1]){
    glass.quad([s*(hx-.05),gy0,-hz+.2],[s*(hx-.05),gy0,hz-.2],[s*(hx-.05),gy1,hz-.2],[s*(hx-.05),gy1,-hz+.2],C.white,[s,0,0]);
    glass.quad([-hx+.2,gy0,s*(hz-.05)],[hx-.2,gy0,s*(hz-.05)],[hx-.2,gy1,s*(hz-.05)],[-hx+.2,gy1,s*(hz-.05)],C.white,[0,0,s]);
    m.box(s*(hx+.03),y+sill-.05,0,.1,.07,2*hz-.1,C.trim);       // sills
    m.box(0,y+sill-.05,s*(hz+.03),2*hx-.1,.07,.1,C.trim);
    for(let z=-hz+.35;z<=hz-.3;z+=bay){if(gaps.some(g=>Math.abs(z-g)<.9))continue;m.box(s*(hx-.02),y+sill,z,.12,h-sill-head,.14,col);}
    for(let x=-hx+.5;x<=hx-.4;x+=bay)m.box(x,y+sill,s*(hz-.02),.14,h-sill-head,.12,col);
  }
  void doors;
}
// A cambered roof: a shallow arch over the width, with a fascia and a rain edge.
function roof(m,{hx,hz,y,rise=.14,over=.15,col=C.trim,top=C.white,seg=6}){
  const X=hx+over,Z=hz+over,hy=x=>y+rise*(1-(x/X)*(x/X));
  for(let i=0;i<seg;i++){
    const x0=-X+2*X*i/seg,x1=-X+2*X*(i+1)/seg;
    m.quad([x0,hy(x0),-Z],[x1,hy(x1),-Z],[x1,hy(x1),Z],[x0,hy(x0),Z],top,[0,1,0]);
  }
  m.box(0,y-.16,0,2*X,.16,2*Z,col,{top:false});
  for(const s of [-1,1]){m.box(s*X,y-.02,0,.05,.12,2*Z,col);m.box(0,y-.02,s*Z,2*X,.12,.05,col);}
}
// Rails that follow a path of [x,z] points; posts every ~1.6 m and two rails, open where `gap` says.
function railPath(m,pts,{y=null,gap=null,base=z=>deckAt(z),h=1.05}={}){
  const R=.035;
  for(let i=0;i<pts.length-1;i++){
    const [ax,az]=pts[i],[bx,bz]=pts[i+1],l=Math.hypot(bx-ax,bz-az),k=Math.max(1,Math.round(l/1.5));
    let open=false;
    for(let j=0;j<=k;j++){
      const x=ax+(bx-ax)*j/k,z=az+(bz-az)*j/k,yy=y??base(z);
      if(gap&&gap(x,z)){open=true;continue;}
      m.tube([x,yy,z],[x,yy+h,z],R*1.2,C.rail,5);
      if(j>0&&!open){
        const px=ax+(bx-ax)*(j-1)/k,pz=az+(bz-az)*(j-1)/k,py=y??base(pz);
        for(const f of [.5,h])m.tube([px,py+f,pz],[x,yy+f,z],R,C.rail,5);
      }
      open=false;
    }
  }
}
// Outline of the open main deck (inset from the gunwale), going round the whole hull.
const outline=(inset,from,to,steps)=>{
  const side=s=>Array.from({length:steps+1},(_,i)=>{const z=from+(to-from)*i/steps;return [s*Math.max(.4,hbAt(z)-inset),z];});
  return {right:side(1),left:side(-1)};
};

export function superstructure(m,glass,deck,{detail=true}={}){
  const y=VESSEL.deckY,top=y+2.5;
  // Main cabin (white) with windows, two entrances amidships.
  cabin(m,glass,{hx:3.7,hz:9.5,y,h:2.5,gaps:[0],bay:1.55});
  roof(m,{hx:3.7,hz:9.5,y:top,rise:.12,over:.2});
  // The boarding gates amidships: dark opening framed in trim, with red gate bars.
  for(const s of [-1,1]){
    m.box(s*3.72,y+.02,-1.2,.12,2.2,.14,C.trim);m.box(s*3.72,y+.02,1.2,.12,2.2,.14,C.trim);m.box(s*3.72,y+2.1,0,.12,.12,2.5,C.trim);
    glass.quad([s*3.64,y+.04,-1.14],[s*3.64,y+.04,1.14],[s*3.64,y+2.05,1.14],[s*3.64,y+2.05,-1.14],C.dark,[s,0,0]);
    for(const z of [-1.0,1.0])m.tube([s*3.9,y+.05,z],[s*3.9,y+1.1,z],.04,C.gate,5);
    m.tube([s*3.9,y+1.05,-1.0],[s*3.9,y+1.05,1.0],.04,C.gate,5);
  }
  // Upper-deck floor/walkway: planked, with its own cabin on top.
  const up=top+.2;
  deck.quad([-3.7,up+.003,-9.7],[3.7,up+.003,-9.7],[3.7,up+.003,9.7],[-3.7,up+.003,9.7],C.deckWhite,[0,1,0]);
  cabin(m,glass,{hx:2.9,hz:5.5,y:up,h:2.2,sill:.5,head:.5,bay:1.5});
  roof(m,{hx:2.9,hz:5.5,y:up+2.2,rise:.1,over:.2});
  // Wheelhouse with windows all round and a deep visor.
  const wh=up+2.3;
  cabin(m,glass,{hx:2.3,hz:2.4,y:wh,h:2.2,sill:.55,head:.45,bay:1.1});
  roof(m,{hx:2.3,hz:2.4,y:wh+2.2,rise:.08,over:.4,col:C.dark});
  // Radar, mast with lights, horn, searchlight.
  m.box(0,wh+2.35,0,.9,.14,.9,C.dark);m.box(0,wh+2.49,0,1.8,.08,.14,C.steel);
  m.tube([0,wh+2.35,1.2],[0,wh+4.3,1.2],.045,C.steel,5);m.tube([0,wh+3.2,1.2],[0,wh+3.2,1.2],.0,C.steel,3);
  m.box(.22,wh+4.0,1.2,.16,.1,.1,C.green);m.box(-.22,wh+4.0,1.2,.16,.1,.1,C.red);m.box(0,wh+4.3,1.2,.14,.14,.14,C.lamp);
  m.cyl(1.4,wh+2.35,-1.2,.16,.3,C.dark,8);m.box(-1.4,wh+2.35,-1.2,.4,.3,.3,C.steel);
  // Two funnels, symmetric about the middle (double-ended boat): red, a white band, black top, rain cap.
  for(const z of [-3.9,3.9]){
    m.ecyl(0,up+2.2,z,1.3,.95,2.2,C.funnel,14,{cap:false});
    m.ecyl(0,up+4.4,z,1.32,.97,.45,C.band,14,{cap:false});
    m.ecyl(0,up+4.85,z,1.34,.99,.7,C.funnelTop,14);
    m.cyl(.0,up+5.55,z,.12,.5,C.dark,6);
  }
  if(!detail)return;
  // Lifeboat rack: orange boats on davits on the upper roof, one pair per side.
  for(const s of [-1,1])for(const z of [-2.2,2.2]){
    m.ecyl(s*3.15,up+.28,z,.5,1.05,.5,C.orange,10);m.box(s*3.15,up+.78,z,.8,.08,1.9,C.white);
    for(const dz of [-.9,.9]){m.tube([s*3.15,up+.28,z+dz],[s*3.15,up+1.55,z+dz],.04,C.steel,5);}
  }
  // Life rings on the cabin ends and sides; life-raft canisters on the walkway.
  for(const s of [-1,1])for(const z of [-5.2,5.2])m.ring(s*3.78,y+1.5,z,.34,.11,'x',C.orange);
  for(const s of [-1,1])m.ring(s*2.98,up+1.5,0,.32,.1,'x',C.orange);
  for(const e of [-1,1])m.ring(0,up+1.4,e*5.58,.3,.1,'z',C.orange);
  // Stairs: one rotationally-symmetric flight at each end of the main cabin, from the main deck to the upper walkway.
  for(const e of [-1,1]){
    const xs=e*2.2,steps=9,rise=(up-y)/steps,run=2.4/steps;
    for(let i=0;i<steps;i++){
      const z0=e*(12.4-i*run),zc=z0-e*run/2;
      m.box(xs,deckAt(e*12.4),zc,1.2,y+(i+1)*rise-deckAt(e*12.4)-.03,run*1.02,C.steel,{bottom:false});
      m.box(xs,y+i*rise+rise-.03,zc,1.2,.04,run*1.02,C.dark);
    }
    for(const s of [-1,1]){
      m.tube([xs+s*.62,deckAt(e*12.4)+1.0,e*12.6],[xs+s*.62,up+1.0,e*9.85],.035,C.rail,5);
      m.tube([xs+s*.62,deckAt(e*12.4),e*12.4],[xs+s*.62,deckAt(e*12.4)+1.0,e*12.4],.035,C.rail,5);
    }
  }
  // Rails: main deck follows the hull, upper deck follows the walkway; open at the gates.
  const o=outline(.35,-HALF+2.1,HALF-2.1,16);
  const gate=(x,z)=>Math.abs(z)<1.3&&Math.abs(x)>3.5;
  railPath(m,[...o.right,...[...o.left].reverse(),o.right[0]],{gap:gate});
  railPath(m,[[-3.6,-9.6],[3.6,-9.6],[3.6,9.6],[-3.6,9.6],[-3.6,-9.6]],{y:up,gap:(x,z)=>Math.abs(x)<2.9&&Math.abs(z)>9.0});
  // Seating on the open end decks (slatted benches facing outward) and a hatch, a vent, cleats.
  for(const e of [-1,1]){
    for(const [xx,zz] of [[0,e*12.9],[-e*2.2,e*11.4]]){
      for(let k=0;k<4;k++)m.box(xx,deckAt(zz)+.42,zz+(k-1.5)*.12,1.7,.04,.1,C.bench);
      m.box(xx,deckAt(zz),zz,1.6,.42,.12,C.dark);
    }
    m.cyl(e*2.4,deckAt(e*10.4)+.02,e*10.4,.2,.9,C.steel,8);m.cyl(e*2.4,deckAt(e*10.4)+.92,e*10.4,.28,.1,C.dark,8);
  }
  for(const s of [-1,1])for(const z of [-6,-2,2,6])m.box(s*4.1,y+.02,z,.14,.14,.4,C.dark); // cleats
}
