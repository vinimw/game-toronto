import {MathUtils, Matrix4, Quaternion, Vector3} from 'three';

// Weighted vertices in the supplied Hand.R bind space extend along +Y
// with a +Z offset. Keep that baked orientation through the arm motion.
const fingerAxis=new Vector3(0,.92,.39).normalize();
const palmAxis=new Vector3(1,0,0);
const restFingerAngle=-Math.atan2(fingerAxis.z,fingerAxis.y);
const wristFlexLimit=MathUtils.degToRad(85);
// Anatomical pronation for the authored right forearm. The opposite
// direction supinates the hand to reach the same arbitrary world yaw.
const supportPronation=-MathUtils.degToRad(75);
const palmPad=new Vector3(.029,.041,.031);
const handTravelDuration=.67;
const sitDuration=1.65;
const riseDuration=1.35;
const handSupportProgress=.80;
const handLiftStart=.74;
const handLiftEnd=.24;
const torsoSupportRoll=.46;
const headCounterRoll=.23;

const supportBrace=progress=>MathUtils.smootherstep(progress,.34,.73)*
  (1-MathUtils.smootherstep(progress,.90,1));
const forwardBend=(progress,lower)=>-.43*MathUtils.smootherstep(progress,0,.36)*
  (1-MathUtils.smootherstep(progress,.42,.83))-.07*lower;

export function groundSupportRelease(progress) {
  return 1-MathUtils.smoothstep(progress,handSupportProgress,1);
}
const contactMargin=.005;
// Extremal mesh points in Hand.R bind space, covering the fingertips,
// thumb, palm and heel. A wrist position alone misses the hanging fingers.
const handSurface=[
  [-.012,.004,.003],[-.015,.004,.029],[.003,-.005,.046],[-.026,.051,.024],
  [-.016,.084,.024],[-.015,.085,.027],[.006,-.001,-.005],[.032,-.013,.030],
  [.019,-.009,.051],[.006,.057,-.018],[.012,.043,.061],[.006,.091,.034],
  [.006,.089,.038],[.026,-.007,.008],[.027,-.011,.044],[.032,-.012,.027],
  [.029,.061,.055],[.020,.080,.046],
].map(point=>new Vector3(...point));
const leftHandSurface=[
  [-.025,-.005,-.007],[-.041,-.013,.035],[-.037,-.013,.040],[-.021,.051,-.023],
  [-.041,.058,.048],[-.032,.076,.040],[-.019,.051,-.024],[-.023,.039,.056],
  [-.018,.086,.028],[-.018,.085,.032],[.006,.002,.015],[.014,.047,.018],
  [.004,.080,.019],
].map(point=>new Vector3(...point));

export class GroundSit {
  constructor(bones, feet, lap=null, supportFingers=null) {
    this.pelvis = bones.get('Pelvis');
    this.spine = bones.get('Spine');
    this.head = bones.get('Head');
    this.supportClavicle = bones.get('Clavicle.R');
    this.armAnchors=['Clavicle.L','Clavicle.R'].map(name=>bones.get(name)).filter(Boolean)
      .map(bone=>({bone,position:new Vector3(),rotation:new Quaternion()}));
    this.feet = feet;
    this.lap = lap;
    this.supportFingers = supportFingers;
    this.fingerContact = null;
    this.legs = feet.feet.map((leg,index)=>({
      ...leg,
      upper: bones.get('UpperArm.'+(index?'R':'L')),
      forearm: bones.get('Forearm.'+(index?'R':'L')),
      hand: bones.get('Hand.'+(index?'R':'L')),
      surface: index?handSurface:leftHandSurface,
      palmSign: index?1:-1,
      standingFoot: new Vector3(),
      standingRotation: new Quaternion(),
    }));
    for(const leg of this.legs){
      leg.armAxis=leg.forearm.position.clone().normalize();
      leg.forearmAxis=leg.hand.position.clone().normalize();
      leg.elbowAxis=new Vector3().crossVectors(leg.armAxis,
        leg.forearmAxis.clone().applyQuaternion(leg.forearm.quaternion)).normalize();
    }
    this.support = this.legs[1];
    const joints = [this.spine,this.head,...this.legs.flatMap(({thigh,shin,ankle,upper,forearm,hand})=>[thigh,shin,ankle,upper,forearm,hand])];
    if(this.supportClavicle)joints.push(this.supportClavicle);
    this.rotations = joints.map(bone=>({bone,rotation:new Quaternion()}));
    this.savedPelvis = new Vector3();
    this.savedClavicle = new Vector3();
    this.forward = new Vector3();
    this.side = new Vector3();
    this.hip = new Vector3();
    this.knee = new Vector3();
    this.ankle = new Vector3();
    this.direction = new Vector3();
    this.pole = new Vector3();
    this.armTarget = new Vector3();
    this.parentRotation = new Quaternion();
    this.lean = new Quaternion();
    this.palmRotation = new Quaternion();
    this.handRotation = new Quaternion();
    this.palmDown = new Vector3();
    this.rotationError = new Quaternion();
    this.wristOffset = new Quaternion();
    this.appliedOffset = new Quaternion();
    this.elbowHint = new Vector3();
    this.palmSide = new Vector3();
    this.palmForward = new Vector3();
    this.palmNormal = new Vector3();
    this.wrist = new Vector3();
    this.wristTarget = new Vector3();
    this.solvedTarget = new Vector3();
    this.surfacePoint = new Vector3();
    this.startUpper = new Quaternion();
    this.startForearm = new Quaternion();
    this.startHand = new Quaternion();
    this.lapPose = new Quaternion();
    this.lapBasis = new Matrix4();
    this.armHinge = new Vector3();
    this.desiredHinge = new Vector3();
    this.upperDirection = new Vector3();
    this.twist = new Quaternion();
    this.lapClearance = {L:null,R:null};
    this.handReturn={
      start:new Vector3(), end:new Vector3(), target:new Vector3(),
      startElbow:new Vector3(), endElbow:new Vector3(), elbow:new Vector3(),
      lastPole:new Vector3(), appliedPole:new Vector3(),
      floorNormal:new Vector3(),
      startRotation:new Quaternion(), rotation:new Quaternion(),
      lastHandRotation:new Quaternion(),
      startForearmRotation:new Quaternion(), forearmRotation:new Quaternion(),
      lastForearmRotation:new Quaternion(), appliedForearmRotation:new Quaternion(),
      progress:0, ready:false, rising:false,
    };
    this.poseDelta=0;
    this.returnSkinWeight=0;
    this.supportWeight=0;
    this.wristFlex=0;
    this.forearmRoll=0;
    this.wristStep=0;
    this.palmTilt=0;
    this.palmClearance=0;
    this.groundClearance=0;
    this.dirty=false;
    this.reset();
  }

  get active() { return this.requested || this.progress>0; }
  get skinSupportWeight() { return Math.max(this.supportWeight,this.returnSkinWeight); }
  get phase() {
    if(!this.active)return 'standing';
    if(!this.requested)return 'rising';
    return this.progress===1?'seated':'sitting';
  }

  toggle() { this.requested=!this.requested; }

  prepareRise(root,terrain) {
    this.toggle();
    this.advance(sitDuration*handSupportProgress,false);
    this.apply(root,terrain);
    this.restore();
    this.advance(handTravelDuration,false);
    this.apply(root,terrain);
  }

  advance(dt, moving) {
    const reach=this.handReturn;
    if(moving)this.requested=false;
    this.poseDelta=dt;
    this.wristStep=dt*12;
    if(this.requested){
      reach.rising=false;
      this.progress=Math.min(1,this.progress+dt/sitDuration);
    }else{
      let bodyDelta=dt;
      if(reach.ready&&reach.progress>0)reach.rising=true;
      if(this.progress>handSupportProgress&&reach.ready&&reach.progress>0){
        // Give the hand time to reach the support before the hips rise.
        // Once they start, the legs follow their original playback rate.
        const armTime=reach.progress*handTravelDuration;
        const bodyTime=(this.progress-handSupportProgress)*riseDuration;
        bodyDelta=Math.max(0,dt-Math.max(0,armTime-bodyTime));
      }
      this.progress=Math.max(0,this.progress-bodyDelta/riseDuration);
    }
    if(!this.progress)this.feetAnchored=false;
    return this.active;
  }

  reset() {
    this.restore();
    this.requested=false;
    this.progress=0;
    this.handReturn.ready=false;
    this.handReturn.progress=0;
    this.handReturn.rising=false;
    this.supportFingers?.reset();
    this.forearmRoll=0;
    this.wristOffset.identity();
    this.feetAnchored=false;
  }

  restore() {
    this.supportWeight=0;
    this.returnSkinWeight=0;
    this.lapClearance.L=this.lapClearance.R=null;
    if(!this.dirty)return;
    this.supportFingers?.reset();
    this.pelvis.position.copy(this.savedPelvis);
    this.supportClavicle?.position.copy(this.savedClavicle);
    for(const {bone,rotation} of this.rotations)bone.quaternion.copy(rotation);
    this.dirty=false;
  }

  apply(root,terrain) {
    if(!this.progress)return;
    const {pelvis, spine, head, supportClavicle, legs, feet, support, forward, side, hip, knee, ankle, direction, pole, armTarget, parentRotation, lean}=this;
    const progress=this.progress;
    const lower=MathUtils.smootherstep(progress,0,.79);
    const crouch=MathUtils.smootherstep(progress,0,.36)*(1-MathUtils.smootherstep(progress,.42,.83));
    const release=groundSupportRelease(progress);
    const brace=supportBrace(progress);
    const ground=(x,z)=>terrain?.at(x,z)??root.position.y;
    const yaw=root.rotation.y;
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));
    side.set(Math.cos(yaw),0,-Math.sin(yaw));
    this.savedPelvis.copy(pelvis.position);
    if(supportClavicle)this.savedClavicle.copy(supportClavicle.position);
    for(const {bone,rotation} of this.rotations)rotation.copy(bone.quaternion);
    if(!this.feetAnchored){
      for(const leg of legs){
        leg.ankle.getWorldPosition(leg.standingFoot);
        leg.ankle.getWorldQuaternion(leg.standingRotation);
      }
      this.feetAnchored=true;
    }
    this.dirty=true;
    support.upper.getWorldPosition(armTarget);
    const supportSide=Math.sign(armTarget.sub(root.position).dot(side))||1;
    // Hinge forward with planted feet, then move the hips back into the seat.
    pelvis.getWorldPosition(hip).addScaledVector(forward,-.085*lower-.12*crouch);
    hip.addScaledVector(side,supportSide*.050*brace);
    hip.y=MathUtils.lerp(hip.y,ground(hip.x,hip.z)+.215-.014*brace,lower);
    pelvis.position.copy(pelvis.parent.worldToLocal(hip));
    spine.parent.getWorldQuaternion(parentRotation).invert();
    direction.copy(forward).multiplyScalar(supportSide).applyQuaternion(parentRotation);
    spine.quaternion.premultiply(lean.setFromAxisAngle(direction,torsoSupportRoll*brace));
    direction.copy(side).applyQuaternion(parentRotation);
    spine.quaternion.premultiply(lean.setFromAxisAngle(direction,forwardBend(progress,lower)));
    head.parent.getWorldQuaternion(parentRotation).invert();
    direction.copy(forward).multiplyScalar(supportSide).applyQuaternion(parentRotation);
    head.quaternion.premultiply(lean.setFromAxisAngle(direction,-headCounterRoll*brace));
    if(supportClavicle){
      // Lower the supporting shoulder locally instead of leaning the whole
      // torso farther sideways to bring the palm within reach.
      supportClavicle.parent.getWorldQuaternion(parentRotation).invert();
      direction.copy(forward).multiplyScalar(supportSide).applyQuaternion(parentRotation);
      supportClavicle.quaternion.premultiply(lean.setFromAxisAngle(direction,.42*brace));
      supportClavicle.getWorldPosition(armTarget);
      armTarget.y-=.025*brace;
      supportClavicle.position.copy(supportClavicle.parent.worldToLocal(armTarget));
    }
    spine.updateWorldMatrix(true,true);

    for(const leg of legs){
      leg.thigh.getWorldPosition(hip);
      const outside=Math.sign((leg.standingFoot.x-root.position.x)*side.x+(leg.standingFoot.z-root.position.z)*side.z);
      // Move the feet separately as the weight transfers toward the hips.
      const footShift=leg===support ? MathUtils.smootherstep(progress,.47,.83)
        : MathUtils.smootherstep(progress,.37,.72);
      ankle.copy(leg.standingFoot).addScaledVector(forward,(leg===support?.46:.52)*footShift)
        .addScaledVector(side,outside*.067*footShift);
      ankle.y=MathUtils.lerp(ankle.y,ground(ankle.x,ankle.z)+feet.scale*.078,lower)
        +.06*Math.sin(Math.PI*footShift)**2;
      direction.copy(ankle).sub(hip);
      const reach=MathUtils.clamp(direction.length(),Math.abs(leg.first-leg.second)+.025,leg.first+leg.second-.018);
      direction.normalize();
      ankle.copy(hip).addScaledVector(direction,reach);
      const along=(leg.first**2-leg.second**2+reach**2)/(2*reach);
      pole.copy(forward);
      pole.y=lower*.95;
      pole.addScaledVector(direction,-pole.dot(direction)).normalize();
      knee.copy(hip).addScaledVector(direction,along)
        .addScaledVector(pole,Math.sqrt(Math.max(0,leg.first**2-along**2)));
      // Contact the solved positions as the pose blends in, then restore the
      // foot's standing orientation so the sole stays beneath the ankle.
      const weight=MathUtils.smoothstep(progress,0,.24);
      feet.pointBone(leg.thigh,leg.shin,knee,weight);
      feet.pointBone(leg.shin,leg.ankle,ankle,weight);
      leg.ankle.parent.getWorldQuaternion(parentRotation);
      leg.ankle.quaternion.slerp(parentRotation.invert().multiply(leg.standingRotation),weight);
    }
    const contact=MathUtils.smoothstep(progress,.42,.74)*release;
    const repose=MathUtils.smootherstep(progress,.83,1);
    const returning=this.handReturn.ready&&(this.requested
      ? progress>handSupportProgress
      : progress>handLiftEnd&&this.handReturn.rising);
    if(repose||returning)this.lap?.update();
    for(const leg of legs){
      const outside=Math.sign((leg.standingFoot.x-root.position.x)*side.x+(leg.standingFoot.z-root.position.z)*side.z)||1;
      if(leg===support&&returning)this.returnHand(outside,ground,lower);
      else this.restArm(leg,outside,lower,repose*(leg===support?1-contact:1));
    }
    if(!returning){
      this.braceHand(root,ground,supportSide,contact);
      this.handReturn.progress=0;
      this.handReturn.ready=contact>=.95;
      if(this.handReturn.ready){
        support.hand.getWorldPosition(this.handReturn.start);
        support.hand.getWorldQuaternion(this.handReturn.startRotation);
        this.handReturn.lastHandRotation.copy(this.handReturn.startRotation);
        support.forearm.getWorldPosition(this.handReturn.startElbow);
        support.forearm.getWorldQuaternion(this.handReturn.startForearmRotation);
        this.handReturn.floorNormal.copy(this.palmNormal);
        this.handReturn.lastForearmRotation.copy(this.handReturn.startForearmRotation);
        support.upper.getWorldPosition(this.handReturn.lastPole);
        this.handReturn.lastPole.subVectors(this.handReturn.startElbow,this.handReturn.lastPole).normalize();
      }
    }
  }

  easeLateralLean(root,bodyProgress,fromSeat) {
    const original=supportBrace(bodyProgress);
    const eased=MathUtils.smootherstep(fromSeat,.04,.38)*(1-MathUtils.smootherstep(fromSeat,.47,.84));
    const torsoCorrection=.28*eased-torsoSupportRoll*original;
    const headCorrection=headCounterRoll*original-.14*eased;
    if(Math.abs(torsoCorrection)<1e-8&&Math.abs(headCorrection)<1e-8)return;

    // Adjust only the rendered side bend. Restore both shoulders in world
    // space so the sampled hands keep their ground and clothing contact.
    const {spine,head,armAnchors,forward,side,armTarget,direction,parentRotation,lean}=this;
    const yaw=root.rotation.y;
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));
    side.set(Math.cos(yaw),0,-Math.sin(yaw));
    this.support.upper.getWorldPosition(armTarget);
    forward.multiplyScalar(Math.sign(armTarget.sub(root.position).dot(side))||1);
    for(const {bone,position,rotation} of armAnchors){
      bone.getWorldPosition(position);
      bone.getWorldQuaternion(rotation);
    }
    const pitch=forwardBend(bodyProgress,MathUtils.smootherstep(bodyProgress,0,.79));
    spine.parent.getWorldQuaternion(parentRotation).invert();
    direction.copy(forward).applyAxisAngle(side,pitch).applyQuaternion(parentRotation);
    spine.quaternion.premultiply(lean.setFromAxisAngle(direction,torsoCorrection));
    head.parent.getWorldQuaternion(parentRotation).invert();
    direction.copy(forward).applyQuaternion(parentRotation);
    head.quaternion.premultiply(lean.setFromAxisAngle(direction,headCorrection));
    for(const {bone,position,rotation} of armAnchors){
      bone.position.copy(bone.parent.worldToLocal(position));
      bone.parent.getWorldQuaternion(parentRotation);
      bone.quaternion.copy(parentRotation.invert().multiply(rotation));
    }
  }

  returnHand(outside,ground,lower) {
    const reach=this.handReturn;
    this.wristOffset.identity();
    this.forearmRoll=0;
    const leaving=!this.requested&&this.progress<=handLiftStart;
    if(!leaving)reach.progress=MathUtils.clamp(reach.progress+(this.requested?1:-1)*this.poseDelta/handTravelDuration,0,1);
    const {support,parentRotation,handRotation}=this;
    const {upper,forearm,hand,surface}=support;
    // Resolve the established lap pose as the destination, then lift the
    // hand clear of the trousers before bringing it inward.
    this.startUpper.copy(upper.quaternion);
    this.startForearm.copy(forearm.quaternion);
    this.startHand.copy(hand.quaternion);
    this.restArm(support,outside,leaving?lower:1,leaving?0:1);
    if(!leaving&&!this.lap)this.pointLapHand(support,1);
    if(reach.progress>=1&&reach.lastForearmRotation.angleTo(forearm.getWorldQuaternion(handRotation))<.025)return;
    hand.getWorldPosition(reach.end);
    hand.getWorldQuaternion(reach.rotation);
    forearm.getWorldPosition(reach.endElbow);
    forearm.getWorldQuaternion(reach.forearmRotation);
    const t=leaving?1-MathUtils.smoothstep(this.progress,handLiftEnd,handLiftStart):MathUtils.smoothstep(reach.progress,0,1);
    const travel=MathUtils.smoothstep(t,leaving?.14:.32,.88);
    const liftProgress=MathUtils.smoothstep(t,0,leaving?.90:.71);
    this.returnSkinWeight=1-MathUtils.smoothstep(t,0,.44);
    this.supportFingers?.openForSupport(this.returnSkinWeight);
    reach.target.copy(reach.start).lerp(reach.end,travel);
    reach.target.y=MathUtils.lerp(reach.start.y,reach.end.y,liftProgress)+(leaving?.035:.075)*Math.sin(Math.PI*t);
    if(!this.requested){
      // The shoulder is higher on the way up. Plant slightly closer so
      // the arm can reach without pulling the hips down or stretching.
      reach.target.addScaledVector(this.side,-outside*.035*(1-travel));
      reach.target.addScaledVector(this.forward,.012*(1-travel));
      const supportX=reach.start.x-this.side.x*outside*.035+this.forward.x*.012;
      const supportZ=reach.start.z-this.side.z*outside*.035+this.forward.z*.012;
      reach.target.y+=(ground(supportX,supportZ)-ground(reach.start.x,reach.start.z))*(1-liftProgress);
    }
    reach.elbow.copy(reach.startElbow).lerp(reach.endElbow,t);
    handRotation.copy(reach.startRotation).slerp(reach.rotation,t);
    // The idle arm can change direction as the shoulder straightens. Limit
    // the visible rotation on release rather than inheriting that change.
    if(leaving)reach.rotation.copy(reach.lastHandRotation).rotateTowards(handRotation,this.poseDelta*6);
    else reach.rotation.copy(handRotation);
    handRotation.copy(reach.startForearmRotation).slerp(reach.forearmRotation,t);
    reach.forearmRotation.copy(handRotation);

    upper.quaternion.copy(this.startUpper);
    forearm.quaternion.copy(this.startForearm);
    hand.quaternion.copy(this.startHand);
    this.solveArm(support,reach.target,outside,1,false,reach);
    this.orientReturningHand(reach);
    this.supportFingers?.updateMatrices();
    const floor=this.measureClearance(hand,surface,ground,this.supportFingers);
    const cloth=this.lap?this.measureClearance(hand,surface,this.lap.heightAt,this.supportFingers):Infinity;
    const lift=Math.max(0,contactMargin-floor,contactMargin-cloth);
    if(lift>0){
      reach.target.y+=lift;
      this.solveArm(support,reach.target,outside,1,false,reach);
      this.orientReturningHand(reach);
      this.supportFingers?.updateMatrices();
    }
    reach.lastPole.copy(reach.appliedPole);
    reach.lastForearmRotation.copy(reach.appliedForearmRotation);
    reach.lastHandRotation.copy(reach.rotation);
    const clearance=this.lap?this.measureClearance(hand,surface,this.lap.heightAt,this.supportFingers):Infinity;
    this.lapClearance.R=Number.isFinite(clearance)?clearance:null;
    if(!this.requested&&!leaving&&t<.01){
      this.supportWeight=1;
      this.wristTarget.copy(reach.target);
      this.groundClearance=this.measureClearance(hand,surface,ground,this.supportFingers);
      const {x,y,z}=this.surfacePoint.copy(palmPad).applyMatrix4(hand.matrixWorld);
      this.palmClearance=y-ground(x,z);
      hand.getWorldQuaternion(this.handRotation);
      this.palmTilt=this.surfacePoint.copy(palmAxis).applyQuaternion(this.handRotation).angleTo(this.palmDown.copy(reach.floorNormal).negate());
      this.fingerContact=this.supportFingers?.diagnostics(ground)??null;
    }
  }

  orientReturningHand(reach) {
    const {forearm,forearmAxis,hand}=this.support;
    const {handRotation,parentRotation,direction,palmDown,palmRotation}=this;
    forearm.getWorldQuaternion(handRotation);
    direction.copy(forearmAxis).applyQuaternion(handRotation);
    palmDown.copy(forearmAxis).applyQuaternion(reach.forearmRotation);
    palmRotation.setFromUnitVectors(palmDown,direction).multiply(reach.forearmRotation);
    palmDown.copy(forearmAxis).applyQuaternion(reach.lastForearmRotation);
    reach.appliedForearmRotation.setFromUnitVectors(palmDown,direction)
      .multiply(reach.lastForearmRotation).rotateTowards(palmRotation,this.poseDelta*8);
    forearm.parent.getWorldQuaternion(parentRotation);
    forearm.quaternion.copy(parentRotation.invert().multiply(reach.appliedForearmRotation));
    hand.parent.getWorldQuaternion(parentRotation);
    hand.quaternion.copy(parentRotation.invert().multiply(reach.rotation));
  }

  restArm(leg,outside,weight,repose) {
    const {upper,forearm,hand,surface}=leg;
    const {forward,side,armTarget,ankle,solvedTarget,startUpper,startForearm,startHand,lap}=this;
    leg.shin.getWorldPosition(armTarget).addScaledVector(side,outside*MathUtils.lerp(.17,.055,repose))
      .addScaledVector(forward,MathUtils.lerp(-.06,-.15,repose));
    armTarget.y+=MathUtils.lerp(.10,.07,repose);
    hand.getWorldPosition(ankle);
    armTarget.lerp(ankle,1-weight);
    if(!lap||!repose){
      this.solveArm(leg,armTarget,outside,weight);
      return;
    }
    startUpper.copy(upper.quaternion);
    startForearm.copy(forearm.quaternion);
    startHand.copy(hand.quaternion);
    solvedTarget.copy(armTarget);
    let clearance=Infinity;
    for(let pass=0;pass<5;pass++){
      upper.quaternion.copy(startUpper);
      forearm.quaternion.copy(startForearm);
      hand.quaternion.copy(startHand);
      this.solveArm(leg,solvedTarget,outside,weight);
      this.pointLapHand(leg,repose);
      clearance=this.measureClearance(hand,surface,lap.heightAt);
      if(!Number.isFinite(clearance)||Math.abs(clearance-.005)<.002)break;
      solvedTarget.y+=MathUtils.clamp(.005-clearance,-.04*repose,.07);
    }
    this.lapClearance[leg===this.support?'R':'L']=Number.isFinite(clearance)?clearance:null;
  }

  pointLapHand({hand,palmSign},weight) {
    const {forward,palmForward,palmNormal,palmSide,lapPose,lapBasis,parentRotation}=this;
    // The palm faces inward in bind pose. Turn that surface down and point
    // the fingers along the knee before adjusting the wrist height.
    palmNormal.set(0,-palmSign,0);
    palmForward.copy(forward);
    palmSide.crossVectors(palmNormal,palmForward).normalize();
    const localBasis=lapBasis.makeBasis(palmNormal,palmForward,palmSide);
    lapPose.setFromRotationMatrix(localBasis).multiply(this.palmRotation.setFromAxisAngle(palmAxis,restFingerAngle));
    hand.parent.getWorldQuaternion(parentRotation);
    hand.quaternion.slerp(parentRotation.invert().multiply(lapPose),weight);
  }

  braceHand(root,ground,outside,weight) {
    const {support,forward,side,wrist,wristTarget,
      palmSide,palmForward,palmNormal,startUpper,startForearm,startHand,solvedTarget}=this;
    const {upper,forearm,hand}=support;
    if(!weight){
      this.forearmRoll=0;
      this.wristOffset.identity();
      return;
    }

    // Keep the contact point relative to the fixed gameplay root as the body lowers.
    wristTarget.copy(root.position).addScaledVector(side,outside*.41).addScaledVector(forward,-.13);
    const surface=ground(wristTarget.x,wristTarget.z);
    wristTarget.y=surface+.025;
    hand.getWorldPosition(wrist);
    // Reach around the knee before setting the hand down. Blend the IK
    // targets once, so shoulder and elbow stay in sync through this arc.
    solvedTarget.copy(wrist).lerp(wristTarget,weight).addScaledVector(side,outside*.14*weight*(1-weight));

    // Build the palm's contact plane from the actual terrain. These two
    // directions sample the slope. Neither sets the yaw of the fingers.
    palmForward.copy(side).multiplyScalar(outside).addScaledVector(forward,.38).normalize();
    palmSide.set(-palmForward.z,0,palmForward.x);
    for(const tangent of [palmForward,palmSide]){
      const {x,z}=wristTarget;
      tangent.y=(ground(x+tangent.x*.08,z+tangent.z*.08)-ground(x-tangent.x*.08,z-tangent.z*.08))/.16;
    }
    palmForward.normalize();
    palmNormal.crossVectors(palmSide,palmForward).normalize();
    startUpper.copy(upper.quaternion);
    startForearm.copy(forearm.quaternion);
    startHand.copy(hand.quaternion);
    let lowerY=solvedTarget.y;
    let upperY=Math.max(lowerY+.16,surface+.20);
    this.supportFingers?.openForSupport(weight);
    for(let pass=0;pass<8;pass++){
      upper.quaternion.copy(startUpper);
      forearm.quaternion.copy(startForearm);
      hand.quaternion.copy(startHand);
      this.solveArm(support,solvedTarget,outside,weight,true);
      this.plantPalm(support,weight);
      const {x,y,z}=this.surfacePoint.copy(palmPad).applyMatrix4(hand.matrixWorld);
      this.palmClearance=y-ground(x,z);
      this.supportFingers?.updateMatrices();
      this.groundClearance=this.measureClearance(hand,support.surface,ground,this.supportFingers);
      if(this.groundClearance>=contactMargin){
        if(pass===0||this.groundClearance<contactMargin+.001)break;
        upperY=solvedTarget.y;
      }else{
        lowerY=solvedTarget.y;
      }
      solvedTarget.y=pass===6?upperY:(lowerY+upperY)*.5;
    }
    this.fingerContact=this.supportFingers?.diagnostics(ground)??null;
    this.wristOffset.copy(this.appliedOffset);
    this.supportWeight=weight;
  }

  solveArm({upper,forearm,hand,armAxis,elbowAxis},target,outside,weight,bracing=false,returning=null) {
    if(!weight)return;
    const {feet,forward,side,hip,knee,direction,pole,wrist,elbowHint,armHinge,desiredHinge,upperDirection,handRotation,twist}=this;
    upper.getWorldPosition(hip);
    forearm.getWorldPosition(knee);
    hand.getWorldPosition(wrist);
    const first=hip.distanceTo(knee),second=knee.distanceTo(wrist);
    direction.copy(target).sub(hip);
    const reach=MathUtils.clamp(direction.length(),Math.abs(first-second)+.005,first+second-.005);
    direction.normalize();
    wrist.copy(hip).addScaledVector(direction,reach);
    const along=(first**2-second**2+reach**2)/(2*reach);
    elbowHint.copy(knee).sub(hip).normalize();
    if(returning){
      pole.copy(returning.elbow).sub(hip);
    }else if(bracing){
      // Keep one bend plane during the reach. Interpolating opposing elbow
      // hints can collapse the plane, then send the elbow to the other side.
      pole.copy(side).multiplyScalar(-outside).addScaledVector(forward,.18);
    }else{
      pole.copy(forward).multiplyScalar(-.72).addScaledVector(side,outside*.12);
      pole.y=-.68;
      pole.normalize().lerp(elbowHint,1-weight);
    }
    pole.projectOnPlane(direction).normalize();
    if(returning){
      elbowHint.copy(returning.lastPole).projectOnPlane(direction).normalize();
      if(elbowHint.lengthSq()>.5){
        const angle=Math.atan2(desiredHinge.crossVectors(elbowHint,pole).dot(direction),elbowHint.dot(pole));
        const step=this.poseDelta*9;
        pole.copy(elbowHint).applyAxisAngle(direction,MathUtils.clamp(angle,-step,step));
      }
      returning.appliedPole.copy(pole);
    }
    knee.copy(hip).addScaledVector(direction,along)
      .addScaledVector(pole,Math.sqrt(Math.max(0,first**2-along**2)));
    const blend=bracing?MathUtils.smoothstep(weight,0,.60):1;
    feet.pointBone(upper,forearm,knee,blend);
    // Align the sleeve's bend with the plane of motion. Rolling the upper
    // arm along its own axis preserves the joint positions and lets the elbow
    // carry part of the rotation that would otherwise crease the forearm.
    desiredHinge.crossVectors(pole,direction).normalize();
    upperDirection.copy(knee).sub(hip).normalize();
    armHinge.copy(elbowAxis).applyQuaternion(upper.getWorldQuaternion(handRotation));
    const roll=armHinge.cross(desiredHinge).dot(upperDirection)*.45*weight*blend;
    upper.quaternion.multiply(twist.setFromAxisAngle(armAxis,roll));
    feet.pointBone(forearm,hand,wrist,blend);
  }

  measureClearance(hand,surface,heightAt,fingers=null) {
    hand.updateWorldMatrix(true,false);
    let clearance=Infinity;
    for(const point of surface){
      const sample=fingers?fingers.transform(point,this.surfacePoint):this.surfacePoint.copy(point).applyMatrix4(hand.matrixWorld);
      const {x,y,z}=sample;
      clearance=Math.min(clearance,y-heightAt(x,z));
    }
    return clearance;
  }

  plantPalm({forearm,forearmAxis,hand},weight) {
    const {palmNormal,rotationError,palmDown,handRotation,parentRotation,palmRotation}=this;
    this.forearmRoll=supportPronation*weight;
    forearm.quaternion.multiply(palmRotation.setFromAxisAngle(forearmAxis,this.forearmRoll));

    // Tip the palm toward the surface using the shortest swing. Its yaw
    // comes from the reach and the forearm, not from a fixed world target.
    hand.getWorldQuaternion(handRotation);
    palmDown.copy(palmNormal).negate();
    parentRotation.copy(handRotation).invert();
    rotationError.setFromUnitVectors(
      this.surfacePoint.copy(palmAxis).applyQuaternion(handRotation),palmDown,
    ).premultiply(parentRotation).multiply(handRotation);
    const angle=palmRotation.identity().angleTo(rotationError);
    const flex=Math.min(angle,wristFlexLimit)*weight;
    palmRotation.identity().slerp(rotationError,angle>0?flex/angle:0);
    this.appliedOffset.copy(this.wristOffset).rotateTowards(palmRotation,this.wristStep);
    this.wristFlex=this.appliedOffset.angleTo(rotationError.identity());
    hand.quaternion.multiply(this.appliedOffset);
    hand.getWorldQuaternion(handRotation);
    this.palmTilt=this.surfacePoint.copy(palmAxis).applyQuaternion(handRotation).angleTo(palmDown);
  }

  supportDiagnostics() {
    if(!this.supportWeight)return null;
    const actual=this.support.hand.getWorldPosition(this.wrist);
    return {weight:this.supportWeight,anchorXZ:[this.wristTarget.x,this.wristTarget.z],wrist:actual.toArray(),
      horizontalErrorMeters:Math.hypot(actual.x-this.wristTarget.x,actual.z-this.wristTarget.z),
      groundClearanceMeters:this.groundClearance,palmClearanceMeters:this.palmClearance,
      palmTiltDegrees:MathUtils.radToDeg(this.palmTilt),flexDegrees:MathUtils.radToDeg(this.wristFlex),
      forearmRollDegrees:MathUtils.radToDeg(this.forearmRoll),fingers:this.fingerContact};
  }
}
