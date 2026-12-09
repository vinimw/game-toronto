import * as THREE from 'three';
import {KIND,compose} from './dressing-mesher.js';

// Zoo animals modelled from smooth ellipsoids and tapered limbs, merged into the
// shared vertex-coloured props mesh. Every animal faces +X in its own space;
// colours are only illustrative and the pelt noise comes from the `fur` surface
// kind in the props shader. Anatomy and poses are stylised, not measured.
const ball3=new THREE.IcosahedronGeometry(1,3),ball0=new THREE.IcosahedronGeometry(1,0),ball2=new THREE.IcosahedronGeometry(1,2),ball1=new THREE.IcosahedronGeometry(1,1);
const tube5=new THREE.CylinderGeometry(1,1,1,5,1,true),tube7=new THREE.CylinderGeometry(1,1,1,7,1,true);
const up=new THREE.Vector3(0,1,0),tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpQ=new THREE.Quaternion();

// Light belly and shaded back from the vertex normal: cheap volume under the sun.
function pelt(belly){
  const lower=new THREE.Color(belly);
  return (point,normal,[r,g,b])=>{
    const t=1-THREE.MathUtils.smoothstep(normal.y,-.7,.2),k=.82+.24*THREE.MathUtils.smoothstep(normal.y,-.4,.9);
    return [(r+(lower.r-r)*t)*k,(g+(lower.g-g)*t)*k,(b+(lower.b-b)*t)*k];
  };
}

// Rigid rig shared by every animal: each part of the model follows one bone and
// `rig.pivots` records where that bone turns. Bones are laid out as
// body > (neck > head, four legs, tail, extra), so the same animator drives all.
export const BONE={body:0,neck:1,head:2,legFL:3,legFR:4,legBL:5,legBR:6,tail:7,extra:8};
export const BONE_PARENT=[-1,0,1,0,0,0,0,0,0];
const newRig=()=>({pivots:Array.from({length:9},()=>[0,0,0]),graze:{neck:-.8,head:-.4},legLength:.7});

class Kit{
  constructor(mesher,base,ground,bone=BONE.body,rig=newRig()){this.mesher=mesher;this.base=base;this.ground=ground;this.bone=bone;this.rig=rig;}
  frame(base){return new Kit(this.mesher,base,this.ground,this.bone,this.rig);}
  use(bone,pivot){this.bone=bone;if(pivot)this.rig.pivots[bone]=pivot.slice();return this;}
  at(position,rotation=[0,0,0]){
    return this.frame(compose(this.base,position,rotation));
  }
  blob([x,y,z],[rx,ry,rz],color,{rot=[0,0,0],detail=1,belly=null,kind=KIND.fur,ground=false}={}){
    this.mesher.add(detail>=3?ball3:detail>=2?ball2:detail<=0?ball0:ball1,compose(this.base,[x,y,z],rot,[rx,ry,rz]),color,
      {kind,paint:belly===null?null:pelt(belly),ground:ground?this.ground:null,bone:this.bone});
  }
  // Tapered cylinder between two points of the local frame.
  limb(a,b,r0,r1,color,{sides=7,kind=KIND.fur,ground=false}={}){
    tmpA.set(...a);tmpB.set(...b).sub(tmpA);
    const length=tmpB.length()||1e-4;
    tmpQ.setFromUnitVectors(up,tmpB.clone().normalize());
    const local=new THREE.Matrix4().compose(tmpA.clone().addScaledVector(tmpB,.5),tmpQ,new THREE.Vector3(1,length,1));
    const geometry=(sides>5?tube7:tube5).clone();
    const position=geometry.attributes.position;
    // Cylinder y runs -.5..+.5: bottom takes r0 (at `a`), top takes r1 (at `b`).
    for(let i=0;i<position.count;i++){
      const radius=position.getY(i)>0?r1:r0;
      position.setX(i,position.getX(i)*radius);position.setZ(i,position.getZ(i)*radius);
    }
    geometry.computeVertexNormals();
    this.mesher.add(geometry,this.base.clone().multiply(local),color,{kind,ground:ground?this.ground:null,bone:this.bone});
    geometry.dispose();
  }
  // A chain of tapering limbs through points: horns, antlers, necks, tails.
  chain(points,r0,r1,color,options){
    const n=points.length-1;
    for(let i=0;i<n;i++){
      const t0=r0+(r1-r0)*i/n,t1=r0+(r1-r0)*(i+1)/n;
      this.limb(points[i],points[i+1],t0,t1,color,options);
    }
  }
  eye([x,y,z],size=.028){
    this.blob([x,y,z],[size,size,size*.8],0x14100d,{detail:0,kind:KIND.iron});
  }
}

// A leg from hip to hoof with a bent middle joint.
function leg(kit,hip,knee,foot,[rTop,rLow],coat,hoof,side=1){
  const [hx,hy,hz]=hip,[kx,ky,kz]=knee,[fx,fy,fz]=foot;
  kit.limb([hx,hy,hz],[kx,ky,kz],rTop,(rTop+rLow)*.55,coat,{ground:true});
  kit.limb([kx,ky,kz],[fx,fy+.06,fz],(rTop+rLow)*.55,rLow,coat,{ground:true});
  kit.blob([kx,ky,kz],[rLow*1.25,rLow*1.2,rLow*1.15],coat,{detail:0,ground:true});
  kit.blob([fx+rLow*.5,fy+.035,fz],[rLow*1.9,.04+rLow*.5,rLow*1.35],hoof,{detail:0,kind:KIND.iron,ground:true});
  void side;
}

// Head frame helper: skull, muzzle, nose, eyes, ears; species add horns on top.
function head(kit,{skull,snout,color,nose=0x2a2019,ear=null,earColor=color,eyeY=.35}){
  const [hl,hh,hw]=skull;
  kit.blob([hl*.2,0,0],skull,color,{detail:hl>.25?2:1});
  const [sl,sh,sw]=snout;
  kit.blob([hl*.85,-hh*.3,0],[sl,sh,sw],color,{detail:1});
  kit.blob([hl*.85+sl*.82,-hh*.28,0],[sl*.32,sh*.8,sw*.82],nose,{detail:0,kind:KIND.iron});
  for(const s of [-1,1]){
    kit.eye([hl*.55,hh*eyeY,s*hw*.86],Math.max(.02,hh*.13));
    if(ear){
      const [el,ew,tilt,lift=.75]=ear;
      kit.blob([-hl*.05,hh*lift,s*hw*.8],[ew,el,ew*.4],earColor,{detail:0,rot:[s*tilt,0,s*.25]});
    }
  }
}

// Generic walking quadruped, built in a neutral standing pose. All lengths in
// metres, animal faces +X. Grazing, looking around and walking are bone motions.
function quadruped(kit,_options,s){
  const [bl,bh,bw]=s.body,by=s.legFront+s.legOffset;
  const belly=s.belly??s.coat;
  kit.use(BONE.body);
  kit.blob([0,by,0],[bl,bh,bw],s.coat,{belly,detail:s.bodyDetail??2});
  kit.blob([bl*.5,by+(s.chestLift??0),0],[bl*.55,bh*1.04,bw*1.02],s.front??s.coat,{belly,detail:1});
  kit.blob([-bl*.55,by+(s.rumpLift??.02),0],[bl*.55,bh*1.02,bw*1.04],s.rear??s.coat,{belly,detail:1});
  // Legs: front pair under the chest, hind pair under the rump with a backward hock.
  const fz=bw*.62,fx=bl*.52,rx=-bl*.55,hoof=s.hoof??0x2b2119,legColor=s.legColor??s.coat;
  for(const side of [-1,1]){
    const index=side<0?0:1;
    const frontHip=[fx,by-bh*.4,side*fz];
    kit.use(BONE.legFL+index,frontHip);
    leg(kit,frontHip,[fx+.01,s.legFront*.5,side*fz*1.04],[fx+.03,0,side*fz*1.05],s.legFrontR,legColor,hoof);
    const rearHip=[rx,by-bh*.35,side*fz];
    kit.use(BONE.legBL+index,rearHip);
    leg(kit,rearHip,[rx-.08,s.legBack*.52,side*fz*1.05],[rx+.02,0,side*fz*1.06],s.legBackR,legColor,hoof);
  }
  // Neck and head.
  const base=[bl*.78,by+bh*(s.neckLift??.25),0],reach=s.neckLength;
  const tip=[base[0]+Math.cos(s.neck)*reach,base[1]+Math.sin(s.neck)*reach,0];
  const mid=[(base[0]+tip[0])/2,(base[1]+tip[1])/2+.02,0];
  kit.use(BONE.neck,base);
  kit.chain([base,mid,tip],s.neckR[0],s.neckR[1],s.neckColor??s.coat);
  kit.blob(base,[s.neckR[0]*1.05,s.neckR[0]*1.05,s.neckR[0]*1.05],s.neckColor??s.coat,{detail:1});
  const pitch=s.headPitch??-.35;
  const face=kit.at(tip,[0,0,pitch]).use(BONE.head,tip);
  head(face,{skull:s.skull,snout:s.snout,color:s.headColor??s.coat,nose:s.nose,ear:s.ear,earColor:s.earColor,eyeY:s.eyeY});
  s.headExtras?.(face);
  kit.rig.graze={neck:s.neckGraze-s.neck,head:(s.grazePitch??-1.05)-pitch};
  kit.rig.legLength=s.legFront;
  // Tail.
  const tail=s.tail??{length:.25,r:.04,up:.4,color:s.coat},root=[-bl*.95,by+bh*.35,0];
  kit.use(BONE.tail,root);
  kit.chain([root,[-bl*.95-tail.length*.5,by+bh*.35+tail.up*tail.length*.3,0],[-bl*.95-tail.length,by+bh*.35-(tail.droop??.05),0]],
    tail.r,tail.r*.6,tail.color??s.coat);
  if(tail.tuft)kit.blob([-bl*.95-tail.length,by+bh*.35-(tail.droop??.05)-.04,0],[tail.r*1.5,tail.r*2.6,tail.r*1.4],tail.tuft,{detail:1});
  kit.use(BONE.body);
  s.bodyExtras?.(kit,{by,bl,bh,bw});
}

// Curled horn: a spiral that leaves the skull and sweeps back, around and forward.
function horn(kit,side,{r=.05,radius=.16,turns=.9,color=0xa08868,lift=0,flat=1}){
  const points=[];
  for(let i=0;i<=8;i++){
    const t=i/8,a=t*Math.PI*2*turns;
    points.push([-Math.sin(a)*radius*.8-.02,lift+radius*(1-Math.cos(a))*.9,side*(radius*.5+t*radius*.9*flat)]);
  }
  kit.chain(points,r,r*.35,color,{sides:5,kind:KIND.fur});
}

const bisonCoat=0x65462c,bisonDark=0x43301f;
const species={
  bison(kit,o){
    quadruped(kit,o,{
      body:[.72,.55,.5],legFront:.62,legOffset:.1,legBack:.6,legFrontR:[.15,.085],legBackR:[.11,.07],
      bodyDetail:2,coat:bisonCoat,front:bisonDark,rear:0x80603f,belly:0x3a2b1d,legColor:bisonDark,neck:-.15,neckGraze:-.75,neckLength:.5,neckR:[.34,.28],
      neckColor:bisonDark,skull:[.34,.3,.27],snout:[.18,.16,.17],headColor:0x4a3624,ear:[.13,.07,.7,.9],
      headPitch:-.5,tail:{length:.5,r:.035,up:-.3,droop:.3,tuft:0x33251a},neckLift:.55,eyeY:.2,
      headExtras(face){
        face.blob([.05,-.26,0],[.18,.34,.2],0x33241a,{detail:1});               // beard
        face.blob([-.05,.34,0],[.34,.2,.3],0x55402b,{detail:1});                // forelock
        for(const s of [-1,1])horn(face,s,{r:.045,radius:.17,turns:.55,color:0x2c2723,lift:.32});
      },
      bodyExtras(kit2,{by,bl}){
        kit2.blob([bl*.5,by+.55,0],[.6,.42,.46],bisonDark,{belly:0x2c2016,detail:2});    // hump
        kit2.blob([bl*.25,by+.25,0],[.55,.48,.58],0x4d3826,{detail:1});         // shoulder mane
      },
    });
  },
  reindeer(kit,o){
    quadruped(kit,o,{
      body:[.52,.27,.2],legFront:.72,legOffset:.12,legBack:.7,legFrontR:[.055,.032],legBackR:[.065,.03],
      coat:0x8c7863,belly:0xe8dfce,front:0xb9a78f,neck:.95,neckGraze:-.55,neckLength:.5,neckR:[.1,.07],neckColor:0xd8cbb7,
      skull:[.2,.12,.1],snout:[.15,.08,.07],headColor:0x7d6a58,nose:0x1c1410,ear:[.1,.045,.7,.7],eyeY:.4,
      tail:{length:.1,r:.04,up:.5,color:0xf1ead9,tuft:0xf1ead9},
      headExtras(face){
        const antler=0xbfa885;
        for(const s of [-1,1]){
          const beam=[[0,.1,s*.06],[-.12,.3,s*.1],[-.2,.58,s*.16],[-.12,.86,s*.18],[.04,1.08,s*.2]];
          face.chain(beam,.026,.012,antler,{sides:5,kind:KIND.fur});
          face.chain([beam[1],[beam[1][0]+.2,beam[1][1]+.12,s*.07],[beam[1][0]+.3,beam[1][1]+.26,s*.06]],.016,.007,antler,{sides:5,kind:KIND.fur});
          face.chain([beam[2],[beam[2][0]+.12,beam[2][1]+.12,s*.22],[beam[2][0]+.2,beam[2][1]+.3,s*.26]],.016,.007,antler,{sides:5,kind:KIND.fur});
          face.chain([beam[3],[beam[3][0]-.14,beam[3][1]+.1,s*.24],[beam[3][0]-.2,beam[3][1]+.26,s*.28]],.014,.006,antler,{sides:5,kind:KIND.fur});
        }
      },
    });
  },
  llama(kit,o){
    const coat=coatOf('llama',o.variant),pale=0xefe6d2;
    quadruped(kit,o,{
      body:[.5,.3,.22],legFront:.72,legOffset:.12,legBack:.7,legFrontR:[.06,.04],legBackR:[.07,.04],
      coat,belly:0xf1e8d4,legColor:coat,hoof:0x3a2d25,neck:1.2,neckGraze:-.5,neckLength:.82,neckR:[.12,.075],
      skull:[.16,.1,.085],snout:[.11,.065,.06],headColor:o.variant%2?0x3e312a:pale,earColor:coat,ear:[.14,.045,.2,.9],eyeY:.42,
      tail:{length:.2,r:.05,up:.8,color:coat},headPitch:-.25,
      bodyExtras(kit2,{by,bl}){
        // Wool tufts over the back and shoulders.
        kit2.blob([0,by+.1,0],[bl*.9,.26,.29],coat,{belly:0xf1e8d4,detail:1});
        kit2.blob([bl*.55,by+.18,0],[.22,.26,.26],coat,{detail:1});
      },
    });
  },
  yak(kit,o){
    const coat=0x4b4034,skirt=0x372d24;
    quadruped(kit,o,{
      body:[.72,.46,.45],legFront:.42,legOffset:.18,legBack:.42,legFrontR:[.12,.075],legBackR:[.12,.075],
      bodyDetail:2,coat,belly:0x2a221b,legColor:skirt,hoof:0x1c1612,neck:-.2,neckGraze:-.7,neckLength:.4,neckR:[.28,.22],
      skull:[.3,.26,.24],snout:[.16,.14,.14],headColor:0x3b3228,ear:[.12,.06,.7,.85],headPitch:-.45,eyeY:.25,
      tail:{length:.5,r:.04,up:-.4,droop:.35,tuft:skirt},
      headExtras(face){
        face.blob([0,.18,0],[.26,.18,.26],0x3a3026,{detail:1});
        for(const s of [-1,1]){
          const tip=[[0,.12,s*.2],[.04,.18,s*.42],[.14,.32,s*.55],[.22,.56,s*.55]];
          face.chain(tip,.065,.02,0xe3d8c0,{sides:6,kind:KIND.fur});
        }
      },
      bodyExtras(kit2,{by,bl}){
        // Long skirt of hair that hangs down both flanks.
        for(let i=0;i<9;i++){
          const x=-bl*.9+i*bl*.22,drop=.26+.1*Math.abs(Math.sin(i*2.3));
          for(const side of [-1,1])kit2.blob([x+side*.03,by-.2-drop*.4,side*.4],[.2,drop,.11],i%2?skirt:0x3f342a,{detail:0,rot:[side*.3,0,0]});
        }
        kit2.blob([bl*.35,by+.42,0],[.5,.3,.42],coat,{detail:1});
      },
    });
  },
  mouflon(kit,o){
    quadruped(kit,o,{
      body:[.38,.2,.17],legFront:.42,legOffset:.1,legBack:.4,legFrontR:[.04,.026],legBackR:[.045,.026],
      coat:0x7a4a2b,belly:0xe9dfce,hoof:0x2c2018,legColor:0x6d4328,neck:.5,neckGraze:-.7,neckLength:.28,neckR:[.1,.08],
      skull:[.14,.1,.075],snout:[.1,.06,.055],headColor:0x3a2a20,nose:0x120d0a,ear:[.07,.035,.5,.65],eyeY:.4,
      tail:{length:.1,r:.03,up:.3,color:0x7a4a2b},headPitch:-.45,
      headExtras(face){for(const s of [-1,1])horn(face,s,{r:.034,radius:.14,turns:1.05,color:0xa08868,lift:.08,flat:1.3});},
      bodyExtras(kit2,{by,bl}){
        kit2.blob([-.02,by+.1,0],[.3,.15,.16],0xe9dfce,{detail:1});               // pale saddle
        kit2.blob([bl*.55,by-.04,0],[.12,.15,.14],0xe9dfce,{detail:1});
      },
    });
  },
  barbary(kit,o){
    const coat=0xb08a5c,fringe=0xd5bd91;
    quadruped(kit,o,{
      body:[.42,.22,.19],legFront:.45,legOffset:.1,legBack:.44,legFrontR:[.045,.03],legBackR:[.05,.03],
      coat,belly:0xdcc9a3,hoof:0x3a2e22,legColor:0xa27f55,neck:.45,neckGraze:-.7,neckLength:.3,neckR:[.1,.085],
      skull:[.14,.1,.08],snout:[.1,.06,.06],headColor:0xa8855a,ear:[.07,.035,.4,.6],eyeY:.4,
      tail:{length:.12,r:.03,up:.2,color:coat},headPitch:-.4,
      headExtras(face){
        for(const s of [-1,1])face.chain([[-.02,.1,s*.07],[-.12,.2,s*.11],[-.26,.22,s*.13],[-.36,.12,s*.14]],.036,.012,0x8e7656,{sides:5});
      },
      bodyExtras(kit2,{by,bl}){
        // Long mane hanging from throat and chest, plus fringes on the forelegs.
        for(let i=0;i<4;i++)kit2.blob([bl*.6+i*.03,by-.18-i*.06,0],[.08,.2,.14],fringe,{detail:1,rot:[0,0,.2]});
        for(const side of [-1,1])kit2.blob([bl*.52,by-.35,side*.1],[.04,.18,.035],fringe,{detail:1});
      },
    });
  },
  capybara(kit,o){
    const coat=coatOf('capybara',o.variant);
    quadruped(kit,o,{
      body:[.46,.25,.23],legFront:.17,legOffset:.1,legBack:.16,legFrontR:[.05,.035],legBackR:[.055,.035],
      coat,belly:0xa88660,hoof:0x2b1f17,legColor:0x5b402b,neck:.1,neckGraze:-.2,neckLength:.15,neckR:[.17,.15],
      skull:[.23,.17,.145],snout:[.15,.13,.13],headColor:coat,nose:0x1d140f,ear:[.05,.04,.5,.95],eyeY:.55,
      tail:{length:.04,r:.02,up:0,color:coat},headPitch:-.1,grazePitch:-.5,neckLift:.1,
    });
  },
  emu(kit){
    const plume=0x5b4d40,skin=0x7e8f9d;
    kit.use(BONE.body);
    kit.blob([-.04,1.05,0],[.5,.4,.34],plume,{belly:0x3f352c,detail:2});
    kit.blob([-.4,.95,0],[.3,.3,.3],0x4c4036,{detail:1});
    kit.blob([.15,1.1,0],[.3,.28,.3],0x65564a,{detail:1});
    for(const [x,y,z,r] of [[-.2,1.28,.14,.2],[-.2,1.26,-.14,.2],[.1,1.3,.1,.17],[.1,1.3,-.1,.17],[-.35,1.05,.15,.18],[-.35,1.05,-.15,.18]])kit.blob([x,y,z],[r*1.4,r,r],0x6d5d4f,{detail:1,rot:[0,0,.3]});
    kit.blob([.38,1.2,0],[.14,.1,.14],plume,{detail:1});
    for(const side of [-1,1]){
      const z=side*.13;
      kit.use(BONE.legFL+(side<0?0:1),[-.02,.84,z]);
      kit.chain([[-.02,.82,z],[.05,.62,z*1.1],[.0,.38,z*1.15]],.07,.04,0x76695c,{ground:true});
      kit.chain([[0,.38,z*1.15],[.04,.2,z*1.2],[.05,.04,z*1.2]],.036,.028,skin,{ground:true});
      for(const t of [-.45,0,.45])kit.chain([[.05,.04,z*1.2],[.2,.015,z*1.2+t*.1]],.026,.016,0x5d5148,{sides:5,ground:true});
    }
    const neck=[[.32,1.22,0],[.45,1.55,0],[.5,1.88,0],[.58,2.02,0]];
    kit.use(BONE.neck,neck[0]);
    kit.chain(neck,.075,.04,skin);
    const tip=neck.at(-1),face=kit.at(tip,[0,0,-.25]).use(BONE.head,tip);
    face.blob([.04,0,0],[.1,.06,.06],0x3f3a36,{detail:1});
    face.blob([.14,-.01,0],[.07,.03,.04],0x2a2622,{detail:1,kind:KIND.iron});
    for(const s of [-1,1])face.eye([.05,.04,s*.055],.024);
    kit.rig.graze={neck:-1.2,head:-.5};kit.rig.legLength=.8;
  },
  peafowl(kit,{variant}){
    const male=variant===0,blue=0x1c4f93,green=0x2c6a47,brown=0x75604a,leg=0x8a7a6a,head=male?blue:0x8b7762;
    kit.use(BONE.body);
    for(const s of [-1,1]){
      kit.use(BONE.legFL+(s<0?0:1),[0,.42,s*.06]);
      kit.chain([[0,.4,s*.06],[.02,.2,s*.07],[.03,.02,s*.07]],.018,.012,leg,{sides:5,ground:true});
      for(const t of [-.4,0,.4])kit.chain([[.03,.02,s*.07],[.11,.01,s*.07+t*.05]],.012,.008,leg,{sides:5,ground:true});
    }
    kit.use(BONE.body);
    kit.blob([0,.52,0],[.28,.17,.14],male?blue:brown,{belly:male?0x113a6c:0xc4b49a,detail:1});
    kit.use(BONE.neck,[.18,.62,0]);
    kit.chain([[.18,.62,0],[.24,.8,0],[.26,.94,0]],.05,.028,head,{sides:6});
    const face=kit.at([.27,.97,0],[0,0,-.2]).use(BONE.head,[.27,.97,0]);
    kit.rig.graze={neck:-.95,head:-.35};kit.rig.legLength=.4;
    face.blob([.02,0,0],[.06,.045,.04],head,{detail:1});
    face.blob([.09,-.01,0],[.04,.015,.015],0xb8a88a,{detail:1,kind:KIND.iron});
    for(const s of [-1,1])face.eye([.03,.02,s*.035],.012);
    if(male){
      const crest=kit.frame(kit.base).use(BONE.head);
      for(let i=0;i<5;i++){const a=-.5+i*.25;crest.chain([[.27,1.0,0],[.27-.02*Math.sin(a),1.1,Math.sin(a)*.06],[.26,1.18,Math.sin(a)*.1]],.004,.004,0x1c4f93,{sides:5});crest.blob([.26,1.19,Math.sin(a)*.1],[.014,.018,.014],0x2a7bd0,{detail:1});}
      // Display fan: a scalloped ring of long feathers, each ending in a gold, blue and dark "eye".
      const greens=[0x2f6c45,0x3d7a4a,0x6f8a3c,0x2c5f4a];
      kit.use(BONE.extra,[-.2,.52,0]);
      for(let i=0;i<13;i++){
        const a=-1.2+i*.2,length=.78+.06*Math.cos(i*1.9),sa=Math.sin(a),ca=Math.cos(a);
        const centre=[-.2,.52+ca*length*.5,sa*length*.5];
        kit.blob(centre,[.014,length*.5,.05],greens[i%4],{detail:0,rot:[a,0,0]});
        const tip=[-.21,.52+ca*length*.97,sa*length*.97];
        kit.blob(tip,[.018,.065,.05],0xc89a3a,{detail:0,rot:[a,0,0]});
        kit.blob([tip[0]-.012,tip[1],tip[2]],[.016,.045,.034],0x2f86c9,{detail:0,rot:[a,0,0]});
      }
      kit.blob([-.2,.7,0],[.03,.4,.5],0x2c5f4a,{detail:1});
    }else{
      kit.use(BONE.tail,[-.22,.5,0]);
      kit.chain([[-.22,.5,0],[-.4,.42,0],[-.55,.3,0]],.06,.03,brown);
    }
  },
};

const coats={
  llama:[0xf1e6d0,0x8b5a36,0xd8c3a0,0x3b2e26,0xb98a5c],
  capybara:[0x8a6040,0x7d5838,0x94694a,0x86603f],
};
function coatOf(kind,variant){return coats[kind][variant%coats[kind].length];}

// Silhouette radius, used for the ground contact shade under each animal.
export const animalReach={bison:1.3,reindeer:1,llama:.95,yak:1.3,mouflon:.7,barbary:.75,capybara:.65,emu:.8,peafowl:.55};

// Adds one animal, in its own space, to `mesher` and returns its rig.
export function buildAnimal(mesher,kind,base,options={}){
  const kit=new Kit(mesher,base,base.elements[13]-.02);
  species[kind](kit,options);
  return kit.rig;
}
