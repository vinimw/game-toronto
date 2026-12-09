import * as THREE from 'three';
import {seeded} from './geo.js';
import {normalizeRing,orientedRect,chooseRoof} from './building-shape.js';
import {applyFacadeShader} from './facade-shader.js';

// Generic OSM context buildings: footprint walls plus an inferred roof.
// Window, door and material patterns are drawn by facade-shader.js from the
// per-vertex attributes written here, so no extra geometry or draw calls.
// Roof shape, openings and materials are illustrative inferences, except where
// the OSM tags (roof:shape, building:colour, roof:colour, building:material)
// provide them.

export const SURFACE={smooth:0,brick:1,siding:2,stucco:3,shingle:4,membrane:5,panel:6,glass:7,paint:8};
export const roofOverhang=.22;
const parapetHeight=.55,chimneyHeight=1.1;

const brickColors=[0xb0674f,0xa35a47,0xc07a5c,0x9a6a58,0xb98064,0x93564a];
const sidingColors=[0xe8dcc0,0xc9d6d0,0xb7c7a8,0xe3c9a0,0x9db0c2,0xefe6d6];
const stuccoColors=[0xe6d6b8,0xd9c3a0,0xeadfce,0xc8b08a];
const panelColors=[0xd8d0c0,0xcfc8b8,0xdcd4c4];
const roofColors=[0x6b4f45,0x4f5654,0x7a5b4a,0x8a4f3c,0x4a4e58];
const membraneColors=[0x6a6a62,0x75756c,0x62655f];
const trimColors=[0xf1ead8,0xe6dfcc,0xd9d2bf];
const shutterColors=[0x3f5a4a,0x2f3f5a,0x6a2f33,0x4a4a3f];
const doorColors=[0x7a2a2a,0x2d4a3a,0x2a3a5a,0x2a2a2a,0x8a5a2e];
const capColor=0x8a877d,chimneyColor=0x7a4a3d;

const materialKinds={brick:SURFACE.brick,wood:SURFACE.siding,timber_framing:SURFACE.siding,plaster:SURFACE.stucco,stone:SURFACE.stucco,concrete:SURFACE.panel,glass:SURFACE.panel,metal:SURFACE.panel};
const large=new Set(['apartments','residential','retail','commercial','office','yes']);

const pick=(list,rand)=>list[Math.floor(rand()*list.length)%list.length];
const rgb=hex=>new THREE.Color(hex);
// OSM colour tags are free text ("red, grey" occurs); accept only a hex colour
// or a single CSS colour name, otherwise fall back to the generated palette.
function mappedColor(value){
  if(typeof value!=='string')return null;
  const text=value.trim().toLowerCase();
  if(!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(text)&&!Object.hasOwn(THREE.Color.NAMES,text))return null;
  return new THREE.Color().setStyle(text);
}

function wallStyle(tags,area,rand){
  const type=tags.building??'yes';
  let kind=materialKinds[tags['building:material']];
  let list;
  if(!kind){
    const roll=rand();
    if(type==='garage'||type==='garages'||type==='shed'||type==='carport')kind=roll<.5?SURFACE.siding:SURFACE.stucco;
    else if(type==='apartments'||(large.has(type)&&area>380))kind=roll<.55?SURFACE.brick:SURFACE.panel;
    else kind=roll<.5?SURFACE.brick:roll<.78?SURFACE.siding:SURFACE.stucco;
  }
  list=kind===SURFACE.brick?brickColors:kind===SURFACE.siding?sidingColors:kind===SURFACE.panel?panelColors:stuccoColors;
  const base=mappedColor(tags['building:colour'])??rgb(pick(list,rand));
  const jitter=.94+rand()*.12;
  return {kind,color:base.multiplyScalar(jitter)};
}

class GeometryBuilder {
  constructor(){this.position=[];this.normal=[];this.color=[];this.facade=[];this.surface=[];this.extent=[Infinity,Infinity,-Infinity,-Infinity];}
  vertex(p,n,color,kind,seed,flags,f){
    this.position.push(p[0],p[1],p[2]);this.normal.push(n[0],n[1],n[2]);
    this.color.push(color.r,color.g,color.b);
    this.facade.push(f[0],f[1],f[2],f[3]);
    this.surface.push(kind,seed,flags);
  }
  // Quad p0..p3 (counter-clockwise from the visible side). `hint` is the
  // direction the face should look toward; the normal is flipped to match.
  quad(p,hint,color,kind,seed,flags,f){
    this.tri([p[0],p[1],p[2]],hint,color,kind,seed,flags,[f[0],f[1],f[2]]);
    this.tri([p[0],p[2],p[3]],hint,color,kind,seed,flags,[f[0],f[2],f[3]]);
  }
  tri(p,hint,color,kind,seed,flags,f){
    const ax=p[1][0]-p[0][0],ay=p[1][1]-p[0][1],az=p[1][2]-p[0][2];
    const bx=p[2][0]-p[0][0],by=p[2][1]-p[0][1],bz=p[2][2]-p[0][2];
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
    const length=Math.hypot(nx,ny,nz);
    if(length<1e-9)return;
    nx/=length;ny/=length;nz/=length;
    if(nx*hint[0]+ny*hint[1]+nz*hint[2]<0){nx=-nx;ny=-ny;nz=-nz;}
    for(let i=0;i<3;i++)this.vertex(p[i],[nx,ny,nz],color,kind,seed,flags,f[i]);
  }
  bounds(){for(let i=0;i<this.position.length;i+=3){
    const x=this.position[i],z=this.position[i+2];
    if(x<this.extent[0])this.extent[0]=x;if(z<this.extent[1])this.extent[1]=z;
    if(x>this.extent[2])this.extent[2]=x;if(z>this.extent[3])this.extent[3]=z;
  }}
  geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));
    g.setAttribute('aFacade',new THREE.Float32BufferAttribute(this.facade,4));
    g.setAttribute('aSurface',new THREE.Float32BufferAttribute(this.surface,3));
    return g;
  }
}

const UP=[0,1,0];
const add=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];


// Relief that changes the silhouette: windows, door, sill, shutters and cornice.
// Positions follow a ~3.3 m grid per storey. Everything is an illustrative
// inference, not a survey of the real facade.
function decorateWall(g,o){
  const {budget,a,d,n,L,height,storey,levels,windows,door,trim,shutter,doorColor,canopy,wide,seed,rand,flat,roofColor}=o;
  const pt=(u,v,off)=>[a[0]+d[0]*u+n[0]*off,v,a[1]+d[1]*u+n[2]*off];
  const paint=SURFACE.paint;
  const front=(u0,u1,v0,v1,off,color,kind=paint,f=null)=>{
    const c=f??[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
    g.quad([pt(u0,v0,off),pt(u1,v0,off),pt(u1,v1,off),pt(u0,v1,off)],n,color,kind,seed,0,c.map(([x,y])=>[x,y,f?f.rnd??0:0,1]));
  };
  const horizontal=(u0,u1,v,o0,o1,hint,color)=>
    g.quad([pt(u0,v,o0),pt(u1,v,o0),pt(u1,v,o1),pt(u0,v,o1)],hint,color,paint,seed,0,[[u0,0,0,1],[u1,0,0,1],[u1,1,0,1],[u0,1,0,1]]);
  const trimColor=rgb(trim);
  if(!flat&&L>=1){
    front(-.08,L+.08,height-.3,height,.11,trimColor);
  }
  if(!windows||L<2.6)return;
  const n_=Math.max(1,Math.floor(L/3.3+.5)),cell=L/n_;
  const doorCell=door?Math.min(n_-1,Math.floor(rand()*n_)):-1;
  const wh=Math.min(1.4,storey*.44),ww=wide?Math.min(cell*.8,2.6):Math.min(1.1,cell*.42),t=.09;
  for(let c=0;c<n_;c++){
    const uc=(c+.5)*cell;
    for(let s=0;s<levels;s++){
      if(s===0&&c===doorCell){
        const dw=.5,top=Math.min(2.2,storey*.88);
        front(uc-.85,uc+.85,0,.14,.4,rgb(0x8a857a));
        horizontal(uc-.85,uc+.85,.14,0,.4,UP,rgb(0x9a958a));
        front(uc-dw,uc+dw,.14,top,.05,rgb(doorColor));
        front(uc-dw-t,uc+dw+t,.14,top+t,.02,trimColor);
        if(canopy){
          front(uc-.95,uc+.95,top+.15,top+.35,.55,rgb(roofColor));
          horizontal(uc-.95,uc+.95,top+.35,0,.55,UP,rgb(roofColor));
        }
        continue;
      }
      const vc=s*storey+storey*.56,hw=ww/2,hh=wh/2,rnd=rand();
      const pane=Object.assign([[0,0],[1,0],[1,1],[0,1]],{rnd});
      if(budget.left-->0){
        // Frame plate with the glass just in front of it, plus a projecting sill.
        front(uc-hw-t,uc+hw+t,vc-hh-t,vc+hh+t,.07,trimColor);
        front(uc-hw,uc+hw,vc-hh,vc+hh,.085,rgb(0x24323a),SURFACE.glass,pane);
        front(uc-hw-.15,uc+hw+.15,vc-hh-t-.07,vc-hh-t,.17,trimColor);
        if(shutter!==null){
          const sw=ww*.45,sc=rgb(shutter);
          front(uc-hw-t-sw,uc-hw-t,vc-hh-t,vc+hh+t,.06,sc);
          front(uc+hw+t,uc+hw+t+sw,vc-hh-t,vc+hh+t,.06,sc);
        }
      }else front(uc-hw,uc+hw,vc-hh,vc+hh,.04,rgb(0x24323a),SURFACE.glass,pane);
    }
  }
}

// Returns {walls, roof, info} geometry in local coordinates: x/z as the OSM
// footprint, y relative to the building floor. Eaves are at `height`.
export function buildBuildingGeometry(feature,height,rand=seeded(1)){
  const ring=normalizeRing(feature.points??[]);
  if(!ring)return null;
  const tags=feature.tags??{};
  const type=tags.building??'yes';
  const rect=orientedRect(ring);
  const area=rect?rect.area*rect.fill:0;
  const roofChoice=chooseRoof(tags,ring,rect,rand);
  const style=wallStyle(tags,area,rand);
  const seed=rand();
  const levels=Math.max(1,Math.round(height/3.2)),storey=height/levels;
  const windows=type==='garage'||type==='garages'||type==='shed'||type==='carport'?0:1;
  const roofColor=mappedColor(tags['roof:colour'])??rgb(pick(roofChoice.kind==='flat'?membraneColors:roofColors,rand));
  const walls=new GeometryBuilder(),roof=new GeometryBuilder();
  const budget={left:16}; // fully framed windows per building; the rest are bare panes
  const trim=pick(trimColors,rand),doorColor=pick(doorColors,rand);
  const houseType=type==='house'||type==='detached'||type==='terrace'||type==='residential'||type==='semidetached_house';
  const shutter=houseType&&style.kind!==SURFACE.panel&&rand()<.35?pick(shutterColors,rand):null;
  const canopy=houseType&&rand()<.6;

  // Door on one of the longer edges (not on garages).
  const lengths=ring.map((p,i)=>Math.hypot(ring[(i+1)%ring.length][0]-p[0],ring[(i+1)%ring.length][1]-p[1]));
  const order=lengths.map((length,i)=>i).filter(i=>lengths[i]>=3).sort((a,b)=>lengths[b]-lengths[a]);
  const doorEdge=windows&&order.length?order[Math.min(order.length-1,Math.floor(rand()*Math.min(2,order.length)))]:-1;

  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],length=lengths[i];
    if(length<.05)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const normal=[dz/length,0,-dx/length];
    const flags=1;
    const f=(u,v)=>[u,v,length,storey];
    walls.quad([[a[0],0,a[1]],[b[0],0,b[1]],[b[0],height,b[1]],[a[0],height,a[1]]],normal,style.color,style.kind,seed,flags,
      [f(0,0),f(length,0),f(length,height),f(0,height)]);
    decorateWall(walls,{budget,a,d:[dx/length,dz/length],n:normal,L:length,height,storey,levels,windows,door:i===doorEdge,trim,shutter,doorColor,canopy,
      wide:style.kind===SURFACE.panel,seed,rand,flat:roofChoice.kind==='flat',roofColor});
    if(roofChoice.kind==='flat'){
      const top=height+parapetHeight,inset=.2,inner=[-normal[0],0,-normal[2]];
      walls.quad([[a[0],height,a[1]],[b[0],height,b[1]],[b[0],top,b[1]],[a[0],top,a[1]]],normal,style.color,style.kind,seed,0,
        [f(0,height),f(length,height),f(length,top),f(0,top)]);
      const cap=[[a[0],top,a[1]],[b[0],top,b[1]],[b[0]+inner[0]*inset,top,b[1]+inner[2]*inset],[a[0]+inner[0]*inset,top,a[1]+inner[2]*inset]];
      roof.quad(cap,UP,rgb(capColor),SURFACE.smooth,seed,0,[f(0,0),f(length,0),f(length,inset),f(0,inset)]);
      const lower=height+.05;
      roof.quad([[cap[3][0],top,cap[3][2]],[cap[2][0],top,cap[2][2]],[cap[2][0],lower,cap[2][2]],[cap[3][0],lower,cap[3][2]]],inner,roofColor,SURFACE.membrane,seed,0,
        [f(0,0),f(length,0),f(length,top-lower),f(0,top-lower)]);
    }
  }

  let rise=0,chimney=false;
  const dirs=rect?{u:[rect.ux,0,rect.uz],v:[rect.vx,0,rect.vz],c:[rect.cx,0,rect.cz]}:null;
  const colorOf=roofColor;
  if(roofChoice.kind==='flat'){
    const triangles=THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    const y=height+.05;
    for(const [i,j,k] of triangles){
      roof.tri([[ring[i][0],y,ring[i][1]],[ring[j][0],y,ring[j][1]],[ring[k][0],y,ring[k][1]]],UP,colorOf,SURFACE.membrane,seed,0,
        [[ring[i][0],ring[i][1],0,1],[ring[j][0],ring[j][1],0,1],[ring[k][0],ring[k][1],0,1]]);
    }
    rise=parapetHeight;
  }else if(roofChoice.kind==='pyramid'){
    const [cx,cz]=roofChoice.centroid;
    const equivalent=Math.sqrt(area);
    rise=Math.min(3,Math.max(1.2,equivalent*.22));
    const slopeRun=Math.max(1.5,equivalent*.5),dip=rise*roofOverhang/slopeRun;
    const apex=[cx,height+rise,cz];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const out=p=>{const dx=p[0]-cx,dz=p[1]-cz,l=Math.hypot(dx,dz)||1;return [p[0]+dx/l*roofOverhang,height-dip,p[1]+dz/l*roofOverhang];};
      const pa=out(a),pb=out(b),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const slope=Math.hypot(slopeRun,rise);
      roof.tri([pa,pb,apex],UP,colorOf,SURFACE.shingle,seed,0,[[0,0,0,1],[length,0,0,1],[length/2,slope,0,1]]);
    }
  }else{
    const A=rect.a+roofOverhang,B=rect.b+roofOverhang;
    rise=Math.min(3.2,Math.max(1.4,rect.b*(.45+rand()*.2)));
    const dip=rise*roofOverhang/rect.b;
    const slope=Math.hypot(B,rise+dip);
    const at=(e1,e2,y)=>[dirs.c[0]+dirs.u[0]*e1+dirs.v[0]*e2,y,dirs.c[2]+dirs.u[2]*e1+dirs.v[2]*e2];
    const eaveY=height-dip,ridgeY=height+rise;
    if(roofChoice.kind==='gable'){
      for(const side of [1,-1]){
        roof.quad([at(-A,side*B,eaveY),at(A,side*B,eaveY),at(A,0,ridgeY),at(-A,0,ridgeY)],UP,colorOf,SURFACE.shingle,seed,0,
          [[0,0,0,1],[2*A,0,0,1],[2*A,slope,0,1],[0,slope,0,1]]);
      }
      for(const end of [1,-1]){
        walls.tri([at(end*rect.a,-rect.b,height),at(end*rect.a,rect.b,height),at(end*rect.a,0,ridgeY)],[dirs.u[0]*end,0,dirs.u[2]*end],style.color,style.kind,seed,0,
          [[0,height,0,storey],[2*rect.b,height,0,storey],[rect.b,ridgeY,0,storey]]);
      }
    }else{
      const r=Math.max(0,rect.a-rect.b);
      for(const side of [1,-1]){
        roof.quad([at(-A,side*B,eaveY),at(A,side*B,eaveY),at(r,0,ridgeY),at(-r,0,ridgeY)],UP,colorOf,SURFACE.shingle,seed,0,
          [[0,0,0,1],[2*A,0,0,1],[A+r,slope,0,1],[A-r,slope,0,1]]);
      }
      for(const end of [1,-1]){
        roof.tri([at(end*A,-B,eaveY),at(end*A,B,eaveY),at(end*r,0,ridgeY)],UP,colorOf,SURFACE.shingle,seed,0,
          [[0,0,0,1],[2*B,0,0,1],[B,slope,0,1]]);
      }
    }
    chimney=(type==='house'||type==='detached'||type==='terrace'||type==='residential')&&rand()<.4&&rect.a>3.5;
    if(chimney){
      const offset=(rand()<.5?-1:1)*rect.a*.45,half=.3,top=ridgeY+chimneyHeight,base=height+rise*.55;
      const corner=(sx,sz,y)=>at(offset+sx*half,sz*half,y);
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
      for(let i=0;i<4;i++){
        const [x0,z0]=corners[i],[x1,z1]=corners[(i+1)%4];
        const p0=corner(x0,z0,base),p1=corner(x1,z1,base),p2=corner(x1,z1,top),p3=corner(x0,z0,top);
        const mid=[(p0[0]+p1[0])/2-(dirs.c[0]+dirs.u[0]*offset),0,(p0[2]+p1[2])/2-(dirs.c[2]+dirs.u[2]*offset)];
        walls.quad([p0,p1,p2,p3],mid,rgb(chimneyColor),SURFACE.brick,seed,0,
          [[0,0,half*2,1],[half*2,0,half*2,1],[half*2,top-base,half*2,1],[0,top-base,half*2,1]]);
      }
      walls.quad([corner(-1,-1,top),corner(1,-1,top),corner(1,1,top),corner(-1,1,top)],UP,rgb(capColor),SURFACE.smooth,seed,0,
        [[0,0,0,1],[half*2,0,0,1],[half*2,half*2,0,1],[0,half*2,0,1]]);
      rise+=chimneyHeight;
    }
  }
  roof.bounds();walls.bounds();
  const extent=[Math.min(roof.extent[0],walls.extent[0]),Math.min(roof.extent[1],walls.extent[1]),
    Math.max(roof.extent[2],walls.extent[2]),Math.max(roof.extent[3],walls.extent[3])];
  return {walls:walls.geometry(),roof:roof.geometry(),
    info:{roofShape:roofChoice.kind,wallSurface:style.kind,roofRise:rise,extent,chimney,windows:Boolean(windows),levels,doorEdge,
      triangles:(walls.position.length+roof.position.length)/9}};
}

// A Group with a wall mesh and a roof mesh (children[1] is the roof, as the
// previous implementation). Materials are replaced by the merged material when
// the building joins a spatial batch.
export function makeFacadeBuilding(feature,height,index=0){
  const rand=seeded((Number(feature.osmId)||index*23+91)%2147483647+7);
  const built=buildBuildingGeometry(feature,height,rand);
  if(!built)return null;
  const material=()=>applyFacadeShader(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}));
  const walls=new THREE.Mesh(built.walls,material()),roof=new THREE.Mesh(built.roof,material());
  walls.receiveShadow=roof.receiveShadow=true;
  const group=new THREE.Group();
  group.userData={osmId:feature.osmId,system:'osm-context-building',
    representation:'OSM footprint and height; roof shape, windows, doors and materials are illustrative inferences unless tagged',
    roofShape:built.info.roofShape,roofRise:built.info.roofRise,roofExtent:built.info.extent};
  group.add(walls,roof);
  return group;
}
