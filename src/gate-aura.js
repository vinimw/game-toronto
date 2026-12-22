import * as THREE from 'three';

// Bluish, translucent entrance aura in the High Park gate's main arch (docs/specs/0016).
// A veil between the two tall pillars with soft drifting light, plus a faint glow on the
// ground. It brightens while the player touches it, when "Entrar no High Park" is offered.
// No collision: the aura is walked into, not against.
const vertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const veilFragment=`
uniform float time;uniform float touch;varying vec2 vUv;
void main(){
  float side=smoothstep(0.0,0.12,vUv.x)*smoothstep(0.0,0.12,1.0-vUv.x);
  float top=1.0-smoothstep(0.72,1.0,vUv.y);
  float streaks=0.55+0.45*sin(vUv.x*38.0+time*1.3+sin(vUv.y*5.0+time*.7)*2.2);
  float rise=0.5+0.5*sin(vUv.y*14.0-time*2.1+vUv.x*6.0);
  float base=0.5+0.5*(1.0-vUv.y);
  float alpha=side*top*base*(0.26+0.16*streaks*rise)*(1.0+touch*0.7);
  vec3 color=mix(vec3(0.3,0.58,1.0),vec3(0.66,0.86,1.0),rise*0.5+touch*0.3);
  gl_FragColor=vec4(color,alpha);
}`;
// Spec 0115: a swirling veil for doorways: a dark, deep centre, light arms turning around it and a bright rim.
const swirlFragment=`
uniform float time;uniform float touch;varying vec2 vUv;
void main(){
  vec2 p=vUv*2.0-1.0;p.x*=0.78;
  float r=length(p),a=atan(p.y,p.x);
  float arms=0.5+0.5*sin(a*3.0+r*7.0-time*1.6+sin(r*5.0-time*.8)*1.4);
  float arms2=0.5+0.5*sin(a*5.0-r*9.0+time*1.1);
  float edge=smoothstep(0.78,1.0,max(abs(vUv.x*2.0-1.0),abs(vUv.y*2.0-1.0)));
  float depth=smoothstep(0.0,0.9,r);
  float alpha=(0.16+0.30*depth*arms+0.12*arms2*depth+0.30*edge)*(1.0+touch*0.6);
  vec3 color=mix(vec3(0.10,0.32,0.62),vec3(0.72,0.9,1.0),arms*depth*0.8+edge*0.7+touch*0.2);
  gl_FragColor=vec4(color,alpha);
}`;
const groundFragment=`
uniform float time;uniform float touch;varying vec2 vUv;
void main(){
  vec2 p=vUv*2.0-1.0;float r=length(p);
  float ring=smoothstep(1.0,0.75,r)*(0.35+0.25*sin(r*12.0-time*2.0));
  float alpha=(smoothstep(1.0,0.0,r)*0.22+ring*0.18)*(1.0+touch);
  gl_FragColor=vec4(0.5,0.75,1.0,alpha);
}`;

export function buildGateAura(aura,{style='veil'}={}){
  const uniforms={time:{value:0},touch:{value:0}};
  const material=fragmentShader=>new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,
    transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const root=new THREE.Group();root.name='toronto:gate-aura';
  root.position.set(aura.center[0],0,aura.center[1]);root.rotation.y=aura.yaw;
  const width=aura.halfAlong*2;
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(width,aura.height).translate(0,aura.height/2+.02,0),material(style==='swirl'?swirlFragment:veilFragment));
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(width+1,aura.halfAcross*2+1.6).rotateX(-Math.PI/2).translate(0,.04,0),material(groundFragment));
  for(const mesh of [veil,ground]){mesh.renderOrder=5;mesh.frustumCulled=true;}
  // Two thin veils a little apart give the aura some depth when seen at an angle.
  const back=veil.clone();back.position.z=-.35;back.scale.set(.96,.94,1);
  if(style==='swirl')root.add(veil,ground);else root.add(veil,back,ground);
  const start=performance.now();
  veil.onBeforeRender=()=>{uniforms.time.value=(performance.now()-start)/1000;};
  let touching=false;
  return {root,uniforms,
    setTouching(value){touching=value;},
    tick(dt){uniforms.touch.value+=((touching?1:0)-uniforms.touch.value)*Math.min(1,dt*6);},
    dispose(){root.removeFromParent();veil.geometry.dispose();ground.geometry.dispose();veil.material.dispose();ground.material.dispose();},
  };
}
