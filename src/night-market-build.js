// Spec 0215: what the Lunar New Year night market looks like (the plan is src/night-market.js). Every size and colour is ESTIMATED from the
// owner's photos of the real event. The sector that holds the market draws all of it in a few meshes: one vertex-coloured mesh for the trusses,
// the bridge, the tents and the lanterns (a per-vertex glow that burns bright after dark), one for the sign boards (a single atlas texture), one for
// the backdrop panels, one for the pond water, two additive washes of purple and blue light on the backdrop and one `Points` object for the halos.
// Nothing here moves or lights per frame: the glow reads the shared `night.amount` uniform.
import * as THREE from 'three';
import {Batch,place,withLift,acquireTexture} from './toronto-batch.js';
import {groundY} from './toronto-ground.js';
import {night,lampHalos} from './night-lighting.js';
import {seeded} from './geo.js';
import {MARKET_ORIGIN,MARKET_YAW,MARKET_SEED,toWorld,sectorOf,POND,BRIDGE,PLATFORMS,FOUNTAIN,BACKDROP,PORTALS,CABLES,STALL,STALLS,BLOSSOMS,SIGNS,SIGN_COLUMNS,SIGN_ROWS,SIGN_TILE,signRect,marketObstacles} from './night-market.js';

const RED=0xc8202a,BRIDGE_RED=0xd4151c,BLACK=0x16181c,WHITE=0xf5f2ea,GOLD=0xe3b341,WARM=0xfff1c0,STEEL=0xcfd3d6,WOOD=0x4a3526,PINKS=[0xf7c6d8,0xffe4ee,0xf2a9c4,0xfbd6e3];
const Y=new THREE.Vector3(0,1,0),ONE=new THREE.Vector3(1,1,1),X_AXIS=new THREE.Vector3(1,0,0);
const lanternProfile=[[.08,-.31],[.23,-.2],[.285,-.02],[.24,.17],[.09,.3]].map(([r,y])=>new THREE.Vector2(r,y));
const UNIT={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(1,1,1,10),cyl6:new THREE.CylinderGeometry(1,1,1,6),cone:new THREE.ConeGeometry(1,1,8),cone4:new THREE.ConeGeometry(1,1,4),
  ico1:new THREE.IcosahedronGeometry(1,1),ball:new THREE.SphereGeometry(1,8,6),lantern:new THREE.LatheGeometry(lanternProfile,6)};

// A batch that also keeps, per vertex, how much the vertex glows: 1 is a bulb or a lit lantern, .5 a steady inside light.
class GlowBatch extends Batch{
  constructor(){super();this.glow=[];this.level=0;}
  _sync(from){const n=this.position.length/3-from;for(let i=0;i<n;i++)this.glow.push(this.level);}
  add(geometry,matrix,color){const from=this.position.length/3;super.add(geometry,matrix,color);this._sync(from);}
  tri(a,b,c,color,hint,uvs){const from=this.position.length/3;super.tri(a,b,c,color,hint,uvs);this._sync(from);}
  set(level){this.level=level;}
  geometry(){const g=super.geometry();g.setAttribute('aGlow',new THREE.Float32BufferAttribute(this.glow,1));return g;}
}

// Pieces placed in a frame: `x, y, z` of the frame in the world, turned by `yaw`; every method takes the frame's own coordinates.
class Kit{
  constructor(batch,x,y,z,yaw){this.b=batch;this.m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(Y,yaw),ONE);}
  put(unit,x,y,z,scale,color,yaw=0,pitch=0,roll=0){this.b.add(unit,new THREE.Matrix4().multiplyMatrices(this.m,place(x,y,z,yaw,scale,pitch,roll)),color);}
  box(x,y,z,w,h,d,color,yaw=0,pitch=0,roll=0){this.put(UNIT.box,x,y,z,[w,h,d],color,yaw,pitch,roll);}
  // A bar from a to b, `w` wide and `h` thick (its own y is kept as level as the direction allows).
  rod(a,b,w,h,color){
    const dir=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=dir.length();if(len<1e-4)return;
    const q=new THREE.Quaternion().setFromUnitVectors(X_AXIS,dir.normalize());
    const local=new THREE.Matrix4().compose(new THREE.Vector3((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),q,new THREE.Vector3(len,w,h));
    this.b.add(UNIT.box,new THREE.Matrix4().multiplyMatrices(this.m,local),color);
  }
  point(x,y,z){return new THREE.Vector3(x,y,z).applyMatrix4(this.m).toArray();}
  tri(a,b,c,color,hint){this.b.tri(this.point(...a),this.point(...b),this.point(...c),color,new THREE.Vector3(...hint).transformDirection(this.m).toArray());}
  quad(a,b,c,d,color,hint,uvs){this.b.quad(this.point(...a),this.point(...b),this.point(...c),this.point(...d),color,new THREE.Vector3(...hint).transformDirection(this.m).toArray(),uvs);}
  world(x,y,z){return this.point(x,y,z);}
}

function glowMaterial(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.05,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uNight=night.amount;
    shader.vertexShader='attribute float aGlow;varying float vGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=aGlow;');
    shader.fragmentShader='uniform float uNight;varying float vGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow*(.14+uNight*1.55)*step(.01,vGlow);');
  };
  material.customProgramCacheKey=()=>'night-market-glow';
  return material;
}
// Boards lit from inside: the atlas shows by day and glows after dark.
function boardMaterial(map,key){
  const material=new THREE.MeshStandardMaterial({map,roughness:.65,emissive:0xffffff,emissiveMap:map,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uNight=night.amount;
    shader.fragmentShader='uniform float uNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.1+uNight*.95;');
  };
  material.customProgramCacheKey=()=>key;
  return material;
}
// Washes of coloured light over the backdrop: purple on one side, blue on the other, only after dark.
function washMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{uNight:night.amount},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uNight;varying vec2 vUv;
      void main(){vec3 c=mix(vec3(.55,.2,1.),vec3(.15,.45,1.),smoothstep(.15,.85,vUv.x));
        float fade=pow(1.-vUv.y,1.6)*smoothstep(0.,.18,vUv.x)*smoothstep(1.,.82,vUv.x);gl_FragColor=vec4(c*fade*uNight*.42,1.);}`,
  });
}

// ---- Textures ---------------------------------------------------------------------------------------------------------------------------------
function signAtlas(){
  if(typeof document==='undefined')return null;
  return acquireTexture('night-market-signs',1,()=>{
    const [tw,th]=SIGN_TILE,canvas=document.createElement('canvas');canvas.width=tw*SIGN_COLUMNS;canvas.height=th*SIGN_ROWS;
    const c=canvas.getContext('2d');c.textAlign='center';c.textBaseline='middle';
    SIGNS.forEach((s,i)=>{
      const x=i%SIGN_COLUMNS*tw,y=Math.floor(i/SIGN_COLUMNS)*th;
      c.fillStyle=s.bg;c.fillRect(x,y,tw,th);
      c.strokeStyle=s.ink;c.lineWidth=3;c.strokeRect(x+5,y+5,tw-10,th-10);
      let size=32;c.font=`bold ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;
      while(c.measureText(s.text).width>tw-30&&size>12){size-=2;c.font=`bold ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;}
      c.fillStyle=s.ink;c.fillText(s.text,x+tw/2,y+th/2+2);
    });
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
  });
}
// The two backdrop panels: a red and teal night sky, black pagodas, blossom branches and the name of the market. One canvas, two panels side by side.
function backdropTexture(){
  if(typeof document==='undefined')return null;
  return acquireTexture('night-market-backdrop',1,()=>{
    const W=2048,H=512,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d');
    const pagoda=(x,base,s,fill)=>{ // a stacked pagoda with curved eaves
      c.fillStyle=fill;
      for(let i=0;i<4;i++){
        const w=(150-i*26)*s,h=34*s,y=base-i*(h+10*s)-h;
        c.fillRect(x-w*.36,y,w*.72,h);
        c.beginPath();c.moveTo(x-w*.62,y+3*s);c.quadraticCurveTo(x-w*.18,y+3*s,x,y-18*s);c.quadraticCurveTo(x+w*.18,y+3*s,x+w*.62,y+3*s);c.lineTo(x+w*.5,y+9*s);c.lineTo(x-w*.5,y+9*s);c.closePath();c.fill();
      }
      c.fillRect(x-2*s,base-4*(44*s)-40*s,4*s,40*s);
    };
    const blossoms=(x,y,s,rand)=>{
      c.strokeStyle='#15070a';c.lineWidth=7*Math.abs(s);c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+60*s,y-40*s,x+120*s,y-30*s,x+190*s,y-90*s);c.stroke();
      for(let i=0;i<46;i++){c.fillStyle=['#f6b8cc','#ffd9e6','#e98aa8'][i%3];const px=x+rand()*210*s,py=y-rand()*120*s;c.beginPath();c.arc(px,py,(5+rand()*9)*Math.abs(s),0,7);c.fill();}
    };
    const rand=seeded(MARKET_SEED);
    for(const [x0,named] of [[0,true],[W/2,false]]){
      const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0c4046');g.addColorStop(.45,'#6a1f2e');g.addColorStop(1,'#b3162c');
      c.fillStyle=g;c.fillRect(x0,0,W/2,H);
      c.fillStyle='rgba(255,214,150,.22)';c.beginPath();c.arc(x0+W/4+(named?190:-170),150,92,0,7);c.fill();
      pagoda(x0+W/4+(named?330:-330),H-30,named?1.15:1.35,'#170a10');
      pagoda(x0+W/4+(named?-380:380),H-30,named?.8:.95,'#2a0f18');
      blossoms(x0+30,H-40,1.1,rand);blossoms(x0+W/2-40,H-10,-1,rand);
      c.fillStyle='rgba(10,3,6,.55)';c.fillRect(x0,H-34,W/2,34);
      if(named){
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff4d6';
        c.font='bold 62px "Arial Black", Impact, sans-serif';c.fillText('WATERFRONT',x0+W/4-10,150);
        c.font='bold 112px "Arial Black", Impact, sans-serif';c.fillText('NIGHT MARKET',x0+W/4-10,252);
        c.fillStyle='#e8a317';c.fillRect(x0+W/4-310,312,600,5);
      }
    }
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
  });
}

// ---- The market ---------------------------------------------------------------------------------------------------------------------------------
// The ground under the central pieces: the highest the lawn gets under the pond and the lanes, so the pond and the bridge level over it.
export function marketLevel(ground=groundY){
  let top=-Infinity;
  for(let u=POND.u0;u<=POND.u1;u+=3)for(let v=POND.v0;v<=POND.v1;v+=3){const [x,z]=toWorld(u,v);top=Math.max(top,ground(x,z));}
  return top;
}

export function buildNightMarket(id,quality='high'){
  const [ox,oz]=MARKET_ORIGIN;
  if(sectorOf(ox,oz)!==id)return null;
  const root=new THREE.Group();root.name='toronto:night-market';
  const resources=[],textures=[],halos=[],random=seeded(MARKET_SEED),low=quality==='low';
  const main=new GlowBatch(),signs=new Batch(),backdrop=new Batch();
  const atlas=signAtlas(),back=backdropTexture();if(atlas)textures.push(atlas);if(back)textures.push(back);
  const [wx,wz]=toWorld(0,0);
  const Gp=marketLevel(),waterY=POND.level;
  const frame=new Kit(main,wx,Gp,wz,MARKET_YAW);
  const groundAt=(u,v)=>{const [x,z]=toWorld(u,v);return groundY(x,z)-Gp;}; // the lawn's height under (u, v), relative to the frame

  withLift(0,()=>{
    // ---- Trusses: black box frames. `a` to `b` is the long axis, `size` the section; bays are braced on both faces.
    const truss=(k,a,b,size=.55,bay=.95)=>{
      const dir=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=dir.length(),n=Math.max(1,Math.round(len/bay));dir.normalize();
      // two vectors across the section (kept horizontal where the truss is not vertical)
      const up=Math.abs(dir.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0),s1=new THREE.Vector3().crossVectors(dir,up).normalize(),s2=new THREE.Vector3().crossVectors(dir,s1).normalize();
      const corner=(t,i,j)=>[a[0]+dir.x*len*t+(s1.x*i+s2.x*j)*size/2,a[1]+dir.y*len*t+(s1.y*i+s2.y*j)*size/2,a[2]+dir.z*len*t+(s1.z*i+s2.z*j)*size/2];
      for(const [i,j] of [[1,1],[1,-1],[-1,1],[-1,-1]])k.rod(corner(0,i,j),corner(1,i,j),.06,.06,BLACK);
      for(let s=0;s<n;s++)for(const [i,j,i2,j2] of [[1,1,1,-1],[-1,1,-1,-1]]){
        const flip=s%2===0;
        k.rod(corner(s/n,flip?i:i2,flip?j:j2),corner((s+1)/n,flip?i2:i,flip?j2:j),.035,.035,BLACK);
      }
    };

    // ---- The pond: a raised black liner in a truss frame, red posts at the corners.
    const rimTop=POND.rim;
    {
      const y0=.02,y1=rimTop;
      const edge=(a,b)=>{truss(frame,[a[0],y0+.28,a[1]],[b[0],y0+.28,b[1]],.5,.8);};
      const c=[[POND.u0,POND.v0],[POND.u1,POND.v0],[POND.u1,POND.v1],[POND.u0,POND.v1]];
      for(let i=0;i<4;i++)edge(c[i],c[(i+1)%4]);
      // black skirts down to the lawn, so the liner never floats over a dip
      const skirt=(a,b)=>{
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/1.6);
        for(let s=0;s<n;s++){
          const t0=s/n,t1=(s+1)/n,u=a[0]+(b[0]-a[0])*(t0+t1)/2,v=a[1]+(b[1]-a[1])*(t0+t1)/2,g=Math.min(groundAt(u,v),groundAt(a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0),groundAt(a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1));
          const h=y1-(g-.35);
          frame.rod([a[0]+(b[0]-a[0])*t0,g-.35+h/2,a[1]+(b[1]-a[1])*t0],[a[0]+(b[0]-a[0])*t1,g-.35+h/2,a[1]+(b[1]-a[1])*t1],h,.16,BLACK);
        }
      };
      for(let i=0;i<4;i++)skirt(c[i],c[(i+1)%4]);
      // The red corner posts with a gold-capped lantern roof.
      for(const [u,v] of c){
        frame.box(u,y1+.5,v,.34,1.15,.34,BRIDGE_RED);frame.box(u,y1+1.12,v,.5,.1,.5,BRIDGE_RED);
        frame.put(UNIT.cone4,u,y1+1.36,v,[.36,.42,.36],BRIDGE_RED,Math.PI/4);frame.put(UNIT.ball,u,y1+1.62,v,[.07,.07,.07],GOLD);
      }
    }

    // ---- The red bridge: an arched deck with rails, a red belly, and a landing with steps at each end.
    {
      const {u0,u1,v,width,rise,deck}=BRIDGE,N=12,hw=width/2;
      const arch=t=>deck+rise*4*t*(1-t),at=t=>u0+(u1-u0)*t;
      for(let i=0;i<N;i++){
        const t0=i/N,t1=(i+1)/N;
        frame.rod([at(t0),arch(t0)+.02,v],[at(t1),arch(t1)+.02,v],.16,width,BRIDGE_RED); // the deck
        frame.rod([at(t0),arch(t0)-.22,v],[at(t1),arch(t1)-.22,v],.28,width-.5,0xa30f16); // the belly
      }
      for(const side of [-1,1]){
        for(let i=0;i<=N;i+=1){ // a post at every joint, with a gold ball at the ends
          const t=i/N,y=arch(t),z=v+side*(hw-.06);
          frame.box(at(t),y+.55,z,.12,1.1,.12,BRIDGE_RED);
        }
        for(let i=0;i<N;i++){
          const t0=i/N,t1=(i+1)/N,z=v+side*(hw-.06);
          frame.rod([at(t0),arch(t0)+1.1,z],[at(t1),arch(t1)+1.1,z],.1,.1,BRIDGE_RED); // the top rail
          frame.rod([at(t0),arch(t0)+.55,z],[at(t1),arch(t1)+.55,z],.04,.05,BLACK); // the black inner rail
        }
        for(const e of [u0,u1])frame.put(UNIT.ball,e,arch(e===u0?0:1)+1.2,v+side*(hw-.06),[.08,.08,.08],GOLD);
      }
      // the landings, with the stage steps on their far sides
      for(const p of PLATFORMS){
        const g=groundAt(p.u,p.v);
        frame.box(p.u,deck/2+g/2-.15,p.v,p.halfU*2,deck-g+.3,p.halfV*2,BRIDGE_RED);
        frame.box(p.u,deck-.02,p.v,p.halfU*2+.06,.08,p.halfV*2+.06,0xe0242c);
        for(let s=0;s<3;s++){
          const h=deck*(3-s)/4,u=p.u+p.side*(p.halfU+.28+s*.5);
          frame.box(u,h/2+g/2-.1,p.v,.5,h-g+.2,p.halfV*2,s%2?0xe0242c:BRIDGE_RED);
        }
        for(const side of [-1,1]){
          frame.rod([p.u-p.halfU,deck+1.1,p.v+side*(p.halfV-.06)],[p.u+p.halfU,deck+1.1,p.v+side*(p.halfV-.06)],.1,.1,BRIDGE_RED);
          for(const e of [-1,1])frame.box(p.u+e*(p.halfU-.1),deck+.6,p.v+side*(p.halfV-.06),.2,1.2,.2,BRIDGE_RED);
        }
      }
    }

    // ---- The fountain: a lit basin and a spray, in front of the bridge.
    {
      const {u,v,radius}=FOUNTAIN;
      main.set(.35);
      frame.put(UNIT.cyl,u,waterY+.03,v,[radius,.06,radius],0x9fc4e0);
      main.set(.6);
      frame.put(UNIT.cone,u,waterY+1.0,v,[.05,1.9,.05],0xb8d6ee);
      for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
        frame.rod([u,waterY+1.5,v],[u+Math.cos(a)*.95,waterY+.45,v+Math.sin(a)*.95],.035,.035,0xa9cbe6);}
      main.set(0);
    }

    // ---- Amber paper lanterns floating on the water.
    {
      const count=low?30:58,spots=[];
      for(let tries=0;spots.length<count&&tries<600;tries++){
        const u=POND.u0+.9+random()*(POND.u1-POND.u0-1.8),v=POND.v0+.9+random()*(POND.v1-POND.v0-1.8);
        if(Math.hypot(u-FOUNTAIN.u,v-FOUNTAIN.v)<FOUNTAIN.radius+.7)continue;
        if(spots.some(s=>Math.hypot(s[0]-u,s[1]-v)<.85))continue;
        spots.push([u,v,random()*Math.PI]);
      }
      spots.forEach(([u,v,yaw],i)=>{
        main.set(1);
        frame.box(u,waterY+.18,v,.4,.28,.4,0xffb347,yaw);
        main.set(0);
        frame.box(u,waterY+.34,v,.44,.05,.44,0xc4601a,yaw);frame.box(u,waterY+.04,v,.44,.05,.44,0xc4601a,yaw);
        if(i%3===0)halos.push(...frame.world(u,waterY+.3,v));
      });
    }

    // ---- The portals and the lantern field.
    {
      const top=PORTALS.top;
      for(const u of PORTALS.us){
        for(const side of [-1,1]){
          const v=side*PORTALS.v,g=Math.min(groundAt(u,v),0);
          truss(frame,[u,g-.3,v],[u,top,v],.5,.95);
          frame.box(u,g-.28,v,.9,.12,.9,BLACK);
        }
        truss(frame,[u,top,-PORTALS.v],[u,top,PORTALS.v],.62,.95);
      }
      const rows=[];for(let v=CABLES.v0;v<=CABLES.v1+.01;v+=CABLES.step)rows.push(v);
      const uMin=PORTALS.us[0],uMax=PORTALS.us.at(-1),cableY=top-.42;
      const sagAt=u=>{ // a shallow sag between two portals
        const span=PORTALS.us[1]-PORTALS.us[0],local=((u-uMin)%span+span)%span/span;return -.5*4*local*(1-local);
      };
      rows.forEach((v,ri)=>{
        // the cable: short straight pieces following the sag
        for(let s=0;s<PORTALS.us.length-1;s++){
          const a=PORTALS.us[s],b=PORTALS.us[s+1],n=3;
          for(let i=0;i<n;i++){
            const u0=a+(b-a)*i/n,u1=a+(b-a)*(i+1)/n;
            frame.rod([u0,cableY+sagAt(u0),v],[u1,cableY+sagAt(u1),v],.025,.025,0x24262a);
          }
        }
        for(let u=uMin+.6+(ri%2)*.8+random()*.4;u<uMax-.4;u+=CABLES.spacing*(low?1.5:.8)*(.85+random()*.3)){
          const drop=.45+random()*1.1,y=cableY+sagAt(u)-drop-.31,sc=.9+random()*.22;
          main.set(.62);
          const red=[0xc4121f,0xb30f1d,0xd32a2a,0xc01a28][Math.floor(random()*4)];
          frame.put(UNIT.lantern,u,y,v,[sc,sc,sc],red,random()*3);
          main.set(0);
          frame.box(u,y+.31*sc,v,.2*sc,.07,.2*sc,GOLD);
          frame.rod([u,y+.36*sc,v],[u,cableY+sagAt(u),v],.015,.015,0x24262a);
          frame.rod([u,y-.34*sc,v],[u,y-.34*sc-.3,v],.028,.028,0xb01818);
          if(ri%2===0&&random()<.22)halos.push(...frame.world(u,y,v));
        }
      });
    }

    // ---- The backdrop: black truss posts and a top beam holding the two panels, lit purple and blue after dark.
    {
      const {v,u0,u1,gap,bottom,height}=BACKDROP,top=bottom+height+.4;
      for(const u of [u0-.3,-gap/2-.05,gap/2+.05,u1+.3]){const g=Math.min(groundAt(u,v),0);truss(frame,[u,g-.3,v+.45],[u,top,v+.45],.42,.95);}
      truss(frame,[u0-.3,top,v+.45],[u1+.3,top,v+.45],.42,.95);
      // Seen from the north (looking towards +v) the market's +u runs to the viewer's left, so the named panel stands on the +u side and its
      // texture runs from its +u edge (the left one) to its -u edge.
      const rect=(uA,uB,t0,t1)=>{ // uA < uB in u; the texture runs from t0 at uB to t1 at uA
        const a=frame.point(uA,bottom,v),b=frame.point(uB,bottom,v),c=frame.point(uB,bottom+height,v),d=frame.point(uA,bottom+height,v);
        backdrop.quad(a,b,c,d,0xffffff,new THREE.Vector3(0,0,-1).transformDirection(frame.m).toArray(),[[t1,0],[t0,0],[t0,1],[t1,1]]);
      };
      rect(gap/2,u1,0,.5);rect(u0,-gap/2,.5,1);
      // the black base strip and a gold edge
      frame.box((u0+u1)/2,bottom-.05,v+.02,u1-u0,.12,.1,BLACK);
    }

    // ---- Blossom trees: a brown trunk, forks and clouds of pink flowers (made of fake blossom, as at the real event).
    for(const [u,v,s] of BLOSSOMS){
      const [tx,tz]=toWorld(u,v),k=new Kit(main,tx,groundY(tx,tz),tz,MARKET_YAW);
      const h=s*(.92+random()*.2);
      k.put(UNIT.cyl6,0,.75*h,0,[.1*h,1.5*h,.1*h],0x5a3b28);
      const tips=[[.65,2.15],[-.6,2.05],[.05,2.45],[.3,1.95],[-.2,1.85]].map(([x,y],i)=>[x*h,y*h,((i%2)?-1:1)*(.3+random()*.4)*h]);
      for(const t of tips)k.rod([0,1.3*h,0],t,.07*h,.07*h,0x5a3b28);
      main.set(.3); // lit from below by the market
      for(const t of tips){
        const r=(.42+random()*.26)*h;
        k.put(UNIT.ico1,t[0],t[1]+.12*h,t[2],[r,r*.82,r],PINKS[Math.floor(random()*4)],random()*3);
      }
      for(let i=0;i<5;i++){const a=i*1.256+random(),rr=(.55+random()*.3)*h;k.put(UNIT.ico1,Math.cos(a)*rr,(2.1+random()*.7)*h,Math.sin(a)*rr,[.36*h,.3*h,.36*h],PINKS[i%4],i);}
      k.put(UNIT.ico1,0,2.6*h,0,[.5*h,.4*h,.5*h],PINKS[1],1);main.set(0);
    }

    // ---- The tents.
    for(const s of STALLS){
      const [x,z]=toWorld(s.u,s.v),gY=groundY(x,z),k=new Kit(main,x,gY,z,MARKET_YAW+s.yaw),w=STALL.width,d=STALL.depth;
      main.set(0);
      // poles and the white peaked canopy
      for(const sx of [-1,1])for(const sz of [-1,1])k.box(sx*(w/2-.05),1.2,sz*(d/2-.05),.07,2.4,.07,WHITE);
      const e=[w/2+.25,2.35,d/2+.25],peak=[0,3.0,0];
      const corners=[[-e[0],e[1],-e[2]],[e[0],e[1],-e[2]],[e[0],e[1],e[2]],[-e[0],e[1],e[2]]];
      main.set(.3);
      for(let i=0;i<4;i++)k.tri(peak,corners[i],corners[(i+1)%4],WHITE,[0,1,0]);
      main.set(.45);
      for(const sz of [-1,1])k.box(0,2.25,sz*(d/2+.25),w+.5,.28,.03,s.cloth); // valance on the front and the back
      for(const sx of [-1,1])k.box(sx*(w/2+.25),2.25,0,.03,.28,d+.5,s.cloth);
      main.set(0);
      main.set(1);k.box(0,2.45,0,.7,.05,.7,WARM);main.set(0);halos.push(...k.world(0,2.4,0));
      // string lights along the front eave
      main.set(1);
      for(let i=0;i<(low?3:5);i++)k.box(-w/2-.1+i*(w+.2)/(low?2:4),2.17,d/2+.22,.1,.1,.1,WARM);
      main.set(0);
      for(const sx of [-1,1])halos.push(...k.world(sx*(w/2+.2),2.2,d/2+.22));
      // white cloth on the back and, part way, on the sides, so a tent looks finished from every side
      k.box(0,1.3,-d/2-.02,w,2.1,.03,WHITE);
      for(const sx of [-1,1])k.box(sx*(w/2+.02),1.7,-.3,.03,1.3,d-.6,WHITE);
      // the counter, its cloth, and the shelf at the back
      main.set(.22);k.box(0,.48,.55,w-.1,.95,.8,s.cloth);main.set(.4);k.box(0,.97,.55,w,.05,.88,0xe9dcc0);
      main.set(.18);k.box(0,.75,-d/2+.3,w-.2,1.5,.35,WOOD);k.box(0,.55,-d/2+.5,w-.3,.04,.1,0x7a5a3a);k.box(0,1.0,-d/2+.5,w-.3,.04,.1,0x7a5a3a);
      main.set(.32); // the goods are lit by the tent's own lamp
      // what is for sale
      const spread=(n,fn)=>{for(let i=0;i<n;i++)fn(-w/2+.45+i*(w-.9)/Math.max(1,n-1),i);};
      switch(s.goods){
        case 'steam':
          spread(3,x0=>{k.put(UNIT.cyl,x0,1.12,.55,[.24,.26,.24],STEEL);k.put(UNIT.cyl,x0,1.27,.55,[.26,.04,.26],0x8a8f95);main.set(.5);k.box(x0,1.45,.55,.14,.22,.14,0xffffff);main.set(0);});break;
        case 'cups':
          spread(7,(x0,i)=>k.put(UNIT.cyl6,x0,1.08,.62+(i%2)*.12,[.06,.12,.06],[0xc9a6ff,0x7bd6c9,0xffb6c9,0xffffff][i%4]));
          k.box(0,1.01,.7,w-.5,.03,.24,0x5a3b28);break;
        case 'grill':
          k.box(-.5,1.1,.55,1.2,.22,.5,0x2a2a2a);main.set(1);k.box(-.5,1.23,.55,1.1,.03,.4,0xff5a1f);main.set(0);
          for(let i=0;i<6;i++)k.box(-.9+i*.16,1.28,.5+(i%2)*.1,.02,.02,.34,0x8a5a2b,0,0,.1);
          k.box(.8,1.1,.6,.5,.2,.4,0xd9c9a3);break;
        case 'trays':
          spread(3,(x0,i)=>{k.box(x0,1.03,.55,.6,.04,.42,0xd9d2c3);for(let j=0;j<5;j++)k.box(x0-.2+j*.1,1.1,.55+((j+i)%2)*.1-.05,.08,.09,.08,[0xf2c14e,0xe98aa8,0xf4efe2,0x7bd6c9,0xe8702a][(j+i)%5]);});break;
        case 'lanterns':
          spread(4,(x0,i)=>{k.put(UNIT.lantern,x0,1.3,.58,[.8,.8,.8],0xc4121f,i);});
          for(let i=0;i<6;i++){const lx=-w/2+.3+i*(w-.6)/5;main.set(.9);k.put(UNIT.lantern,lx,1.95,d/2+.05,[.45,.45,.45],0xd32a2a,i);main.set(0);k.rod([lx,2.17,d/2+.05],[lx,2.3,d/2+.05],.015,.015,0x24262a);}
          break;
        case 'fruit':
          spread(3,(x0,i)=>{k.box(x0,1.06,.55,.7,.14,.45,0x7a5a3a);for(let j=0;j<5;j++)k.put(UNIT.ball,x0-.22+j*.11,1.2,.5+(j%2)*.12,[.075,.075,.075],[0xd7263d,0xf2a900,0xe98aa8,0x7bc043][(i+j)%4]);});break;
        case 'toys':
          spread(5,(x0,i)=>k.put(UNIT.ball,x0,1.12,.55,[.14,.14,.14],[0xf2a900,0x7bd6c9,0xe98aa8,0xffffff,0xc9a6ff][i]));
          for(let i=0;i<5;i++)k.put(UNIT.ball,-w/2+.35+i*(w-.7)/4,1.4,-d/2+.55,[.15,.15,.15],[0xe98aa8,0xf2a900,0xffffff,0x7bd6c9,0xc9a6ff][(i+2)%5]);
          break;
        default:break;
      }
      main.set(0);
      // the board, hung on the front of the canopy
      const rect=signRect(s.sign);
      if(rect){
        const hw=1.15,hh=.32,y=1.98,z=d/2+.27;
        const q=[[-hw,y-hh,z],[hw,y-hh,z],[hw,y+hh,z],[-hw,y+hh,z]];
        signs.quad(k.point(...q[0]),k.point(...q[1]),k.point(...q[2]),k.point(...q[3]),0xffffff,new THREE.Vector3(0,0,1).transformDirection(k.m).toArray(),
          [[rect.u0,rect.v0],[rect.u1,rect.v0],[rect.u1,rect.v1],[rect.u0,rect.v1]]);
        k.rod([-hw+.1,y+hh,z],[-hw+.1,2.3,z],.025,.025,BLACK);k.rod([hw-.1,y+hh,z],[hw-.1,2.3,z],.025,.025,BLACK);
      }
    }
  });

  // ---- Meshes. ---------------------------------------------------------------------------------------------------------------------------
  let triangles=0;
  const add=(mesh,name,{shadow=false,receive=true}={})=>{mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=receive;root.add(mesh);return mesh;};
  const mainGeometry=main.geometry(),mainMaterial=glowMaterial();resources.push(mainGeometry,mainMaterial);triangles+=main.triangles;
  add(new THREE.Mesh(mainGeometry,mainMaterial),'toronto:night-market-structures',{shadow:true});
  if(atlas&&!signs.empty){const g=signs.geometry(),m=boardMaterial(atlas.texture,'night-market-signs');resources.push(g,m);triangles+=signs.triangles;add(new THREE.Mesh(g,m),'toronto:night-market-signs');}
  if(back&&!backdrop.empty){const g=backdrop.geometry(),m=boardMaterial(back.texture,'night-market-backdrop');resources.push(g,m);triangles+=backdrop.triangles;add(new THREE.Mesh(g,m),'toronto:night-market-backdrop');}
  {
    // the water: a dark sheet inside the rim
    const g=new THREE.PlaneGeometry(POND.u1-POND.u0-.3,POND.v1-POND.v0-.3);g.rotateX(-Math.PI/2);
    const m=new THREE.MeshStandardMaterial({color:0x050d14,roughness:.4,metalness:0,emissive:0x03080c});
    const mesh=new THREE.Mesh(g,m);mesh.position.set(...frame.world((POND.u0+POND.u1)/2,waterY,(POND.v0+POND.v1)/2));mesh.rotation.y=MARKET_YAW;mesh.name='toronto:night-market-water';mesh.receiveShadow=true;
    resources.push(g,m);root.add(mesh);triangles+=2;
  }
  {
    // the washes of purple and blue light, a little in front of the panels
    const width=BACKDROP.u1-BACKDROP.u0,g=new THREE.PlaneGeometry(width,BACKDROP.height+.6),m=washMaterial();
    const mesh=new THREE.Mesh(g,m);mesh.position.set(...frame.world(0,BACKDROP.bottom+BACKDROP.height/2+.3,BACKDROP.v-.5));mesh.rotation.y=MARKET_YAW;mesh.name='toronto:night-market-wash';mesh.renderOrder=3;
    resources.push(g,m);root.add(mesh);triangles+=2;
  }
  const glow=lampHalos(halos,{size:2.0,name:'toronto:night-market-halos'});
  if(glow){root.add(glow);resources.push(glow.geometry);}
  return {root,triangles,obstacles:marketObstacles().filter(o=>o.sector===id),cameraObstacles:[],
    dispose(){root.removeFromParent();for(const r of resources)r.dispose();for(const t of textures)t.release();}};
}
