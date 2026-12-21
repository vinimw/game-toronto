// A black vintage touring car of the late 1920s (docs/specs/0085, revisão 2): the owner asked for the old black car
// shown at Casa Loma. Which car it is was not identified, so this is a generic period sedan drawn from general knowledge
// of the era, ESTIMATED in every dimension: long bonnet behind an upright chrome radiator, separate sweeping wings,
// running boards, wire-spoked wheels, drum headlamps on a bar, a spare wheel on the boot, an upright glasshouse.
// Original geometry; no photo was used. Local frame: x along the car (bonnet at +x), y up, z across; origin on the
// ground under its middle. Smooth bodywork: extruded side profiles with bevelled edges, lathed lamps, torus tyres.
import * as THREE from 'three';
import {mat} from './lib.mjs';

export const CAR={
  paint:mat('car-black-paint',0x131417,{roughness:.22,metalness:.15}),
  chrome:mat('car-chrome',0xd5d8dc,{roughness:.18,metalness:.15}),
  tyre:mat('car-tyre',0x1c1c1c,{roughness:.9}),
  glass:mat('car-glass',0x2b343b,{roughness:.08,metalness:.15}),
  leather:mat('car-leather',0x3b2a22,{roughness:.7}),
  lamp:mat('lighting:car-lamp',0xf6edd2,{roughness:.3,emissive:0x5a5038}),
  board:mat('car-running-board',0x2a2a2a,{roughness:.85}),
};
const BOX=new THREE.BoxGeometry(1,1,1);
const shape=pts=>{const s=new THREE.Shape();s.moveTo(...pts[0]);for(const p of pts.slice(1))p.length===2?s.lineTo(...p):s.quadraticCurveTo(...p);return s;};
// A side profile (x, y) extruded across the car, centred on z, with rounded edges.
const slab=(pts,width,bevel=.05)=>{const g=new THREE.ExtrudeGeometry(shape(pts),{depth:width-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:10});
  g.translate(0,0,-(width-2*bevel)/2);return g;};

export function addVintageCar(B,[x,z],yaw,y,{near=true}={}){
  const base=new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(yaw));
  const put=(m,g,tx=0,ty=0,tz=0,s=[1,1,1],r=null)=>{const t=base.clone().multiply(new THREE.Matrix4().makeTranslation(tx,ty,tz));
    if(r)t.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)));B.add(m,g,t.multiply(new THREE.Matrix4().makeScale(...s)));};
  const R=.42; // wheel radius (tyre outer)
  const wheels=[[1.55,.72],[1.55,-.72],[-1.45,.72],[-1.45,-.72]];
  // Body: bonnet, scuttle and the upright saloon with its boot, one smooth side profile.
  put(CAR.paint,slab([[-2.35,.62],[-2.35,1.15],[-2.2,1.3,-2.05,1.32],[-1.85,1.32],[-1.85,1.98],[-1.75,2.06,-1.6,2.07],[.35,2.07],[.5,2.06,.55,1.95],[.62,1.45],
    [.75,1.38],[2.05,1.33],[2.15,1.3,2.15,1.2],[2.15,.72],[2.0,.62]],1.5,.06));
  if(near){
    // Glasshouse: side windows in three lights, the split windscreen, a rear window.
    for(const s of [-1,1]){for(const [cx,w] of [[-1.25,.8],[-.38,.75],[.3,.42]])put(CAR.glass,BOX,cx,1.66,s*.756,[w,.5,.02]);
      for(const cx of [-1.66,-.82,.04,.53])put(CAR.paint,BOX,cx,1.66,s*.758,[.07,.52,.02]);}
    put(CAR.glass,BOX,.6,1.68,0,[.03,.46,1.28],[0,0,-.13]);put(CAR.chrome,BOX,.6,1.68,0,[.04,.5,.03],[0,0,-.13]);
    put(CAR.glass,BOX,-1.88,1.7,0,[.02,.3,.7]);
    // Bonnet louvres and the chrome waist line; door handles.
    for(const s of [-1,1]){for(let i=0;i<7;i++)put(CAR.chrome,BOX,1.0+i*.13,1.08,s*.755,[.05,.24,.012]);
      put(CAR.chrome,BOX,-.1,1.36,s*.757,[4.4,.025,.012]);for(const cx of [-.9,.05])put(CAR.chrome,BOX,cx,1.3,s*.77,[.12,.03,.03]);}
  }
  // Radiator: a tall chrome shell with a dark core, the cap and a mascot.
  put(CAR.chrome,slab([[0,.62],[0,1.36],[.06,1.42,.16,1.42],[.16,.62]],1.0,.03),2.1,0,0);
  if(near){put(CAR.board,BOX,2.27,.98,0,[.02,.66,.82]);for(let i=0;i<9;i++)put(CAR.chrome,BOX,2.28,.98,-.36+i*.09,[.015,.64,.012]);
    put(CAR.chrome,new THREE.CylinderGeometry(.04,.05,.06,12),2.18,1.45,0);put(CAR.chrome,new THREE.SphereGeometry(.05,10,8),2.18,1.53,0,[1,1.4,.6]);}
  // Wings: front wings sweep from over the wheel down to the running board; rear wings are shorter. Running boards.
  for(const s of [-1,1]){
    put(CAR.paint,slab([[2.3,.82],[2.25,1.0,1.95,1.05],[1.55,1.07],[1.1,1.02,.95,.78],[.75,.55],[.55,.5],[.55,.46],[.8,.5],[1.05,.86,1.55,.98],[2.0,.96,2.15,.8]],.36,.04),0,0,s*.72);
    put(CAR.paint,slab([[-.75,.5],[-.95,.86,-1.45,.98],[-1.9,.98,-2.1,.75],[-2.15,.6],[-2.05,.6],[-1.9,.88,-1.45,.9],[-1.0,.88,-.85,.5]],.36,.04),0,0,s*.72);
    put(CAR.board,BOX,-.1,.5,s*.82,[1.5,.04,.26]);if(near)for(let i=0;i<4;i++)put(CAR.chrome,BOX,-.1,.523,s*(.72+i*.06),[1.44,.008,.012]);
  }
  // Wheels: a tyre, a chrome hub and wire spokes (near), black wheel discs (far).
  const tyre=new THREE.TorusGeometry(R-.09,.09,near?10:6,near?24:12),hub=new THREE.CylinderGeometry(.11,.13,.12,near?16:8);
  for(const [wx,wz] of wheels){put(CAR.tyre,tyre,wx,R,wz);put(CAR.chrome,hub,wx,R,wz+Math.sign(wz)*.04,[1,1,1],[Math.PI/2,0,0]);
    if(near)for(let i=0;i<12;i++){const a=i/12*Math.PI*2;put(CAR.chrome,BOX,wx+Math.cos(a)*.15,R+Math.sin(a)*.15,wz,[.3,.012,.012],[0,0,a]);}
    else put(CAR.paint,new THREE.CylinderGeometry(R-.12,R-.12,.06,10),wx,R,wz,[1,1,1],[Math.PI/2,0,0]);}
  // Spare wheel on the boot, axle beams under the body.
  put(CAR.tyre,tyre,-2.47,.98,0,[1,1,1],[0,Math.PI/2,0]);put(CAR.paint,new THREE.CylinderGeometry(.3,.3,.1,16),-2.47,.98,0,[1,1,1],[0,0,Math.PI/2]);
  for(const ax of [1.55,-1.45])put(CAR.board,BOX,ax,R,0,[.1,.1,1.3]);
  // Drum headlamps on a chrome bar, small side lamps, bumpers front and back, a tail lamp.
  for(const s of [-1,1]){
    const lamp=new THREE.LatheGeometry([[0,-.12],[.1,-.11],[.14,-.05],[.15,0],[.155,.03],[0,.03]].map(([r,h])=>new THREE.Vector2(r,h)),near?16:8);
    put(CAR.chrome,lamp,2.32,1.2,s*.42,[1,1,1],[0,0,-Math.PI/2]);put(CAR.lamp,new THREE.CircleGeometry(.14,near?16:8),2.355,1.2,s*.42,[1,1,1],[0,Math.PI/2,0]);
    if(near){put(CAR.chrome,new THREE.SphereGeometry(.06,10,8),.72,1.5,s*.78);put(CAR.chrome,BOX,-2.3,.98,s*.62,[.05,.08,.12]);}
  }
  put(CAR.chrome,BOX,2.32,1.2,0,[.04,.04,.7]);
  put(CAR.chrome,new THREE.CapsuleGeometry(.04,1.6,4,8),2.55,.58,0,[1,1,1],[Math.PI/2,0,0]);put(CAR.chrome,new THREE.CapsuleGeometry(.04,1.6,4,8),-2.62,.6,0,[1,1,1],[Math.PI/2,0,0]);
  for(const s of [-1,1]){put(CAR.chrome,BOX,2.42,.6,s*.5,[.24,.04,.04]);put(CAR.chrome,BOX,-2.5,.6,s*.5,[.24,.04,.04]);}
  // Inside, through the glass: the steering wheel and the bench seats.
  if(near){put(CAR.board,new THREE.TorusGeometry(.2,.018,6,20),.25,1.42,.35,[1,1,1],[0,Math.PI/2+.45,0]);
    put(CAR.leather,BOX,-.25,1.12,0,[.5,.5,1.4]);put(CAR.leather,BOX,-1.35,1.12,0,[.6,.55,1.4]);}
}
