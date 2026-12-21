import {createGridIndex,pointsBounds} from './spatial-index.js';
import {nearSegment} from './geo.js';

// Spec 0094: the street the character is standing on, for the HUD. The names come from the
// OSM overview streets (`world.city.overview.roads`, with `name` and `highway`); the lookup
// is a nearest-road query with a margin for the kerb and sidewalk, plus a little hysteresis
// so the label does not flicker at junctions.
const HALF_WIDTH={primary:9,secondary:8,tertiary:7,residential:5.5,unclassified:5,living_street:5};
const SIDEWALK_MARGIN=7;
const HOLD_MARGIN=4; // keeps the current street a little longer than a new one is accepted

export function createStreetNamer(roads=[]){
  const named=roads.filter(r=>r.name&&!r.walk&&HALF_WIDTH[r.highway]&&r.points?.length>1)
    .map(r=>({name:r.name,half:HALF_WIDTH[r.highway],points:r.points}));
  const index=createGridIndex(named,r=>pointsBounds(r.points,r.half+SIDEWALK_MARGIN+HOLD_MARGIN));
  const reach=road=>road.half+SIDEWALK_MARGIN;
  const gap=(point,road)=>{
    let best=Infinity;
    for(let i=1;i<road.points.length;i++)best=Math.min(best,nearSegment(point,road.points[i-1],road.points[i]));
    return best-reach(road);
  };
  let current=null;
  return {
    size:named.length,
    // Name of the street under (or beside) the point, or null away from any named street.
    at(point){
      let best=null,bestGap=Infinity,heldGap=Infinity;
      for(const i of index.near(point,reach({half:10}))){
        const road=named[i],g=gap(point,road);
        if(road.name===current&&g<heldGap)heldGap=g;
        if(g<bestGap){bestGap=g;best=road;}
      }
      // Stay on the current street while within reach of it, unless another is clearly closer.
      if(current&&heldGap<=HOLD_MARGIN&&!(bestGap<=0&&best.name!==current&&bestGap<heldGap-2))return current;
      current=bestGap<=0?best.name:null;
      return current;
    },
  };
}
