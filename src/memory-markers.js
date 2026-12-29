import * as THREE from 'three';
import {AURA_REACH,hasAura,memoryAura} from './memory-aura.js';

// Spec 0152: a soft round light (white in the middle, clear at the edge), tinted by each material. One small texture for every marker.
function glowTexture(){
  if(typeof document==='undefined')return null; // tests run without a page
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const context=canvas.getContext('2d'),gradient=context.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.35,'rgba(255,255,255,.45)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
// A column of light: bright at the foot, fading to nothing at the top.
function beamTexture(){
  if(typeof document==='undefined')return null; // tests run without a page
  const canvas=document.createElement('canvas');canvas.width=4;canvas.height=64;
  const context=canvas.getContext('2d'),gradient=context.createLinearGradient(0,64,0,0);
  gradient.addColorStop(0,'rgba(255,255,255,.9)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;context.fillRect(0,0,4,64);
  return new THREE.CanvasTexture(canvas);
}
// The postcard that forms at the spot: cream paper, a thin border, a stamp, writing lines and a small heart. Drawn once, shared by every marker.
function postcardTexture(){
  if(typeof document==='undefined')return null; // tests run without a page
  const canvas=document.createElement('canvas');canvas.width=300;canvas.height=200;
  const c=canvas.getContext('2d');
  c.fillStyle='#fbf1da';c.fillRect(0,0,300,200);
  c.strokeStyle='#c9a46a';c.lineWidth=5;c.strokeRect(9,9,282,182);
  c.strokeStyle='#d9b98a';c.lineWidth=2;c.beginPath();c.moveTo(150,34);c.lineTo(150,166);c.stroke();
  c.fillStyle='#c4566b';c.fillRect(224,26,50,60);c.fillStyle='#fbf1da';c.fillRect(231,33,36,46);c.fillStyle='#c4566b';c.fillRect(236,38,26,36);
  c.strokeStyle='#b9996b';c.lineWidth=3;for(const y of [100,122,144])for(const [x1,x2] of [[40,128],[170,262]]){if(y===100&&x1===170)continue;c.beginPath();c.moveTo(x1,y);c.lineTo(x2,y);c.stroke();}
  c.fillStyle='#c4566b';c.beginPath();c.moveTo(80,76);c.bezierCurveTo(48,50,50,32,66,32);c.bezierCurveTo(74,32,80,38,80,44);c.bezierCurveTo(80,38,86,32,94,32);c.bezierCurveTo(110,32,112,50,80,76);c.fill();
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
const additive=(map,color)=>new THREE.MeshBasicMaterial({map,color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});

const MOTES=6;

// Returns `animate(time,[x,z],isUnlocked)`. Far away a memory that is still closed shows nothing; as the player comes close its spot
// shines on the ground, a column of light rises and a small glowing object forms above it (spec 0152). An opened memory only keeps its calm ring.
export function addMemoryMarkers(scene,points,terrain,heightAt=null){
  const markers=[];
  let glow=null,beam=null,card=null;
  for(const {memory,position:[x,z]} of points){
    if(memory.visual!=='glow')continue;
    const marker=new THREE.Group();
    marker.name='memory:'+memory.id;
    marker.position.set(x,terrain?.at(x,z)??0,z);
    const core=new THREE.Mesh(new THREE.OctahedronGeometry(.16),
      new THREE.MeshBasicMaterial({color:0xffeda6}));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.027,6,28),
      new THREE.MeshBasicMaterial({color:0xffe09b,transparent:true,opacity:.65,depthWrite:false}));
    core.position.y=.95;
    ring.rotation.x=-Math.PI/2;ring.position.y=.045;
    // The lit patch of ground the player steps on, as wide as the memory's reach.
    if(!hasAura(memory)){marker.add(ring,core);scene.add(marker);markers.push({memory,group:marker,legacy:true,core,ring});continue;}
    glow??=glowTexture();beam??=beamTexture();card??=postcardTexture();
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xffd98a));
    pad.rotation.x=-Math.PI/2;pad.position.y=.05;pad.scale.setScalar(memory.radius*2.1);pad.renderOrder=2;
    const column=new THREE.Mesh(new THREE.CylinderGeometry(.3,.45,6,16,1,true),additive(beam,0xffe3a6));
    column.position.y=3;
    // The object that forms: a halo, and a few motes of light that circle the core.
    const halo=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xffe9b0));
    halo.scale.setScalar(2.6);
    const motes=Array.from({length:MOTES},()=>{const mote=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xfff3c8));mote.scale.setScalar(.26);return mote;});
    const postcard=new THREE.Mesh(new THREE.PlaneGeometry(.96,.64),new THREE.MeshBasicMaterial({map:card,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));
    postcard.renderOrder=3;
    const object=new THREE.Group();object.add(postcard,halo,...motes);object.position.y=2.3;
    marker.add(ring,pad,column,object);
    scene.add(marker);
    markers.push({memory,x,z,group:marker,core,postcard,ring,pad,column,halo,motes,object,baseY:marker.position.y});
  }
  return (time,[px,pz]=[Infinity,Infinity],isUnlocked=()=>false,camera=null,isAvailable=()=>true)=>{
    for(const m of markers){
      m.group.visible=Boolean(isAvailable(m.memory));if(!m.group.visible)continue;
      if(m.legacy){m.core.position.y=.95+Math.sin(time*1.7)*.09;m.core.rotation.y=time*.65;m.ring.material.opacity=.53+Math.sin(time*1.7)*.12;continue;}
      const open=isUnlocked(m.memory.id);
      // In the city the ground is the pavement and the sector may stream in late, so the height is looked up again while the player is near (spec 0152).
      if(heightAt&&Math.hypot(m.x-px,m.z-pz)<m.memory.radius+AURA_REACH.screen){const y=heightAt(m.x,m.z);if(Number.isFinite(y))m.group.position.y=y;}
      const {ground,object,settle}=open?{ground:0,object:0,settle:1}:memoryAura(Math.hypot(m.x-px,m.z-pz),m.memory.radius);
      const pulse=Math.sin(time*1.7)*(1-settle*.9); // the blinking stops once she arrives
      // A closed memory far away has no object at all, and an opened one no longer needs it.
      const showObject=object>.01;
      m.object.visible=showObject;
      // From far away the postcard would be a speck, so it is drawn larger the further she is (up to 3.2 times), settling to its real size at the spot.
      const away=Math.max(0,Math.hypot(m.x-px,m.z-pz)-m.memory.radius);
      const seen=Math.sqrt(object); // a quick start: the postcard is already readable well before it is close
      m.object.scale.setScalar((.3+.7*seen)*Math.min(3.2,1+.09*away));
      m.object.position.y=2.3-(1-object)*.8+pulse*.1;
      m.postcard.material.opacity=Math.min(1,seen*1.4);
      if(camera)m.postcard.rotation.y=Math.atan2(camera.position.x-m.x,camera.position.z-m.z);
      m.ring.material.opacity=open?.35:.53+pulse*.12;
      const lit=ground>.01;
      m.pad.visible=m.column.visible=lit;
      if(lit){
        m.pad.material.opacity=ground*(.5+.15*pulse);
        m.column.material.opacity=ground*(.3+.08*pulse)*(1-.75*object); // a guide from afar; it steps back so the object is the star up close
        m.column.rotation.y=time*.3;
      }
      m.halo.visible=showObject;
      if(m.halo.visible){
        m.halo.material.opacity=seen*(.45+.15*pulse);
        if(camera)m.halo.quaternion.copy(camera.quaternion);
      }
      for(let i=0;i<MOTES;i++){
        const mote=m.motes[i];mote.visible=showObject;
        if(!mote.visible)continue;
        const angle=time*.9+i*(Math.PI*2/MOTES),reach=.85+.35*object;
        mote.position.set(Math.cos(angle)*reach,Math.sin(time*1.3+i*1.7)*.28,Math.sin(angle)*reach);
        mote.material.opacity=seen*.6;
        if(camera)mote.quaternion.copy(camera.quaternion);
      }
    }
  };
}
