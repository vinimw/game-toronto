// Spec 0131: the beach volleyball courts of Woodbine Beach (OSM `leisure=pitch`, `sport=beachvolleyball`): a net on two poles across the middle of
// each court. The courts are mapped; the poles, the net and its height are the game's. Two draw calls for all of them.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const NET_HEIGHT=2.43,POLE_HEIGHT=2.55;

// The oriented box of a court's outline: the net runs along the short side, through the middle, so it splits the long side in two.
export function netPlan(points){
  const ring=points.length>1&&points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1]?points.slice(0,-1):points;
  if(ring.length<3)return null;
  let best=null;
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(!best||length>best.length)best={length,u:[(b[0]-a[0])/length,(b[1]-a[1])/length]};
  });
  if(!best||best.length<6)return null;
  const {u}=best,v=[-u[1],u[0]];
  const along=ring.map(p=>p[0]*u[0]+p[1]*u[1]),across=ring.map(p=>p[0]*v[0]+p[1]*v[1]);
  const [a0,a1]=[Math.min(...along),Math.max(...along)],[c0,c1]=[Math.min(...across),Math.max(...across)];
  const width=c1-c0,mid=(a0+a1)/2;
  if(width<4||a1-a0<8)return null;
  const at=c=>[u[0]*mid+v[0]*c,u[1]*mid+v[1]*c];
  const corner=(a,c)=>[u[0]*a+v[0]*c,u[1]*a+v[1]*c];
  return {ends:[at(c0+.3),at(c1-.3)],width:width-.6,yaw:Math.atan2(-v[1],v[0]),court:[corner(a0+.4,c0+.5),corner(a1-.4,c0+.5),corner(a1-.4,c1-.5),corner(a0+.4,c1-.5)]};
}

export function volleyballNets(features){
  return features.filter(f=>f.kind==='sand'&&f.tags?.sport==='beachvolleyball').map(f=>netPlan(f.points)).filter(Boolean);
}

// A mesh of fine cords on a transparent ground; the plane's UVs repeat it every 12 cm.
function netTexture(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d');ctx.strokeStyle='rgba(245,245,240,.95)';ctx.lineWidth=2.5;
  ctx.strokeRect(0,0,32,32);
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function buildVolleyballNets(plans){
  const group=new THREE.Group();group.name='woodbine:volleyball-nets';
  if(!plans.length)return {root:group,count:0,dispose(){}};
  const poles=[],nets=[],lines=[];
  for(const {ends,width,yaw,court} of plans){
    for(const [x,z] of ends){
      const pole=new THREE.CylinderGeometry(.045,.05,POLE_HEIGHT,5);pole.translate(x,POLE_HEIGHT/2,z);poles.push(pole);
    }
    const net=new THREE.PlaneGeometry(width,.95);
    const uv=net.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/.12,uv.getY(i)*.95/.12);
    net.rotateY(yaw);
    net.translate((ends[0][0]+ends[1][0])/2,NET_HEIGHT-.47,(ends[0][1]+ends[1][1])/2);
    nets.push(net);
    // White tape along the top edge.
    const tape=new THREE.BoxGeometry(width,.07,.02);tape.rotateY(yaw);tape.translate((ends[0][0]+ends[1][0])/2,NET_HEIGHT-.03,(ends[0][1]+ends[1][1])/2);poles.push(tape);
    // Court boundary: a thin strip along each side, lying flat.
    for(let i=0;i<4;i++){
      const a=court[i],b=court[(i+1)%4],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const strip=new THREE.PlaneGeometry(length,.06);strip.rotateX(-Math.PI/2);strip.rotateY(-Math.atan2(b[1]-a[1],b[0]-a[0]));
      strip.translate((a[0]+b[0])/2,.03,(a[1]+b[1])/2);lines.push(strip);
    }
  }
  const map=netTexture();
  const poleMesh=new THREE.Mesh(mergeGeometries(poles),new THREE.MeshLambertMaterial({color:0xe8e5dc}));
  const netMesh=new THREE.Mesh(mergeGeometries(nets),new THREE.MeshBasicMaterial({color:0xffffff,map,transparent:true,opacity:map?1:.4,alphaTest:map?.2:0,side:THREE.DoubleSide,depthWrite:false}));
  const lineMesh=new THREE.Mesh(mergeGeometries(lines),new THREE.MeshBasicMaterial({color:0xf6f3ea,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));
  poleMesh.name='woodbine:volleyball-poles';netMesh.name='woodbine:volleyball-net';lineMesh.name='woodbine:volleyball-lines';
  group.add(poleMesh,netMesh,lineMesh);
  for(const part of [...poles,...nets,...lines])part.dispose();
  return {root:group,count:plans.length,dispose(){for(const m of [poleMesh,netMesh,lineMesh]){m.geometry.dispose();m.material.dispose();}map?.dispose();group.removeFromParent();}};
}
