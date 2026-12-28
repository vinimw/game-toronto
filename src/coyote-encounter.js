// Spec 0234: one harmless surprise after leaving the square's discovered memory.
import {findCoyotePath} from './coyote-path.js';
import {movePlayer} from './movement.js';
export const COYOTE_NOTICES={
  warning:["Hey, watch out! Did you know coyotes come through here at night?", "Careful... those two are heading our way!"],
  safe:["Luckily, these two are harmless, and they're already heading off.","No need to be afraid!"],
};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function createCoyoteEncounter({progress,save,notice}){
  let phase='idle',elapsed=0,total=0,homes=[],poses=[],routes=[],target=null,repath=0;
  const reset=()=>{phase='idle';elapsed=0;poses=[];routes=[];target=null;};
  const change=next=>{phase=next;elapsed=0;routes=[];target=null;};
  return {
    get phase(){return phase;},
    get soundPosition(){return poses.length?[poses.reduce((sum,p)=>sum+p.x,0)/poses.length,poses.reduce((sum,p)=>sum+p.z,0)/poses.length]:null;},
    get active(){return phase!=='idle';},
    arm(){if(progress().squareCoyotes)return false;progress().squareCoyotes='pending';save();return true;},
    cancel(){reset();},
    snapshot(){return {phase,elapsed,total,progress:progress().squareCoyotes??null,poses:poses.map(p=>({...p})),homes:homes.map(p=>p.slice())};},
    update(dt,{active,blocked,ready,positions,player,canWalk}){
      if(!active){reset();return null;}
      if(phase==='idle'){
        if(progress().squareCoyotes!=='pending'||blocked||!ready||positions.length!==2)return null;
        homes=positions.map(p=>[p.x,p.z]);poses=positions.map(p=>({...p,speed:0,opacity:1}));
        // Consume before the first warning, so reloads and region changes never replay the scene.
        progress().squareCoyotes='done';save();total=0;change('warning');notice('warning');
      }
      if(blocked)return poses;
      dt=Math.min(.05,Math.max(0,dt));elapsed+=dt;total+=dt;repath-=dt;
      if(phase==='warning'||phase==='safe'){
        const turning=phase==='warning'||elapsed>2.8;
        if(turning)poses.forEach((p,i)=>{const to=phase==='warning'?player:homes[i];p.yaw+=Math.max(-dt*5,Math.min(dt*5,wrap(Math.atan2(to[0]-p.x,to[1]-p.z)-p.yaw)));});
        if(phase==='warning'&&elapsed>=2.2)change('approach');
        else if(phase==='safe'&&elapsed>=3.5)change('depart');
        return poses;
      }
      if(phase==='fade'){
        poses.forEach(p=>{p.speed=0;p.opacity=Math.max(0,1-elapsed);});
        if(elapsed>=1.8)reset();return poses.length?poses:null;
      }
      const approaching=phase==='approach';
      if(!target||approaching&&repath<=0&&gap(target,player)>3){
        target=player.slice();repath=1;
        routes=poses.map((p,i)=>findCoyotePath([p.x,p.z],approaching?target:homes[i],canWalk)?.slice(1)??[]);
      }
      let arrived=0;
      poses.forEach((pose,i)=>{
        const destination=approaching?player:homes[i],stop=approaching?2.4+i*1.4:1;
        if(gap([pose.x,pose.z],destination)<=stop){pose.speed=0;arrived++;return;}
        const route=routes[i];while(route.length>1&&gap([pose.x,pose.z],route[0])<.55)route.shift();
        const next=route[0];if(!next){pose.speed=0;return;}
        const dx=next[0]-pose.x,dz=next[1]-pose.z,d=Math.hypot(dx,dz);
        const stride=Math.min(d,(approaching?4.4:4.8)*dt);
        const move=movePlayer([pose.x,pose.z],[dx/Math.max(d,.001)*stride,dz/Math.max(d,.001)*stride],canWalk,dt,.22);
        const vx=move.position[0]-pose.x,vz=move.position[1]-pose.z;
        if(move.speed>.03)pose.yaw+=Math.max(-dt*6,Math.min(dt*6,wrap(Math.atan2(vx,vz)-pose.yaw)));
        pose.x=move.position[0];pose.z=move.position[1];pose.speed=move.speed;pose.run=true;
      });
      if(approaching&&(arrived===2||elapsed>38)){
        poses.forEach(p=>p.speed=0);change('safe');notice('safe');
      }else if(!approaching&&(arrived===2||poses.every(p=>gap([p.x,p.z],player)>42)||elapsed>22))change('fade');
      return poses;
    },
  };
}
