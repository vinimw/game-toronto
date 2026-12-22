// Spec 0095: the woods of the playable Toronto sectors (Cedarvale Ravine, Nordheimer Ravine, the Kay Gardiner Beltline…).
// OSM maps them as `natural=wood` / `landuse=forest` areas but not their trees, and the City's inventory only lists street
// trees, so the woods were bare lawn. The trees here are ESTIMATED: one per cell of a grid aligned to the world (so the
// woods continue across sector edges with no seam), jittered inside its cell, with a mixed deciduous canopy and a few
// conifers. World metres (x east, z south).
import {nearSegment} from './geo.js';

export const WOOD_SPACING={high:10,balanced:11,low:15};
// Clearances: the trail stays walkable, the street stays open, nothing grows through a wall.
export const WOOD_CLEAR={walk:2.6,road:2,building:2};

export const isWood=green=>green?.tags?.natural==='wood'||green?.tags?.landuse==='forest';

const inRing=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
// A fixed hash of a grid cell, so a cell always gets the same tree (in any sector, on any visit).
const hash=(i,j,k)=>{const s=Math.sin(i*127.1+j*311.7+k*74.7)*43758.5453;return s-Math.floor(s);};
const nearLine=(p,points,d)=>points.some((q,i)=>i&&nearSegment(p,points[i-1],q)<d);

// Mixed Toronto ravine canopy: maple, oak, elm/ash (vase), a few birch-like (locust) and conifers.
const MIX=[[.42,'Maple, sugar'],[.70,'Oak, red'],[.82,'Elm, American'],[.90,'Birch, white'],[.97,'Spruce, white'],[1,'Pine, white']];
const species=r=>MIX.find(([limit])=>r<limit)[1];

// greens: the sector's greens (only the woods are used); bounds: [w, n, e, s] of the sector (a tree belongs to the sector
// that holds it); roads/walks: lines ({points, half}) to keep clear; buildings: rings.
export function woodlandTrees(greens,{quality='high',bounds=null,roads=[],walks=[],buildings=[]}={}){
  const spacing=WOOD_SPACING[quality]??WOOD_SPACING.high,out=[];
  for(const wood of (greens??[]).filter(isWood)){
    const ring=wood.points;if(!ring||ring.length<3)continue;
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    const i0=Math.floor(Math.min(...xs)/spacing),i1=Math.floor(Math.max(...xs)/spacing);
    const j0=Math.floor(Math.min(...zs)/spacing),j1=Math.floor(Math.max(...zs)/spacing);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const p=[(i+.15+hash(i,j,1)*.7)*spacing,(j+.15+hash(i,j,2)*.7)*spacing];
      if(bounds&&(p[0]<bounds[0]||p[0]>=bounds[2]||p[1]<bounds[1]||p[1]>=bounds[3]))continue;
      if(!inRing(p,ring))continue;
      if(walks.some(w=>nearLine(p,w.points,(w.half??0)+WOOD_CLEAR.walk)))continue;
      if(roads.some(r=>nearLine(p,r.points,(r.half??4)+WOOD_CLEAR.road)))continue;
      if(buildings.some(b=>inRing(p,b)||nearLine(p,[...b,b[0]],WOOD_CLEAR.building)))continue;
      const r=hash(i,j,3);
      // Ids above any OSM node or City inventory id; unique per cell and spacing.
      out.push({source:'wood',id:9e12+spacing*1e10+(i+5e4)*1e5+(j+5e4),x:p[0],z:p[1],dbh:28+hash(i,j,4)*42,species:species(r),inScene:true});
    }
  }
  // Two woods can overlap (a park drawn over a wood): one tree per cell.
  const seen=new Set();
  return out.filter(t=>!seen.has(t.id)&&seen.add(t.id));
}

// Leaves out the triangles of a draped lawn that lie wholly under a wood (spec 0099, revisão 2): the wood has its own floor there, and
// two floors 1.5 cm apart showed through each other where the slope folds. `geometry`: triangles without an index; changed in place.
export function clearOfWoods(geometry,rings){
  if(!rings.length)return geometry;
  const boxes=rings.map(r=>[Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))]);
  const p=geometry.attributes.position.array,keep=[];
  const under=t=>{
    const [a,b,c]=[0,3,6].map(k=>[p[t+k],p[t+k+2]]),mid=(u,v)=>[(u[0]+v[0])/2,(u[1]+v[1])/2];
    const samples=[a,b,c,mid(a,b),mid(b,c),mid(c,a),[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]];
    return rings.some((ring,i)=>a[0]>=boxes[i][0]&&a[0]<=boxes[i][2]&&a[1]>=boxes[i][1]&&a[1]<=boxes[i][3]&&samples.every(q=>inRing(q,ring))&&!ring.some(q=>inRing(q,[a,b,c])));
  };
  for(let t=0;t<p.length;t+=9)if(!under(t))keep.push(t/3);
  if(keep.length*9===p.length)return geometry;
  for(const attribute of Object.values(geometry.attributes)){
    const n=attribute.itemSize,from=attribute.array,to=new from.constructor(keep.length*3*n);
    keep.forEach((v,i)=>to.set(from.subarray(v*n,(v+3)*n),i*3*n));
    attribute.array=to;attribute.count=keep.length*3;
  }
  return geometry;
}
