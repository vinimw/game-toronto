import {MathUtils, Matrix4, Quaternion, Vector3} from 'three';

const liftTime=.72, holdTime=.88, lowerTime=.64, cancelTime=.22;
export const thumbsUpDuration=liftTime+holdTime+lowerTime;
const upperDirection=new Vector3(-.44,-.84,.32).normalize();
const foreDirection=new Vector3(-.42,.46,.78).normalize();
const handY=new Vector3(-.77,.23,.60).normalize();
// Local +X is the palm and -Z is the thumb side. Tilt the forearm out
// so the face of the palm is visible without turning the wrist backward.
const handZ=new Vector3(0,-1,0).addScaledVector(handY,handY.y).normalize();
const handX=new Vector3().crossVectors(handY,handZ);
const handTarget=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(handX,handY,handZ));
// Match the palm in the approved bind pose. The index starts more extended
// than the other fingers, and the outer fingers angle slightly toward centre.
const fist={
  Index:{spread:.11,curl:[-1.49,-1.38,-.70]},
  Middle:{spread:.05,curl:[-1.28,-1.30,-.58]},
  Ring:{spread:-.055,curl:[-1.23,-1.25,-.57]},
  Pinky:{spread:-.10,curl:[-1.15,-1.22,-.55]},
};

export function thumbsUpPose(time){
  const weight=MathUtils.smoothstep(time,0,liftTime)*(1-MathUtils.smoothstep(time,liftTime+holdTime,thumbsUpDuration));
  const fingers=MathUtils.smoothstep(time,.12,.69)*(1-MathUtils.smoothstep(time,liftTime+holdTime,thumbsUpDuration-.12));
  return {weight,fingers};
}

export class ThumbsUp {
  constructor(bones,visual,rig){
    this.visual=visual;
    this.rig=rig;
    this.arm=['UpperArm.R','Forearm.R','Hand.R'].map(name=>bones.get(name));
    this.saved=this.arm.map(()=>new Quaternion());
    this.frame=new Quaternion();
    this.parent=new Quaternion();
    this.target=new Quaternion();
    this.delta=new Quaternion();
    this.direction=new Vector3();
    this.desired=new Vector3();
    this.currentSide=new Vector3();
    this.targetSide=new Vector3();
    this.wristTarget=new Quaternion();
    this.reset();
  }

  get active(){return this.time!==null;}
  get wristWeight(){return this.pose.weight;}

  start(){
    if(this.active)return false;
    this.time=0;
    return true;
  }

  restore(){
    if(!this.applied)return;
    this.arm.forEach((bone,i)=>bone.quaternion.copy(this.saved[i]));
    this.rig.reset();
    this.applied=false;
  }

  reset(){
    this.restore();
    this.time=null;
    this.cancel=null;
    this.pose=thumbsUpPose(0);
  }

  step(dt,moving){
    if(!this.active)return;
    if(moving&&!this.cancel)this.cancel={elapsed:0,...this.pose};
    if(this.cancel){
      this.cancel.elapsed+=dt;
      const fade=1-MathUtils.smoothstep(this.cancel.elapsed,0,cancelTime);
      if(!fade){this.reset();return;}
      this.pose={weight:this.cancel.weight*fade,fingers:this.cancel.fingers*fade};
      return;
    }
    this.time+=dt;
    if(this.time>=thumbsUpDuration){this.reset();return;}
    this.pose=thumbsUpPose(this.time);
  }

  aim(bone,direction,weight){
    bone.getWorldQuaternion(this.target);
    this.direction.set(0,1,0).applyQuaternion(this.target);
    this.desired.copy(direction).applyQuaternion(this.frame);
    this.delta.setFromUnitVectors(this.direction,this.desired);
    this.target.premultiply(this.delta);
    bone.parent.getWorldQuaternion(this.parent).invert();
    bone.quaternion.slerp(this.target.premultiply(this.parent),weight);
    bone.updateWorldMatrix(false,false);
  }

  rollForearm(fore,hand,weight){
    fore.getWorldQuaternion(this.target);
    this.direction.set(0,1,0).applyQuaternion(this.target);
    hand.getWorldQuaternion(this.target);
    this.currentSide.set(0,0,1).applyQuaternion(this.target).projectOnPlane(this.direction).normalize();
    this.targetSide.set(0,0,1).applyQuaternion(this.wristTarget).projectOnPlane(this.direction).normalize();
    this.desired.crossVectors(this.currentSide,this.targetSide);
    const roll=Math.atan2(this.direction.dot(this.desired),this.currentSide.dot(this.targetSide));
    fore.rotateY(MathUtils.clamp(roll*.68,-1.2,1.2)*weight);
    fore.updateWorldMatrix(false,false);
  }

  apply(){
    if(!this.active)return;
    const {weight,fingers}=this.pose;
    this.arm.forEach((bone,i)=>this.saved[i].copy(bone.quaternion));
    this.applied=true;
    this.visual.getWorldQuaternion(this.frame);
    const [upper,fore,hand]=this.arm;
    this.aim(upper,upperDirection,weight);
    this.aim(fore,foreDirection,weight);
    this.wristTarget.copy(this.frame).multiply(handTarget);
    this.rollForearm(fore,hand,weight);
    hand.parent.getWorldQuaternion(this.parent).invert();
    hand.quaternion.slerp(this.target.copy(this.wristTarget).premultiply(this.parent),weight);

    const pose={
      'Thumb1.R':{rotation:[-.93*fingers,.07*fingers,.04*fingers]},
      'Thumb2.R':{rotation:[-.08*fingers,.035*fingers,0]},
      'Thumb3.R':{rotation:[.016*fingers,.16*fingers,0]},
      'LipCorner.L':{offset:[.0012*weight,.0028*weight,0]},
      'LipCorner.R':{offset:[-.0012*weight,.0028*weight,0]},
    };
    for(const [digit,{spread,curl}] of Object.entries(fist)){
      curl.forEach((angle,index)=>{
        pose[`${digit}${index+1}.R`]={rotation:[index===0?spread*fingers:0,0,angle*fingers]};
      });
    }
    this.rig.setPose(pose);
  }
}
