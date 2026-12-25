// Spec 0099: the 512 in the Toronto scene: the cars move all the time (cheap: no meshes needed), and are drawn and solid only near her.
// Spec 0138: the 510 on Spadina Ave is a second service, `boarding:false`: it stops at its stops, and she does not get on.
import {createStreetcars,sectionPoses,SECTIONS,CAR_HALF,CAR_LENGTH} from './streetcar-line.js';
import {createStreetcarModel} from './streetcar-vehicle.js';
import {createStreetcarRide,waitingAt} from './streetcar-ride.js';

const DRAW=420,SOLID=60,AVATAR=.35;
export function createStreetcarService({scene,line,quality='high',obstacles,canStand=null,count=8,boarding=true,id:prefix='streetcar',crossing=null}){
  const sim=createStreetcars(line,{count}),ride=createStreetcarRide(line,sim.cars,{landing:canStand});
  let model=null,level=quality,near=false,check=1,solid=new Set(),advanced=false;
  // Spread the cars out as in service before she sees them.
  for(let i=0;i<900;i++)sim.step(.1);
  const clear=()=>{for(const id of solid)obstacles.remove(id);solid=new Set();};
  const distance=(car,[x,z])=>{const p=line.route.at(car.s);return Math.hypot(p.x-x,p.z-z);};
  return {
    line,sim,ride,
    // Spec 0138: where street cars cross the track inside `crossing.box`: points along the streetcars there, and along the track they are about
    // to run over (`ahead`), for `setTrams` of src/toronto-traffic.js.
    onCrossing(){
      const [w,n,e,s]=crossing.box,out=[];
      for(const car of sim.cars){
        if(car.hidden)continue;const m=line.route.at(car.s);if(m.x<w-60||m.x>e+60||m.z<n-60||m.z>s+60)continue;
        const nose=CAR_LENGTH/2,reach=car.v>.05?6+car.v*3.2:0;
        for(let d=-nose;d<=nose+reach;d+=1.2){const p=line.route.at(Math.max(0,Math.min(line.route.length,car.s+d)));if(p.x>w&&p.x<e&&p.z>n&&p.z<s)out.push({x:p.x,z:p.z,ahead:d>nose});}
      }
      return out;
    },
    waitingAt:position=>near&&boarding?waitingAt(line,position):null,
    offer:position=>near&&boarding?ride.offer(position):null,
    setQuality(next){if(next===level)return;level=next;model?.dispose();model=null;},
    // Aboard, main.js moves the cars before it places her and the camera, so all three are drawn at the same instant (stepping them
    // later in the frame, on another clock, left the car a varying distance behind the camera: it seemed to flicker as it moved).
    advance(dt){sim.step(Math.min(dt,.1),null);advanced=true;},
    update(dt,position){
      if(!advanced)sim.step(Math.min(dt,.1),ride.active?null:position??null,crossing?.blocked);advanced=false;
      check+=dt;if(position&&check>.4){check=0;near=line.near(position,DRAW);}
      if(!near||!position){if(model)model.root.visible=false;clear();return;}
      if(!model){model=createStreetcarModel({capacity:sim.cars.length,quality:level,sign:line.sign});scene.add(model.root);}
      model.root.visible=true;
      model.draw(line,sim.cars.filter(c=>!c.hidden&&distance(c,position)<DRAW));
      // The cars around her are solid, one box per section; not the one she rides, nor one already touching her (she is never trapped).
      const live=new Set();
      for(const car of sim.cars){
        if(car.hidden||car===ride.car||distance(car,position)>SOLID)continue;
        sectionPoses(line,car).forEach((p,i)=>{
          const dx=position[0]-p.x,dz=position[1]-p.z,s=Math.sin(p.heading),c=Math.cos(p.heading);
          if(Math.abs(dx*s+dz*c)<SECTIONS[i].half+AVATAR-.06&&Math.abs(dx*c-dz*s)<CAR_HALF+AVATAR-.06)return;
          const id=`${prefix}:${car.id}:${i}`;live.add(id);
          obstacles.add({id,sector:'toronto-streetcar',kind:'car',x:p.x,z:p.z,yaw:p.heading-Math.PI/2,halfX:SECTIONS[i].half,halfZ:CAR_HALF,height:3.4});
        });
      }
      for(const id of solid)if(!live.has(id))obstacles.remove(id);
      solid=live;
    },
    get stats(){return {cars:sim.cars.length,drawn:model?.root.visible?model.root.children.find(m=>m.name.endsWith(':front')).count:0,triangles:model?.triangles??0,ride:ride.phase};},
    dispose(){clear();ride.cancel();model?.dispose();model=null;},
  };
}
