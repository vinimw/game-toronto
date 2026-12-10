import {Bone, BufferGeometry, MathUtils, Matrix4, Skeleton, Vector3} from 'three';

const basePivot=new Vector3(.005,.046,.033);
const tipPivot=new Vector3(.006,.067,.034);
const thumbPivot=new Vector3(.002,.028,.005);
const fingerPad=new Vector3(.029,.063,.054);
const fingerTip=new Vector3(.006,.089,.034);
const thumbTip=new Vector3(.007,.058,-.018);
const fingerHinge=new Vector3(0,.32,-.95).normalize();
const thumbHinge=new Vector3(0,-.60,-.80).normalize();
const geometryCache=new WeakMap();

// Bind-space masks for the approved hand. The four fingers share a bend
// chain because their base is woven into a single continuous mesh.
export function supportFingerWeights({y,z},weights) {
  const main=MathUtils.smoothstep(z,.006,.020);
  const base=main*MathUtils.smoothstep(y,.042,.056);
  const tip=MathUtils.smoothstep(y,.065,.078);
  weights[0]=base*(1-tip);
  weights[1]=base*tip;
  weights[2]=(1-main)*MathUtils.smoothstep(y,.030,.050);
  return weights;
}

function addFingerGeometry(mesh,handIndex,handInverse,jointStart) {
  const source=mesh.geometry;
  if(geometryCache.has(source))return geometryCache.get(source);
  const {position,skinIndex,skinWeight}=source.attributes;
  const indices=skinIndex.clone(),weights=skinWeight.clone();
  const point=new Vector3();
  const toHand=new Matrix4().multiplyMatrices(handInverse,mesh.bindMatrix);
  const transfer=[0,0,0];
  const available=[];
  for(let vertex=0;vertex<position.count;vertex++){
    let handLane=-1;
    available.length=0;
    for(let lane=0;lane<4;lane++){
      const weight=skinWeight.getComponent(vertex,lane);
      if(weight===0)available.push(lane);
      else if(skinIndex.getComponent(vertex,lane)===handIndex&&weight>.55)handLane=lane;
    }
    if(handLane<0||!available.length)continue;
    point.fromBufferAttribute(position,vertex).applyMatrix4(toHand);
    supportFingerWeights(point,transfer);
    const originalWeight=skinWeight.getComponent(vertex,handLane);
    let remaining=originalWeight;
    for(let joint=0;joint<3;joint++){
      const weight=transfer[joint]*originalWeight;
      if(weight<.001||!available.length)continue;
      const lane=available.pop();
      indices.setComponent(vertex,lane,jointStart+joint);
      weights.setComponent(vertex,lane,weight);
      remaining-=weight;
    }
    weights.setComponent(vertex,handLane,Math.max(0,remaining));
  }
  const geometry=new BufferGeometry();
  geometry.name=source.name;
  geometry.setIndex(source.index);
  for(const [name,attribute] of Object.entries(source.attributes))geometry.setAttribute(name,attribute);
  geometry.setAttribute('skinIndex',indices);
  geometry.setAttribute('skinWeight',weights);
  geometry.morphAttributes=source.morphAttributes;
  geometry.morphTargetsRelative=source.morphTargetsRelative;
  for(const {start,count,materialIndex} of source.groups)geometry.addGroup(start,count,materialIndex);
  geometry.setDrawRange(source.drawRange.start,source.drawRange.count);
  geometry.boundingBox=source.boundingBox?.clone()??null;
  geometry.boundingSphere=source.boundingSphere?.clone()??null;
  geometry.userData=source.userData;
  geometryCache.set(source,geometry);
  return geometry;
}

export function createSupportFingers(mesh,hand) {
  if(mesh?.geometry.attributes.position.count!==125240)return null;
  const {skeleton}=mesh;
  const handIndex=skeleton.bones.indexOf(hand);
  if(handIndex<0)return null;
  const handInverse=skeleton.boneInverses[handIndex];
  const joints=['SupportFingersBase.R','SupportFingersTip.R','SupportThumb.R'].map(name=>{
    const bone=new Bone();
    bone.name=name;
    return bone;
  });
  const [base,tip,thumb]=joints;
  base.position.copy(basePivot);
  tip.position.copy(tipPivot).sub(basePivot);
  thumb.position.copy(thumbPivot);
  hand.add(base,thumb);
  base.add(tip);
  const jointInverses=[basePivot,tipPivot,thumbPivot].map(({x,y,z})=>
    new Matrix4().makeTranslation(-x,-y,-z).multiply(handInverse));
  mesh.geometry=addFingerGeometry(mesh,handIndex,handInverse,skeleton.bones.length);
  mesh.bind(new Skeleton([...skeleton.bones,...joints],[...skeleton.boneInverses,...jointInverses]),mesh.bindMatrix.clone());

  const skinMatrices=joints.map(()=>new Matrix4());
  const pivots=[basePivot,tipPivot,thumbPivot];
  const blend=[0,0,0];
  const sample=new Vector3();
  const offset=new Vector3();
  const world=new Vector3();
  const turns={base:0,tip:0,thumb:0};
  function transform(point,target) {
    supportFingerWeights(point,blend);
    target.copy(point).applyMatrix4(hand.matrixWorld).multiplyScalar(1-blend[0]-blend[1]-blend[2]);
    for(let i=0;i<3;i++){
      if(blend[i])target.addScaledVector(sample.copy(point).applyMatrix4(skinMatrices[i]),blend[i]);
    }
    return target;
  }
  function updateMatrices(){
    hand.updateWorldMatrix(true,true);
    for(let i=0;i<joints.length;i++){
      const {x,y,z}=pivots[i];
      skinMatrices[i].makeTranslation(-x,-y,-z).premultiply(joints[i].matrixWorld);
    }
  }
  return {
    reset(){
      for(const bone of joints)bone.quaternion.identity();
    },
    openForSupport(weight){
      // Use one small opening pose for the whole contact. IK corrects
      // the palm height while the fingers keep their relative shape.
      turns.base=-.055*weight;
      turns.tip=-.08*weight;
      turns.thumb=.065*weight;
      base.quaternion.setFromAxisAngle(fingerHinge,turns.base);
      tip.quaternion.setFromAxisAngle(fingerHinge,turns.tip);
      thumb.quaternion.setFromAxisAngle(thumbHinge,turns.thumb);
    },
    updateMatrices,
    transform,
    diagnostics(ground){
      transform(fingerTip,world);
      const fingerTipClearanceMeters=world.y-ground(world.x,world.z);
      transform(fingerPad,world);
      const fingerPadClearanceMeters=world.y-ground(world.x,world.z);
      transform(thumbTip,offset);
      return {baseDegrees:MathUtils.radToDeg(turns.base),tipDegrees:MathUtils.radToDeg(turns.tip),
        thumbDegrees:MathUtils.radToDeg(turns.thumb),fingerPadClearanceMeters,fingerTipClearanceMeters,
        thumbPadClearanceMeters:offset.y-ground(offset.x,offset.z)};
    },
  };
}
