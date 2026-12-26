// Spec 0170: what the snow theme (src/snow-theme.js) looks like. Two cheap parts, no light and no extra pass:
//  1. Snow cover: every lit material (ground, roofs, tree tops, car roofs) takes a white tint where its surface faces up, scaled by one
//     shared uniform. Dark pixels (asphalt) keep more of their colour, so the streets read as slush and the lawns and roofs as snow.
//     It is patched into the materials' own shaders (a prototype hook), so streamed sectors and every region get it without any
//     change to their builders, and it costs one smoothstep per fragment. At 0 the pixels are exactly the ones they always were.
//  2. Snowfall: one Points object (a shader animates the flakes, the CPU only moves its centre) around the camera.
import * as THREE from 'three';
import {night} from './night-lighting.js';

export const snowCover={value:0};

const lit=material=>Boolean(material.isMeshLambertMaterial||material.isMeshStandardMaterial||material.isMeshPhongMaterial);
// Far trees are two crossed pictures drawn unlit (src/toronto-tree-models.js): they mark themselves, and the cover whitens their crown.
const impostor=material=>Boolean(material.isMeshBasicMaterial&&material.userData?.snowImpostor);
const eligible=material=>Boolean((lit(material)&&!material.transparent||impostor(material))&&!material.userData?.noSnow);
const MARK='uniform float uSnowCover;';
const ANCHOR='#include <normal_fragment_maps>',IMPOSTOR_ANCHOR='#include <map_fragment>';
const COVER=`
	{
		vec3 snowUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
		float snowFacing=smoothstep(.55,.9,dot(normal,snowUp));
		float snowLum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
		diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.97),uSnowCover*snowFacing*mix(.5,.94,smoothstep(.1,.4,snowLum)));
	}
`;
// Leaf cards (alpha-tested foliage) have normals that point sideways, so the crown is frosted by how much it faces the sky instead.
const LEAVES=`
	{
		vec3 snowUp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
		float snowFacing=smoothstep(.4,.85,dot(normal,snowUp)*.5+.5);
		diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.97),uSnowCover*snowFacing*.86);
	}
`;
const CROWN=`
	diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.93,.99),uSnowCover*(.2+.6*smoothstep(.4,.85,vMapUv.y))*step(.5,diffuseColor.a));
`;
// Idempotent: other code re-wraps a material's compile hook (src/streetcar-tunnel.js cutOpening reads `material.onBeforeCompile`, which
// already carries the cover, and sets it back), so the hook can run twice on one shader. Declaring the uniform twice breaks the program.
export function addSnowCover(shader,{leaves=false,basic=false}={}){
  if(shader.fragmentShader.includes(MARK))return true;
  const anchor=basic?IMPOSTOR_ANCHOR:ANCHOR;
  if(!shader.fragmentShader.includes(anchor))return false;
  shader.uniforms.uSnowCover=snowCover;
  shader.fragmentShader=MARK+'\n'+shader.fragmentShader.replace(anchor,anchor+(basic?CROWN:leaves?LEAVES:COVER));
  return true;
}
// Hooks the materials' compile step once: their own onBeforeCompile (and cache key) run first, then the cover is added.
let installed=false;
export function installSnowCover(){
  if(installed)return;installed=true;
  const proto=THREE.Material.prototype,compile=proto.onBeforeCompile,key=proto.customProgramCacheKey;
  const own=(material,store,original)=>Object.hasOwn(material,store)?material[store]:original;
  const keep=(material,store,fn)=>Object.defineProperty(material,store,{value:fn,writable:true,configurable:true,enumerable:false});
  const kind=material=>impostor(material)?'|snow-crown':material.alphaTest>0?'|snow-leaves':'|snow-cover';
  Object.defineProperty(proto,'onBeforeCompile',{configurable:true,
    set(fn){keep(this,'_snowCompile',fn);},
    get(){
      const inner=own(this,'_snowCompile',compile);
      if(!eligible(this))return inner;
      const options={leaves:this.alphaTest>0,basic:impostor(this)};
      const wrapped=function(shader,renderer){inner.call(this,shader,renderer);addSnowCover(shader,options);};
      wrapped.toString=()=>inner.toString()+kind(this);
      return wrapped;
    }});
  Object.defineProperty(proto,'customProgramCacheKey',{configurable:true,
    set(fn){keep(this,'_snowKey',fn);},
    get(){
      const inner=own(this,'_snowKey',key);
      if(!eligible(this))return inner;
      return function(){const k=inner.call(this);return k.includes('|snow-')?k:k+kind(this);};
    }});
}
installSnowCover();

// The characters (skinned meshes) are not covered: snow would sit on her shoulders like paint.
export function exemptFromSnow(root){
  root.traverse(object=>{
    if(!object.isSkinnedMesh)return;
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(material&&!material.userData.noSnow){material.userData.noSnow=true;material.needsUpdate=true;}
    }
  });
}

const SPAN=46,HEIGHT=26; // the box of flakes that follows the camera (metres)
const vertexShader=`uniform float uTime,uAmount,uPx;uniform vec3 uCenter;attribute vec4 aSeed;varying float vAlpha;
void main(){
  float speed=1.+aSeed.z*1.1;
  float y=mod(aSeed.w*HEIGHT-uTime*speed,HEIGHT);
  vec2 sway=vec2(sin(uTime*.7+aSeed.x*40.),cos(uTime*.55+aSeed.y*30.))*(.5+aSeed.z)+vec2(.35,.1)*uTime*.4;
  vec2 xz=uCenter.xz+mod(aSeed.xy*SPAN+sway-uCenter.xz+SPAN*.5,SPAN)-SPAN*.5;
  vec4 mv=viewMatrix*vec4(xz.x,uCenter.y-5.+y,xz.y,1.);
  float ring=length(xz-uCenter.xz)/(SPAN*.5);
  vAlpha=uAmount*(1.-smoothstep(.62,1.,ring))*smoothstep(0.,3.,y)*smoothstep(HEIGHT,HEIGHT-5.,y);
  gl_PointSize=clamp((.11+aSeed.z*.1)*projectionMatrix[1][1]*uPx*.5/max(-mv.z,.5),1.5,9.);
  gl_Position=projectionMatrix*mv;
}`.replace(/SPAN/g,SPAN.toFixed(1)).replace(/HEIGHT/g,HEIGHT.toFixed(1));
const fragmentShader=`uniform float uLight;varying float vAlpha;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float a=smoothstep(1.,.35,d)*vAlpha;
  if(a<.01)discard;
  gl_FragColor=vec4(vec3(.96,.98,1.)*uLight,a*.85);
}`;
export function createSnowfall({count=3600}={}){
  const seeds=new Float32Array(count*4);
  let s=7;const rand=()=>(s=(s*16807)%2147483647)/2147483647; // fixed seed: the same sky on every device
  for(let i=0;i<seeds.length;i++)seeds[i]=rand();
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3)); // unused: the shader places the flakes
  geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,4));
  const uniforms={uTime:{value:0},uAmount:{value:0},uPx:{value:800},uLight:{value:1},uCenter:{value:new THREE.Vector3()}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,fog:false,toneMapped:false});
  const points=new THREE.Points(geometry,material);
  points.name='snow:flakes';points.frustumCulled=false;points.renderOrder=20;
  points.onBeforeRender=renderer=>{uniforms.uPx.value=renderer.getDrawingBufferSize(new THREE.Vector2()).y;};
  return {
    points,resources:[geometry,material],
    // Once a frame. `outdoors` false (the home) removes both the flakes and the cover.
    update({scene,camera,time,amount,outdoors}){
      const on=Boolean(outdoors&&scene&&amount>.005);
      snowCover.value=on?amount:0;
      if(!on){points.removeFromParent();return;}
      if(points.parent!==scene)scene.add(points);
      uniforms.uTime.value=time;uniforms.uAmount.value=amount;
      uniforms.uLight.value=1-.45*night.amount.value; // pale blue-grey at night, white by day
      uniforms.uCenter.value.copy(camera.position);
    },
  };
}
