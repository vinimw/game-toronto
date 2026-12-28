import * as THREE from 'three';
import {createStandKit,choosePlacement,standFits,standBlocks} from './delivery-stand.js';

// Spec 0106 (V16/V18): the lightweight interaction aura. A soft golden glow on the ground and a faint column of light mark a place you can
// use (a ticket counter, a shop, a job-giver, a parcel's receiver); job points also carry a floating "?" (work) or "✓" (hand over).
// Blue stays the travel portals' colour. No animation assets, no new rigs: a few shared meshes, one shared pulse, hidden when far away.
// Everything is shared geometry and material, so a marker costs two small meshes (plus one sprite for jobs) and nothing to build per frame.
const GOLD=0xffcf6a;
// Spec 0231: a job-giver is a Special Deliveries stand (delivery-stand.js, modelled after the owner's drawing) that glows with the same pulse as the circle.
const NEAR=140,STAND_NEAR=70; // a stand is built into the map only when she is near: the walk data around it is loaded by then // metres: beyond this a marker is hidden (it is far outside the streaming window anyway)

function gradientTexture(kind){
  const size=128,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  if(kind==='disc'){
    const g=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
    g.addColorStop(0,'rgba(255,214,120,.55)');g.addColorStop(.6,'rgba(255,200,90,.26)');g.addColorStop(.86,'rgba(255,210,110,.5)');g.addColorStop(1,'rgba(255,210,110,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,size,size);
  }else if(kind==='column'){
    const g=ctx.createLinearGradient(0,size,0,0);
    g.addColorStop(0,'rgba(255,214,120,.5)');g.addColorStop(1,'rgba(255,214,120,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,size,size);
  }else{ // the question mark / check badge
    ctx.beginPath();ctx.arc(size/2,size/2,size/2-6,0,Math.PI*2);ctx.fillStyle='#f7c948';ctx.fill();
    ctx.lineWidth=7;ctx.strokeStyle='#fffaf0';ctx.stroke();
    ctx.fillStyle='#5b3b08';ctx.font='900 78px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(kind==='check'?'✓':'?',size/2,size/2+6);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

// `streetTowards([x,z])`: the unit vector from a point to the nearest street, so the stands face it (or null: they face the way she came from).
export function createWorldMarkers({streetTowards=()=>null,isFree=()=>true}={}){
  const root=new THREE.Group();root.name='toronto:world-interactions';
  const textures={disc:gradientTexture('disc'),column:gradientTexture('column'),question:gradientTexture('question'),check:gradientTexture('check')};
  const discGeometry=new THREE.CircleGeometry(1.7,28).rotateX(-Math.PI/2);
  const columnGeometry=new THREE.CylinderGeometry(1.0,1.0,3.4,18,1,true).translate(0,1.7,0);
  const additive={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide};
  const discMaterial=new THREE.MeshBasicMaterial({...additive,map:textures.disc,color:GOLD,opacity:.6});
  const columnMaterial=new THREE.MeshBasicMaterial({...additive,map:textures.column,color:GOLD,opacity:.22});
  const sprites={question:new THREE.SpriteMaterial({map:textures.question,depthWrite:false,transparent:true}),check:new THREE.SpriteMaterial({map:textures.check,depthWrite:false,transparent:true})};
  const standKits={}; // one kit per style, built the first time a stand of that style is added
  const standStyleOf={giver:'pickup',receiver:'dropoff'};
  const markers=new Map();
  function add({id,kind,at,badge=null}){
    const group=new THREE.Group();group.name='world-marker:'+id;group.visible=false;
    if(standStyleOf[kind]){ // the stands replace the glow, the column and the badge: blue where a parcel is handed over, green where it is picked up
      const style=standStyleOf[kind];standKits[style]??=createStandKit(style);
      const stand=standKits[style].build();group.add(stand);
      const disc=new THREE.Mesh(discGeometry,discMaterial); // the circle she steps into, in front of the counter (no column: it would hide the stand)
      disc.renderOrder=4;disc.frustumCulled=false;group.add(disc);group.position.set(at[0],0,at[1]);root.add(group);
      markers.set(id,{id,kind,at,group,stand,oriented:false,sprite:null,wanted:true,placedAt:-Infinity});return;
    }
    const disc=new THREE.Mesh(discGeometry,discMaterial),column=new THREE.Mesh(columnGeometry,columnMaterial);
    disc.renderOrder=column.renderOrder=4;disc.frustumCulled=column.frustumCulled=false;
    group.add(disc,column);
    let sprite=null;
    if(badge){sprite=new THREE.Sprite(sprites[badge]);sprite.scale.set(.8,.8,1);sprite.position.y=2.9;sprite.renderOrder=6;group.add(sprite);}
    group.position.set(at[0],0,at[1]);
    root.add(group);
    markers.set(id,{id,kind,at,group,sprite,wanted:true,placedAt:-Infinity});
  }
  // `show(id)`: whether the game wants this marker visible now (job state); distance does the rest. `heightAt(x,z)` is the ground there.
  function update(time,[px,pz],{wanted=()=>true,heightAt=()=>0}={}){
    discMaterial.opacity=.5+Math.sin(time*2.2)*.14;columnMaterial.opacity=.2+Math.sin(time*2.2+.8)*.06;
    for(const kit of Object.values(standKits))kit.glow(.5+Math.sin(time*2.2)*.5); // 0 to 1, in step with the circle
    for(const m of markers.values()){
      const near=wanted(m.id)&&Math.hypot(m.at[0]-px,m.at[1]-pz)<(m.stand?STAND_NEAR:NEAR);
      if(m.group.visible!==near)m.group.visible=near;
      if(!near)continue;
      if(m.stand&&!m.oriented){ // the counter turns to the street, once; the standing point is in front of it
        m.waitSince??=time;
        if(!isFree(m.at[0],m.at[1])&&time-m.waitSince<4){m.stand.visible=false;continue;} // the map around is still loading: wait for the ground to be known
        m.stand.visible=true;
        let face=streetTowards(m.at);m.onStreet=Boolean(face);
        if(!face){ // no street near: towards where she comes from, or south if she is already at the point (a test link, a fast travel)
          const dx=px-m.at[0],dz=pz-m.at[1],d=Math.hypot(dx,dz);face=d<6?[0,1]:[dx/d,dz/d];
        }
        const spot=choosePlacement(m.at,face,isFree);m.fits=standFits(spot,isFree);m.placement=spot; // on the sidewalk: every point of its footprint must be walkable ground
        m.stand.position.set(spot.x-m.at[0],0,spot.z-m.at[1]);m.stand.rotation.y=spot.yaw;m.oriented=true;
      }
      if(time-m.placedAt>2){m.group.position.y=(heightAt(m.at[0],m.at[1])??0)+.06;m.placedAt=time;}
      if(m.sprite)m.sprite.position.y=2.9+Math.sin(time*2+m.at[0])*.14;
    }
  }
  // Whether a stand that is in play stops a walker of `radius` at (x,z): she cannot walk through the counter.
  const blocks=(x,z,radius=.35)=>{
    for(const m of markers.values())if(m.placement&&m.group.visible&&Math.abs(m.at[0]-x)<6&&Math.abs(m.at[1]-z)<6&&standBlocks(m.placement,x,z,radius))return true;
    return false;
  };
  const move=(id,at)=>{const m=markers.get(id);if(!m||(m.at[0]===at[0]&&m.at[1]===at[1]))return;m.at=at;m.group.position.x=at[0];m.group.position.z=at[1];m.placedAt=-Infinity;m.oriented=false;m.placement=null;m.waitSince=undefined;};
  const setBadge=(id,badge)=>{const m=markers.get(id);if(m?.sprite&&badge)m.sprite.material=sprites[badge];};
  function dispose(){
    root.removeFromParent();
    discGeometry.dispose();columnGeometry.dispose();discMaterial.dispose();columnMaterial.dispose();
    for(const kit of Object.values(standKits))kit.dispose();
    for(const t of Object.values(textures))t.dispose();for(const s of Object.values(sprites))s.dispose();
    markers.clear();
  }
  return {root,add,update,dispose,setBadge,move,blocks,markers};
}
