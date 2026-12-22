import * as THREE from 'three';
import {buildGateAura} from './gate-aura.js';
import {insideAura} from './regions.js';

// Spec 0115 (V19.1): one shared travel portal for the park gate, the subway entrances and the ferry. It wraps the
// gate aura (veil and ground glow of spec 0016) with what each kind of entrance needs to read as a way to travel:
// - a glowing frame in the entrance's own material (steel for the subway, timber for the ferry; the park gate already
//   has its real stone pillars, so it has none);
// - a faint column of light, so a portal tucked against a wall or a kiosk is still seen from the street;
// - the destination's name floating above it, shown from 24 m and fully by 10 m, hidden behind walls by the depth test;
// - a calm "near" state under 12 m (brighter ground, stronger frame) before the "touching" state of the aura.
// Blue stays the travel colour (gold marks shops and jobs, spec 0106). Nothing here collides or triggers travel.
export const PORTAL_VARIANTS=Object.freeze({
  park:{frame:null,beacon:5.2},
  metro:{frame:{color:0x3c4044,width:.16,lift:.1},beacon:6.5},
  ferry:{frame:{color:0x5a4330,width:.2,lift:.12},beacon:5.5},
  ring:{frame:null,beacon:4.2}, // a circle on open ground (the way back out of High Park)
});
export const LABEL_FADE={show:24,full:10,near:12,hide:140};

// 0 beyond `show`, 1 within `full`, linear between.
export const labelOpacity=distance=>Math.max(0,Math.min(1,(LABEL_FADE.show-distance)/(LABEL_FADE.show-LABEL_FADE.full)));

const columnTexture=(()=>{let texture=null;return ()=>{
  if(texture||typeof document==='undefined')return texture;
  const canvas=document.createElement('canvas');canvas.width=8;canvas.height=128;
  const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,128,0,0);
  g.addColorStop(0,'rgba(150,200,255,.55)');g.addColorStop(1,'rgba(150,200,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,8,128);
  texture=new THREE.CanvasTexture(canvas);return texture;};})();

function labelSprite(text){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  ctx.font='700 34px system-ui,sans-serif';
  const width=Math.ceil(ctx.measureText(text).width)+48;
  canvas.width=width;canvas.height=64;
  ctx.font='700 34px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.fillStyle='rgba(18,34,58,.82)';ctx.beginPath();ctx.roundRect(2,6,width-4,52,26);ctx.fill();
  ctx.lineWidth=3;ctx.strokeStyle='rgba(150,205,255,.95)';ctx.stroke();
  ctx.fillStyle='#f2f8ff';ctx.fillText(text,width/2,34);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,opacity:0});
  const sprite=new THREE.Sprite(material);sprite.scale.set(width/64*.34,.34,1);sprite.renderOrder=7;
  return {sprite,dispose(){texture.dispose();material.dispose();}};
}

// `box` is the aura box of regions.js (centre, yaw, halfAlong, halfAcross, height). `radius` (variant 'ring'): the touch circle.
export function buildPortal({box,variant='park',label=null,radius=null}){
  const style=PORTAL_VARIANTS[variant]??PORTAL_VARIANTS.park;
  const aura=buildGateAura(variant==='ring'?{...box,halfAlong:radius??box.halfAlong,halfAcross:radius??box.halfAcross,height:.1}:box);
  const root=new THREE.Group();root.name='toronto:portal:'+variant;root.add(aura.root);
  const owned=[];
  const glow=new THREE.MeshBasicMaterial({color:0x9fd0ff,transparent:true,opacity:.5,depthWrite:false});owned.push(glow);
  const around=new THREE.Group();around.position.set(box.center[0],0,box.center[1]);around.rotation.y=box.yaw;root.add(around);
  const meshes=[];
  if(style.frame){
    const {color,width,lift}=style.frame,w=box.halfAlong*2+width,h=box.height,steel=new THREE.MeshStandardMaterial({color,roughness:.7,metalness:.3});owned.push(steel);
    const post=new THREE.BoxGeometry(width,h,width),lintel=new THREE.BoxGeometry(w,width,width),edge=new THREE.BoxGeometry(.03,h,.03),top=new THREE.BoxGeometry(w-width,.03,.03);
    owned.push(post,lintel,edge,top);
    for(const s of [-1,1]){
      const p=new THREE.Mesh(post,steel);p.position.set(s*(w-width)/2,h/2+lift,0);
      const e=new THREE.Mesh(edge,glow);e.position.set(s*((w-width)/2-width/2-.015),h/2+lift,0);
      around.add(p,e);
    }
    const l=new THREE.Mesh(lintel,steel);l.position.set(0,h+lift+width/2,0);
    const t=new THREE.Mesh(top,glow);t.position.set(0,h+lift-.015,0);
    around.add(l,t);
  }
  // The column of light: two crossed planes, additive, taller than any wall of the entrance.
  const map=columnTexture();let column=null;
  if(map){
    const geometry=new THREE.PlaneGeometry(variant==='ring'?radius*1.2:box.halfAlong*1.6,style.beacon).translate(0,style.beacon/2,0);
    const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,opacity:.55});
    owned.push(geometry,material);
    column=new THREE.Group();
    const a=new THREE.Mesh(geometry,material),b=a.clone();b.rotation.y=Math.PI/2;
    a.renderOrder=b.renderOrder=5;column.add(a,b);around.add(column);column.userData.material=material;
  }
  let sprite=null;
  const labelHeight=variant==='ring'?3.4:box.height+.7;
  const place=text=>{
    if(!text||typeof document==='undefined')return;
    sprite=labelSprite(text);sprite.sprite.position.set(0,labelHeight,0);around.add(sprite.sprite);
  };
  let touching=false,time=Math.random()*6,nearAmount=0;
  const centre=box.center;
  return {root,aura,label,variant,
    setTouching(value){touching=value;aura.setTouching(value);},
    // `position` [x, z] of the character, or null.
    update(dt,position){
      time+=dt;
      const distance=position?Math.hypot(position[0]-centre[0],position[1]-centre[1]):Infinity;
      const inside=position?(variant==='ring'?distance<=radius:insideAura(position,box)):false;
      touching=inside;aura.setTouching(inside);aura.tick(dt);
      const near=distance<LABEL_FADE.near?1:0;nearAmount+=(near-nearAmount)*Math.min(1,dt*4);
      glow.opacity=.4+.25*nearAmount+.35*(inside?1:0)+.08*Math.sin(time*2);
      if(column)column.userData.material.opacity=(.4+.12*Math.sin(time*1.7))*(1+nearAmount*.5)*(distance<LABEL_FADE.hide?1:0);
      if(label&&!sprite&&distance<LABEL_FADE.show)place(label);
      if(sprite){
        const o=labelOpacity(distance);sprite.sprite.material.opacity=o;sprite.sprite.visible=o>0;
        sprite.sprite.position.y=labelHeight+.05*Math.sin(time*1.6);
      }
      root.visible=distance<LABEL_FADE.hide;
    },
    get touching(){return touching;},
    dispose(){root.removeFromParent();aura.dispose();sprite?.dispose();for(const item of owned)item.dispose();},
  };
}
