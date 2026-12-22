import {MathUtils,Quaternion,Vector3} from 'three';

export const backpackDuration=2.8;
const smooth=MathUtils.smoothstep;
// The same path in reverse: hands find the straps before the bag leaves the back.
export function backpackPose(time,puttingOn=false){
  const t=puttingOn?backpackDuration-time:time;
  return {reach:smooth(t,0,.65)*(1-smooth(t,2.05,2.8)),travel:smooth(t,.7,1.65),alpha:1-smooth(t,1.55,2.05)};
}

export class BackpackAction {
  constructor(backpack,bones,visual,{gripX=.105,gripY=.79,gripZ=.025,bendX=1,bendY=.1,bendZ=.55,followHandle=false}={}){
    this.gripX=gripX;this.gripY=gripY;this.gripZ=gripZ;
    this.bendX=bendX;this.bendY=bendY;this.bendZ=bendZ;this.followHandle=followHandle;
    this.handleTarget=new Vector3();
    this.backpack=backpack;this.visual=visual;
    this.arms=['L','R'].map(side=>['UpperArm','Forearm','Hand'].map(part=>bones.get(part+'.'+side)));
    this.saved=this.arms.flat().map(()=>new Quaternion());
    this.restPosition=backpack.position.clone();this.restRotation=backpack.quaternion.clone();this.restScale=backpack.scale.clone();
    this.materials=[];
    backpack.traverse(o=>{if(o.isMesh){
      const clone=m=>{const c=m.clone();c.alphaHash=true;this.materials.push(c);return c;};
      o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
    }});
    this.worn=true;this.time=null;this.applied=false;
    this.pose={reach:0,travel:0,alpha:1};
    this.a=new Vector3();this.b=new Vector3();this.c=new Vector3();this.target=new Vector3();
    this.direction=new Vector3();this.bend=new Vector3();this.elbow=new Vector3();this.axis=new Vector3();
    this.q=new Quaternion();this.parentQ=new Quaternion();this.deltaQ=new Quaternion();
  }
  get active(){return this.time!==null;}
  start(puttingOn){
    if(this.active||puttingOn===this.worn)return false;
    this.puttingOn=puttingOn;this.time=0;this.cancel=null;return true;
  }
  restore(){
    if(!this.applied)return;
    this.arms.flat().forEach((bone,i)=>bone.quaternion.copy(this.saved[i]));this.applied=false;
  }
  reset(){
    this.restore();this.time=null;this.cancel=null;
    this.pose={reach:0,travel:0,alpha:this.worn?1:0};this.place();
  }
  step(dt,moving){
    if(!this.active)return;
    if(moving&&!this.cancel)this.cancel={time:0,...this.pose};
    if(this.cancel){
      this.cancel.time+=dt;const w=smooth(this.cancel.time,0,.3);
      this.pose={reach:this.cancel.reach*(1-w),travel:this.cancel.travel*(1-w),alpha:MathUtils.lerp(this.cancel.alpha,this.worn?1:0,w)};
      this.place();if(w===1)this.reset();return;
    }
    this.time=Math.min(backpackDuration,this.time+dt);
    this.pose=backpackPose(this.time,this.puttingOn);this.place();
    if(this.time===backpackDuration){this.worn=this.puttingOn;this.reset();}
  }
  place(){
    const {travel,alpha}=this.pose;
    this.backpack.position.copy(this.restPosition).add(this.a.set(-.25*travel,-.13*travel,.18*travel));
    this.backpack.quaternion.copy(this.restRotation).multiply(this.q.setFromAxisAngle(this.a.set(0,0,1),-.18*travel));
    this.backpack.scale.copy(this.restScale).multiplyScalar(.94+.06*alpha);
    this.backpack.visible=alpha>0;
    for(const material of this.materials)material.opacity=alpha;
  }
  aim(bone,desired,weight){
    bone.getWorldQuaternion(this.q);this.axis.set(0,1,0).applyQuaternion(this.q);
    this.deltaQ.setFromUnitVectors(this.axis,desired);
    this.q.premultiply(this.deltaQ);bone.parent.getWorldQuaternion(this.parentQ).invert();
    bone.quaternion.slerp(this.q.premultiply(this.parentQ),weight);bone.updateWorldMatrix(false,true);
  }
  apply(){
    if(!this.active||!this.pose.reach)return;
    const {reach,travel}=this.pose;
    this.arms.flat().forEach((bone,i)=>this.saved[i].copy(bone.quaternion));this.applied=true;
    for(let i=0;i<2;i++){
      const [upper,fore,hand]=this.arms[i],side=i===0?1:-1;
      upper.getWorldPosition(this.a);fore.getWorldPosition(this.b);hand.getWorldPosition(this.c);
      const l1=this.a.distanceTo(this.b),l2=this.b.distanceTo(this.c);
      // Left hand releases the strap first; the right guides the bag to the hip.
      this.target.set(side*(this.gripX+(i?travel*.15:0)),this.gripY-(i?travel*.19:0),this.gripZ+travel*.025);
      this.visual.localToWorld(this.target);
      if(i&&this.followHandle){
        this.backpack.updateWorldMatrix(true,false);
        this.backpack.localToWorld(this.handleTarget.set(0,.90,0));
        this.target.lerp(this.handleTarget,travel);
      }
      this.direction.subVectors(this.target,this.a);const distance=MathUtils.clamp(this.direction.length(),Math.abs(l1-l2)+.001,(l1+l2)*.97);
      this.direction.normalize();this.target.copy(this.a).addScaledVector(this.direction,distance);
      this.bend.set(side*this.bendX,this.bendY,this.bendZ).transformDirection(this.visual.matrixWorld).projectOnPlane(this.direction).normalize();
      const along=(l1*l1+distance*distance-l2*l2)/(2*distance);
      this.elbow.copy(this.a).addScaledVector(this.direction,along).addScaledVector(this.bend,Math.sqrt(Math.max(0,l1*l1-along*along)));
      const weight=reach*(i?1:1-.85*travel);
      this.direction.subVectors(this.elbow,this.a).normalize();this.aim(upper,this.direction,weight);
      fore.getWorldPosition(this.b);this.direction.subVectors(this.target,this.b).normalize();this.aim(fore,this.direction,weight);
    }
  }
  snapshot(){return {worn:this.worn,active:this.active,time:this.time,puttingOn:this.puttingOn,opacity:this.pose.alpha};}
}
