import {createGridIndex,pointsBounds} from './spatial-index.js';
import {pointInPolygon} from './geo.js';

// Spec 0109 (revisão 3): what lies under her soles on a street. The ground (`toronto-ground.js`) is the bare surface; the asphalt, the sidewalks and
// above all the kerbs are drawn over it, and her feet sank into them. Each built square of the city registers what it drew, and the walk reads the
// height back: `foot(x, z)` for one foot (the foot IK plants each on its own surface), `body(x, z)` for her root, eased so a kerb is no jolt.
// Pure: no Three.js. Metres over the ground; the heights are those of toronto-street-art.js (`Y`) and of the kerbs of city-streets.js.
export const LIFT={asphalt:.04,walk:.056,kerb:.13};
export const KERB_WIDTH=.17;
const SOLE=.1;          // half a shoe: a sole that overlaps a kerb by this much stands on it
const EASE=.3;          // her root starts to rise this far from a kerb or a walk
const KERB_BODY=.7;     // share of the kerb her root takes: one foot is on it, the other is often still on the asphalt
const REACH=EASE+SOLE;

const segment=([x,z],[ax,az],[bx,bz])=>{const dx=bx-ax,dz=bz-az,n=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/n));return Math.hypot(x-ax-dx*t,z-az-dz*t);};
const inTriangle=([x,z],p)=>{let s=0;for(let i=0;i<3;i++){const a=p[i],b=p[(i+1)%3],c=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);if(!c)continue;if(s&&Math.sign(c)!==s)return false;s=Math.sign(c);}return true;};

// `strips`: [{points, half, height}]; `triangles`: [{points, height}]; `kerbs`: the runs of `streetPlan` ({x, z, nx, nz} on the road's edge).
function footingPieces({kerbs=[],strips=[],triangles=[]}){
  const out=[];
  for(const run of kerbs)for(let i=1;i<run.points.length;i++){
    const [a,b]=[run.points[i-1],run.points[i]].map(p=>[p.x+p.nx*KERB_WIDTH/2,p.z+p.nz*KERB_WIDTH/2]);
    out.push({points:[a,b],half:KERB_WIDTH/2,height:LIFT.kerb,kerb:true});
  }
  for(const s of strips)for(let i=1;i<s.points.length;i++)out.push({points:[s.points[i-1],s.points[i]],half:s.half,height:s.height});
  for(const t of triangles)out.push({points:t.points,half:0,height:t.height});
  return out;
}

export function createStreetFooting(){
  const squares=new Map(),covers=new Map();
  // Calls `visit(piece, distance outside it)` for the pieces within `reach` of the point.
  const around=(x,z,reach,visit)=>{
    for(const {box,pieces,index} of squares.values()){
      if(x<box[0]-1||x>box[2]+1||z<box[1]-1||z>box[3]+1)continue;
      for(const i of index.near([x,z],reach)){
        const piece=pieces[i],p=piece.points,d=p.length===3?(inTriangle([x,z],p)?0:Infinity):Math.max(0,segment([x,z],p[0],p[1])-piece.half);
        if(d<=reach)visit(piece,d);
      }
    }
  };
  return {
    add(id,box,drawn){const pieces=footingPieces(drawn);const square={box,pieces,index:createGridIndex(pieces,p=>pointsBounds(p.points,p.half),6)};
      squares.set(id,square);return ()=>{if(squares.get(id)===square)squares.delete(id);};}, // a square rebuilt meanwhile keeps its new shapes
    // Spec 0121: the lawns and the paving of a square, for the sound of her steps: [{points, height, grass}], the highest one shows.
    cover(id,box,layers){const square={box,layers,index:createGridIndex(layers,l=>pointsBounds(l.points),24)};
      covers.set(id,square);return ()=>{if(covers.get(id)===square)covers.delete(id);};},
    // Is the ground at the point a mapped lawn? A street, a sidewalk or a plaza drawn over it is not, and unmapped ground counts as paved.
    grass(x,z){
      if(this.foot(x,z)>0)return false;
      let top=null;
      for(const {box,layers,index} of covers.values()){
        if(x<box[0]||x>box[2]||z<box[1]||z>box[3])continue;
        for(const i of index.near([x,z]))if((!top||layers[i].height>top.height)&&pointInPolygon([x,z],layers[i].points))top=layers[i];
      }
      return Boolean(top?.grass);
    },
    foot(x,z){let top=0;around(x,z,SOLE,(piece,d)=>{if(piece.kerb||d===0)top=Math.max(top,piece.height);});return top;},
    body(x,z){
      let flat=0,kerb=0;
      around(x,z,REACH,(piece,d)=>{const t=Math.min(1,d/EASE),near=1-t*t*(3-2*t);if(piece.kerb)kerb=Math.max(kerb,near);else flat=Math.max(flat,piece.height*near);});
      return flat+Math.max(0,LIFT.kerb-flat)*KERB_BODY*kerb;
    },
  };
}
