import * as THREE from 'three';
import {nearSegment,seeded} from './geo.js';
import {cellSectors} from './park-boardwalks.js';
import {pondWater} from './grenadier-pond.js';
import {bandMaterial,bankColors,createReedGeometry} from './water-edge.js';
import {realPathAppearance} from './visual-settings.js';

// OSM streams (Spring Creek, Wendigo Creek and the small open channels), dressed like the ponds:
// a grass-soil-mud bank that fades into the meadow, a soft-edged ribbon of animated water and
// reeds along the margin. The centre line is smoothed; the stream goes quiet where a trail
// crosses it, as if it ran through a culvert. Tunnels and culverts are not in the data.
const STEP=1.1;
const streamWidth=stream=>{
  const mapped=Number.parseFloat(stream.width);
  if(Number.isFinite(mapped))return THREE.MathUtils.clamp(mapped,.6,6);
  return stream.intermittent?.9:stream.name?2.4:1.4;
};

export const streamSectors=world=>cellSectors('high-park:streams:',(world.waterways??[]).map(stream=>({...stream})));

// Catmull-Rom through the OSM vertices, resampled about every STEP metres.
export function smoothLine(points){
  if(points.length<3)return points.map(p=>[...p]);
  const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
  const length=curve.getLength(),count=Math.max(2,Math.ceil(length/STEP));
  return curve.getSpacedPoints(count).map(v=>[v.x,v.z]);
}

// Soft alpha across the ribbon: transparent at both edges, full in the middle.
let softEdge=null;
const edgeTexture=()=>softEdge??=(()=>{
  const data=new Uint8Array(32*4);
  for(let i=0;i<32;i++){
    const t=i/31,alpha=Math.round(255*THREE.MathUtils.smoothstep(Math.min(t,1-t),0,.3));
    data.set([alpha,alpha,alpha,255],i*4);
  }
  const texture=new THREE.DataTexture(data,32,1);texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
})();

export function buildStreams(world,sector){
  const terrain=world.terrain,root=new THREE.Group();root.name=sector.id;
  const [west,north,east,south]=sector.bounds,inCell=([x,z])=>x>=west&&x<east&&z>=north&&z<south;
  const trails=world.features.filter(f=>f.kind==='path'&&f.points.length>1&&
    f.points.some(([x,z])=>x>west-20&&x<east+20&&z>north-20&&z<south+20))
    .map(feature=>({feature,half:realPathAppearance(feature).width/2}));
  const onTrail=at=>trails.some(({feature,half})=>feature.points.some((b,i)=>i>0&&nearSegment(at,feature.points[i-1],b)<half+.2));
  const bank={positions:[],colors:[]},water={positions:[],uvs:[],indices:[]},reeds=[];
  const random=seeded(Math.abs(sector.features[0]?.osmId??1)%2147483000+5);
  const {grass,soil,mud}=bankColors;
  for(const stream of sector.features){
    const line=smoothLine(stream.points),width=streamWidth(stream);
    const frames=line.map((at,i)=>{
      const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      return {at,nx:-(b[1]-a[1])/length,nz:(b[0]-a[0])/length,live:inCell(at)&&!onTrail(at)};
    });
    const row=(frame,distance,lift)=>{
      const x=frame.at[0]+frame.nx*distance,z=frame.at[1]+frame.nz*distance;
      return [x,terrain.at(x,z)+lift,z];
    };
    for(let i=1;i<frames.length;i++){
      const p=frames[i-1],q=frames[i];
      if(!p.live||!q.live)continue;
      // Bank: meadow grass fades out, soil, then mud at the waterline (alpha in the fourth channel).
      const bankRows=[[width/2+1.15,grass,0],[width/2+.55,soil,.8],[width/2*.82,mud,.95]];
      for(const side of [-1,1])for(let k=0;k<2;k++){
        const [d0,c0,a0]=bankRows[k],[d1,c1,a1]=bankRows[k+1];
        const v=[[p,d0,c0,a0],[q,d0,c0,a0],[q,d1,c1,a1],[p,d0,c0,a0],[q,d1,c1,a1],[p,d1,c1,a1]];
        for(const [frame,d,c,a] of v){
          bank.positions.push(...row(frame,d*side,.05+k*.01));
          bank.colors.push(c.r*(.94+.1*Math.sin(frame.at[0]*1.7)),c.g,c.b,a);
        }
      }
      // Water: one strip, u across (soft alpha map), v along the stream.
      const base=water.positions.length/3;
      for(const frame of [p,q]){
        for(const [side,u] of [[-1,0],[1,1]]){
          water.positions.push(...row(frame,side*width*.5,.085));water.uvs.push(u,i*STEP/2);
        }
      }
      water.indices.push(base,base+1,base+2,base+1,base+3,base+2);
    }
    // Reeds and grass along the margin, thinner where the stream is only seasonal.
    frames.forEach((frame,i)=>{
      if(!frame.live||i%3||random()>(stream.intermittent?.25:.6))return;
      const side=random()<.5?-1:1,d=width/2+.1+random()*.9,[x,y,z]=row(frame,side*d,.02);
      reeds.push([x,y,z,.55+random()*.7,random()*Math.PI*2]);
    });
  }
  const dispose=[];
  if(bank.positions.length){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(bank.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(bank.colors,4));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(bank.positions.map((_,i)=>i%3===1?1:0),3));
    const material=bandMaterial(false),mesh=new THREE.Mesh(geometry,material);
    mesh.name='stream-bank';mesh.renderOrder=1;mesh.receiveShadow=true;root.add(mesh);
  }
  const pond=pondWater({color:0x78aaa4,side:THREE.DoubleSide});
  pond.setQuality('balanced');
  const material=pond.material;
  Object.assign(material,{transparent:true,depthWrite:false,alphaMap:edgeTexture(),polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  if(water.indices.length){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(water.positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(water.uvs,2));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(water.positions.map((_,i)=>i%3===1?1:0),3));
    geometry.setIndex(water.indices);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='stream-water';mesh.renderOrder=2;mesh.onBeforeRender=()=>pond.update(performance.now()/1000);root.add(mesh);
  }
  let reedMaterial=null;
  if(reeds.length){
    reedMaterial=new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide});
    const mesh=new THREE.InstancedMesh(createReedGeometry(),reedMaterial,reeds.length),dummy=new THREE.Object3D(),tint=new THREE.Color();
    reeds.forEach(([x,y,z,scale,yaw],index)=>{
      dummy.position.set(x,y,z);dummy.scale.set(scale,scale*1.1,scale);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();
      mesh.setMatrixAt(index,dummy.matrix);mesh.setColorAt(index,tint.setHex([0x6b7d45,0x7f8f4e,0x5d7340][index%3]));
    });
    mesh.name='stream-reeds';root.add(mesh);
  }
  dispose.push(material,...(reedMaterial?[reedMaterial]:[]));
  return {root,materials:dispose,triangles:(bank.positions.length+water.positions.length)/9+water.indices.length/3,reeds:reeds.length};
}
