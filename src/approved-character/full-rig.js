import {Bone, Euler, MathUtils, Matrix4, PropertyBinding, Skeleton, Vector3} from 'three';
import {withSkinAttributes} from './skin-geometry.js';
import {faceLayout, handLayout} from './rig-layout.js';
import {prepareBlinkMorph} from './blink.js';

const geometryCache=new WeakMap();
const axes=new Euler();
const point=new Vector3();

function addBone(state,name,parent,pivot){
  const bone=new Bone();
  bone.name=PropertyBinding.sanitizeNodeName(name);
  bone.position.fromArray(pivot).sub(parent.anchor);
  parent.bone.add(bone);
  const inverse=new Matrix4().makeTranslation(...pivot.map(value=>-value)).multiply(parent.sourceInverse);
  const joint={name,bone,anchor:new Vector3().fromArray(pivot),sourceInverse:parent.sourceInverse,index:state.bones.length};
  state.bones.push(bone);
  state.inverses.push(inverse);
  state.controls.set(name,joint);
  return joint;
}

function makeHands(state,parent,side){
  return Object.entries(handLayout[side]).map(([name,anchors])=>{
    let previous=parent;
    const joints=anchors.slice(0,-1).map((anchor,index)=>{
      previous=addBone(state,`${name}${index+1}.${side}`,previous,anchor);
      previous.rotationLimit=1.55;
      const direction=new Vector3().fromArray(anchors[index+1]).sub(previous.anchor).normalize();
      const palm=new Vector3(side==='R'?1:-1,0,0);
      if(name==='Thumb'){
        palm.fromArray(handLayout[side].Index[1]).sub(previous.anchor).normalize();
      }
      previous.flexAxis=direction.cross(palm).normalize();
      return previous.index;
    });
    const points=anchors.map(anchor=>new Vector3().fromArray(anchor));
    let length=0;
    const segments=points.slice(1).map((end,i)=>{
      const start=points[i],direction=end.clone().sub(start),span=direction.length();
      const segment={start,direction:direction.divideScalar(span),span,begin:length};
      length+=span;
      return segment;
    });
    return {joints,segments,length};
  });
}

function handInfluences(point,digits){
  if(point.y<.008)return [];
  let distance=Infinity,selected,along;
  for(const digit of digits){
    for(const segment of digit.segments){
      const {start,direction,span,begin}=segment;
      const dx=point.x-start.x,dy=point.y-start.y,dz=point.z-start.z;
      const projection=dx*direction.x+dy*direction.y+dz*direction.z;
      const t=MathUtils.clamp(projection,0,span);
      const d=(dx-direction.x*t)**2+(dy-direction.y*t)**2+(dz-direction.z*t)**2;
      if(d<distance){
        distance=d;selected=digit;
        along=begin+(begin===0&&projection<0?projection:t);
      }
    }
  }
  const influence=MathUtils.smoothstep(along,-.007,.006)*(1-MathUtils.smoothstep(Math.sqrt(distance),.012,.025));
  const [,middle,tip]=selected.segments;
  const mid=MathUtils.smoothstep(along,middle.begin-.008,middle.begin+.006);
  const end=MathUtils.smoothstep(along,tip.begin-.006,tip.begin+.008);
  return [[selected.joints[0],influence*(1-mid)],[selected.joints[1],influence*(mid-end)],[selected.joints[2],influence*end]];
}

function facialInfluences(point,face){
  if(point.z<=.025||point.y<-.036||point.y>.139)return [];
  const result=[];
  let jaw=0;
  for(const {joint,centre,radius,weight} of face){
    const d=Math.hypot((point.x-centre[0])/radius[0],(point.y-centre[1])/radius[1],(point.z-centre[2])/radius[2]);
    const contribution=weight*(1-MathUtils.smoothstep(d,0,1));
    if(joint.name==='Jaw')jaw=contribution;
    else if(contribution>.001)result.push([joint.index,contribution]);
  }
  const details=result.reduce((sum,[,weight])=>sum+weight,0);
  if(jaw>.001)result.push([face[0].joint.index,jaw*Math.max(0,1-details)]);
  return result;
}

function skinVariant(source,mesh,partitions){
  const {position,skinIndex,skinWeight}=source.attributes;
  const indices=skinIndex.clone(),weights=skinWeight.clone();
  const toRegion=new Map(partitions.map(({index,sourceInverse,influences})=>
    [index,{matrix:new Matrix4().multiplyMatrices(sourceInverse,mesh.bindMatrix),influences}]));
  const empty=[];
  for(let vertex=0;vertex<position.count;vertex++){
    let anchor,anchorLane;
    empty.length=0;
    for(let lane=0;lane<4;lane++){
      const weight=skinWeight.getComponent(vertex,lane);
      if(weight<=.000001)empty.push(lane);
      else if(weight>.54){
        anchor=toRegion.get(skinIndex.getComponent(vertex,lane));
        anchorLane=lane;
      }
    }
    if(!anchor||!empty.length)continue;
    point.fromBufferAttribute(position,vertex).applyMatrix4(anchor.matrix);
    const transfers=anchor.influences(point).filter(([,weight])=>weight>.001).sort((a,b)=>b[1]-a[1]).slice(0,empty.length);
    const original=skinWeight.getComponent(vertex,anchorLane);
    const total=transfers.reduce((sum,[,weight])=>sum+weight,0);
    const factor=original/Math.max(1,total);
    let kept=original;
    for(const [index,share] of transfers){
      const lane=empty.pop(),weight=share*factor;
      indices.setComponent(vertex,lane,index);
      weights.setComponent(vertex,lane,weight);
      kept-=weight;
    }
    weights.setComponent(vertex,anchorLane,Math.max(0,kept));
  }
  return withSkinAttributes(source,indices,weights);
}

function attachMeshRig(mesh,original,state,partitions,head){
  const supported=mesh.geometry;
  const cached=geometryCache.get(supported);
  const skins=cached??{
    full:skinVariant(original,mesh,partitions),
    support:skinVariant(supported,mesh,partitions.filter(({name})=>name!=='Hand.R')),
  };
  if(!cached){
    prepareBlinkMorph(skins.full,original,head.index,head.sourceInverse,mesh.bindMatrix);
    skins.support.morphTargetsRelative=skins.full.morphTargetsRelative;
    skins.support.morphAttributes=skins.full.morphAttributes;
    geometryCache.set(supported,skins);
  }
  mesh.bind(new Skeleton(state.bones,state.inverses),mesh.bindMatrix.clone());
  mesh.geometry=skins.full;
  mesh.updateMorphTargets();
  return seated=>{mesh.geometry=seated?skins.support:skins.full;};
}

export function createFullCharacterRig(mesh,originalGeometry,bones){
  const {skeleton}=mesh;
  const state={bones:[...skeleton.bones],inverses:[...skeleton.boneInverses],controls:new Map()};
  const anchor=name=>{
    const bone=bones.get(name),index=state.bones.indexOf(bone);
    if(index<0)throw new Error('The character rig is missing '+name);
    return {name,bone,index,anchor:new Vector3(),sourceInverse:state.inverses[index]};
  };
  const head=anchor('Head');
  const face=faceLayout.map(({name,parent,pivot,patch,radius,weight})=>({
    joint:addBone(state,name,parent?state.controls.get(parent):head,pivot),
    centre:patch??pivot,radius,weight,
  }));
  const partitions=[{...head,influences:point=>facialInfluences(point,face)}];
  for(const side of ['L','R']){
    const hand=anchor('Hand.'+side),digits=makeHands(state,hand,side);
    partitions.push({...hand,influences:point=>handInfluences(point,digits)});
  }
  const useSupport=attachMeshRig(mesh,originalGeometry,state,partitions,head);
  const blinkIndex=mesh.morphTargetDictionary.Blink;
  let support=false;
  const posed=new Set();
  const reset=()=>{
    for(const joint of posed){
      joint.bone.position.copy(joint.rest);
      joint.bone.quaternion.identity();
    }
    posed.clear();
  };
  for(const joint of state.controls.values())joint.rest=joint.bone.position.clone();
  return {
    joints:state.bones.map(bone=>bone.name),
    controls:Object.fromEntries([...state.controls].map(([name,joint])=>[name,joint.bone.name])),
    setBlink(amount){mesh.morphTargetInfluences[blinkIndex]=amount;},
    get blink(){return mesh.morphTargetInfluences[blinkIndex];},
    setSupport(active){
      if(active!==support){support=active;useSupport(active);}
    },
    reset,
    setPose(pose={}){
      reset();
      for(const [name,value] of Object.entries(pose)){
        const joint=state.controls.get(name);
        if(!joint||!value)continue;
        const {rotation,offset,curl}=value;
        if(Array.isArray(rotation)&&rotation.length===3&&rotation.every(Number.isFinite)){
          const limit=joint.rotationLimit??1.3;
          axes.set(...rotation.map(angle=>MathUtils.clamp(angle,-limit,limit)));
          joint.bone.quaternion.setFromEuler(axes);
        }
        if(joint.flexAxis&&Number.isFinite(curl)){
          joint.bone.quaternion.setFromAxisAngle(joint.flexAxis,MathUtils.clamp(curl,0,joint.rotationLimit));
        }
        if(Array.isArray(offset)&&offset.length===3&&offset.every(Number.isFinite)){
          const limit=name==='Jaw'?.018:.012;
          joint.bone.position.set(...offset.map(delta=>MathUtils.clamp(delta,-limit,limit))).add(joint.rest);
        }
        posed.add(joint);
      }
    },
  };
}
