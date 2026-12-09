import {advanceCameraYaw,angleDelta} from './camera-follow.js';
import {normalizeMoveInput} from './movement.js';
import {cameraSettings} from './visual-settings.js';

export const coupledRigSettings={turnRate:Math.PI*2/3,keyboardTurnRate:.42,cameraHalfLife:.12};
const keyboardDirectionResponse={rate:13,maxSpeed:4.5};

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
    this.endKeyboardGesture();
    this.keyboardOverride=0;
    this.keyboardAim=false;
    this.manual=false;
    this.pendingManual=false;
  }
  endKeyboardGesture(){
    this.keyboardHeading=null;
    this.keyboardTarget=null;
    this.keyboardWasForward=false;
    this.keyboardWasDiagonal=false;
  }
  orbitManually(yawDelta=0){
    if(yawDelta)this.keyboardAim=true;
    this.manual=true;
    this.pendingManual=true;
  }
  align({keepKeyboard=false}={}){
    if(!keepKeyboard){
      this.planar=false;
      this.endKeyboardGesture();
    }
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
      if(!throttle)this.endKeyboardGesture();
      const diagonal=drive>0&&steer!==0;
      const inputAngle=Math.atan2(steer,drive);
      const viewHeading=angleDelta(0,yaw-inputAngle);
      const start=this.keyboardHeading??viewHeading;
      let heading=start;
      if(diagonal){
        // Enter the turn tangent to the current movement. Applying the
        // diagonal's 45° offset again here would snap a held W sideways.
        if(!this.keyboardWasDiagonal)
          this.keyboardTarget=this.keyboardHeading!==null&&!this.keyboardWasForward?viewHeading:null;
        if(this.keyboardTarget!==null&&Math.abs(angleDelta(start,this.keyboardTarget))<.008)
          this.keyboardTarget=null;
        heading=this.keyboardTarget===null
          ? angleDelta(0,start-Math.sign(steer)*this.keyboardTurnRate*dt)
          : advanceCameraYaw(start,this.keyboardTarget,dt,keyboardDirectionResponse);
      }else if(drive>0){
        if(this.keyboardWasDiagonal)this.keyboardTarget=null;
        if(this.keyboardHeading!==null&&!this.keyboardWasForward)this.keyboardTarget=yaw;
        if(this.keyboardTarget!==null)
          heading=advanceCameraYaw(start,this.keyboardTarget,dt,keyboardDirectionResponse);
      }else if(throttle){
        this.keyboardTarget=null;
        heading=drive<0?viewHeading:advanceCameraYaw(start,viewHeading,dt,keyboardDirectionResponse);
      }
      const following=!manual&&drive>0;
      const targetYaw=following?heading:manualYaw;
      const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:following?this.cameraRate:cameraSettings.orbit});
      const aimWithMouse=manual&&this.keyboardAim&&drive>0&&!diagonal;
      if(aimWithMouse){
        this.keyboardTarget=null;
        heading=cameraYaw;
      }
      const turn=angleDelta(start,heading);
      const renderedHeading=diagonal?start+turn/2:heading;
      const moveYaw=angleDelta(0,renderedHeading+inputAngle);
      const scale=diagonal?chordScale(turn):1;
      this.keyboardHeading=throttle?heading:null;
      this.keyboardWasForward=drive>0;
      this.keyboardWasDiagonal=diagonal;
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
