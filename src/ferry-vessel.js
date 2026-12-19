// Spec 0074 (V8): the passenger ferry. One double-ended boat in the spirit of the City of Toronto's
// island ferries (a white two-deck vessel with a dark hull, a mid-ship wheelhouse and a funnel), made
// here from boxes and one lofted hull: original geometry, no external asset. About 32 m by 9.2 m.
//
// Three meshes share two materials: the hull and superstructure (vertex colours), the glass. Level of
// detail: full boat, a simplified boat, then a silhouette. The wake is a small pool of points.
import * as THREE from 'three';

import {VESSEL as GEOM,C,mesher,hull,superstructure,deckAt,steelTexture,deckTexture,glassTexture} from './ferry-vessel-art.js';

// Where she stands: the bow deck, on the planks (the deck rises toward the ends).
export const VESSEL={...GEOM,riderLocal:[0,deckAt(11.6)+.04,11.6]};

// Soft white points trailing the boat.
function wakeSystem(){
  const N=170,pos=new Float32Array(N*3),age=new Float32Array(N).fill(1),size=new Float32Array(N);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('age',new THREE.BufferAttribute(age,1));g.setAttribute('size',new THREE.BufferAttribute(size,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:380}},
    vertexShader:'attribute float age;attribute float size;varying float vAge;uniform float scale;void main(){vAge=age;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'varying float vAge;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d))*(1.-vAge)*.55;if(a<.01)discard;gl_FragColor=vec4(.92,.97,1.,a);}'});
  const points=new THREE.Points(g,material);points.frustumCulled=false;points.name='toronto:ferry-wake';
  let head=0,carry=0;
  return {points,
    update(dt,x,z,yaw,speed,y){
      // Move and age the existing points; a few new ones at the stern while she moves.
      for(let i=0;i<N;i++){if(age[i]<1){age[i]=Math.min(1,age[i]+dt/4);size[i]=Math.min(11,size[i]+dt*2.4);}}
      // One puff every 1.6 m sailed, so the trail is continuous at any speed (at most 8 a frame).
      carry+=Math.min(8,dt*speed/1.6);
      while(carry>=1){
        carry-=1;head=(head+1)%N;const side=(head%2?1:-1),fx=Math.sin(yaw),fz=Math.cos(yaw); // forward is (-sin,-cos); stern is behind
        pos[head*3]=x+fx*VESSEL.length*.46*Math.sign(1)+Math.cos(yaw)*side*(1.5+Math.random()*1.5);pos[head*3+1]=y+.12;pos[head*3+2]=z+fz*VESSEL.length*.46+(-Math.sin(yaw))*side*(1.5+Math.random()*1.5);
        age[head]=0;size[head]=3;
      }
      g.attributes.position.needsUpdate=g.attributes.age.needsUpdate=g.attributes.size.needsUpdate=true;
    },
    dispose(){g.dispose();material.dispose();points.removeFromParent();},
  };
}

export function createFerryVessel({quality='balanced',level=null}={}){
  void level;
  const detailed=quality!=='low';
  const solid=mesher(3),deck=mesher(1.8),glass=mesher(4);
  hull(solid,deck,glass,{detail:detailed});superstructure(solid,glass,deck,{detail:detailed});
  const lod1=mesher(3),lod1deck=mesher(1.8),lod1glass=mesher(4);hull(lod1,lod1deck,lod1glass,{detail:false});
  const y0=VESSEL.deckY;
  lod1.box(0,y0,0,7.4,2.5,19,C.white);lod1.box(0,y0+2.7,0,5.8,2.2,11,C.white);lod1.box(0,y0+5,0,4.6,2.3,4.8,C.white);for(const z of [-3.9,3.9])lod1.box(0,y0+4.9,z,2.6,2.6,1.9,C.funnel);
  const far=mesher(3);far.box(0,-1,0,VESSEL.beam,3.2,VESSEL.length,C.hull);far.box(0,2.2,0,6,5,16,C.white);
  const textures=[steelTexture(),deckTexture(),glassTexture()].filter(Boolean);
  const [steel=null,planks=null,glassMap=null]=textures.length===3?textures:[];
  const materials={body:new THREE.MeshStandardMaterial({vertexColors:true,map:steel,roughness:.55,metalness:.12,side:THREE.DoubleSide}),
    deck:new THREE.MeshStandardMaterial({vertexColors:true,map:planks,roughness:.8,metalness:0,side:THREE.DoubleSide}),
    glass:new THREE.MeshStandardMaterial({vertexColors:true,map:glassMap,roughness:.1,metalness:.35,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide})};
  const geometries=[solid.geometry(),glass.geometry(),deck.geometry(),lod1.geometry(),lod1deck.geometry(),far.geometry()];
  const detail=new THREE.Group(),mid=new THREE.Group(),silhouette=new THREE.Group();
  const bodyMesh=new THREE.Mesh(geometries[0],materials.body),glassMesh=new THREE.Mesh(geometries[1],materials.glass),deckMesh=new THREE.Mesh(geometries[2],materials.deck);
  bodyMesh.castShadow=true;bodyMesh.receiveShadow=true;deckMesh.receiveShadow=true;glassMesh.renderOrder=2;
  detail.add(bodyMesh,deckMesh,glassMesh);
  mid.add(new THREE.Mesh(geometries[3],materials.body),new THREE.Mesh(geometries[4],materials.deck));
  silhouette.add(new THREE.Mesh(geometries[5],materials.body));
  const lod=new THREE.LOD();lod.addLevel(detail,0);lod.addLevel(mid,170);lod.addLevel(silhouette,520);
  const root=new THREE.Group();root.name='toronto:ferry';root.add(lod);
  const wake=wakeSystem();
  let lastX=null,lastZ=null,phase=Math.random()*10;
  const rider=new THREE.Vector3();
  const stats={triangles:(geometries[0].index.count+geometries[1].index.count+geometries[2].index.count)/3,drawCalls:3,lods:3};
  return {
    root,wake:wake.points,materials,stats,
    // Where she stands: the boat's deck point in the world, following the boat's pose and its motion.
    riderAt(){root.updateMatrixWorld(true);return root.localToWorld(rider.set(...VESSEL.riderLocal));},
    setPose({x,y=0,z,yaw},time,dt=0,moving=false){
      phase=time;
      root.position.set(x,0,z);root.rotation.set(0,yaw,0);
      // Heave, roll and pitch: slow, small, never enough to unsettle the camera.
      const k=moving?1:.6;
      root.position.y=y+Math.sin(time*.9)*.05*k;root.rotation.z=Math.sin(time*.7+1)*.012*k;root.rotation.x=Math.sin(time*.55)*.01*k;
      const speed=lastX===null||!dt?0:Math.hypot(x-lastX,z-lastZ)/dt;lastX=x;lastZ=z;
      wake.update(dt,x,z,yaw,moving?speed:0,y);
    },
    setWaterLevel(y){root.userData.water=y;},
    show(visible){root.visible=visible;wake.points.visible=visible;},
    dispose(){root.removeFromParent();wake.dispose();for(const g of geometries)g.dispose();for(const t of textures)t.dispose();materials.body.dispose();materials.deck.dispose();materials.glass.dispose();},
  };
}
