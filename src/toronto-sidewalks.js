// Sidewalks the OSM geometry is missing (docs/specs/0018, iteration "elevação e calçadas").
// Which sides of a street have a sidewalk, in order of precedence:
//   1. OSM's own tags on the road (sidewalk=*, sidewalk:both/left/right=*; "separate" also
//      means "there is one", drawn as its own way);
//   2. the City of Toronto Sidewalk Inventory side matched at import (inventory:sidewalk).
// A sidewalk is generated only along the stretches of a required side where no mapped paved
// walk runs: mapped geometry always wins. It runs parallel to the OSM centreline (never the
// City's centreline, so the two coordinate sources are not mixed), stops at other streets and
// buildings and continues over driveways. Offsets and widths are illustrative.
import {nearSegment} from './geo.js';
import {createGridIndex,pointsBounds} from './spatial-index.js';
import {realPathAppearance} from './visual-settings.js';

const STREETS=new Set(['primary','secondary','tertiary','residential','unclassified','living_street']);
const CARS=new Set([...STREETS,'service']);
const MAJOR=new Set(['primary','secondary','tertiary']);
const HARD=new Set(['asphalt','concrete','paved','paving_stones','concrete:plates']);
const YES=new Set(['yes','both','separate']);

const tag=(tags,key)=>tags?.[key];
// Required sides of a road: {left,right,source} or null.
export function sidewalkSides(road){
  const t=road.tags??{};
  const osm=t.sidewalk??t['sidewalk:both'];
  let left=null,right=null,source='osm';
  if(osm==='both'||osm==='yes'||osm==='separate')left=right=true;
  else if(osm==='left'){left=true;right=false;}
  else if(osm==='right'){left=false;right=true;}
  else if(osm==='no'||osm==='none')left=right=false;
  if(tag(t,'sidewalk:left'))left=YES.has(t['sidewalk:left']);
  if(tag(t,'sidewalk:right'))right=YES.has(t['sidewalk:right']);
  if(left===null&&right===null){
    const inventory=t['inventory:sidewalk']??t.inventorySidewalk;
    if(!inventory)return null;
    source='inventory';
    left=inventory==='both'||inventory==='left';right=inventory==='both'||inventory==='right';
  }
  return {left:Boolean(left),right:Boolean(right),source};
}

const pointIn=([x,z],polygon)=>{
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [ax,az]=polygon[i],[bx,bz]=polygon[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
  }
  return hit;
};

// Douglas–Peucker, so a straight run is two points.
function simplify(points,tolerance=.05){
  if(points.length<3)return points;
  let index=0,far=0;const a=points[0],b=points.at(-1);
  for(let i=1;i<points.length-1;i++){const d=nearSegment(points[i],a,b);if(d>far){far=d;index=i;}}
  if(far<=tolerance)return [a,b];
  return [...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)];
}

export function inventorySidewalks(world,{step=1,minimum=6}={}){
  const features=world.features;
  const roads=features.filter(f=>f.kind==='path'&&CARS.has(f.tags?.highway)&&f.tags?.area!=='yes');
  const streets=roads.filter(f=>STREETS.has(f.tags.highway));
  const walks=features.filter(f=>f.kind==='path'&&['footway','pedestrian','path'].includes(f.tags?.highway)&&f.tags?.footway!=='crossing'&&
    (f.tags?.footway==='sidewalk'||HARD.has(f.tags?.surface)));
  const buildings=features.filter(f=>f.kind==='building');
  const half=new Map(roads.map(r=>[r,realPathAppearance(r).width/2]));
  const walkHalf=new Map(walks.map(w=>[w,Math.max(.8,realPathAppearance(w).width/2)]));
  const roadIndex=createGridIndex(streets,r=>pointsBounds(r.points,half.get(r)+1));
  const walkIndex=createGridIndex(walks,w=>pointsBounds(w.points,2));
  const buildingIndex=createGridIndex(buildings,b=>pointsBounds(b.points,.5));
  const onStreet=(p,self)=>roadIndex.near(p).some(i=>{const r=streets[i];if(r===self)return false;
    return r.points.some((q,k)=>k&&nearSegment(p,r.points[k-1],q)<half.get(r)+.6);});
  // A mapped walk already on that side: anywhere 0.5–7 m past the kerb at this station.
  const near=p=>walkIndex.near(p,2).some(i=>{const w=walks[i];
    return w.points.some((q,k)=>k&&nearSegment(p,w.points[k-1],q)<walkHalf.get(w)+.5);});
  const mapped=(c,n,h)=>[.5,1.5,2.5,3.5,4.5,5.5,7].some(o=>near([c[0]+n[0]*(h+o),c[1]+n[1]*(h+o)]));
  const inBuilding=p=>buildingIndex.near(p).some(i=>pointIn(p,buildings[i].points));
  const box=world.bbox;
  const inside=([x,z])=>!box||x>=box[0]&&x<=box[2]&&z>=box[1]&&z<=box[3];
  const out=[],stats={roads:0,fromOsmTags:0,fromInventory:0,metres:0};
  for(const road of streets){
    const sides=sidewalkSides(road);
    if(!sides||!sides.left&&!sides.right)continue;
    stats.roads++;
    const major=MAJOR.has(road.tags.highway);
    // Centre of the walk: next to the kerb on arterials, past a grass boulevard on local streets.
    const width=major?2:1.5,offset=half.get(road)+(major?1.2:2.6);
    for(const [name,side] of [['right',1],['left',-1]]){
      if(!sides[name])continue;
      let run=[],k=0;
      const flush=()=>{
        if(run.length>1){
          const length=run.slice(1).reduce((t,p,i)=>t+Math.hypot(p[0]-run[i][0],p[1]-run[i][1]),0);
          if(length>=minimum){
            out.push({kind:'path',osmType:'generated',osmId:`sidewalk:${road.osmId}:${name}:${k++}`,generated:true,
              tags:{highway:'footway',footway:'sidewalk',surface:'concrete',width:String(width),
                source:sides.source==='osm'?'osm-sidewalk-tag':'toronto-sidewalk-inventory',
                ...(road.tags['inventory:geo_id']?{'inventory:geo_id':road.tags['inventory:geo_id']}:{}),
                road:String(road.osmId)},
              points:simplify(run)});
            stats.metres+=length;stats[sides.source==='osm'?'fromOsmTags':'fromInventory']+=length;
          }
        }
        run=[];
      };
      const points=road.points;
      for(let i=1;i<points.length;i++){
        const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az);
        if(length<.05)continue;
        // Right of travel is (-dz, dx) in x-east / z-south (as city-streets.js draws kerbs).
        const nx=-(bz-az)/length*side,nz=(bx-ax)/length*side,count=Math.max(1,Math.ceil(length/step));
        for(let j=i===1?0:1;j<=count;j++){
          const t=j/count,c=[ax+(bx-ax)*t,az+(bz-az)*t],p=[c[0]+nx*offset,c[1]+nz*offset];
          // Spec 0086: where that side faces a streetcar right of way (St Clair West) the track bed is there, not a walk.
          const faceTrack=world.tracks&&world.tracks.near([c[0]+nx*(half.get(road)+2.2),c[1]+nz*(half.get(road)+2.2)],1.9);
          if(!inside(p)||onStreet(p,road)||inBuilding(p)||faceTrack||mapped(c,[nx,nz],half.get(road))){flush();continue;}
          run.push(p);
        }
      }
      flush();
    }
  }
  stats.metres=Math.round(stats.metres);stats.fromOsmTags=Math.round(stats.fromOsmTags);stats.fromInventory=Math.round(stats.fromInventory);
  return {features:out,stats};
}
