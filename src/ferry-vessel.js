// Spec 0074 (V8): the passenger ferry. One double-ended boat in the spirit of the City of Toronto's
// island ferries (a white two-deck vessel with a dark hull, a mid-ship wheelhouse and a funnel), made
// here from boxes and one lofted hull: original geometry, no external asset. About 32 m by 9.2 m.
//
// Three meshes share two materials: the hull and superstructure (vertex colours), the glass. Level of
// detail: full boat, a simplified boat, then a silhouette. The wake is a small pool of points.
import * as THREE from 'three';

export const VESSEL={length:32,beam:9.2,deckY:1.45,riderLocal:[0,1.45,11.6],waterline:0};
const color=hex=>new THREE.Color(hex);
const C={hull:color(0x1f3347),boot:color(0xb23a2e),white:color(0xf1efe8),trim:color(0xcfcabd),deck:color(0x9a7a58),dark:color(0x2a2f36),funnel:color(0xb23a2e),
  funnelTop:color(0x1b1d21),rail:color(0xe7e4db),bench:color(0x7a4f2c),orange:color(0xe8742a),seat:color(0x5b7388)};

// Tiny geometry accumulator: positions, normals, colours, indices in one buffer.
function mesher(){
  const p=[],n=[],c=[],ix=[];
  const push=(pos,norm,col)=>{const base=p.length/3;for(let i=0;i<pos.length;i++){p.push(...pos[i]);n.push(...norm[i]);c.push(col.r,col.g,col.b);}return base;};
  return {
    quad(a,b,cc,d,col,hint=null){
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
      let nm=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...nm)||1;nm=nm.map(x=>x/l);
      if(hint&&nm[0]*hint[0]+nm[1]*hint[1]+nm[2]*hint[2]<0)[b,d]=[d,b],nm=nm.map(x=>-x);
      const base=push([a,b,cc,d],[nm,nm,nm,nm],col);
      ix.push(base,base+1,base+2,base,base+2,base+3);
    },
    // Axis-aligned box centred at (x,y,z) (y is the bottom).
    box(x,y,z,w,h,d,col){
      const x0=x-w/2,x1=x+w/2,y0=y,y1=y+h,z0=z-d/2,z1=z+d/2;
      this.quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],col,[0,1,0]);
      this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],col,[0,-1,0]);
      this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],col,[0,0,1]);
      this.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],col,[0,0,-1]);
      this.quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],col,[1,0,0]);
      this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,[-1,0,0]);
    },
    cylinder(x,y,z,r,h,col,seg=12){
      for(let i=0;i<seg;i++){
        const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,p0=[x+Math.cos(a0)*r,y,z+Math.sin(a0)*r],p1=[x+Math.cos(a1)*r,y,z+Math.sin(a1)*r];
        this.quad(p0,p1,[p1[0],y+h,p1[2]],[p0[0],y+h,p0[2]],col,[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)]);
      }
      for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2;
        this.quad([x,y+h,z],[x+Math.cos(a0)*r,y+h,z+Math.sin(a0)*r],[x+Math.cos(a1)*r,y+h,z+Math.sin(a1)*r],[x,y+h,z],col,[0,1,0]);}
    },
    get count(){return p.length/3;},
    geometry(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeBoundingSphere();return g;
    },
  };
}

// Plan half-beam at station u (-1 bow .. 1 stern): full amidships, pointed at both ends.
const halfBeam=u=>VESSEL.beam/2*Math.pow(Math.max(0,1-Math.pow(Math.abs(u),3.4)),.55);
const sheer=u=>VESSEL.deckY+.75*Math.pow(Math.abs(u),2.4); // the deck edge rises at both ends

function hull(m){
  const L=VESSEL.length,N=20,stations=Array.from({length:N+1},(_,i)=>-1+2*i/N);
  const ring=u=>{const b=halfBeam(u),z=u*L/2,top=sheer(u);
    return [[-b*.32,-1.4,z],[-b*.9,-.35,z],[-b*.97,0,z],[-b,top-.2,z],[-b,top,z]].map(([x,y,zz])=>[x,y,zz]);};
  const rings=stations.map(ring);
  const mirror=r=>r.map(([x,y,z])=>[-x,y,z]);
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    // Each band: [0-1] bottom, [1-2] boot-top stripe (red at the waterline), [2-3] and [3-4] topsides.
    const bands=[C.hull,C.hull,C.boot,C.hull];
    for(let k=0;k<4;k++){
      const col=bands[k];
      m.quad(a[k],b[k],b[k+1],a[k+1],col,[1,0,0]);
      m.quad(mirror(a)[k],mirror(b)[k],mirror(b)[k+1],mirror(a)[k+1],col,[-1,0,0]);
    }
    // Keel strip and the main deck (planking) between the two sheer lines.
    m.quad(a[0],b[0],mirror(b)[0],mirror(a)[0],C.hull,[0,-1,0]);
    m.quad([a[4][0],a[4][1]+.02,a[4][2]],[b[4][0],b[4][1]+.02,b[4][2]],[-b[4][0],b[4][1]+.02,b[4][2]],[-a[4][0],a[4][1]+.02,a[4][2]],C.deck,[0,1,0]);
  }
}

function rails(m,{x0,x1,z0,z1,y,gap=null,full=true}){
  const post=(x,z)=>m.box(x,y,z,.07,1.05,.07,C.rail);
  const run=(ax,az,bx,bz)=>{
    const l=Math.hypot(bx-ax,bz-az),k=Math.max(1,Math.round(l/1.6));
    for(let i=0;i<=k;i++){const x=ax+(bx-ax)*i/k,z=az+(bz-az)*i/k;if(!gap||!gap(x,z))post(x,z);}
    for(const h of [.55,1.05]){
      let s=0;
      for(let i=0;i<k;i++){const x=ax+(bx-ax)*(i+.5)/k,z=az+(bz-az)*(i+.5)/k;
        if(gap&&gap(x,z)){s=0;continue;}
        const mx=(bx-ax)/k,mz=(bz-az)/k;m.box(x,y+h-.03,z,Math.abs(mx)>.01?Math.abs(mx)+.02:.05,.05,Math.abs(mz)>.01?Math.abs(mz)+.02:.05,C.rail);s++;
      }
    }
  };
  run(x0,z0,x1,z0);run(x0,z1,x1,z1);run(x0,z0,x0,z1);run(x1,z0,x1,z1);
}

function superstructure(m,glass,detail){
  const y=VESSEL.deckY;
  // Main cabin: white, with a dark glazed band on both sides and at the ends.
  m.box(0,y,0,7.4,2.5,19,C.white);
  m.box(0,y+2.5,0,7.8,.18,19.6,C.trim); // roof overhang = the upper deck's floor
  for(const s of [-1,1])glass.box(s*3.72,y+.75,0,.04,1.25,16.6,C.dark);
  for(const s of [-1,1])glass.box(0,y+.75,s*9.52,5.8,1.25,.04,C.dark);
  // The boarding entrance on each side, amidships: a dark opening framed in trim, with a red gate.
  for(const s of [-1,1]){
    m.box(s*3.74,y+.05,0,.08,2.1,2.6,C.trim);
    glass.box(s*3.78,y+.1,0,.04,2,2.2,C.dark);
    m.box(s*3.8,y+.05,-1.45,.1,.9,.08,C.boot);m.box(s*3.8,y+.05,1.45,.1,.9,.08,C.boot);
  }
  // Upper deck: smaller cabin, open walkway round it (rails), wheelhouse and funnel on top.
  const up=y+2.68;
  m.box(0,up,0,5.8,2.2,11,C.white);
  for(const s of [-1,1])glass.box(s*2.92,up+.7,0,.04,1.1,9.6,C.dark);
  for(const s of [-1,1])glass.box(0,up+.7,s*5.52,4.6,1.1,.04,C.dark);
  m.box(0,up+2.2,0,6.2,.14,11.4,C.trim);
  const wh=up+2.34;
  m.box(0,wh,0,4.6,2.3,4.4,C.white);
  for(const s of [-1,1]){glass.box(0,wh+.8,s*2.22,4.2,1.1,.04,C.dark);glass.box(s*2.32,wh+.8,0,.04,1.1,3.9,C.dark);}
  m.box(0,wh+2.3,0,5,.14,4.8,C.dark);
  m.box(0,wh+2.44,0,.8,.5,.8,C.trim);   // radar housing
  m.cylinder(0,wh+2.94,0,.1,1.6,C.trim,8);
  // Funnel, aft of the wheelhouse: red with a black top.
  // Two funnels, symmetric about the middle: the boat is double-ended and sails either way.
  for(const z of [-3.9,3.9]){m.box(0,up+2.34,z,2.2,3.2,1.7,C.funnel);m.box(0,up+5.54,z,2.3,.6,1.8,C.funnelTop);}
  // Rails: the main deck round the cabin ends and the upper deck round its cabin; open at the entrances.
  const gap=(x,z)=>Math.abs(z)<1.7&&Math.abs(x)>3.5;
  rails(m,{x0:-4.35,x1:4.35,z0:-13.4,z1:13.4,y:y,gap:(x,z)=>(Math.abs(z)>9.7&&Math.abs(z)<13.2&&Math.abs(x)<4.2)?false:(Math.abs(z)<1.7&&Math.abs(x)>4)});
  rails(m,{x0:-3.4,x1:3.4,z0:-6.2,z1:6.2,y:up-.1+0});
  // Life rings and a boat: orange details that make it read as a ferry.
  for(const s of [-1,1])for(const z of [-5,5]){m.box(s*3.86,y+1.35,z,.08,.5,.5,C.orange);}
  if(detail){
    for(const s of [-1,1])for(const z of [-2.2,2.2])m.box(s*3.1,up+2.4,z,.9,.7,1.8,C.orange); // lifeboats on the upper roof
    // Seating: benches on the open end decks (visible) and rows inside the cabin (seen through the glass).
    for(const z of [-12.1,12.1])for(const x of [-2.6,0,2.6])m.box(x,y+.02,z*(Math.abs(z)>12?1:1),1.7,.5,.5,C.bench);
    for(const z of [-10.7,-11.3,10.7,11.3])m.box(-3,y+.02,z,.9,.46,.4,C.bench);
    for(const z of [-6,-3,0,3,6])for(const x of [-2.2,2.2])m.box(x,y+.02,z,1.3,.7,.7,C.seat); // cabin rows
    for(const z of [-3,0,3])m.box(0,up+.02,z,1.2,.7,.7,C.seat); // upper cabin rows
  }
}

// Soft white points trailing the boat.
function wakeSystem(){
  const N=170,pos=new Float32Array(N*3),age=new Float32Array(N).fill(1),size=new Float32Array(N);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('age',new THREE.BufferAttribute(age,1));g.setAttribute('size',new THREE.BufferAttribute(size,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:380}},
    vertexShader:'attribute float age;attribute float size;varying float vAge;uniform float scale;void main(){vAge=age;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying float vAge;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d))*(1.-vAge)*.55;if(a<.01)discard;gl_FragColor=vec4(.92,.97,1.,a);}'});
  const points=new THREE.Points(g,material);points.frustumCulled=false;points.name='toronto:ferry-wake';
  let head=0,carry=0;
  return {points,
    update(dt,x,z,yaw,speed,y){
      // Move and age the existing points; a few new ones at the stern while she moves.
      for(let i=0;i<N;i++){if(age[i]<1){age[i]=Math.min(1,age[i]+dt/4);size[i]=Math.min(11,size[i]+dt*2.4);}}
      // One puff every 1.6 m sailed, so the trail is continuous at any speed (at most 8 a frame).
      carry+=Math.min(8,dt*speed/1.6);
      while(carry>=1){
        carry-=1;head=(head+1)%N;const side=(head%2?1:-1),fx=Math.sin(yaw),fz=Math.cos(yaw); // forward is (-sin,-cos); stern is behind
        pos[head*3]=x+fx*VESSEL.length*.46*Math.sign(1)+Math.cos(yaw)*side*(1.5+Math.random()*1.5);pos[head*3+1]=y+.12;pos[head*3+2]=z+fz*VESSEL.length*.46+(-Math.sin(yaw))*side*(1.5+Math.random()*1.5);
        age[head]=0;size[head]=3;
      }
      g.attributes.position.needsUpdate=g.attributes.age.needsUpdate=g.attributes.size.needsUpdate=true;
    },
    dispose(){g.dispose();material.dispose();points.removeFromParent();},
  };
}

export function createFerryVessel({quality='balanced',level=null}={}){
  const solid=mesher(),glass=mesher();
  hull(solid);superstructure(solid,glass,quality!=='low');
  const lod1=mesher(),lod1glass=mesher();hull(lod1);
  lod1.box(0,VESSEL.deckY,0,7.4,2.5,19,C.white);lod1.box(0,VESSEL.deckY+2.68,0,5.8,2.2,11,C.white);lod1.box(0,VESSEL.deckY+5,0,4.6,2.3,4.4,C.white);for(const z of [-3.9,3.9])lod1.box(0,VESSEL.deckY+5,z,2.2,3.7,1.7,C.funnel);
  const far=mesher();far.box(0,-1,0,VESSEL.beam,3.2,VESSEL.length,C.hull);far.box(0,2.2,0,6,5,16,C.white);
  const materials={body:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.05,side:THREE.DoubleSide}),
    glass:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.15,metalness:.2,transparent:true,opacity:.62,depthWrite:false})};
  const geometries=[solid.geometry(),glass.geometry(),lod1.geometry(),far.geometry()];
  const detail=new THREE.Group(),mid=new THREE.Group(),silhouette=new THREE.Group();
  const bodyMesh=new THREE.Mesh(geometries[0],materials.body),glassMesh=new THREE.Mesh(geometries[1],materials.glass);
  bodyMesh.castShadow=true;bodyMesh.receiveShadow=true;glassMesh.renderOrder=2;
  detail.add(bodyMesh,glassMesh);mid.add(new THREE.Mesh(geometries[2],materials.body));silhouette.add(new THREE.Mesh(geometries[3],materials.body));
  const lod=new THREE.LOD();lod.addLevel(detail,0);lod.addLevel(mid,170);lod.addLevel(silhouette,520);
  const root=new THREE.Group();root.name='toronto:ferry';root.add(lod);
  const wake=wakeSystem();
  let lastX=null,lastZ=null,phase=Math.random()*10;
  const rider=new THREE.Vector3();
  const stats={triangles:geometries[0].index.count/3+geometries[1].index.count/3,drawCalls:2,lods:3};
  return {
    root,wake:wake.points,materials,stats,
    // Where she stands: the boat's deck point in the world, following the boat's pose and its motion.
    riderAt(){root.updateMatrixWorld(true);return root.localToWorld(rider.set(...VESSEL.riderLocal));},
    setPose({x,y=0,z,yaw},time,dt=0,moving=false){
      phase=time;
      root.position.set(x,0,z);root.rotation.set(0,yaw,0);
      // Heave, roll and pitch: slow, small, never enough to unsettle the camera.
      const k=moving?1:.6;
      root.position.y=y+Math.sin(time*.9)*.05*k;root.rotation.z=Math.sin(time*.7+1)*.012*k;root.rotation.x=Math.sin(time*.55)*.01*k;
      const speed=lastX===null||!dt?0:Math.hypot(x-lastX,z-lastZ)/dt;lastX=x;lastZ=z;
      wake.update(dt,x,z,yaw,moving?speed:0,y);
    },
    setWaterLevel(y){root.userData.water=y;},
    show(visible){root.visible=visible;wake.points.visible=visible;},
    dispose(){root.removeFromParent();wake.dispose();for(const g of geometries)g.dispose();materials.body.dispose();materials.glass.dispose();},
  };
}
