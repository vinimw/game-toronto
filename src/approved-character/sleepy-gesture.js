import {Euler, MathUtils, Quaternion} from 'three';

const cancelTime=.22;
const closeTime=1.20, closedHold=5, openTime=.89;
const wakeTime=closeTime+closedHold;
export const sleepyDuration=wakeTime+openTime;

function sleepyPose(time){
  return MathUtils.smoothstep(time,.22,closeTime)*(1-MathUtils.smoothstep(time,wakeTime,sleepyDuration));
}

export class SleepyGesture {
  constructor(head,rig){
    this.head=head;
    this.rig=rig;
    this.saved=new Quaternion();
    this.headRotation=new Quaternion();
    this.euler=new Euler();
    this.reset();
  }

  get active(){return this.time!==null;}
  get eyeClosure(){return this.pose;}

  start(){
    if(this.active)return false;
    this.time=0;
    return true;
  }

  restore(){
    if(!this.applied)return;
    this.head.quaternion.copy(this.saved);
    this.rig.reset();
    this.applied=false;
  }

  reset(){
    this.restore();
    this.time=null;
    this.cancel=null;
    this.pose=sleepyPose(0);
  }

  step(dt,moving){
    if(!this.active)return;
    if(moving&&!this.cancel)this.cancel={elapsed:0,pose:this.pose};
    if(this.cancel){
      this.cancel.elapsed+=dt;
      const fade=1-MathUtils.smoothstep(this.cancel.elapsed,0,cancelTime);
      if(!fade){this.reset();return;}
      this.pose=this.cancel.pose*fade;
      return;
    }
    this.time+=dt;
    if(this.time>=sleepyDuration){this.reset();return;}
    this.pose=sleepyPose(this.time);
  }

  apply(){
    if(!this.active)return;
    const tired=this.pose;
    this.saved.copy(this.head.quaternion);
    this.applied=true;
    this.head.quaternion.multiply(this.headRotation.setFromEuler(this.euler.set(.145*tired,-.055*tired,.16*tired)));

    const face={
      'BrowInner.R':{offset:[.001*tired,.007*tired,0]},
      'BrowInner.L':{offset:[-.001*tired,.006*tired,0]},
      'BrowOuter.R':{offset:[0,-.003*tired,0]},
      'BrowOuter.L':{offset:[0,-.002*tired,0]},
      Jaw:{offset:[0,-.003*tired,0],rotation:[.064*tired,0,0]},
      UpperLip:{offset:[0,.0015*tired,0]},
      LowerLip:{offset:[0,-.004*tired,0]},
      'LipCorner.R':{offset:[.003*tired,-.004*tired,0]},
      'LipCorner.L':{offset:[-.003*tired,-.004*tired,0]},
    };
    this.rig.setPose(face);
  }
}
