// Spec 0122: the sky of the city, by day. One dome around the camera: a blue that pales toward the horizon, the glow of the scene's own
// sun, and a painted field of cumulus (tools/build_city_sky.py) that drifts very slowly. One draw call and one texture read per pixel.
// Riverdale's sunset (src/sunset.js) has its own dome, drawn over this one.
import * as THREE from 'three';
import {assetUrl} from './asset-url.js';

export const CLOUD_ASSET='assets/sky/city-clouds.webp';
// Display colours: the dome is not tone mapped. The scene's fog takes `horizon` (three.js mixes it in after tone mapping), so far streets melt into the sky.
export const CITY_SKY={
  horizon:0xdde6ea,low:0xb4d6ee,middle:0x6facdf,zenith:0x3c7ec4,
  glow:0xfff0cf,lit:0xfffaf0,shade:0x97a9c6,
  drift:360/(75*60), // degrees of bearing per second: once around in 75 minutes
};
// The curve of the picture's rows: t 0 at the horizon, 1 at the zenith (elevation_of in tools/build_city_sky.py).
export const elevationAt=t=>90*(.35*t+.65*t*t);

export function cityDomeGeometry(columns=64,rows=28){
  const position=[],uv=[],index=[];
  // The first row hangs under the horizon and keeps the horizon's colour.
  for(let j=-1;j<=rows;j++)for(let i=0;i<=columns;i++){
    const t=Math.max(0,j/rows),e=(j<0?-35:elevationAt(t))*Math.PI/180,b=i/columns*Math.PI*2;
    position.push(Math.sin(b)*Math.cos(e),Math.sin(e),-Math.cos(b)*Math.cos(e));uv.push(i/columns,t);
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<columns;i++){
    const a=j*(columns+1)+i,b=a+columns+1;index.push(a,b,a+1,a+1,b,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);
  return g;
}

const vertexShader=`varying vec2 vUv;varying vec3 vDir;
void main(){vUv=uv;vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const fragmentShader=`uniform sampler2D clouds;uniform float ready,turn,night;uniform vec3 sun,moon,horizon,low,middle,zenith,glow,lit,shade;
varying vec2 vUv;varying vec3 vDir;
void main(){
  vec3 dir=normalize(vDir);
  float up=max(dir.y,0.),toSun=max(dot(dir,sun),0.);
  vec3 sky=mix(horizon,low,smoothstep(0.,.13,up));
  sky=mix(sky,middle,smoothstep(.05,.42,up));
  sky=mix(sky,zenith,smoothstep(.3,1.,up));
  // Screened over the blue, so it brightens and never greys it.
  float halo=pow(toSun,7.)*.22+pow(toSun,60.)*.45+pow(toSun,900.)*.6;
  sky=1.-(1.-sky)*(1.-min(halo,1.)*glow);
  sky=mix(sky,vec3(1.,.99,.95),smoothstep(.99955,.99985,toSun));
  if(night>.01){
    // Stars: a hashed grid on the sphere, a few of them bright, gone toward the horizon. The moon is a disc and a faint halo.
    vec2 grid=vec2(atan(dir.x,-dir.z)*70.,asin(clamp(dir.y,-1.,1.))*140.),cell=floor(grid);
    float h=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453),h2=fract(sin(dot(cell,vec2(39.3468,11.135)))*24634.6345);
    float dotStar=smoothstep(.2,.0,length(fract(grid)-.5+(vec2(h2,h)-.5)*.5))*step(.972,h);
    sky+=vec3(.85,.9,1.)*dotStar*(.45+.55*h2)*night*smoothstep(.02,.3,up);
    float toMoon=dot(dir,moon);
    sky+=vec3(.55,.62,.85)*pow(max(toMoon,0.),160.)*.35*night;
    sky=mix(sky,vec3(.96,.97,1.),smoothstep(.99965,.99985,toMoon)*night);
  }
  vec2 cloud=texture2D(clouds,vec2(vUv.x-turn,vUv.y)).rg;
  // Thin edges light up in front of the sun.
  float light=clamp(cloud.g*1.12+pow(toSun,12.)*.45*(1.-cloud.r*.6),0.,1.);
  vec3 body=mix(shade,lit,light);
  // Far clouds sink into the haze.
  float haze=smoothstep(.015,.2,up);
  body=mix(mix(horizon,body,.55),body,haze);
  sky=mix(sky,body,cloud.r*ready*smoothstep(.012,.075,up));
  // A grain below one step of colour, against banding on the long gradient.
  sky+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(sky,1.);
}`;
// The colours are mixed as shown on screen, like the picture; nothing converts them again.
const shown=hex=>new THREE.Color().setHex(hex,THREE.LinearSRGBColorSpace);

// `sun`: unit vector toward the scene's sun.
export function createCitySky(scene,sun,{load=(url,done)=>new THREE.TextureLoader().load(url,done),now=()=>performance.now()}={}){
  const uniforms={clouds:{value:null},ready:{value:0},turn:{value:0},night:{value:0},sun:{value:sun.clone().normalize()},moon:{value:new THREE.Vector3(0,-1,0)}};
  for(const name of ['horizon','low','middle','zenith','glow','lit','shade'])uniforms[name]={value:shown(CITY_SKY[name])};
  const map=load(assetUrl(CLOUD_ASSET),()=>{uniforms.ready.value=1;}); // a plain blue sky until the clouds arrive, and if they never do
  map.wrapS=THREE.RepeatWrapping;map.anisotropy=2;uniforms.clouds.value=map;
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:THREE.DoubleSide,fog:false,toneMapped:false,depthWrite:false,depthTest:false});
  const dome=new THREE.Mesh(cityDomeGeometry(),material);dome.name='toronto:city-sky';
  dome.renderOrder=-1001;dome.frustumCulled=false;dome.scale.setScalar(1000);
  dome.onBeforeRender=(_renderer,_scene,camera)=>{
    uniforms.turn.value=now()/1000*CITY_SKY.drift/360%1;
    dome.position.setFromMatrixPosition(camera.matrixWorld);dome.updateMatrixWorld();dome.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,dome.matrixWorld);
  };
  scene.add(dome);
  return {dome,uniforms,dispose(){map.dispose();material.dispose();dome.geometry.dispose();dome.removeFromParent();}};
}
