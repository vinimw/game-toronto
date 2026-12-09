import {nearestOnPath,seeded} from './geo.js';
import {corridorClearance} from './park-corridor-understory.js';
import {realPathAppearance} from './visual-settings.js';
import {along,dressingObstacles,facing,offset,polyline} from './entrance-dressing-plan.js';
import {cherryRouteWays} from './scenic-route.js';

// Furniture and low planting along every walkable path of the park, built per
// 128 m cell so it can stream with the player. Same art as the arrival, with
// less furniture on dirt trails and none inside the areas that have their own art.
export const dressingCellSize=128;
const step=1.2;
const pavedSurfaces=['asphalt','concrete','paved','paving_stones'];
const trailTypes=['footway','path','pedestrian','track','cycleway'];

export const walkableForDressing=feature=>feature.kind==='path'&&trailTypes.includes(feature.tags?.highway)&&
  feature.tags?.footway!=='crossing'&&feature.tags?.foot!=='no'&&!['private','no'].includes(feature.tags?.access);
const isPaved=feature=>feature.tags?.surface?pavedSurfaces.includes(feature.tags.surface):feature.tags?.footway==='sidewalk';
const inside=([x,z],[west,north,east,south],margin=0)=>x>west-margin&&x<east+margin&&z>north-margin&&z<south+margin;

// Cells that contain enough walkable path to be worth a sector.
export function dressingCells(world,exclusions=[]){
  const counts=new Map();
  for(const feature of world.features){
    if(!walkableForDressing(feature))continue;
    const line=polyline(feature.points);
    for(let s=0;s<=line.length;s+=6){
      const {x,z}=along(line,s);
      if(exclusions.some(box=>inside([x,z],box)))continue;
      const key=Math.floor(x/dressingCellSize)+':'+Math.floor(z/dressingCellSize);
      counts.set(key,(counts.get(key)??0)+6);
    }
  }
  return [...counts].filter(([,length])=>length>=24).map(([key])=>{
    const [ix,iz]=key.split(':').map(Number);
    return {id:'park-dressing:'+key,bounds:[ix*dressingCellSize,iz*dressingCellSize,(ix+1)*dressingCellSize,(iz+1)*dressingCellSize]};
  });
}

// `blocked(point,radius)` reports trunks and solids that are already there;
// `exclusions` are rectangles with their own art (zoo, Cherry Hill, ...).
export function planParkDressing(world,cell,{blocked=()=>false,nearBlossom=()=>false,exclusions=[],density=1,scenic=cherryRouteWays}={}){
  const plan={furniture:[],fences:[],bushes:[],tufts:[],flowers:[],rocks:[],beds:[],obstacles:[]};
  const clumps=[];
  const bounds=cell.bounds,placed=[];
  const clearOfPaths=corridorClearance(world,bounds);
  const sloped=(x,z)=>{
    const t=world.terrain;
    return t?Math.abs(t.at(x+1.2,z)-t.at(x,z))>.42||Math.abs(t.at(x,z+1.2)-t.at(x,z))>.42:false;
  };
  const free=(point,radius,ignorePlaced=false)=>inside(point,bounds,3)&&!exclusions.some(box=>inside(point,box,2))&&
    clearOfPaths(point,radius)&&!blocked(point,radius)&&
    (ignorePlaced||placed.every(item=>Math.hypot(item.x-point[0],item.z-point[1])>item.radius+radius));
  const footprint={bench:.55,lamp:.3,bin:.4,table:1.25,signpost:.3,log:.85};
  // Benches, bins and picnic tables mapped in OSM stand where they are; the sorted ones are kept only
  // for worlds without mapped furniture.
  const mappedTypes={bench:'bench',bin:'bin',table:'table'};
  const mapped=(world.points??[]).filter(point=>mappedTypes[point.type]);
  const hasMapped=mapped.length>0;
  if(hasMapped){
    const trails=world.features.filter(walkableForDressing);
    for(const point of mapped){
      const position=[point.x,point.z];
      if(!inside(position,bounds)||exclusions.some(box=>inside(position,box,2))||blocked(position,.3))continue;
      const edge=nearestOnPath(position,trails).point,type=mappedTypes[point.type];
      const item={type,id:'',x:position[0],z:position[1],yaw:facing(position,edge)+(type==='table'?Math.PI/2:0),radius:footprint[type],mapped:true};
      plan.furniture.push(item);placed.push(item);
    }
  }
  // Long stretches of path would otherwise make a heavy cell: thin the scenery
  // so no cell carries more than about this much path.
  const pathBudget=340;
  let pathHere=0;
  for(const feature of world.features){
    if(!walkableForDressing(feature))continue;
    const line=polyline(feature.points);
    for(let s=0;s<line.length;s+=4){const {x,z}=along(line,s);if(inside([x,z],bounds))pathHere+=4;}
  }
  const thin=Math.min(1,pathBudget/Math.max(pathHere,1));
  density*=thin;
  const bushSpacing=22/Math.max(.25,density); // about half as many shrubs as before: each is a detailed model
  const petal=[1,.8,.88]; // flowers beside the blossoming trees lean pink

  for(const feature of world.features){
    if(!walkableForDressing(feature))continue;
    const [xs,zs]=[feature.points.map(p=>p[0]),feature.points.map(p=>p[1])];
    if(Math.max(...xs)<bounds[0]-10||Math.min(...xs)>bounds[2]+10||Math.max(...zs)<bounds[1]-10||Math.min(...zs)>bounds[3]+10)continue;
    const line=polyline(feature.points),half=realPathAppearance(feature).width/2,paved=isPaved(feature);
    const seed=Math.abs(feature.osmId)%2147483000;
    const [furnitureRand,bushRand,rockRand,coverRand,detailRand]=[1,2,3,4,5].map(n=>seeded(seed+n*7919));
    // The walk to Cherry Hill gets more of everything, and some extra kinds.
    const route=scenic.has(feature.osmId),pace=route?.62:1;
    let nextBench=18+furnitureRand()*50,nextLamp=10+furnitureRand()*14,nextBush=2+bushRand()*10,nextRock=30+rockRand()*70;
    let nextBed=14+detailRand()*40,nextClump=2+detailRand()*8,nextSign=30+detailRand()*80,nextTable=55+detailRand()*90,nextLog=25+detailRand()*60;
    if(hasMapped)nextBench=nextTable=Infinity;
    let lampSide=furnitureRand()<.5?-1:1;
    const bench=(at,side,extra,withBin)=>{
      const position=offset(at,side*(half+extra));
      if(sloped(...position)||!free(position,footprint.bench))return;
      const item={type:'bench',id:'',x:position[0],z:position[1],yaw:facing(position,offset(at,side*half)),radius:footprint.bench};
      plan.furniture.push(item);placed.push(item);
      if(!withBin)return;
      const binAt=offset(along(line,at.s+2.3),side*(half+.7));
      if(free(binAt,footprint.bin)&&!sloped(...binAt)){
        const bin={type:'bin',id:'',x:binAt[0],z:binAt[1],yaw:0,radius:footprint.bin};
        plan.furniture.push(bin);placed.push(bin);
      }
    };
    for(let s=0;s<line.length;s+=step){
      const at={...along(line,s),s};
      const here=inside([at.x,at.z],bounds);
      // Every draw happens whether or not the station is in this cell, so a
      // neighbouring cell reproduces the same sequence.
      if(s>=nextBench){
        const side=furnitureRand()<.5?-1:1,extra=.85+furnitureRand()*.4,withBin=furnitureRand()<.45;
        nextBench+=((paved?52:110)+furnitureRand()*45)*pace/Math.max(.45,thin);
        if(here)bench(at,side,extra,withBin);
      }
      if(paved&&s>=nextLamp){
        nextLamp+=(34+furnitureRand()*10)*(route?.8:1)/Math.max(.45,thin);lampSide=-lampSide;
        const position=offset(at,lampSide*(half+.6)),banners=furnitureRand()<.3;
        if(here&&!sloped(...position)&&free(position,footprint.lamp)){
          const item={type:'lamp',id:'',x:position[0],z:position[1],yaw:0,radius:footprint.lamp,banners};
          plan.furniture.push(item);placed.push(item);
        }
      }
      if(s>=nextRock){
        const side=rockRand()<.5?-1:1,extra=1+rockRand()*2.6,scale=.55+rockRand()*.95,yaw=rockRand()*Math.PI*2;
        nextRock+=45+rockRand()*90;
        const position=offset(at,side*(half+extra));
        const rock={x:position[0],z:position[1],radius:.45,scale,yaw,id:''};
        if(here&&free(position,rock.radius)){placed.push(rock);plan.rocks.push(rock);}
      }
      if(s>=nextBush){
        const side=bushRand()<.5?-1:1,extra=1.2+bushRand()*4.4,size=.85+bushRand()*.7,flowering=bushRand()<.45,yaw=bushRand()*Math.PI*2;
        nextBush+=bushSpacing*(.65+bushRand()*.7);
        const position=offset(at,side*(half+extra));
        const bush={x:position[0],z:position[1],radius:size*.8,size,yaw,flowering:flowering||nearBlossom(position),variant:plan.bushes.length};
        if(here&&free(position,bush.radius)){placed.push(bush);plan.bushes.push(bush);}
      }
      if(route){
        // Details only the walk to Cherry Hill gets. Each event draws the same
        // numbers wherever it lands, so neighbouring cells agree.
        if(s>=nextBed){
          const side=detailRand()<.5?-1:1,extra=1.5+detailRand()*2.2,radius=.8+detailRand()*.55,yaw=detailRand()*Math.PI*2;
          nextBed+=(60+detailRand()*55)/Math.max(.5,thin);
          const position=offset(at,side*(half+extra));
          if(here&&!sloped(...position)&&free(position,radius+.25)){
            const bed={x:position[0],z:position[1],radius,yaw,id:''};
            plan.beds.push(bed);placed.push({x:bed.x,z:bed.z,radius:radius+.15});
          }
        }
        if(s>=nextClump){
          const side=detailRand()<.5?-1:1,extra=2.6+Math.pow(detailRand(),1.4)*9,withBush=detailRand()<.4;
          nextClump+=(13+detailRand()*10)/Math.max(.45,density);
          const position=offset(at,side*(half+extra));
          if(here&&!sloped(...position)&&free(position,1.1,true))clumps.push({x:position[0],z:position[1],withBush});
        }
        if(s>=nextSign){
          const side=detailRand()<.5?-1:1;
          nextSign+=(150+detailRand()*90)/Math.max(.5,thin);
          const position=offset(at,side*(half+.9));
          if(here&&!sloped(...position)&&free(position,footprint.signpost)){
            const item={type:'signpost',id:'',x:position[0],z:position[1],yaw:facing(position,offset(at,side*half)),radius:footprint.signpost};
            plan.furniture.push(item);placed.push(item);
          }
        }
        if(s>=nextTable){
          const side=detailRand()<.5?-1:1,extra=2.4+detailRand()*1.6;
          nextTable+=(170+detailRand()*100)/Math.max(.5,thin);
          const position=offset(at,side*(half+extra));
          if(here&&!sloped(...position)&&free(position,footprint.table)){
            const item={type:'table',id:'',x:position[0],z:position[1],yaw:facing(position,offset(at,side*half))+Math.PI/2,radius:footprint.table};
            plan.furniture.push(item);placed.push(item);
          }
        }
        if(!paved&&s>=nextLog){
          const side=detailRand()<.5?-1:1,extra=1.6+detailRand()*3.5,yaw=detailRand()*Math.PI;
          nextLog+=(70+detailRand()*80)/Math.max(.5,thin);
          const position=offset(at,side*(half+extra));
          if(here&&!sloped(...position)&&free(position,footprint.log)){
            const item={type:'log',id:'',x:position[0],z:position[1],yaw,radius:footprint.log};
            plan.furniture.push(item);placed.push(item);
          }
        }
      }
      for(const side of [-1,1]){
        const roll=coverRand(),lateral=coverRand(),yaw=coverRand()*Math.PI*2,scale=coverRand(),tone=coverRand();
        if(!here||roll>=.42*density)continue;
        const position=offset(at,side*(half+.12+Math.pow(lateral,1.6)*3.4));
        if(!free(position,.12,true))continue;
        if(roll<.28*density)plan.tufts.push({x:position[0],z:position[1],yaw,scale:.7+scale*.9,tone});
        else plan.flowers.push({x:position[0],z:position[1],yaw,scale:.7+scale*.7,kind:tone<.58?'daisy':'wild',tint:nearBlossom(position)?petal:undefined});
      }
    }
  }
  // Flowers collect around the foot of each bush.
  const rand=seeded(Math.abs(Math.round(bounds[0]*31+bounds[1]*17))+1);
  for(const bush of plan.bushes)for(let i=0;i<2;i++){
    const angle=rand()*Math.PI*2,distance=bush.radius+.15+rand()*.5;
    const point=[bush.x+Math.cos(angle)*distance,bush.z+Math.sin(angle)*distance];
    if(free(point,.12,true))plan.flowers.push({x:point[0],z:point[1],yaw:rand()*Math.PI*2,scale:.8+rand()*.6,kind:rand()<.6?'daisy':'wild'});
  }
  // Beds are crowded with flowers; wild clumps scatter flowers, grass and a shrub in the open.
  const bedRand=seeded(Math.abs(Math.round(bounds[0]*13+bounds[1]*29))+7);
  for(const bed of plan.beds){
    const count=Math.round(10+bed.radius*9);
    for(let i=0;i<count;i++){
      const angle=bedRand()*Math.PI*2,distance=Math.sqrt(bedRand())*bed.radius*.9,roll=bedRand(),scale=bedRand();
      const x=bed.x+Math.cos(angle)*distance,z=bed.z+Math.sin(angle)*distance;
      plan.flowers.push({x,z,yaw:bedRand()*Math.PI,scale:.85+scale*.6,kind:roll<.5?'wild':'daisy',tint:nearBlossom([x,z])?petal:undefined});
    }
  }
  for(const clump of clumps){
    const count=Math.round((5+bedRand()*4)*Math.max(.5,density));
    for(let i=0;i<count;i++){
      const angle=bedRand()*Math.PI*2,distance=Math.sqrt(bedRand())*1.2,roll=bedRand(),scale=bedRand(),tone=bedRand();
      const x=clump.x+Math.cos(angle)*distance,z=clump.z+Math.sin(angle)*distance;
      if(roll<.55)plan.flowers.push({x,z,yaw:bedRand()*Math.PI,scale:.7+scale*.7,kind:tone<.5?'daisy':'wild',tint:nearBlossom([x,z])?petal:undefined});
      else plan.tufts.push({x,z,yaw:bedRand()*Math.PI*2,scale:.8+scale,tone});
    }
    if(clump.withBush){
      const size=.6+bedRand()*.5,bush={x:clump.x+.2,z:clump.z+.2,radius:size*.8,size,yaw:bedRand()*Math.PI*2,
        flowering:bedRand()<.5||nearBlossom([clump.x,clump.z]),variant:plan.bushes.length};
      if(free([bush.x,bush.z],bush.radius,true)){placed.push(bush);plan.bushes.push(bush);}
    }
  }
  plan.furniture.forEach((item,index)=>{item.id=cell.id+':'+item.type+':'+index;});
  plan.rocks.forEach((rock,index)=>{rock.id=cell.id+':rock:'+index;});
  plan.obstacles=dressingObstacles(plan,cell.id);
  return plan;
}
