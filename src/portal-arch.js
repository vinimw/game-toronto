import * as THREE from 'three';
import {buildGateAura} from './gate-aura.js';
import {insideAura} from './regions.js';

// Spec 0116 (V19.1): one shared travel portal for the park gate, the subway entrances and the ferry. It wraps the
// gate aura (spec 0016) with what each kind of entrance needs to read as a way to travel:
// - a swirling, translucent veil with a bright rim, as if looking down a stair or through a door;
// - a light outline of the opening, rising particles and a column of light, so a portal tucked against a wall is still seen;
// - subway: a doorway built like a TTC entrance (dark surround, canopy with downlights, lit "SUBWAY · NAME" signs, the red TTC
//   sign, a line totem and yellow tactile paving). Free-standing in front of the entrance; drawn only, never solid;
// - ferry: a timber frame; park: the veil between the real stone pillars;
// - the destination's name floating above it (24 m, fully at 10 m, hidden behind walls by the depth test);
// - a calm "near" state under 12 m before the "touching" state of the aura.
// Blue stays the travel colour (gold marks shops and jobs, spec 0106). Nothing here collides or triggers travel.
export const PORTAL_VARIANTS=Object.freeze({
  park:{frame:null,beacon:5.2,outline:true,particles:26},
  metro:{frame:null,beacon:0,station:true,particles:18},
  ferry:{frame:{color:0x5a4330,width:.2,lift:.12},beacon:5.5,outline:true,particles:16},
  ring:{frame:null,beacon:4.2,particles:20}, // a circle on open ground (the way back out of High Park)
});
export const LABEL_FADE={show:24,full:10,near:12,hide:140,build:70};

// 0 beyond `show`, 1 within `full`, linear between.
export const labelOpacity=distance=>Math.max(0,Math.min(1,(LABEL_FADE.show-distance)/(LABEL_FADE.show-LABEL_FADE.full)));

const columnTexture=(()=>{let texture=null;return ()=>{
  if(texture||typeof document==='undefined')return texture;
  const canvas=document.createElement('canvas');canvas.width=8;canvas.height=128;
  const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,128,0,0);
  g.addColorStop(0,'rgba(150,200,255,.55)');g.addColorStop(1,'rgba(150,200,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,8,128);
  texture=new THREE.CanvasTexture(canvas);return texture;};})();

const canvasTexture=(width,height,draw)=>{
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
};
// A dark sign with white lettering (the TTC's style).
const signBoard=text=>canvasTexture(1024,128,(ctx,w,h)=>{
  ctx.fillStyle='#17191c';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f6f4ee';ctx.font='700 74px "Helvetica Neue",Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,w/2,h/2+4,w-60);
});
const redSign=()=>canvasTexture(256,256,(ctx,w,h)=>{
  ctx.fillStyle='#d3241b';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#f3d6d2';ctx.lineWidth=6;ctx.strokeRect(8,8,w-16,h-16);
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 104px "Helvetica Neue",Arial,sans-serif';ctx.fillText('TTC',w/2,98);
  ctx.font='700 46px "Helvetica Neue",Arial,sans-serif';ctx.fillText('SUBWAY',w/2,178);
});
// The totem's panel: the lines that call here, with their colours, and the station's name.
const totemPanel=(name,lines)=>canvasTexture(256,512,(ctx,w,h)=>{
  ctx.fillStyle='#1d2024';ctx.fillRect(0,0,w,h);
  ctx.textBaseline='middle';
  lines.slice(0,2).forEach((line,i)=>{
    const y=46+i*70;
    ctx.fillStyle=line.color;ctx.beginPath();ctx.arc(40,y,26,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=line.id===1?'#1d2024':'#fff';ctx.font='900 34px Arial,sans-serif';ctx.textAlign='center';ctx.fillText(String(line.id),40,y+2);
    ctx.fillStyle='#f6f4ee';ctx.textAlign='left';ctx.font='700 25px Arial,sans-serif';ctx.fillText(line.name.replace(/^Line \d /,''),78,y,166);
  });
  ctx.fillStyle='#f6f4ee';ctx.font='700 30px Arial,sans-serif';ctx.textAlign='left';ctx.fillText(name,20,196,226);
  ctx.fillStyle='#e9e6dc';ctx.fillRect(18,236,220,250);
  ctx.strokeStyle='#2f7d4f';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(34,420);ctx.lineTo(120,372);ctx.lineTo(220,330);ctx.stroke();
  ctx.strokeStyle='#e0aa00';ctx.beginPath();ctx.moveTo(120,262);ctx.lineTo(120,372);ctx.lineTo(176,460);ctx.stroke();
});

function labelSprite(text){
  const texture=canvasTexture(Math.ceil(text.length*24)+64,64,(ctx,width)=>{
    ctx.font='700 34px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.fillStyle='rgba(18,34,58,.82)';ctx.beginPath();ctx.roundRect(2,6,width-4,52,26);ctx.fill();
    ctx.lineWidth=3;ctx.strokeStyle='rgba(150,205,255,.95)';ctx.stroke();
    ctx.fillStyle='#f2f8ff';ctx.fillText(text,width/2,34,width-30);
  });
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,opacity:0});
  const sprite=new THREE.Sprite(material);sprite.scale.set(texture.image.width/64*.34,.34,1);sprite.renderOrder=7;
  return {sprite,dispose(){texture.dispose();material.dispose();}};
}

// The subway doorway, in its own frame: +z toward the street (where she comes from), x along the opening. Sizes in metres.
// Every geometry, material and texture it creates goes into `owned` so the portal can dispose them.
function stationDoor({name,lines,width,owned,glow}){
  const group=new THREE.Group();group.name='portal:station-door';
  const own=item=>{owned.push(item);return item;};
  const dark=own(new THREE.MeshStandardMaterial({color:0x3b4046,roughness:.55,metalness:.25}));
  const trim=own(new THREE.MeshStandardMaterial({color:0x8a8f95,roughness:.5,metalness:.3}));
  const box=(w,h,d,material,x,y,z)=>{const m=new THREE.Mesh(own(new THREE.BoxGeometry(w,h,d)),material);m.position.set(x,y,z);group.add(m);return m;};
  const plane=(w,h,material,x,y,z,rotX=0)=>{const m=new THREE.Mesh(own(new THREE.PlaneGeometry(w,h)),material);m.position.set(x,y,z);m.rotation.x=rotX;group.add(m);return m;};
  const open=2.75,half=width/2,upper=name.toUpperCase();
  // Surround: two pilasters and a header, the opening outlined in light.
  for(const s of [-1,1])box(.5,3.2,.6,dark,s*(half+.25),1.6,0);
  box(width+1,.5,.6,dark,0,open+.25,0);
  for(const s of [-1,1])box(.06,open,.06,glow,s*(half-.03),open/2,.3);
  box(width,.06,.06,glow,0,open-.03,.3);
  const header=own(new THREE.MeshBasicMaterial({map:own(signBoard('SUBWAY · '+upper+' STATION'))}));
  plane(width+.8,.36,header,0,open+.24,.305);
  // Canopy over the walk, with downlights.
  box(width+2.2,.16,2.0,dark,0,3.3,.9);
  box(width+2.3,.05,2.1,trim,0,3.4,.9);
  const light=own(new THREE.MeshBasicMaterial({color:0xfff2cf})),disc=own(new THREE.CircleGeometry(.1,14));
  for(const x of [-1,0,1])for(const z of [.5,1.4]){const d=new THREE.Mesh(disc,light);d.position.set(x*width/2.4,3.215,z);d.rotation.x=Math.PI/2;group.add(d);}
  // The big fascia sign above, with the roundel.
  box(width+2.4,.62,.22,dark,0,4.05,-.05);
  const fascia=own(new THREE.MeshBasicMaterial({map:own(signBoard('SUBWAY · '+upper+' STATION'))}));
  plane(width+1.5,.48,fascia,-.45,4.05,.07);
  const roundel=own(new THREE.MeshBasicMaterial({map:own(canvasTexture(128,128,ctx=>{ctx.fillStyle='#d3241b';ctx.beginPath();ctx.arc(64,64,60,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='900 40px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TTC',64,68);})),transparent:true}));
  plane(.5,.5,roundel,half+1.0,4.05,.07);
  // The red TTC sign on a bracket and the line totem, to the right of the door.
  box(.5,.06,.06,dark,half+.78,2.62,.4);
  const red=own(new THREE.MeshBasicMaterial({map:own(redSign()),side:THREE.DoubleSide}));
  plane(.78,.78,red,half+1.15,2.62,.4);
  box(.62,1.9,.24,dark,half+.85,.95,.6);
  const panel=own(new THREE.MeshBasicMaterial({map:own(totemPanel(name,lines))}));
  plane(.5,1.0,panel,half+.85,1.18,.725);
  // Yellow tactile paving across the approach.
  const tactile=own(new THREE.MeshBasicMaterial({color:0xd9a41c,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  plane(width+1.2,.5,tactile,0,.03,1.9,-Math.PI/2);
  return group;
}

// `box` is the aura box of regions.js (centre, yaw, halfAlong, halfAcross, height). `radius` (variant 'ring'): the touch circle.
// `facing` [x, z]: the way out of the entrance, toward the street (subway). `station`: {name, lines:[{id,name,color}]} (subway).
export function buildPortal({box,variant='park',label=null,radius=null,facing=null,station=null,beacon=true}){
  const style={...(PORTAL_VARIANTS[variant]??PORTAL_VARIANTS.park),...(beacon?{}:{beacon:0})}; // beacon:false drops the column of light (it turns white on bright sand)
  const aura=buildGateAura(variant==='ring'?{...box,halfAlong:radius??box.halfAlong,halfAcross:radius??box.halfAcross,height:.1}:box,{style:variant==='ring'?'veil':'swirl'});
  const root=new THREE.Group();root.name='toronto:portal:'+variant;root.add(aura.root);
  const owned=[];
  const glow=new THREE.MeshBasicMaterial({color:0xcfeaff,transparent:true,opacity:.7,depthWrite:false});owned.push(glow);
  const around=new THREE.Group();around.position.set(box.center[0],0,box.center[1]);around.rotation.y=box.yaw;root.add(around);
  if(style.frame){
    const {color,width,lift}=style.frame,w=box.halfAlong*2+width,h=box.height,wood=new THREE.MeshStandardMaterial({color,roughness:.7,metalness:.3});owned.push(wood);
    const post=new THREE.BoxGeometry(width,h,width),lintel=new THREE.BoxGeometry(w,width,width);owned.push(post,lintel);
    for(const s of [-1,1]){const p=new THREE.Mesh(post,wood);p.position.set(s*(w-width)/2,h/2+lift,0);around.add(p);}
    const l=new THREE.Mesh(lintel,wood);l.position.set(0,h+lift+width/2,0);around.add(l);
  }
  if(style.outline){
    // A thin line of light along both sides and the top of the opening.
    const h=box.height,w=box.halfAlong*2,edge=new THREE.BoxGeometry(.04,h,.04),top=new THREE.BoxGeometry(w,.04,.04);owned.push(edge,top);
    for(const s of [-1,1]){const e=new THREE.Mesh(edge,glow);e.position.set(s*(w/2-.02),h/2+.02,0);around.add(e);}
    const t=new THREE.Mesh(top,glow);t.position.set(0,h,0);around.add(t);
  }
  // Spec 0248: a blue threshold stays legible on bright pavement and snow. No dynamic lights.
  let threshold=null;
  if(style.station){
    const geometry=new THREE.RingGeometry(.95,1.16,32);
    const material=new THREE.MeshBasicMaterial({color:0x319bd5,transparent:true,opacity:.9,
      side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    owned.push(geometry,material);
    threshold=new THREE.Mesh(geometry,material);threshold.name='portal:interactive-threshold';
    threshold.rotation.x=-Math.PI/2;threshold.position.set(0,.16,.12);threshold.renderOrder=6;around.add(threshold);
  }
  // The column of light: two crossed planes, additive, taller than any wall of the entrance.
  const map=columnTexture();let column=null;
  if(map&&style.beacon){
    const geometry=new THREE.PlaneGeometry(variant==='ring'?radius*1.2:box.halfAlong*1.6,style.beacon).translate(0,style.beacon/2,0);
    const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,opacity:.5});
    owned.push(geometry,material);
    column=new THREE.Group();
    const a=new THREE.Mesh(geometry,material),b=a.clone();b.rotation.y=Math.PI/2;
    a.renderOrder=b.renderOrder=5;column.add(a,b);around.add(column);column.userData.material=material;
  }
  // Particles rising through the portal (one small Points object, moved only while she is near).
  let particles=null;
  if(style.particles){
    const count=style.particles,spread=variant==='ring'?radius*.7:box.halfAlong*.8,rise=variant==='ring'?3.4:box.height+.6;
    const seeds=Array.from({length:count},()=>({x:(Math.random()*2-1)*spread,z:(Math.random()*2-1)*(variant==='ring'?spread:.5),phase:Math.random(),speed:.18+Math.random()*.22}));
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
    const dot=typeof document==='undefined'?null:canvasTexture(32,32,(ctx,w,h)=>{const g=ctx.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);});if(dot)owned.push(dot);
    const material=new THREE.PointsMaterial({map:dot??null,color:0xcfeaff,size:.14,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
    owned.push(geometry,material);
    const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=6;around.add(points);
    particles={seeds,rise,geometry};
  }
  // The subway doorway is built the first time she comes within 70 m (a map holds dozens of portals).
  let door=null;
  const buildDoor=()=>{
    if(door||!style.station||!station||typeof document==='undefined')return;
    const doorOwned=[],[fx,fz]=facing??[0,1];
    const group=stationDoor({name:station.name,lines:station.lines,width:box.halfAlong*2,owned:doorOwned,glow});
    group.position.set(box.center[0],0,box.center[1]);group.rotation.y=Math.atan2(fx,fz);
    root.add(group);door={group,owned:doorOwned};
  };
  let sprite=null;
  const labelHeight=variant==='ring'?3.4:variant==='metro'?2.05:box.height+.7;
  const place=text=>{
    if(!text||typeof document==='undefined')return;
    sprite=labelSprite(text);sprite.sprite.position.set(0,labelHeight,style.station ? .4 : 0);around.add(sprite.sprite);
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
      glow.opacity=.55+.2*nearAmount+.25*(inside?1:0)+.06*Math.sin(time*2);
      if(threshold)threshold.material.opacity=.78+nearAmount*.12+.06*Math.sin(time*2);
      if(column)column.userData.material.opacity=(.4+.12*Math.sin(time*1.7))*(1+nearAmount*.5)*(distance<LABEL_FADE.hide?1:0);
      if(distance<LABEL_FADE.build)buildDoor();
      if(label&&!sprite&&distance<LABEL_FADE.show)place(label);
      if(particles&&distance<LABEL_FADE.build){
        const array=particles.geometry.attributes.position.array;
        particles.seeds.forEach((p,i)=>{const t=(p.phase+time*p.speed)%1;array[i*3]=p.x+Math.sin(time+i)*.08;array[i*3+1]=t*particles.rise;array[i*3+2]=p.z;});
        particles.geometry.attributes.position.needsUpdate=true;
      }
      if(sprite){
        const o=labelOpacity(distance);sprite.sprite.material.opacity=o;sprite.sprite.visible=o>0;
        sprite.sprite.position.y=labelHeight+.05*Math.sin(time*1.6);
      }
      root.visible=distance<LABEL_FADE.hide;
    },
    get touching(){return touching;},
    dispose(){root.removeFromParent();aura.dispose();sprite?.dispose();door?.owned.forEach(item=>item.dispose());for(const item of owned)item.dispose();},
  };
}
