// Spec 0196: the lit lenses of every signal head of the map, one merged mesh per street sector and no work per frame.
// Each lens carries, as vertex attributes, the timing of its crossing and which group and colour it is; the vertex shader reads the shared game clock
// (`signalTime` of src/traffic-signals.js) and moves a lens that is not lit out of the picture. So a sector of a hundred heads is one draw call, and the
// light the driver sees is by construction the one the cars read (`lightAt`).
import * as THREE from 'three';
import {Batch} from './toronto-batch.js';
import {signalTime} from './traffic-signals.js';

export const LENS={red:0,amber:1,green:2,walk:3,hand:4};
export const LENS_COLOUR={red:0xff3b2a,amber:0xffb01f,green:0x39e07c,walk:0xf2f2e6,hand:0xff7a1a};

// A Batch whose pieces also carry (aT0, aT1): [period, offset, green of group 0, green of group 1] and [amber, all-red, group, kind].
export class LensBatch extends Batch{
  constructor(){super();this.timing0=[];this.timing1=[];}
  addLens(geometry,matrix,kind,crossing,group){
    const before=this.position.length/3;
    this.add(geometry,matrix,LENS_COLOUR[kind]);
    const t=crossing.timing,count=this.position.length/3-before;
    for(let i=0;i<count;i++){this.timing0.push(t.period,t.offset,t.gA,t.gB);this.timing1.push(t.amber,t.clear,group,LENS[kind]);}
  }
  geometry(){
    const g=super.geometry();
    g.setAttribute('aT0',new THREE.Float32BufferAttribute(this.timing0,4));
    g.setAttribute('aT1',new THREE.Float32BufferAttribute(this.timing1,4));
    return g;
  }
}

let shared=null;
// One material for all the sectors. Basic (unlit) so a lit lens is as bright by day as by night, with the scene's fog.
export function lensMaterial(){
  if(shared)return shared;
  shared=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  shared.onBeforeCompile=shader=>{
    shader.uniforms.uSignalTime=signalTime;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
attribute vec4 aT0;attribute vec4 aT1;uniform float uSignalTime;varying float vOn;`)
      .replace('#include <project_vertex>',`#include <project_vertex>
{
  float t=mod(uSignalTime+aT0.y,aT0.x);
  float half_=aT0.z+aT1.x+aT1.y;
  float st=0.;
  if(aT1.z<.5){st=t<aT0.z?2.:(t<aT0.z+aT1.x?1.:0.);}
  else{float u=t-half_;st=u<0.?0.:(u<aT0.w?2.:(u<aT0.w+aT1.x?1.:0.));}
  float k=aT1.w,on=0.;
  if(k<2.5)on=step(abs(st-k),.5);
  else if(k<3.5)on=step(1.5,st);
  else on=st>1.5?0.:(st>.5?step(.5,fract(uSignalTime*1.5)):1.);
  vOn=on;
  if(on<.5)gl_Position=vec4(0.,0.,2.,1.);
}`);
  };
  shared.customProgramCacheKey=()=>'toronto-signal-lenses';
  return shared;
}
