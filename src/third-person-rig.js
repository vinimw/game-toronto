import {advanceCameraYaw,angleDelta} from './camera-follow.js';
import {normalizeMoveInput} from './movement.js';
import {cameraSettings} from './visual-settings.js';

export const coupledRigSettings={turnRate:Math.PI*2/3,keyboardTurnRate:.42,cameraHalfLife:.12};

// Integrate the movement along the chord of the turn. This keeps the
// trajectory independent of frame rate while preserving normalized input.
const chordScale=turn=>turn===0?1:Math.sin(turn/2)/(turn/2);

export class ThirdPersonRig {
  constructor(heading=0,{turnRate,keyboardTurnRate=coupledRigSettings.keyboardTurnRate,cameraHalfLife}=coupledRigSettings){
    this.turnRate=turnRate;
    this.keyboardTurnRate=keyboardTurnRate;
    this.cameraRate=Math.LN2/cameraHalfLife;
    this.reset(heading);
  }
  reset(heading){
    this.heading=heading;
    this.planar=false;
    this.keyboardYaw=null;
    this.keyboardTangent=null;
    this.keyboardOverride=0;
    this.keyboardAim=false;
    this.manual=false;
    this.pendingManual=false;
  }
  orbitManually(yawDelta=0){
    if(yawDelta)this.keyboardAim=true;
    this.manual=true;
    this.pendingManual=true;
  }
  align(){
    this.planar=false;
    this.keyboardYaw=null;
    this.keyboardTangent=null;
    this.keyboardOverride=0;
    this.keyboardAim=false;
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
      if(!manual)this.keyboardAim=false;
      if(!throttle)this.keyboardYaw=null;
      else this.keyboardYaw??=yaw;
      const diagonal=drive>0&&steer!==0;
      if(!diagonal&&this.keyboardTangent!==null&&throttle>0)
        this.keyboardYaw=drive>0?this.keyboardTangent:yaw;
      // Diagonal steering has its own turning rate. With forward alone,
      // deliberate horizontal orbit can establish a new travel direction.
      const turn=diagonal?-Math.sign(steer)*this.keyboardTurnRate*dt:0;
      let moveYaw=this.keyboardYaw===null?yaw:angleDelta(0,this.keyboardYaw+turn/2);
      if(diagonal)this.keyboardYaw=angleDelta(0,this.keyboardYaw+turn);
      const heading=drive>0?angleDelta(0,this.keyboardYaw-Math.atan2(steer,drive)):null;
      this.keyboardTangent=diagonal?heading:null;
      const following=!manual&&heading!==null;
      const targetYaw=following?heading:manualYaw;
      const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:following?this.cameraRate:cameraSettings.orbit});
      if(manual&&this.keyboardAim&&drive>0&&!diagonal){
        this.keyboardYaw=moveYaw=cameraYaw;
      }
      const scale=chordScale(turn);
      return {move:{right:steer*scale,forward:drive*scale,yaw:moveYaw},cameraYaw,targetYaw,
        locomotionHeading:this.heading,manual,planar:true,following};
    }
    const turn=-steer*this.turnRate*dt;
    const midHeading=this.heading+turn/2;
    this.heading=angleDelta(0,this.heading+turn);
    const move={right:0,forward:(drive<0?-1:1)*Math.min(1,throttle)*chordScale(turn),yaw:midHeading};
    const manual=dragging||this.pendingManual||this.manual&&throttle===0;
    this.pendingManual=false;
    if(!manual)this.align();
    const targetYaw=manual?manualYaw:this.heading;
    const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:manual?cameraSettings.orbit:this.cameraRate});
    return {move,cameraYaw,targetYaw,locomotionHeading:this.heading,manual};
  }
}
