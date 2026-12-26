import * as THREE from 'three';
import {AURA_REACH,memoryAura} from './memory-aura.js';

// Spec 0152: a soft round light (white in the middle, clear at the edge), tinted by each material. One small texture for every marker.
function glowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const context=canvas.getContext('2d'),gradient=context.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.35,'rgba(255,255,255,.45)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
// A column of light: bright at the foot, fading to nothing at the top.
function beamTexture(){
  const canvas=document.createElement('canvas');canvas.width=4;canvas.height=64;
  const context=canvas.getContext('2d'),gradient=context.createLinearGradient(0,64,0,0);
  gradient.addColorStop(0,'rgba(255,255,255,.9)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;context.fillRect(0,0,4,64);
  return new THREE.CanvasTexture(canvas);
}
const additive=(map,color)=>new THREE.MeshBasicMaterial({map,color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});

const MOTES=6;

// Returns `animate(time,[x,z],isUnlocked)`. Far away a memory that is still closed shows nothing; as the player comes close its spot
// shines on the ground, a column of light rises and a small glowing object forms above it (spec 0152). An opened memory only keeps its calm ring.
export function addMemoryMarkers(scene,points,terrain,heightAt=null){
  const markers=[];
  let glow=null,beam=null;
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
    if(!memory.aura){marker.add(ring,core);scene.add(marker);markers.push({memory,legacy:true,core,ring});continue;}
    glow??=glowTexture();beam??=beamTexture();
    const pad=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xffd98a));
    pad.rotation.x=-Math.PI/2;pad.position.y=.05;pad.scale.setScalar(memory.radius*2.1);pad.renderOrder=2;
    const column=new THREE.Mesh(new THREE.CylinderGeometry(.3,.45,6,16,1,true),additive(beam,0xffe3a6));
    column.position.y=3;
    // The object that forms: a halo, and a few motes of light that circle the core.
    const halo=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xffe9b0));
    halo.scale.setScalar(3.2);
    const motes=Array.from({length:MOTES},()=>{const mote=new THREE.Mesh(new THREE.PlaneGeometry(1,1),additive(glow,0xfff3c8));mote.scale.setScalar(.5);return mote;});
    const object=new THREE.Group();object.add(core,halo,...motes);object.position.y=1.7;core.position.y=0;core.scale.setScalar(2.2);
    marker.add(ring,pad,column,object);
    scene.add(marker);
    markers.push({memory,x,z,group:marker,core,ring,pad,column,halo,motes,object,baseY:marker.position.y});
  }
  return (time,[px,pz]=[Infinity,Infinity],isUnlocked=()=>false,camera=null)=>{
    for(const m of markers){
      if(m.legacy){m.core.position.y=.95+Math.sin(time*1.7)*.09;m.core.rotation.y=time*.65;m.ring.material.opacity=.53+Math.sin(time*1.7)*.12;continue;}
      const open=isUnlocked(m.memory.id);
      // In the city the ground is the pavement and the sector may stream in late, so the height is looked up again while the player is near (spec 0152).
      if(heightAt&&Math.hypot(m.x-px,m.z-pz)<m.memory.radius+AURA_REACH.screen){const y=heightAt(m.x,m.z);if(Number.isFinite(y))m.group.position.y=y;}
      const {ground,object}=open?{ground:0,object:0}:memoryAura(Math.hypot(m.x-px,m.z-pz),m.memory.radius);
      const pulse=Math.sin(time*1.7);
      // A closed memory far away has no object at all; an opened one keeps a small steady core.
      const showObject=open||object>.01;
      m.object.visible=showObject;
      m.object.scale.setScalar(open?1:.15+.85*object);
      m.object.position.y=1.7+(1-(open?1:object))*-.8+pulse*.12;
      m.core.rotation.y=time*.65;
      m.ring.material.opacity=open?.35:.53+pulse*.12;
      const lit=ground>.01;
      m.pad.visible=m.column.visible=lit;
      if(lit){
        m.pad.material.opacity=ground*(.5+.15*pulse);
        m.column.material.opacity=ground*(.3+.08*pulse)*(1-.75*object); // a guide from afar; it steps back so the object is the star up close
        m.column.rotation.y=time*.3;
      }
      m.halo.visible=showObject&&!open;
      if(m.halo.visible){
        m.halo.material.opacity=object*(.75+.15*pulse);
        if(camera)m.halo.quaternion.copy(camera.quaternion);
      }
      for(let i=0;i<MOTES;i++){
        const mote=m.motes[i];mote.visible=showObject&&!open;
        if(!mote.visible)continue;
        const angle=time*.9+i*(Math.PI*2/MOTES),reach=.6+.5*object;
        mote.position.set(Math.cos(angle)*reach,Math.sin(time*1.3+i*1.7)*.28,Math.sin(angle)*reach);
        mote.material.opacity=object*.85;
        if(camera)mote.quaternion.copy(camera.quaternion);
      }
    }
  };
}
