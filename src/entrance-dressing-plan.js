import {seeded} from './geo.js';
import {corridorClearance} from './park-corridor-understory.js';

// Scenic furniture and low planting for the first view of High Park, placed
// from the real OSM paths at the arrival. Positions are art direction, not a
// survey: no bench, lamp or sign here claims to exist in the park.
const MAIN=174188399,SIDE_A=719504921,SIDE_B=1366720320;
const bounds=[-80,-170,50,-20];
const edge=.75; // half of the narrow footway width; furniture offsets start here
const reach=60; // metres of each path that receive scenery
// `side` +1 is the player's right when walking away from the gate.
const furniture=[
  {type:'bin',route:MAIN,s:5.5,side:1,extra:.75},
  {type:'bench',route:MAIN,s:8,side:1,extra:1.05},
  {type:'lamp',route:MAIN,s:11,side:1,extra:.6,banners:true},
  {type:'sign',route:MAIN,s:17,side:1,extra:3.3},
  {type:'bench',route:MAIN,s:27,side:1,extra:1.05},
  {type:'lamp',route:MAIN,s:31,side:1,extra:.6},
  {type:'bin',route:MAIN,s:33,side:1,extra:.75},
  {type:'bench',route:MAIN,s:45,side:1,extra:1.05},
  {type:'lamp',route:MAIN,s:49,side:1,extra:.6,banners:true},
  {type:'bench',route:SIDE_A,s:11,side:-1,extra:1.9},
  {type:'lamp',route:SIDE_A,s:15,side:-1,extra:1.4},
  {type:'bench',route:SIDE_A,s:34,side:-1,extra:1.9},
];
const fences=[{route:SIDE_A,from:20,to:44,side:-1,extra:2.3}];
const footprint={bench:.55,lamp:.3,bin:.4,sign:1.7};

export function polyline(points){
  const cumulative=[0];
  for(let i=1;i<points.length;i++)
    cumulative.push(cumulative[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  return {points,cumulative,length:cumulative.at(-1)};
}
export function along(line,s){
  const distance=Math.max(0,Math.min(line.length,s));
  let i=1;
  while(i<line.points.length-1&&line.cumulative[i]<distance)i++;
  const a=line.points[i-1],b=line.points[i],span=line.cumulative[i]-line.cumulative[i-1]||1;
  const t=(distance-line.cumulative[i-1])/span,dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)||1;
  return {x:a[0]+dx*t,z:a[1]+dz*t,tx:dx/n,tz:dz/n};
}
export const offset=(at,distance)=>[at.x-at.tz*distance,at.z+at.tx*distance];
// Yaw of a prop whose local +z looks from `from` towards `to`.
export const facing=(from,to)=>Math.atan2(to[0]-from[0],to[1]-from[1]);

// Pure plan for the arrival dressing. Deterministic for a given world.
export function planEntranceDressing(world,trunks=[]){
  const plan={furniture:[],fences:[],bushes:[],tufts:[],flowers:[],rocks:[],obstacles:[]};
  const features=new Map(world.features.map(feature=>[feature.osmId,feature]));
  const main=features.get(MAIN);
  if(!main)return plan;
  const sideA=features.get(SIDE_A),sideB=features.get(SIDE_B);
  const lines=new Map([[MAIN,polyline(main.points)]]);
  if(sideA)lines.set(SIDE_A,polyline(sideB?[...sideA.points,...sideB.points.slice(1)]:sideA.points));
  const clearOfPaths=corridorClearance(world,bounds);
  const placed=[];
  const free=(point,radius,ignorePlaced=false)=>clearOfPaths(point,radius)&&
    trunks.every(trunk=>Math.hypot(trunk.x-point[0],trunk.z-point[1])>trunk.radius+radius+.15)&&
    (ignorePlaced||placed.every(item=>Math.hypot(item.x-point[0],item.z-point[1])>item.radius+radius));
  const rand=seeded(60417);

  furniture.forEach((spec,index)=>{
    const line=lines.get(spec.route);
    if(!line)return;
    const at=along(line,spec.s),radius=footprint[spec.type];
    // Step outwards until the spot is free, then keep the first one found.
    for(let step=0;step<5;step++){
      const position=offset(at,spec.side*(edge+spec.extra+step*.55));
      if(!free(position,radius))continue;
      const yaw=spec.type==='sign'?Math.PI:facing(position,offset(at,spec.side*edge));
      const item={...spec,id:'north-prop:'+spec.type+':'+index,x:position[0],z:position[1],yaw,radius};
      plan.furniture.push(item);placed.push(item);
      return;
    }
  });

  fences.forEach((spec,group)=>{
    const line=lines.get(spec.route);
    if(!line)return;
    const step=2.4;
    for(let s=spec.from,n=0;s+step<=spec.to;s+=step,n++){
      const a=offset(along(line,s),spec.side*(edge+spec.extra)),b=offset(along(line,s+step),spec.side*(edge+spec.extra));
      const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(![a,b,mid].every(point=>free(point,.2,true)))continue;
      plan.fences.push({id:'north-prop:fence:'+group+':'+n,a,b,x:mid[0],z:mid[1],
        yaw:Math.atan2(-(b[1]-a[1]),b[0]-a[0]),length:Math.hypot(b[0]-a[0],b[1]-a[1])});
    }
  });

  // A random spot beside a path, between `near` and `far` metres from its edge.
  const spot=(line,min,max,near,far)=>{
    const at=along(line,min+rand()*(max-min)),side=rand()<.5?-1:1;
    return offset(at,side*(edge+near+rand()*(far-near)));
  };
  const scatter=(target,count,make)=>{
    for(let tries=0;tries<count*8&&target.length<count;tries++){
      const item=make(tries);
      if(free([item.x,item.z],item.radius)){placed.push(item);target.push(item);}
    }
  };
  const sideLine=lines.get(SIDE_A),mainLine=lines.get(MAIN);
  scatter(plan.rocks,7,()=>{
    const [x,z]=spot(rand()<.6||!sideLine?mainLine:sideLine,3,55,1.1,3.6);
    return {x,z,radius:.45,scale:.55+rand()*.95,yaw:rand()*Math.PI*2,id:'north-prop:rock:'+Math.round(x*10)+':'+Math.round(z*10)};
  });
  scatter(plan.bushes,34,tries=>{
    const line=tries%3===2&&sideLine?sideLine:mainLine;
    const [x,z]=spot(line,2,Math.min(line.length-2,reach),1.3,6),size=.85+rand()*.75;
    return {x,z,radius:size*.8,size,yaw:rand()*Math.PI*2,flowering:rand()<.5,variant:tries};
  });
  // Bushes bank up behind each bench and on both sides of the sign, as in the reference.
  for(const item of plan.furniture.filter(furnishing=>furnishing.type==='bench'||furnishing.type==='sign')){
    const back=[-Math.sin(item.yaw),-Math.cos(item.yaw)],side=[Math.cos(item.yaw),-Math.sin(item.yaw)];
    for(const lateral of item.type==='sign'?[-2.5,2.5]:[-1.2,1.2]){
      const x=item.x+back[0]*1.4+side[0]*lateral,z=item.z+back[1]*1.4+side[1]*lateral,size=.7+rand()*.3;
      if(!free([x,z],size*.75))continue;
      const bush={x,z,radius:size*.8,size,yaw:rand()*Math.PI*2,flowering:rand()<.7,variant:plan.bushes.length};
      placed.push(bush);plan.bushes.push(bush);
    }
  }

  // Flowers collect around the foot of each bush.
  for(const bush of plan.bushes){
    for(let i=0;i<3;i++){
      const angle=rand()*Math.PI*2,distance=bush.radius+.15+rand()*.5;
      const point=[bush.x+Math.cos(angle)*distance,bush.z+Math.sin(angle)*distance];
      if(free(point,.12,true))plan.flowers.push({x:point[0],z:point[1],yaw:rand()*Math.PI*2,scale:.8+rand()*.6,kind:rand()<.6?'daisy':'wild'});
    }
  }

  // Ground cover along the verges: grass tufts and small wild-flower clumps.
  for(const line of lines.values()){
    for(let s=1;s<Math.min(line.length,reach);s+=.9+rand()*.7){
      const at=along(line,s);
      for(const side of [-1,1]){
        const point=offset(at,side*(edge+.15+Math.pow(rand(),1.6)*4.2));
        if(!free(point,.12,true))continue;
        if(rand()<.62)plan.tufts.push({x:point[0],z:point[1],yaw:rand()*Math.PI*2,scale:.7+rand()*.9,tone:rand()});
        else plan.flowers.push({x:point[0],z:point[1],yaw:rand()*Math.PI*2,scale:.7+rand()*.7,kind:rand()<.58?'daisy':'wild'});
      }
    }
  }

  plan.obstacles=dressingObstacles(plan,'north-entrance');
  return plan;
}

// Physical stand-ins for the solid pieces of a plan: oriented boxes for
// benches, the sign and fences, circles for everything else.
export function dressingObstacles(plan,sector){
  const solid=(item,shape)=>({id:item.id,sector,kind:'prop',x:item.x,z:item.z,...shape});
  return [
    ...plan.furniture.map(item=>item.type==='bench'?solid(item,{halfX:.98,halfZ:.3,yaw:item.yaw,height:.9})
      :item.type==='sign'?solid(item,{halfX:1.5,halfZ:.22,yaw:item.yaw,height:2.8})
      :item.type==='table'?solid(item,{halfX:.95,halfZ:.78,yaw:item.yaw,height:.8})
      :item.type==='log'?solid(item,{halfX:1.05,halfZ:.24,yaw:item.yaw,height:.5})
      :solid(item,item.type==='lamp'?{radius:.2,height:3.6}:{radius:.34,height:.85})),
    ...plan.fences.map(fence=>solid(fence,{halfX:fence.length/2,halfZ:.1,yaw:fence.yaw,height:1.1})),
    ...plan.bushes.map((bush,index)=>solid({...bush,id:sector+':bush:'+index},{radius:bush.size*.5,height:bush.size})),
    ...plan.rocks.filter(rock=>rock.scale>.85).map(rock=>solid(rock,{radius:rock.radius*rock.scale*.85,height:.6*rock.scale})),
  ];
}

const cache=new WeakMap();
// The same plan feeds both the scene and the physical obstacles in `world.js`.
export function entranceDressingPlan(world,trunks){
  if(!cache.has(world))cache.set(world,planEntranceDressing(world,trunks));
  return cache.get(world);
}
