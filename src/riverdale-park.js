// Spec 0114: Riverdale Park East itself, always in place because the lookout sees all of it at once: the running track, the pitches and courts,
// the Don River, and the fences that keep the walk off the Don Valley Parkway and the railway. Outlines from OSM (public/data/toronto-riverdale.json);
// the lanes, the fences and every colour are ESTIMATED. World metres (x east, z south).
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {drapeOnGround,groundY} from './toronto-ground.js';
import {sportsPieces} from './corridor-sports.js';
import {nearSegment} from './geo.js';

// The lookout: the edge of the park on Broadview Ave, facing the CN Tower (`?spawn=riverdale-park`).
export const LOOKOUT={x:8909.3,z:-2064.9,yaw:-3.94};
export const riverdaleAnchors=()=>[{id:'riverdale-park',landmark:'riverdale-park',label:'Riverdale Park · Sunset view',position:[LOOKOUT.x,LOOKOUT.z],yaw:LOOKOUT.yaw}];

// The game's sports colours are for daylight; under the low red sun they turned neon, so here they are quieter.
// A grass pitch keeps the lawn under its lines.
const GRASS=new Set([0x7aa653,0x72a24c,0x78a653]);
const QUIET={0x7aa653:0x8f9a5c,0xb88b5b:0xa08463,0xf1efe6:0xd9d2bd,0x3f9fc4:0x5f97a6};
const TRACK=0x8d5a4c,LANE=0xb98f7c,LANES=6,LANE_WIDTH=1.22,POST=0x5d625f,FENCE_HEIGHT=2.1;
// The last metres of Riverdale Park Crossing up to the footbridge: OSM ways 14345407 and 870976463 meet the deck in stubs too short for a road.
const BRIDGE_MOUTH=[[8752.8,-1724.3],[8751.2,-1724.2],[8750.9,-1724.1],[8747.6,-1723.4]],ASPHALT=0x625d5b;
const area=ring=>ring.reduce((t,p,i)=>{const q=ring[(i+1)%ring.length];return t+p[0]*q[1]-q[0]*p[1];},0)/2;
const vectors=ring=>ring.map(p=>new THREE.Vector2(p[0],p[1]));

// A convex ring moved outwards by `d` metres.
export function outset(ring,d){
  const turn=Math.sign(area(ring))||1;
  return ring.map((p,i)=>{
    const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
    const u=[p[0]-a[0],p[1]-a[1]],v=[b[0]-p[0],b[1]-p[1]],lu=Math.hypot(...u)||1,lv=Math.hypot(...v)||1;
    const n=[(u[1]/lu+v[1]/lv)*turn,-(u[0]/lu+v[0]/lv)*turn],l=Math.hypot(...n)||1,miter=2/l; // half-angle correction
    return [p[0]+n[0]/l*d*Math.min(1.5,miter),p[1]+n[1]/l*d*Math.min(1.5,miter)];
  });
}
function fill(batch,ring,holes,y,color){
  const points=[ring,...holes].flat(),c=new THREE.Color(color);
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(vectors(ring),holes.map(vectors)))
    batch.tri([points[i][0],y,points[i][1]],[points[j][0],y,points[j][1]],[points[k][0],y,points[k][1]],c,[0,1,0]);
}
function stroke(batch,points,half,y,color,closed){
  const c=new THREE.Color(color),line=closed?[...points,points[0]]:points;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;
    const n=[-(b[1]-a[1])/l*half,(b[0]-a[0])/l*half];
    batch.quad([a[0]-n[0],y,a[1]-n[1]],[b[0]-n[0],y,b[1]-n[1]],[b[0]+n[0],y,b[1]+n[1]],[a[0]+n[0],y,a[1]+n[1]],c,[0,1,0]);
  }
}

// The fence line cut into straight bays of about 3 m: {a, b, deck, street}, the last two where no fence is drawn. A bay that reaches a bridge
// deck stops at its edge.
export function fenceBays(line,{deck=()=>false,roads=[]}={}){
  const bays=[];
  for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(l/3));
    for(let k=0;k<n;k++){
      let a=[ax+(bx-ax)*k/n,az+(bz-az)*k/n],b=[ax+(bx-ax)*(k+1)/n,az+(bz-az)*(k+1)/n];
      const on=[deck(...a),deck(...b)];
      if(on[0]!==on[1]){
        let off=on[0]?b:a,over=on[0]?a:b;
        for(let j=0;j<8;j++){const c=[(off[0]+over[0])/2,(off[1]+over[1])/2];if(deck(...c))over=c;else off=c;}
        if(on[0])a=off;else b=off;
      }
      const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      bays.push({a,b,deck:deck(...m),street:roads.some(r=>r.points.some((q,j)=>j&&nearSegment(m,r.points[j-1],q)<5))});
    }
  }
  return bays;
}

export function buildRiverdalePark(data,{spans=null,roads=[]}={}){
  const root=new THREE.Group();root.name='toronto:riverdale-park';
  const owned=[],obstacles=[];
  const flat=new Batch(),water=new Batch(),solid=new Batch();
  // Lines and courts, over the lawn.
  for(const item of data.sports){
    const {fills,lines}=sportsPieces(item);
    for(const [i,piece] of fills.entries())if(i||!GRASS.has(piece.color))fill(flat,piece.points,[],piece.y+.02,QUIET[piece.color]??piece.color);
    for(const line of lines)stroke(flat,line.points,line.half,line.y+.02,QUIET[line.color]??line.color,line.closed);
  }
  const [outer,inner]=data.track;
  if(outer&&inner){
    fill(flat,outer,[inner],.075,TRACK);
    for(let k=0;k<=LANES;k++)stroke(flat,outset(inner,k*LANE_WIDTH+.1),.05,.09,LANE,true);
  }
  stroke(flat,BRIDGE_MOUTH,2.2,.07,ASPHALT,false);
  for(const river of data.river)fill(water,river.points,[],.12,0xffffff);
  // Spec 0119: the Don is drawn at ground height, which under the Prince Edward Viaduct is the bridge deck: its triangles over a deck are dropped.
  const dropOnDeck=geometry=>{
    if(!spans)return geometry;
    const g=geometry.index?geometry.toNonIndexed():geometry,pos=g.attributes.position,keep=[];
    for(let i=0;i<pos.count;i+=3){
      let x=0,z=0;for(let k=0;k<3;k++){x+=pos.getX(i+k)/3;z+=pos.getZ(i+k)/3;}
      const onDeck=spans.contains(x,z,1)||[0,1,2].some(k=>spans.contains(pos.getX(i+k),pos.getZ(i+k),.5));
      if(!onDeck)keep.push(i,i+1,i+2);
    }
    if(keep.length===pos.count)return g;
    const out=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes)){
      const n=attr.itemSize,arr=new Float32Array(keep.length*n);
      keep.forEach((v,j)=>{for(let c=0;c<n;c++)arr[j*n+c]=attr.array[v*n+c];});
      out.setAttribute(name,new THREE.BufferAttribute(arr,n));
    }
    out.computeBoundingSphere();out.computeBoundingBox();g.dispose();if(g!==geometry)geometry.dispose();return out;
  };
  const add=(batch,material,name)=>{
    if(batch.empty){material.dispose();return;}
    const draped=drapeOnGround(batch.geometry(),8,{exact:true}),geometry=name==='toronto:riverdale-river'?dropOnDeck(draped):draped,mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;mesh.receiveShadow=true;root.add(mesh);owned.push(geometry,material);
  };
  add(flat,new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'toronto:riverdale-fields');
  // Still water under a sunset sky: mostly what it mirrors.
  add(water,new THREE.MeshLambertMaterial({color:0x5b5a5c,emissive:0x8a5f4e,emissiveIntensity:.55,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),'toronto:riverdale-river');

  const box=new THREE.BoxGeometry(1,1,1);
  for(const [k,line] of data.fences.entries())for(const [i,bay] of fenceBays(line,{deck:(x,z)=>Boolean(spans?.contains(x,z,.2)),roads}).entries()){
    if(bay.deck)continue; // the bridge has its own parapets
    const {a,b}=bay,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,l=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    obstacles.push({id:`riverdale:fence:${k}:${i}`,sector:'toronto-riverdale',kind:'fence',x,z,halfX:l/2+.05,halfZ:.12,yaw,height:FENCE_HEIGHT});
    if(bay.street)continue; // the mouth of a ramp: closed to her, open to the eye
    const ga=groundY(...a),gb=groundY(...b),pitch=Math.atan2(gb-ga,l),slope=Math.hypot(l,gb-ga);
    solid.add(box,place(a[0],ga+FENCE_HEIGHT/2,a[1],yaw,[.07,FENCE_HEIGHT,.07]),POST);
    for(const h of [.12,FENCE_HEIGHT*.5,FENCE_HEIGHT-.04])solid.add(box,place(x,(ga+gb)/2+h,z,yaw,[slope,.035,.035],0,pitch),POST);
  }
  box.dispose();
  if(!solid.empty){
    const geometry=solid.geometry(),material=new THREE.MeshLambertMaterial({vertexColors:true}),mesh=new THREE.Mesh(geometry,material);
    mesh.name='toronto:riverdale-fences';root.add(mesh);owned.push(geometry,material);
  }
  return {root,obstacles,dispose(){root.removeFromParent();for(const item of owned)item.dispose();}};
}
