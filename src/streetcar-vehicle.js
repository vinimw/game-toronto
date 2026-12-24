// Spec 0099: the streetcar's model: a five-section low-floor articulated car in the TTC's red and white, 30.2 m long, after the Flexity
// Outlook that runs the 512. ILLUSTRATIVE: proportions, doors and colours follow the real car; the detail is simplified and drawn by code.
// Local frame of every section: +z forward, −x the right-hand side (doors), y up from the rail.
import * as THREE from 'three';
import {Batch,place} from './toronto-batch.js';
import {SECTIONS,DOORS,CAR_HALF,sectionPoses} from './streetcar-line.js';

const RED=0xc4122a,WHITE=0xeceae4,DARK=0x1b1d20,SKIRT=0x3d4144,ROOF=0xbfc0bd,GEAR=0x8c9092,FLOOR=0x6a6d70,SEAT=0xb21f2d,POLE=0xf0c21c,LINING=0xd9d8d2,BELLOWS=0x26282b;
const W=CAR_HALF,SILL=1.18,HEAD=2.52,CEIL=2.86,DECK=.36;
export const DOOR_HALF=.68;
const LEAF=DOOR_HALF;

function noseRows(){return [[.32,1.05,2.55,SKIRT],[.62,1.2,2.95,RED],[1.12,1.24,3.05,RED],[1.16,1.24,3.04,DARK],[2.3,1.2,2.45,DARK],[2.34,1.2,2.42,WHITE],[2.75,1.12,2.0,WHITE],[2.98,.9,1.5,WHITE]];}

function buildSection(kind,quality){
  const section=SECTIONS.find(s=>s.kind===kind),H=section.half,body=new Batch(),glass=new Batch(),box=new THREE.BoxGeometry(1,1,1);
  const nose=kind==='front'?1:kind==='rear'?-1:0;
  const add=(x,y,z,size,color,batch=body)=>batch.add(box,place(x,y,z,0,size),color);
  const z0=nose<0?-H+3.05:-H+.16,z1=nose>0?H-3.05:H-.16; // the straight part
  const doorAt=kind==='door'?0:nose?DOORS[nose>0?0:3]-section.at:null;
  // Side walls: skirt, red panel, window band, white band. The door leaves its own hole in the right-hand wall.
  const wall=(side,a,b,whole=true)=>{
    if(b-a<.02)return;const x=side*(W-.04),m=(a+b)/2,l=b-a;
    add(x,.44,m,[.08,.26,l],SKIRT);if(whole)add(x,.88,m,[.08,.62,l],RED);
    add(x,(HEAD+CEIL)/2,m,[.08,CEIL-HEAD,l],RED);
    // Window posts about every 1.5 m, with glass between them.
    const count=Math.max(1,Math.round(l/1.5));
    for(let i=0;i<=count;i++)add(x,(SILL+HEAD)/2,a+.05+(l-.1)*i/count,[.085,HEAD-SILL,.1],DARK);
    add(x,SILL+.02,m,[.086,.05,l],DARK);add(x,HEAD-.05,m,[.086,.12,l],DARK);
    add(x,(SILL+HEAD)/2,m,[.03,HEAD-SILL,l],0x53646c,glass);
  };
  wall(1,z0,z1);
  // The doors sit partly in the nose on the end sections: the straight wall is cut round the opening.
  if(doorAt===null)wall(-1,z0,z1);
  else{wall(-1,z0,Math.min(z1,doorAt-DOOR_HALF));wall(-1,Math.max(z0,doorAt+DOOR_HALF),z1);
    add(-W+.04,(HEAD+CEIL)/2,doorAt,[.08,CEIL-HEAD,DOOR_HALF*2],RED);add(-W+.02,DECK-.03,doorAt,[.1,.08,DOOR_HALF*2],POLE);
    for(const s of [-1,1])add(-W+.046,(DECK+HEAD)/2,doorAt+s*(DOOR_HALF+.03),[.1,HEAD-DECK,.06],DARK);}
  // Floor, ceiling, roof and the boxes on it.
  const m=(z0+z1)/2,l=z1-z0;
  add(0,DECK-.06,m,[W*2-.1,.1,l],FLOOR);add(0,.24,m,[W*2-.5,.24,l-.1],DARK);
  add(0,CEIL-.02,m,[W*2-.1,.05,l],LINING);
  add(0,CEIL+.06,m,[W*2-.02,.14,l],WHITE);add(0,CEIL+.17,m,[W*2-.35,.1,l],ROOF);
  const gear=nose?l*.7:l*.82;add(0,CEIL+.36,m-nose*.2,[1.55,.3,gear],GEAR);
  for(let i=0;i<4;i++)add(0,CEIL+.52,m-nose*.2+(i-1.5)*gear/4.4,[1.2,.03,gear/6],DARK);
  for(const s of [-1,1])add(s*(W-.16),CEIL+.27,m,[.06,.2,l],WHITE); // the fairing along the roof's edge
  // Bogies under the ends and the middle.
  if(kind!=='door')for(const z of nose?[m-.6*nose]:[0]){for(const s of [-1,1])for(const q of [-.92,.92])add(s*.75,.3,z+q,[.14,.58,.58],0x2b2c2e);add(0,.3,z,[1.3,.2,2.2],DARK);}
  // Joints towards the next section.
  for(const s of nose?[-nose]:[-1,1]){add(0,1.62,s*(H-.08),[W*2-.22,2.45,.3],BELLOWS);
    add(0,DECK+1.02,s*(H-.08),[1.3,2.02,.32],0x3c3f42);}
  if(nose){
    // The cab end: rows from the skirt to the roof, each an ellipse that leans back with height.
    const rows=noseRows(),N=quality==='low'?6:12,base=H-3.05;
    const point=([y,w,d],k)=>{const a=-Math.PI/2+Math.PI*k/N,c=Math.cos(a),q=Math.sin(a);
      return [Math.sign(q)*Math.pow(Math.abs(q),.72)*w,y,nose*(base+Math.pow(c,.62)*d)];};
    for(let i=1;i<rows.length;i++)for(let k=0;k<N;k++){
      const a=point(rows[i-1],k),b=point(rows[i-1],k+1),c=point(rows[i],k+1),d=point(rows[i],k);
      const side=k<N*.22||k>=N*.78,color=rows[i][3]===DARK&&i===4&&side?DARK:rows[i-1][3]===RED&&i===2?RED:rows[i][3];
      const mid=[(a[0]+c[0])/2,0,(a[2]+c[2])/2-nose*base*.6];
      body.quad(a,b,c,d,color,[mid[0],.15,mid[2]]);
    }
    const last=rows.at(-1);for(let k=0;k<N;k++)body.tri([0,3.04,nose*(base+.2)],point(last,k),point(last,k+1),ROOF,[0,1,0]);
    // Lamps, sign box, wipers, coupler cover.
    for(const s of [-1,1]){add(s*.82,.78,nose*(H-.62),[.34,.16,.1],nose>0?0xfff7df:0xd8281e);add(s*.82,.6,nose*(H-.62),[.34,.07,.1],nose>0?0xf0a020:0xd8281e);
      if(nose>0)add(s*.34,1.42,nose*(H-.12),[.03,.5,.03],0x0c0d0e);}
    add(0,.36,nose*(H-.35),[1.1,.2,.3],DARK);
  }
  if(kind==='middle'){ // pantograph
    for(const s of [-1,1]){body.add(box,place(s*.42,4.05,.35,0,[.05,.05,1.75],.72),DARK);body.add(box,place(s*.3,5.1,.32,0,[.045,.045,1.6],-.8),DARK);}
    add(0,3.42,.95,[1.1,.08,.1],DARK);add(0,5.66,-.22,[1.7,.05,.26],0x55595b);
  }
  if(quality!=='low'){
    // Inside: seats along the left wall and round the bogies, yellow poles, the red wall of the cab.
    const seat=(x,z,yaw)=>{body.add(box,place(x,DECK+.42,z,yaw,[.44,.08,.42]),SEAT);body.add(box,place(x-Math.sin(yaw)*.2,DECK+.75,z-Math.cos(yaw)*.2,yaw,[.44,.62,.07]),SEAT);body.add(box,place(x,DECK+.2,z,yaw,[.3,.4,.28]),0x55585b);};
    for(let z=z0+.55;z<z1-.4;z+=.95){seat(W-.4,z,nose<0?0:Math.PI*(kind==='middle'&&z>0?1:0));
      if(doorAt===null||Math.abs(z-doorAt)>DOOR_HALF+.45)seat(-W+.4,z,kind==='middle'&&z>0?Math.PI:0);}
    const pole=(x,z)=>add(x,(DECK+CEIL)/2,z,[.045,CEIL-DECK,.045],POLE);
    for(const z of doorAt===null?[-1.2,1.2]:[doorAt-DOOR_HALF-.1,doorAt+DOOR_HALF+.1])if(z>z0&&z<z1){pole(-W+.75,z);pole(W-.75,z);}
    for(const s of [-1,1])add(s*.55,CEIL-.3,m,[.035,.035,l-.2],POLE);
    for(const s of [-1,1])add(s*.35,CEIL-.055,m,[.16,.03,l-.3],0xfffbe8);
    if(nose)add(0,1.6,nose*(H-2.62),[W*2-.3,2.4,.06],nose>0?0x9a1b28:0xb9b8b2);
  }
  box.dispose();return {body,glass};
}
// One door leaf (its middle at the origin): frame, glass and a yellow grab bar; the same leaf mirrored for the other half.
function buildLeaf(){
  const body=new Batch(),box=new THREE.BoxGeometry(1,1,1),add=(y,z,size,color)=>body.add(box,place(0,y,z,0,size),color);
  const h=HEAD-DECK+.02,mid=(HEAD+DECK)/2;
  for(const s of [-1,1])add(mid,s*(LEAF/2-.05),[.06,h,.09],RED);
  add(DECK+.17,0,[.06,.34,LEAF-.02],RED);add(HEAD-.05,0,[.06,.12,LEAF-.02],RED);add((DECK+.34+HEAD-.11)/2,0,[.02,HEAD-DECK-.45,LEAF-.18],0x50626b);
  add(mid-.1,.16,[.1,.9,.035],POLE);
  box.dispose();return body.geometry();
}
function signTexture(sign){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=80;const c=canvas.getContext('2d');
  c.fillStyle='#0b0c0d';c.fillRect(0,0,512,80);c.fillStyle='#ffb52e';c.textBaseline='middle';c.textAlign='center';c.font='bold 58px Arial, Helvetica, sans-serif';c.fillText(sign,256,43,480);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

// Draws up to `capacity` cars: one instanced mesh per section kind, its glass, the door leaves and the front sign.
export function createStreetcarModel({capacity=8,quality='high',sign='512 ST CLAIR'}={}){
  const root=new THREE.Group();root.name='toronto:streetcars';
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.12}),pane=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.34,roughness:.08,metalness:.2,depthWrite:false});
  const texture=signTexture(sign),signMaterial=new THREE.MeshBasicMaterial({map:texture,color:texture?0xffffff:0xffb52e});
  const meshes=new Map(),make=(name,geometry,material,count,shadow)=>{
    const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.name='toronto:streetcar:'+name;mesh.frustumCulled=false;mesh.count=0;mesh.castShadow=shadow&&quality!=='low';mesh.receiveShadow=shadow;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color(1,1,1));root.add(mesh);meshes.set(name,mesh);return mesh;};
  let triangles=0;
  for(const kind of ['front','door','middle','rear']){
    const {body,glass}=buildSection(kind,quality),n=kind==='door'?2:1;triangles+=(body.triangles+glass.triangles)*n;
    make(kind,body.geometry(),paint,capacity*n,true);make(kind+':glass',glass.geometry(),pane,capacity*n,false);
  }
  make('leaf',buildLeaf(),paint,capacity*8,true);
  make('sign',new THREE.PlaneGeometry(1.75,.27),signMaterial,capacity,false);
  const matrix=new THREE.Matrix4(),local=new THREE.Matrix4(),shade=new THREE.Color();
  const FRONT_SIGN=place(0,2.545,SECTIONS[0].half-.66,0,[1,1,1],-.55);
  return {
    root,triangles,
    // cars: the ones to draw. A section darkens with every metre inside a tunnel.
    draw(line,cars){
      const counts=new Map([...meshes.keys()].map(k=>[k,0]));
      const put=(name,m)=>{const mesh=meshes.get(name),i=counts.get(name);counts.set(name,i+1);mesh.setMatrixAt(i,m);mesh.setColorAt(i,shade);};
      for(const car of cars){
        const poses=sectionPoses(line,car);
        poses.forEach((pose,i)=>{
          const k=Math.max(.015,Math.min(1,1-pose.inside/26));shade.setRGB(k,k,k);
          matrix.copy(place(pose.x,pose.y,pose.z,pose.heading,[1,1,1],pose.pitch));
          put(pose.kind,matrix);put(pose.kind+':glass',matrix);
          if(i===0)put('sign',local.multiplyMatrices(matrix,FRONT_SIGN));
          const door=[0,1,null,2,3][i];if(door===null)return;
          // Each leaf plugs out a little, then slides along the side.
          const at=DOORS[door]-SECTIONS[i].at,open=car.door,out=Math.min(1,open*5)*.09,slide=Math.max(0,(open-.2)/.8)*(LEAF-.04);
          for(const s of [-1,1]){local.copy(place(-W+.02-out,0,at+s*(LEAF/2+slide)));put('leaf',local.premultiply(matrix));}
        });
      }
      for(const [name,mesh] of meshes){mesh.count=counts.get(name);mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    },
    dispose(){root.removeFromParent();for(const m of meshes.values()){m.geometry.dispose();m.dispose();}paint.dispose();pane.dispose();signMaterial.dispose();texture?.dispose();},
  };
}
