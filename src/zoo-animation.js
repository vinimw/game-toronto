import * as THREE from 'three';
import {seeded} from './geo.js';
import {BONE,BONE_PARENT} from './zoo-animals.js';

// Light, readable life for the zoo animals: they stand and breathe, look
// around, graze or peck, and now and then wander a few metres inside their own
// paddock. Everything is rigid bone motion on the rig from zoo-animals.js, so an
// animal costs one draw call and a handful of matrix updates. Behaviour is
// illustrative, not an ethological model.
export const animalTraits={
  bison:{speed:.55,turn:1.1,swing:.3,weights:{idle:.35,graze:.45,walk:.2}},
  reindeer:{speed:.9,turn:1.8,swing:.45,weights:{idle:.3,graze:.4,walk:.3}},
  llama:{speed:.8,turn:1.6,swing:.4,weights:{idle:.35,graze:.35,walk:.3}},
  yak:{speed:.5,turn:1,swing:.3,weights:{idle:.35,graze:.45,walk:.2}},
  mouflon:{speed:.9,turn:2,swing:.5,weights:{idle:.3,graze:.4,walk:.3}},
  barbary:{speed:.9,turn:2,swing:.5,weights:{idle:.3,graze:.4,walk:.3}},
  capybara:{speed:.45,turn:1.6,swing:.45,weights:{idle:.55,graze:.2,walk:.25}},
  emu:{speed:1.1,turn:2.2,swing:.55,weights:{idle:.4,graze:.2,walk:.4}},
  peafowl:{speed:.55,turn:3,swing:.6,peck:true,weights:{idle:.25,graze:.45,walk:.3}},
};

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
const approach=(value,target,rate,dt)=>value+(target-value)*(1-Math.exp(-rate*dt));

// A skinned mesh over the animal's merged geometry, with the nine-bone rig.
export function createAnimalModel(geometry,rig,material){
  const bones=Array.from({length:BONE_PARENT.length},()=>new THREE.Bone());
  bones.forEach((bone,i)=>{
    const parent=BONE_PARENT[i],pivot=rig.pivots[i];
    if(parent<0)bone.position.set(...pivot);
    else{
      const origin=rig.pivots[parent];
      bone.position.set(pivot[0]-origin[0],pivot[1]-origin[1],pivot[2]-origin[2]);
      bones[parent].add(bone);
    }
  });
  const mesh=new THREE.SkinnedMesh(geometry,material);
  mesh.add(bones[0]);
  const root=new THREE.Group();root.add(mesh);root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow=true;mesh.receiveShadow=true;
  return {root,mesh,bones,rest:bones.map(bone=>bone.position.clone())};
}

export class ZooAnimal{
  // `stand(x,z)` says whether the animal may be at a point; `others` are its paddock mates.
  constructor({kind,variant=0,position,yaw,scale=1,graze=false,model,rig,stand,terrain,seed=1,shade=null}){
    Object.assign(this,{kind,variant,model,rig,stand,terrain,shade});
    this.traits=animalTraits[kind];
    this.random=seeded(Math.round(seed)%2147483000+17);
    this.x=position[0];this.z=position[1];this.yaw=yaw;this.scale=scale;
    this.speed=0;this.phase=this.random()*6.28;this.clock=this.random()*100;
    this.state=graze?'graze':'idle';this.timer=1+this.random()*5;
    this.grazeAmount=graze?1:0;this.grazeTarget=graze?1:0;
    this.look=0;this.lookTarget=0;this.lookTimer=this.random()*3;
    this.target=null;this.blocked=0;
    this.fan=0;this.fanTarget=0;this.fanTimer=6+this.random()*25;
    this.male=kind==='peafowl'&&variant===0;
    this.others=[];
    this.apply(0);
  }

  // The paddock mates are checked so two animals do not walk through each other.
  crowded(x,z,radius){
    return this.others.some(other=>other!==this&&Math.hypot(other.x-x,other.z-z)<radius);
  }

  choose(){
    const {idle,graze,walk}=this.traits.weights,roll=this.random()*(idle+graze+walk);
    if(roll<walk&&this.pickTarget()){this.state='walk';return;}
    if(roll<walk+graze){this.state='graze';this.timer=this.traits.peck?1.5+this.random()*2.5:4+this.random()*7;return;}
    this.state='idle';this.timer=2+this.random()*5;
  }

  pickTarget(){
    for(let attempt=0;attempt<14;attempt++){
      const angle=this.random()*Math.PI*2,distance=2+this.random()*(this.traits.peck?2.5:7);
      const x=this.x+Math.cos(angle)*distance,z=this.z+Math.sin(angle)*distance;
      if(!this.stand(x,z)||this.crowded(x,z,1.8))continue;
      let clear=true;
      for(let d=.6;d<distance;d+=.6)if(!this.stand(this.x+Math.cos(angle)*d,this.z+Math.sin(angle)*d)){clear=false;break;}
      if(clear){this.target=[x,z];this.blocked=0;return true;}
    }
    return false;
  }

  step(dt){
    this.timer-=dt;
    if(this.state==='walk'){
      const dx=this.target[0]-this.x,dz=this.target[1]-this.z,distance=Math.hypot(dx,dz);
      const wanted=Math.atan2(-dz,dx),difference=wrap(wanted-this.yaw);
      this.yaw=wrap(this.yaw+THREE.MathUtils.clamp(difference,-this.traits.turn*dt,this.traits.turn*dt));
      const ahead=[this.x+Math.cos(this.yaw)*.9,this.z-Math.sin(this.yaw)*.9];
      const blocked=this.crowded(ahead[0],ahead[1],.9);
      const aligned=Math.abs(difference)<.6?1:Math.abs(difference)<1.4?.35:0;
      this.speed=approach(this.speed,blocked?0:this.traits.speed*aligned,2.5,dt);
      const nx=this.x+Math.cos(this.yaw)*this.speed*dt,nz=this.z-Math.sin(this.yaw)*this.speed*dt;
      if(this.stand(nx,nz)){this.x=nx;this.z=nz;}else{this.state='idle';this.timer=1+this.random()*2;this.target=null;}
      this.blocked=blocked?this.blocked+dt:0;
      if(distance<.35||this.blocked>2.5){this.state='idle';this.timer=1.5+this.random()*4;this.target=null;}
    }else{
      this.speed=approach(this.speed,0,4,dt);
      if(this.timer<=0)this.choose();
    }
    this.grazeTarget=this.state==='graze'?1:0;
    // Peafowl and similar birds peck in quick dips instead of a long graze.
    const dip=this.traits.peck&&this.state==='graze'?.55+.45*Math.sin(this.clock*6.5):this.grazeTarget;
    this.grazeAmount=approach(this.grazeAmount,dip,this.traits.peck?9:2.6,dt);
    this.lookTimer-=dt;
    if(this.lookTimer<=0){
      this.lookTimer=1.5+this.random()*3.5;
      this.lookTarget=this.state==='walk'?0:(this.random()-.5)*1.5;
    }
    this.look=approach(this.look,this.lookTarget,1.6,dt);
    if(this.male){
      this.fanTimer-=dt;
      if(this.fanTimer<=0){
        this.fanTarget=this.fanTarget?0:1;
        this.fanTimer=this.fanTarget?5+this.random()*5:18+this.random()*25;
      }
      if(this.state==='walk')this.fanTarget=0;
      this.fan=approach(this.fan,this.fanTarget,1.7,dt);
    }
  }

  // Bone pose for the current state.
  apply(dt){
    const {bones,rest,root}=this.model,traits=this.traits,moving=Math.min(1,this.speed/traits.speed);
    this.phase+=dt*this.speed/(this.rig.legLength*1.5+.25)*Math.PI*2;
    const swing=traits.swing*moving;
    const legs=this.kind==='emu'||this.kind==='peafowl'?[[BONE.legFL,0],[BONE.legFR,Math.PI]]
      :[[BONE.legFL,0],[BONE.legBR,0],[BONE.legFR,Math.PI],[BONE.legBL,Math.PI]];
    for(const [bone,offset] of legs){
      const lift=Math.max(0,Math.sin(this.phase+offset+Math.PI/2));
      bones[bone].rotation.z=Math.sin(this.phase+offset)*swing;
      bones[bone].position.y=rest[bone].y+lift*.02*moving;
    }
    const breath=Math.sin(this.clock*1.7)*.006;
    bones[BONE.body].position.y=rest[BONE.body].y+breath+Math.abs(Math.cos(this.phase))*.018*moving;
    bones[BONE.body].rotation.z=Math.sin(this.phase*2)*.012*moving;
    const g=this.grazeAmount,{neck,head}=this.rig.graze;
    const chew=this.state==='graze'&&!this.traits.peck?Math.sin(this.clock*5)*.05*g:0;
    bones[BONE.neck].rotation.z=neck*g+Math.sin(this.phase*2)*.05*moving;
    bones[BONE.neck].rotation.y=this.look*(1-g*.6);
    bones[BONE.head].rotation.z=(head-neck)*g+chew+Math.cos(this.phase*2)*.04*moving;
    bones[BONE.head].rotation.y=this.look*.4;
    bones[BONE.tail].rotation.y=Math.sin(this.clock*2.2+this.variant)*.22*(.35+.65*moving);
    bones[BONE.tail].rotation.z=Math.sin(this.clock*1.3)*.05;
    if(this.male){
      // Folded: the train trails behind and thins out; open: the full fan.
      bones[BONE.extra].rotation.z=(1-this.fan)*1.25;
      bones[BONE.extra].scale.set(1,1,.3+.7*this.fan);
    }
    const y=this.terrain.at(this.x,this.z);
    root.position.set(this.x,y,this.z);root.rotation.y=this.yaw;root.scale.setScalar(this.scale);
    if(this.shade){
      const {attribute,offset,radius}=this.shade,array=attribute.array,r=radius*this.scale,top=y+.03;
      for(const [i,[sx,sz]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){
        const k=(offset+i)*3;array[k]=this.x+sx*r;array[k+1]=top;array[k+2]=this.z+sz*r;
      }
      attribute.needsUpdate=true;
    }
  }

  update(dt){
    this.clock+=dt;this.step(dt);this.apply(dt);
  }
}

// Drives every animal of the zoo. Animals farther than `range` metres from the
// camera keep their last pose and cost nothing.
export function createZooLife({range=85}={}){
  const animals=[];let last=null;
  return {
    animals,
    add(animal){animals.push(animal);return animal;},
    update(now,camera){
      const dt=last===null?0:Math.min(.1,now-last);last=now;
      if(!dt)return;
      for(const animal of animals){
        if(camera&&Math.hypot(animal.x-camera.position.x,animal.z-camera.position.z)>range)continue;
        animal.update(dt);
      }
    },
  };
}
