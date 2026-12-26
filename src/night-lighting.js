// Spec 0153: what the night shares across the city's parts without a single real-time light. `night.amount` (0 by day, 1 at night) is
// one uniform read by the windows (src/facade-shader.js) and the street lights (src/toronto-street-art.js); `lampHalos` draws the glow
// around the lamp heads as one additive Points object per sector. Real lights are far too heavy for an iPhone (PRs 154 and 155).
import * as THREE from 'three';

export const night={amount:{value:0}};

const vertexShader=`uniform float uNight,uPx;attribute float aSize;varying float vFade;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  float px=aSize*projectionMatrix[1][1]*uPx*.5/max(-mv.z,1.);
  // Far lamps shrink to a point of light, and none further than 600 m is drawn.
  vFade=uNight*smoothstep(600.,380.,-mv.z);
  gl_PointSize=clamp(px,2.,96.);
  gl_Position=projectionMatrix*mv;
}`;
const fragmentShader=`varying float vFade;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float core=smoothstep(.22,0.,d),halo=pow(clamp(1.-d,0.,1.),2.2);
  vec3 colour=vec3(1.,.82,.5)*(halo*.55+core*.9);
  gl_FragColor=vec4(colour*vFade,1.);
}`;
let shared=null;
function material(){
  if(!shared){
    shared=new THREE.ShaderMaterial({uniforms:{uNight:night.amount,uPx:{value:800}},vertexShader,fragmentShader,
      blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,toneMapped:false});
  }
  return shared;
}
// `positions`: [x,y,z,...] of the lamp heads; returns a Points object (or null when there are none). Share the material; dispose the geometry.
export function lampHalos(positions,{size=1.6,name='toronto:lamp-halos'}={}){
  if(!positions.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('aSize',new THREE.Float32BufferAttribute(new Array(positions.length/3).fill(size),1));
  geometry.computeBoundingSphere();
  const points=new THREE.Points(geometry,material());points.name=name;points.frustumCulled=true;
  points.onBeforeRender=renderer=>{const v=renderer.getDrawingBufferSize(new THREE.Vector2());material().uniforms.uPx.value=v.y;};
  return points;
}
