// Spec 0127: the street front of the Teahouse condominium (501 Yonge St, OSM way 991383065), across from Kream. The generic condo wall ran down to
// the sidewalk; the real podium is red brick with tall paired windows at Maitland St and a dark curtain wall toward Alexander St, with one glass
// canopy over the shops along the whole front. ESTIMATED by eye: the bays, the heights and the colours. Shop names come from OSM's nodes and are
// set in plain letters. Everything hangs on the OSM walls: two merged meshes (solid, brick) and one sign quad batch, in one sector.
import * as THREE from 'three';
import {Batch,place,acquireTexture,canvas,canvasTexture} from './toronto-batch.js';

export const TEAHOUSE=991383065;
export const PODIUM_TOP=17.6;
const BRICK_TOP=14.2,CANOPY=4.35,FACE=.34;
// The towers over the podium: OSM parts with their mapped heights (the lot's outline is the podium, not a 52-storey block).
export const TEAHOUSE_PARTS=Object.freeze({991383053:88,991383054:64,991383055:88,991383063:171});

export const TEAHOUSE_SIGNS=Object.freeze({
  brick:[['HI BOWL','#1b1c1e','#ffffff'],['FIT4LESS','#1b1c1e','#f6c64a'],['FIREHOUSE SUBS','#1b1c1e','#e2452f']],
  glass:[['ME-VA-ME','#15181b','#f0ece2'],['INS MARKET','#15181b','#f0ece2'],['JAPADOG','#15181b','#e8503a'],['CLUTCH VAPE','#15181b','#f0ece2']],
});
const ALL_SIGNS=[...TEAHOUSE_SIGNS.brick,...TEAHOUSE_SIGNS.glass];

function signsTexture(){
  const [c,ctx]=canvas(512,512),h=512/8;
  ALL_SIGNS.forEach(([name,back,ink],i)=>{ctx.fillStyle=back;ctx.fillRect(0,i*h,512,h);ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`bold ${Math.round(h*.66)}px sans-serif`;ctx.fillText(name,256,(i+.53)*h,480);});
  return canvasTexture(c,{repeat:false,anisotropy:4});
}
// Running bond, 1.2 m x 1.2 m.
function brickTexture(size){
  const [c,ctx]=canvas(size,size),rows=16,cols=6,h=size/rows,w=size/cols;
  ctx.fillStyle='#7d6a5f';ctx.fillRect(0,0,size,size);
  for(let r=0;r<rows;r++)for(let k=-1;k<cols;k++){const s=.86+((k*7+r*13+r*r)%9)/9*.2;
    ctx.fillStyle=`rgb(${142*s|0},${90*s|0},${74*s|0})`;ctx.fillRect(k*w+(r%2)*w/2+1,r*h+1,w-2,h-1.5);if(r%2&&k===-1)ctx.fillRect((cols-1)*w+w/2+1,r*h+1,w/2,h-1.5);}
  return canvasTexture(c,{repeat:true,anisotropy:4});
}

// Which treatment each outline wall gets: brick at the north end and on Maitland St, glass to the south and on Alexander St; the alley side stays plain.
export function podiumWalls(plan){
  return plan.edges.filter(e=>e.length>=6).map(e=>{
    const [nx,nz]=e.normal,west=nx<-.8,north=nz<-.8&&e.mid[1]<-1275,south=nz>.8&&e.mid[1]>-1200;
    if(west)return {e,style:e.mid[1]<-1241?'brick':'glass',main:true};
    return north?{e,style:'brick'}:south?{e,style:'glass'}:{e,style:'plain'};
  });
}

export function buildTeahousePodium(plans,{quality='high'}={}){
  const plan=plans.find(p=>Number(p.osmId)===TEAHOUSE);if(!plan?.edges)return null;
  const solid=new Batch(),brick=new Batch(),signs=new Batch(),box=new THREE.BoxGeometry(1,1,1),low=quality==='low';
  const base=plan.base??0,DARK=0x24282c,GLASS=[0x3c5058,0x465c63,0x33464e],PANE=[0x7d9a9c,0x8ba8a8,0x6c8a90],lit=0xc9a872;
  const named={brick:0,glass:0};
  for(const {e,style,main} of podiumWalls(plan)){
    const L=e.length,d=[(e.b[0]-e.a[0])/L,(e.b[1]-e.a[1])/L],n=e.normal,yaw=-Math.atan2(d[1],d[0]);
    const bar=(t,y,out,[w,h,k],color,batch=solid)=>batch.add(box,place(e.a[0]+d[0]*t+n[0]*out,base+y,e.a[1]+d[1]*t+n[1]*out,yaw,[w,h,k]),color);
    const P=(t,y,out)=>[e.a[0]+d[0]*t+n[0]*out,base+y,e.a[1]+d[1]*t+n[1]*out];
    const masonry=(t0,t1,y0,y1,out)=>{ // a brick pier with its two reveals, the bond in world size
      const q=(a,b,o0,o1,u0,u1,normal)=>brick.quad(P(a,y0,o0),P(b,y0,o1),P(b,y1,o1),P(a,y1,o0),0xffffff,normal,[[u0/1.2,y0/1.2],[u1/1.2,y0/1.2],[u1/1.2,y1/1.2],[u0/1.2,y1/1.2]]);
      q(t0,t1,out,out,t0,t1,[n[0],0,n[1]]);q(t0,t0,.02,out,0,out,[-d[0],0,-d[1]]);q(t1,t1,.02,out,0,out,[d[0],0,d[1]]);
    };
    const hang=(t,width,name)=>{ // a shop's name on a board under the canopy's line
      const i=ALL_SIGNS.findIndex(s=>s[0]===name),v1=1-i/8,v0=1-(i+1)/8,h=width/7,y=3.42;
      const right=n[1]*d[0]-n[0]*d[1]>0?1:-1,a=t-right*width/2,b=t+right*width/2;
      signs.quad(P(a,y,FACE+.12),P(b,y,FACE+.12),P(b,y+h,FACE+.12),P(a,y+h,FACE+.12),0xffffff,[n[0],0,n[1]],[[0,v0],[1,v0],[1,v1],[0,v1]]);
    };
    bar(L/2,PODIUM_TOP/2-.2,.02,[L,PODIUM_TOP+.4,.1],style==='plain'?0x8d8f8e:DARK);
    if(style==='plain')continue;
    if(style==='brick'){
      // Bays of 8.8 m: a pair of tall windows between brick piers, the same rhythm at the sidewalk.
      const bays=Math.max(1,Math.round(L/8.8)),w=L/bays;
      for(let i=0;i<bays;i++){
        const o=i*w,win=w*.215,spots=[o+w*.29,o+w*.71],cuts=[o,spots[0]-win/2,spots[0]+win/2,spots[1]-win/2,spots[1]+win/2,o+w];
        for(let k=0;k<6;k+=2)masonry(cuts[k]+(k===0?.03:0),cuts[k+1]-(k===4?.03:0),-.6,BRICK_TOP,FACE);
        masonry(o+.03,o+w-.03,BRICK_TOP-.9,BRICK_TOP,FACE+.01);
        for(const [j,t] of spots.entries()){
          bar(t,(CANOPY+BRICK_TOP)/2,.1,[win,BRICK_TOP-CANOPY,.06],GLASS[(i+j)%3]);
          for(const y of [CANOPY+.5,7.3,10.4])bar(t,y,.15,[win,.14,.08],DARK);
          bar(t,(CANOPY+BRICK_TOP)/2,.15,[.08,BRICK_TOP-CANOPY,.08],DARK);
          bar(t,1.75,.1,[win,2.9,.06],(i+j)%3?0x2c3438:lit);bar(t,.25,.16,[win,.5,.1],DARK);
          if(!low)for(const s of [-1,0,1])bar(t+s*win*.48,1.75,.15,[.07,3,.08],DARK);
        }
        if(main&&i<3){const name=TEAHOUSE_SIGNS.brick[named.brick++];if(name)hang(spots[i%2],2.5,name[0]);}
      }
      bar(L/2,BRICK_TOP+.1,FACE*.6,[L,.24,FACE+.3],0x8b8f92);
      // The storey behind the brick: dark metal and a row of windows.
      const n5=Math.round(L/3);for(let i=0;i<n5;i++)bar((i+.5)*L/n5,BRICK_TOP+1.8,.1,[L/n5-.45,1.9,.06],PANE[i%3]);
    }else{
      const bays=Math.max(1,Math.round(L/6.6)),w=L/bays,rows=low?4:8,top=PODIUM_TOP-.4,h=(top-CANOPY-.3)/rows;
      for(let i=0;i<bays;i++){
        for(let r=0;r<rows;r++)for(let c=0;c<(low?1:3);c++){const cw=(w-.3)/(low?1:3);
          bar(i*w+.15+cw*(c+.5),CANOPY+.3+h*(r+.5),.1,[cw-.06,h-.07,.06],PANE[(i*2+r*(c+1)+c)%3]);}
        for(let c=0;c<3;c++){const cw=(w-.5)/3;bar(i*w+.25+cw*(c+.5),1.9,.1,[cw-.08,3.3,.06],(i*3+c)%4===1?lit:0x36444a);}
        if(main&&i%2===0){const name=TEAHOUSE_SIGNS.glass[named.glass++];if(name)hang((i+.5)*w,2.7,name[0]);}
      }
      for(let i=0;i<=bays;i++)bar(Math.min(L-.12,Math.max(.12,i*w)),PODIUM_TOP/2,.2,[.24,PODIUM_TOP,.36],DARK);
    }
    // One glass canopy over the sidewalk, on dark arms.
    bar(L/2,CANOPY,1.25,[L,.07,2.1],0xd6e6e2);bar(L/2,CANOPY-.02,2.3,[L,.16,.08],0x4c6a68);
    if(!low)for(let t=1;t<L;t+=2.2)bar(t,CANOPY+.1,1.15,[.09,.14,2.2],DARK);
    bar(L/2,PODIUM_TOP,.2,[L,.3,.5],0x6d7478);
  }
  box.dispose();
  const signLease=acquireTexture('teahouse-signs',1,signsTexture),brickLease=acquireTexture('teahouse-brick',low?128:256,brickTexture);
  const root=new THREE.Group();root.name='toronto:teahouse-podium';
  const materials=[new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55}),new THREE.MeshStandardMaterial({map:brickLease.texture,roughness:.92}),new THREE.MeshBasicMaterial({map:signLease.texture,toneMapped:false})];
  const meshes=[solid,brick,signs].map((b,i)=>{const mesh=new THREE.Mesh(b.geometry(),materials[i]);mesh.name=`toronto:teahouse-podium:${i}`;mesh.receiveShadow=i<2;root.add(mesh);return mesh;});
  return {root,triangles:solid.triangles+brick.triangles+signs.triangles,
    dispose(){root.removeFromParent();for(const m of meshes)m.geometry.dispose();for(const m of materials)m.dispose();signLease.release();brickLease.release();}};
}
