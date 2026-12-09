import * as THREE from 'three';
import {nearSegment,pointInPolygon,seeded} from './geo.js';
import {realPathAppearance} from './visual-settings.js';

export const pondId=174225267;
export const pondDetailId='high-park:grenadier-pond';
export const pondBounds=[-376,752,-222,994];

export function pondWater(base){
  const time={value:0},detail={value:1};
  const material=new THREE.MeshStandardMaterial({color:base.color,side:base.side,roughness:.28});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{pondTime:time,pondDetail:detail});
    shader.vertexShader='varying vec3 vPond;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPond=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`uniform float pondTime, pondDetail; varying vec3 vPond;
      float pondHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float pondNoise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(pondHash(i),pondHash(i+vec2(1,0)),f.x),
          mix(pondHash(i+vec2(0,1)),pondHash(i+1.),f.x),f.y)-.5;
      }\n`+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 p=vPond.xz;
        vec2 drift=vec2(pondTime*.09,pondTime*.054);
        float attenuation=1.-smoothstep(.12,1.2,length(fwidth(p)));
        float a=pondNoise(p*.84+drift);
        float b=pondNoise(p.yx*.67-drift+vec2(23.,8.));
        float small=pondDetail>.5?pondNoise(p*1.94-drift*.7):0.;
        float chop=pondDetail>.5?pondNoise(p*4.6+vec2(drift.y,-drift.x)*2.):0.;
        vec3 ripple=mat3(viewMatrix)*vec3(a*.05+small*.022+chop*.012,0.,b*.048+chop*.01)*attenuation;
        normal=normalize(normal+ripple);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 viewDir=normalize(vViewPosition);
        float fresnel=pow(1.-abs(dot(normal,viewDir)),3.);
        float bank=pondNoise(vPond.xz*.037)+.5;
        // Sky in the water: pale at the horizon, bluer overhead, with cloud mottling.
        vec3 mirrored=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
        float height=clamp(mirrored.y,0.,1.);
        float cloud=pondNoise(mirrored.xz/(.35+height)*1.6+drift*.3)+.5;
        vec3 sky=mix(vec3(.62,.76,.84),vec3(.28,.5,.8),pow(height,.5));
        sky=mix(sky,vec3(.9,.94,.96),smoothstep(.55,.9,cloud)*.3);
        // Body colour: murky green shallows turning to blue-green in the middle.
        vec3 deep=mix(vec3(.07,.21,.17),vec3(.04,.17,.24),smoothstep(.25,.75,bank));
        deep*=1.+(a+b)*.6*attenuation;
        outgoingLight=mix(deep,sky,.06+.46*fresnel);
        #if NUM_DIR_LIGHTS>0
          vec3 sun=normalize(directionalLights[0].direction);
          float glint=pow(max(dot(reflect(-viewDir,normal),sun),0.),38.);
          float sparkle=pondDetail>.5?smoothstep(.1,.4,pondNoise(p*7.5+drift*5.)):1.;
          outgoingLight+=directionalLights[0].color*glint*(.35+sparkle)*.8*attenuation;
        #endif
        #include <opaque_fragment>
      `);
  };
  return {material,update(clock){time.value=clock;},setQuality(profile){detail.value=profile==='high'?1:.32;}};
}

export function buildPondShore(world,pond,quality){
  const root=new THREE.Group(),random=seeded(174225267);
  root.name=pondDetailId;
  const paths=world.features.filter(feature=>feature.kind==='path'||feature.kind==='rail');
  const [west,north,east,south]=pondBounds;
  const segments=paths.flatMap(feature=>feature.points.slice(1).flatMap((b,i)=>{
    const a=feature.points[i];
    return Math.max(a[0],b[0])<west-12||Math.min(a[0],b[0])>east+12||
      Math.max(a[1],b[1])<north-12||Math.min(a[1],b[1])>south+12?[]:[[a,b,realPathAppearance(feature).width/2]];
  }));
  const waterLevel=world.terrain.waterLevel(pond.points);
  const items=[[],[],[]];
  const patches=[],patchColors=[],patchColor=new THREE.Color();
  const clear=point=>!pointInPolygon(point,pond.points)&&
    !segments.some(([start,end,width])=>nearSegment(point,start,end)<width+1.6);
  const terrain=world.terrain;
  function patch([x,z],radius,tint){
    const center=[x,terrain.at(x,z)+.045,z];
    const rim=new THREE.Color(0x859253);
    for(let i=0;i<7;i++){
      const edge=angle=>{
        const outline=radius*(1+.19*Math.sin(angle*3+x+z));
        return [x+Math.cos(angle)*outline,z+Math.sin(angle)*outline*.7];
      };
      const a=edge(i/7*Math.PI*2),b=edge((i+1)/7*Math.PI*2);
      if(!clear(a)||!clear(b))continue;
      patches.push(...center,a[0],terrain.at(...a)+.042,a[1],b[0],terrain.at(...b)+.042,b[1]);
      patchColor.setHex(tint).multiplyScalar(.88+random()*.18);
      patchColors.push(...patchColor.toArray(),...rim.toArray(),...rim.toArray());
    }
  }
  for(const [i,b] of pond.points.entries()){
    const a=pond.points[(i+pond.points.length-1)%pond.points.length];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<.1)continue;
    for(let t=0;t<1;t+=(quality==='high'?1.3:2.1)/length){
      const x=THREE.MathUtils.lerp(a[0],b[0],t),z=THREE.MathUtils.lerp(a[1],b[1],t);
      if(x<west||x>east||z<north||z>south||Math.sin(z*.113)+Math.sin(z*.041)<-.25)continue;
      const side=.65+random()**1.65*10,dx=(b[1]-a[1])/length*side,dz=(a[0]-b[0])/length*side;
      const point=[x+dx,z+dz];
      if(pointInPolygon(point,pond.points)){point[0]=x-dx;point[1]=z-dz;}
      if(!clear(point))continue;
      const y=world.terrain.at(...point);
      if(y<waterLevel-.1||y>waterLevel+9)continue;
      const scale=.55+random()*.8;
      const kind=random()<.23?1:side>4&&random()<.23?2:0;
      items[kind].push([point[0],y,point[1],scale,random()*Math.PI*2]);
      if(side<5)patch(point,.85+random()*1.55,side<2?0x665545:0x74734b);
      if(kind===0&&side<6){
        const cluster=[point[0]+(random()-.5)*1.6,point[1]+(random()-.5)*1.6];
        if(clear(cluster))items[0].push([cluster[0],terrain.at(...cluster),cluster[1],scale*.8,random()*Math.PI*2]);
      }
      if(kind===2)patch(point,1.1*scale,0x5f653d);
    }
  }
  const blades=[];
  for(let i=0;i<7;i++){
    const angle=i*2.399,x=Math.cos(angle),z=Math.sin(angle);
    blades.push(x*.08-z*.035,0,z*.08+x*.035,x*.08+z*.035,0,z*.08-x*.035,x*.31,.48+i*.057,z*.31);
  }
  const reeds=new THREE.BufferGeometry();
  reeds.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));
  reeds.computeVertexNormals();
  const dummy=new THREE.Object3D(),color=new THREE.Color(),coverage={value:0};
  function shoreMaterial(vertexColors=false){
    const material=new THREE.MeshStandardMaterial({roughness:.94,side:THREE.DoubleSide,vertexColors,polygonOffset:vertexColors,polygonOffsetFactor:-2});
    material.onBeforeCompile=shader=>{
      shader.uniforms.shoreCoverage=coverage;
      shader.fragmentShader='uniform float shoreCoverage;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',
        '#include <alphatest_fragment>\nif(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=shoreCoverage)discard;');
    };
    return material;
  }
  const soil=new THREE.BufferGeometry();
  soil.setAttribute('position',new THREE.Float32BufferAttribute(patches,3));
  soil.setAttribute('color',new THREE.Float32BufferAttribute(patchColors,3));
  soil.computeVertexNormals();
  root.add(new THREE.Mesh(soil,shoreMaterial(true)));
  // Shallows: a translucent band just inside the shoreline, greener and lighter
  // than the open water, with a thin pale foam line at the edge.
  const ring=[],ringColors=[],foam=[],foamColors=[];
  const shallow=new THREE.Color(0x4f8a62),edgeFoam=new THREE.Color(0xe9f0e2);
  const flat=terrain.waterLevel(pond.points)+.03;
  const inward=(point,nx,nz,distance)=>{
    const forward=[point[0]+nx*.8,point[1]+nz*.8];
    const sign=pointInPolygon(forward,pond.points)?1:-1;
    return [point[0]+sign*nx*distance,point[1]+sign*nz*distance];
  };
  const stride=quality==='high'?1:2;
  for(let i=0;i<pond.points.length;i+=stride){
    const a=pond.points[i],b=pond.points[(i+stride)%pond.points.length];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<.1||a[0]<west||a[0]>east||a[1]<north||a[1]>south)continue;
    const nx=(b[1]-a[1])/length,nz=(a[0]-b[0])/length;
    const wide=2.6+(Math.sin(a[0]*.07+a[1]*.05)+1)*1.7;
    const edge=[a,b],deep=[inward(a,nx,nz,wide),inward(b,nx,nz,wide)];
    const thin=[inward(a,nx,nz,.55),inward(b,nx,nz,.55)];
    const quad=(target,colours,rows)=>{
      const [p0,p1,q0,q1]=rows;
      target.push(p0[0],flat,p0[1],p1[0],flat,p1[1],q1[0],flat,q1[1],p0[0],flat,p0[1],q1[0],flat,q1[1],q0[0],flat,q0[1]);
      return colours;
    };
    quad(ring,0,[edge[0],edge[1],deep[0],deep[1]]);
    ringColors.push(...shallow.toArray(),.88,...shallow.toArray(),.88,...shallow.toArray(),0,...shallow.toArray(),.88,...shallow.toArray(),0,...shallow.toArray(),0);
    quad(foam,0,[edge[0],edge[1],thin[0],thin[1]]);
    foamColors.push(...edgeFoam.toArray(),.5,...edgeFoam.toArray(),.5,...edgeFoam.toArray(),0,...edgeFoam.toArray(),.5,...edgeFoam.toArray(),0,...edgeFoam.toArray(),0);
  }
  const bandMaterial=()=>{
    const material=shoreMaterial(true);
    material.transparent=true;material.depthWrite=false;material.roughness=.5;material.polygonOffsetFactor=-3;
    return material;
  };
  for(const [positions,colours] of [[ring,ringColors],[foam,foamColors]]){
    if(!positions.length)continue;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,4));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(positions.map((_,i)=>i%3===1?1:0),3));
    const mesh=new THREE.Mesh(geometry,bandMaterial());
    mesh.renderOrder=2;root.add(mesh);
  }
  // Lily pads in loose clusters near the bank, a few with pink blooms.
  const pads=[],blooms=[];
  for(let i=0;i<pond.points.length;i+=quality==='high'?3:7){
    const a=pond.points[i],b=pond.points[(i+1)%pond.points.length];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<.1||a[0]<west||a[0]>east||a[1]<north||a[1]>south||random()<.55)continue;
    const nx=(b[1]-a[1])/length,nz=(a[0]-b[0])/length,reach=3.5+random()*8;
    const centre=inward(a,nx,nz,reach);
    if(!pointInPolygon(centre,pond.points)||segments.some(([start,end,width])=>nearSegment(centre,start,end)<width+3))continue;
    for(let k=0;k<3+Math.floor(random()*4);k++){
      const point=[centre[0]+(random()-.5)*3.4,centre[1]+(random()-.5)*3.4];
      if(!pointInPolygon(point,pond.points))continue;
      const size=.32+random()*.3;
      pads.push([point[0],point[1],size,random()*Math.PI*2]);
      if(random()<.16)blooms.push([point[0]+.1,point[1]-.05,size*.45]);
    }
  }
  if(pads.length){
    const pad=new THREE.CircleGeometry(1,9,.5,Math.PI*1.88).rotateX(-Math.PI/2);
    const mesh=new THREE.InstancedMesh(pad,shoreMaterial(),pads.length);
    pads.forEach(([x,z,size,yaw],index)=>{
      dummy.position.set(x,flat+.02,z);dummy.scale.set(size,1,size);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();
      mesh.setMatrixAt(index,dummy.matrix);
      mesh.setColorAt(index,color.setHex([0x4f7b3a,0x5f8a40,0x436f36,0x6f9644][index%4]));
    });
    root.add(mesh);
  }
  if(blooms.length){
    const bloom=new THREE.IcosahedronGeometry(1,0);
    const mesh=new THREE.InstancedMesh(bloom,shoreMaterial(),blooms.length);
    blooms.forEach(([x,z,size],index)=>{
      dummy.position.set(x,flat+.08,z);dummy.scale.set(size,size*.6,size);dummy.rotation.set(0,index,0);dummy.updateMatrix();
      mesh.setMatrixAt(index,dummy.matrix);mesh.setColorAt(index,color.setHex(index%3?0xf4d6e2:0xfff4f0));
    });
    root.add(mesh);
  }
  const shrub=new THREE.IcosahedronGeometry(1,1);
  const positions=shrub.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const taper=1+.18*Math.sin(x*7+z*9+y*4);
    positions.setXYZ(i,x*taper,(y+.7)*taper,z*taper);
  }
  shrub.computeVertexNormals();
  for(const [i,geometry] of [reeds,new THREE.IcosahedronGeometry(1,0),shrub].entries()){
    const batch=new THREE.InstancedMesh(geometry,shoreMaterial(),items[i].length);
    items[i].forEach(([x,y,z,scale,yaw],index)=>{
      dummy.position.set(x,y,z);
      dummy.scale.set(i===1?scale*.37:scale,i===1?scale*.18:i===2?scale*.72:scale,i===1?scale*.28:scale);
      dummy.rotation.y=yaw;dummy.updateMatrix();
      batch.setMatrixAt(index,dummy.matrix);
      batch.setColorAt(index,color.setHex(i===1?0x81786a:i===2?0x607647:[0x677747,0x858b51,0x777144][index%3]));
    });
    root.add(batch);
  }
  return {root,coverage,count:items.reduce((total,batch)=>total+batch.length,0),quality};
}
