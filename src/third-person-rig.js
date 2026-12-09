import {advanceCameraYaw,angleDelta} from './camera-follow.js';
import {normalizeMoveInput} from './movement.js';
import {cameraSettings} from './visual-settings.js';

export const coupledRigSettings={turnRate:Math.PI*2/3,cameraHalfLife:.12};

// The analog stick steers a driven arc. Keyboard axes stay relative to the view.
export class ThirdPersonRig {
  constructor(heading=0,{turnRate,cameraHalfLife}=coupledRigSettings){
    this.turnRate=turnRate;
    this.cameraRate=Math.LN2/cameraHalfLife;
    this.reset(heading);
  }
  reset(heading){
    this.heading=heading;
    this.planar=false;
    this.keyboardYaw=null;
    this.keyboardOverride=0;
    this.manual=false;
    this.pendingManual=false;
  }
  orbitManually(){
    this.manual=true;
    this.pendingManual=true;
  }
  align(){
    this.planar=false;
    this.keyboardYaw=null;
    this.keyboardOverride=0;
    this.manual=false;
    this.pendingManual=false;
  }

  step({right,forward,dt,yaw,manualYaw,dragging=false,keyboard=false}){
    const [steer,drive]=normalizeMoveInput(right,forward);
    const throttle=Math.hypot(steer,drive);
    if(keyboard||throttle>0)this.planar=keyboard;
    if(this.planar){
      if(dragging||this.pendingManual)this.keyboardOverride=cameraSettings.manualOverrideDelay;
      const manual=this.keyboardOverride>0;
      this.keyboardOverride=Math.max(0,this.keyboardOverride-dt);
      this.pendingManual=false;
      if(!throttle)this.keyboardYaw=null;
      else this.keyboardYaw??=yaw;
      // Keep a held keyboard gesture in its original world-space basis,
      // independent of either the automatic follow or manual orbit.
      const following=!manual&&drive>0;
      const targetYaw=following?angleDelta(0,this.keyboardYaw-Math.atan2(steer,drive)):manualYaw;
      const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:following?this.cameraRate:cameraSettings.orbit});
      return {move:{right:steer,forward:drive,yaw:this.keyboardYaw??cameraYaw},cameraYaw,targetYaw,
        locomotionHeading:this.heading,manual,planar:true,following};
    }
    const turn=-steer*this.turnRate*dt;
    const midHeading=this.heading+turn/2;
    this.heading=angleDelta(0,this.heading+turn);
    // Midpoint direction with the average speed of the arc's chord makes
    // held steering produce the same world path across simulation rates.
    const chordScale=turn===0?1:Math.sin(turn/2)/(turn/2);
    const move={right:0,forward:(drive<0?-1:1)*Math.min(1,throttle)*chordScale,yaw:midHeading};
    const manual=dragging||this.pendingManual||this.manual&&throttle===0;
    this.pendingManual=false;
    if(!manual)this.align();
    const targetYaw=manual?manualYaw:this.heading;
    const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:manual?cameraSettings.orbit:this.cameraRate});
    return {move,cameraYaw,targetYaw,locomotionHeading:this.heading,manual};
  }
}
