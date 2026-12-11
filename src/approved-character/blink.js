import {BufferAttribute, MathUtils, Matrix4, Vector3} from 'three';

const {lerp,smoothstep}=MathUtils;
const close=.075,hold=.027,open=.125;
export const blinkDuration=close+hold+open;
const regularBlinkMin=3.4,regularBlinkMax=5;
const eyes=[
  {sign:-1,inner:.028,outer:.076,top:[.068,.082,.088,.088,.080],bottom:[.066,.063,.063,.068,.078]},
  {sign:1,inner:.013,outer:.062,top:[.068,.081,.088,.086,.079],bottom:[.066,.063,.063,.067,.077]},
];

function sample(values,t){
  const index=Math.min(3,Math.floor(t*4));
  return lerp(values[index],values[index+1],t*4-index);
}

// Map both eye edges to one lash line and carry the neighbouring skin with
// them. A thin band of the original aperture remains to avoid flipped faces.
export function eyelidDisplacement({x,y,z}){
  const {sign,inner,outer,top,bottom}=x<0?eyes[0]:eyes[1];
  const across=x*sign;
  if(across<inner-.006||across>outer+.007||z<.055)return 0;
  const horizontal=smoothstep(across,inner-.006,inner+.003)*(1-smoothstep(across,outer-.003,outer+.007));
  const depth=smoothstep(z,.055,.078);
  const t=MathUtils.clamp((across-inner)/(outer-inner),0,1);
  const lo=sample(bottom,t),hi=sample(top,t);
  if(y<=lo-.012||y>=hi+.019)return 0;
  const gap=hi-lo,lid=lo+gap*.14;
  const lower=lid-gap*.014,upper=lid+gap*.014;
  let delta;
  if(y<lo)delta=(lower-lo)*smoothstep(y,lo-.012,lo);
  else if(y>hi)delta=(upper-hi)*(1-smoothstep(y,hi,hi+.019));
  else delta=lerp(lower,upper,(y-lo)/gap)-y;
  return delta*horizontal*depth;
}

export function prepareBlinkMorph(geometry,source,headIndex,headInverse,bindMatrix){
  const {position,skinIndex,skinWeight}=source.attributes;
  const offsets=new Float32Array(position.count*3);
  const local=new Matrix4().multiplyMatrices(headInverse,bindMatrix);
  const modelUp=new Vector3(0,1,0).transformDirection(local.clone().invert());
  const point=new Vector3();
  for(let i=0;i<position.count;i++){
    let headWeight=0;
    for(let lane=0;lane<4;lane++){
      if(skinIndex.getComponent(i,lane)===headIndex)headWeight+=skinWeight.getComponent(i,lane);
    }
    if(headWeight<.55)continue;
    point.fromBufferAttribute(position,i).applyMatrix4(local);
    const delta=eyelidDisplacement(point);
    if(delta){
      offsets[i*3]=modelUp.x*delta;
      offsets[i*3+1]=modelUp.y*delta;
      offsets[i*3+2]=modelUp.z*delta;
    }
  }
  const attribute=new BufferAttribute(offsets,3);
  attribute.name='Blink';
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes={...geometry.morphAttributes,position:[...(geometry.morphAttributes.position??[]),attribute]};
}

export function blinkAmount(time){
  if(time<close)return smoothstep(time,0,close);
  if(time<close+hold)return 1;
  return 1-smoothstep(time,close+hold,blinkDuration);
}

export class Blink {
  constructor(random=Math.random){
    this.random=random;
    this.reset();
  }

  reset(){
    this.time=null;
    this.wait=this.nextInterval();
    this.second=false;
    this.override=null;
  }

  trigger(){
    this.override=null;
    this.time=0;
    this.second=false;
  }

  nextInterval(){
    return lerp(regularBlinkMin,regularBlinkMax,this.random());
  }

  step(dt){
    if(this.override!==null)return this.override;
    if(this.time===null){
      this.wait-=dt;
      if(this.wait>0)return 0;
      this.time=-this.wait;
    }else this.time+=dt;
    if(this.time<blinkDuration)return blinkAmount(this.time);
    const elapsed=this.time;
    this.time=null;
    if(!this.second&&this.random()<.09){
      this.wait=.13;
      this.second=true;
    }else{
      this.wait=this.nextInterval()-elapsed;
      this.second=false;
    }
    return 0;
  }
}
