import {advanceCameraYaw,angleDelta} from './camera-follow.js';
import {normalizeMoveInput} from './movement.js';
import {cameraSettings} from './visual-settings.js';

// `turnRate` is the joystick's full-lock turn rate (rad/s). Below full lock the
// horizontal axis goes through `steerResponse`, so a small sideways nudge turns
// gently and the first `steerDeadZone` of travel (finger jitter) does not turn.
export const coupledRigSettings={turnRate:1.5,steerDeadZone:.1,steerCurve:1.4,keyboardTurnRate:.82,cameraHalfLife:.12};

// Maps the joystick's horizontal axis (-1..1) to a turn command (-1..1):
// zero inside the dead zone, then a power curve that reaches exactly 1 at full lock.
export function steerResponse(steer,{steerDeadZone=coupledRigSettings.steerDeadZone,steerCurve=coupledRigSettings.steerCurve}=coupledRigSettings){
  const magnitude=Math.abs(steer);
  if(!(magnitude>steerDeadZone))return 0;
  return Math.sign(steer)*Math.min(1,(magnitude-steerDeadZone)/(1-steerDeadZone))**steerCurve;
}
const keyboardDirectionResponse={rate:13,maxSpeed:4.5};
const keyboardSteeringResponse=18;
const keyboardCameraRate=Math.LN2/.10;

// Integrate the movement along the chord of the turn. This keeps the
// trajectory independent of frame rate while preserving normalized input.
const chordScale=turn=>turn===0?1:Math.sin(turn/2)/(turn/2);

export class ThirdPersonRig {
  constructor(heading=0,{turnRate,keyboardTurnRate=coupledRigSettings.keyboardTurnRate,cameraHalfLife,
    steerDeadZone=coupledRigSettings.steerDeadZone,steerCurve=coupledRigSettings.steerCurve}=coupledRigSettings){
    this.turnRate=turnRate;
    this.steerResponse={steerDeadZone,steerCurve};
    this.keyboardTurnRate=keyboardTurnRate;
    this.cameraRate=Math.LN2/cameraHalfLife;
    this.reset(heading);
  }
  reset(heading){
    this.heading=heading;
    this.planar=false;
    this.touchFacing=null;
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
    this.keyboardCurveHeading=null;
    this.keyboardSteering=0;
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

  faceKeyboardMotion(movementHeading, dt, diagonal) {
    if (movementHeading!==null)
      this.heading=advanceCameraYaw(this.heading,movementHeading,dt,{rate:diagonal?21:9});
    return this.heading;
  }

  step({right,forward,dt,yaw,manualYaw,dragging=false,keyboard=false}){
    const [steer,drive]=normalizeMoveInput(right,forward);
    const throttle=Math.hypot(steer,drive);
    if(keyboard||throttle>0)this.planar=keyboard;
    if(this.planar){
      this.touchFacing=null;
      if(dragging||this.pendingManual)this.keyboardOverride=cameraSettings.manualOverrideDelay;
      const manual=this.keyboardOverride>0;
      this.keyboardOverride=Math.max(0,this.keyboardOverride-dt);
      this.pendingManual=false;
      if(!manual)this.keyboardAim=false;
      if(!throttle)this.endKeyboardGesture();
      const diagonal=drive>0&&steer!==0;
      const inputAngle=Math.atan2(steer,drive);
      const viewHeading=angleDelta(0,yaw-inputAngle);
      const start=this.keyboardHeading??(diagonal?yaw:viewHeading);
      let heading=start,curveHeading=null;
      if(diagonal){
        // Use the same forward steering reference for D→W, W→D and a
        // simultaneous press. Existing strafe motion eases into the curve.
        const guide=this.keyboardCurveHeading??(this.keyboardWasForward?start:yaw);
        const requestedRate=-Math.sign(steer)*this.keyboardTurnRate;
        const blend=-Math.expm1(-keyboardSteeringResponse*dt);
        const steerStep=requestedRate*dt+(this.keyboardSteering-requestedRate)*blend/keyboardSteeringResponse;
        this.keyboardSteering+=(requestedRate-this.keyboardSteering)*blend;
        curveHeading=angleDelta(0,guide+steerStep);
        const joined=advanceCameraYaw(start,guide,dt,keyboardDirectionResponse);
        heading=angleDelta(0,joined+steerStep);
        this.keyboardTarget=null;
      }else if(drive>0){
        if(this.keyboardCurveHeading!==null)this.keyboardTarget=null;
        if(this.keyboardHeading!==null&&!this.keyboardWasForward)this.keyboardTarget=yaw;
        if(this.keyboardTarget!==null)
          heading=advanceCameraYaw(start,this.keyboardTarget,dt,keyboardDirectionResponse);
      }else if(throttle){
        this.keyboardTarget=null;
        heading=drive<0?viewHeading:advanceCameraYaw(start,viewHeading,dt,keyboardDirectionResponse);
      }
      if(!diagonal)this.keyboardSteering=0;
      const following=!manual&&drive>0;
      // Keyboard steering drives the body on this frame. The camera uses its
      // last resolved facing, so it follows rather than leading the curve.
      const targetYaw=following?(diagonal?this.heading:heading):manualYaw;
      const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:following?(diagonal?keyboardCameraRate:this.cameraRate):cameraSettings.orbit});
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
      this.keyboardCurveHeading=curveHeading;
      return {move:{right:steer*scale,forward:drive*scale,yaw:moveYaw},cameraYaw,targetYaw,
        locomotionHeading:this.heading,manual,planar:true,diagonal,steeringYaw:curveHeading,following};
    }
    const manual=dragging||this.pendingManual||this.manual&&throttle===0;
    const resumeFromView=this.manual&&throttle>0;
    this.pendingManual=false;
    this.manual=manual;
    if(drive<0||manual&&throttle>0){
      const targetYaw=manual?manualYaw:yaw;
      const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:cameraSettings.orbit});
      const heading=angleDelta(0,cameraYaw-Math.atan2(steer,drive));
      this.touchFacing=advanceCameraYaw(this.touchFacing??this.heading,heading,dt,{rate:9});
      // Keep the camera's bearing independent of the body turning to walk back.
      this.heading=cameraYaw;
      return {move:{right:steer,forward:drive,yaw:cameraYaw},cameraYaw,targetYaw,
        locomotionHeading:this.touchFacing,manual};
    }

    if(resumeFromView)this.heading=yaw;
    const turn=-steerResponse(steer,this.steerResponse)*this.turnRate*dt;
    const midHeading=this.heading+turn/2;
    this.heading=angleDelta(0,this.heading+turn);
    const move={right:0,forward:throttle*chordScale(turn),yaw:midHeading};
    if(this.touchFacing!==null&&throttle>0){
      this.touchFacing=advanceCameraYaw(this.touchFacing,this.heading,dt,{rate:9});
      if(Math.abs(angleDelta(this.touchFacing,this.heading))<.005)this.touchFacing=null;
    }
    if(!manual)this.align();
    const targetYaw=manual?manualYaw:this.heading;
    const cameraYaw=advanceCameraYaw(yaw,targetYaw,dt,{rate:manual?cameraSettings.orbit:this.cameraRate});
    return {move,cameraYaw,targetYaw,locomotionHeading:this.touchFacing??this.heading,manual};
  }
}
