// The looks of src/shop-looks.js drawn over a storefront of village-shops.mjs (docs/specs/0109, revisão 1): sign boards with their own
// lettering, the storey above each shop, and what stands on the sidewalk (patios, umbrellas, timber posts). Boxes only, so it all merges by colour.
import * as THREE from 'three';
import {patioLines,shopLook} from '../../src/shop-looks.js';
import {drawFacade} from './yonge-facades.mjs';

const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,10),CONE=new THREE.ConeGeometry(1,1,8,1);
// Which way the lettering runs along the front: -1 when the reader's left is the end of the front.
const reading=e=>Math.sign(e.normal[1]*e.d[0]-e.normal[0]*e.d[1])||1;
const lineWidth=(str,h)=>(str.length*1.05-.25)*h;

function tools({B,at,place,colour,text}){
  const cyl=(m,e,t,out,y,r,h)=>{const q=at(e,t,out);B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeScale(r,h,r)));};
  const cone=(m,e,t,out,y,r,h)=>{const q=at(e,t,out);B.add(m,CONE,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeScale(r,h,r)));};
  // A flat round plate against the wall.
  const disc=(m,e,t,out,y,r)=>{const q=at(e,t,out);B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],y,q[1]).multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1]))).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)).multiply(new THREE.Matrix4().makeScale(r,.05,r)));};
  // Pieces of a line in several colours, centred on `t`.
  const pieces=(list,e,t,y,h,out,stroke=.17)=>{const total=list.map(p=>p[0]).join(''),dir=reading(e);let k=0;
    for(const [str,hex] of list){const mid=(k+str.length/2-total.length/2)*1.05*h;text(str,e,t+dir*mid,y,h,colour('letters',hex),out,stroke);k+=str.length;}};
  return {cyl,cone,disc,pieces};
}

export function unitLook(k){
  const {look,u,e,w,mid,dc,dw,datum,floor,Y,G,PAR,B,M,colour,box,place,text,wall}=k,{cyl,cone,disc,pieces}=tools(k),dir=reading(e);
  const from=f=>dir>0?u.t0+f*w:u.t1-f*w; // a fraction of the width, from the reader's left
  // The sign board: its foot sits on the transom, and it grows up over the wall.
  const H=look.board??.56,foot=Y(3.7),text0=look.sign.map(p=>p[0]).join('');
  if(look.edge)box(colour('fascia',look.edge),e,mid,.1,foot+H/2,[w+.06,H+.12,.14]);
  box(colour('fascia',look.fascia),e,mid,.13,foot+H/2,[w-(look.edge?.2:0),H-(look.edge?.1:0),.18]);
  if(look.strip)box(colour('fascia',look.strip),e,mid,.24,foot+.14,[w-.1,.26,.02]); // a band along the foot of the board
  if(look.plinth)for(const [a,b] of [[u.t0+.05,dc-dw/2],[dc+dw/2,u.t1-.05]])if(b-a>.1)box(colour('tiles',look.plinth),e,(a+b)/2,.13,Y(.22),[b-a,.44,.06]); // spec 0127: tiles under the glass
  for(const [f,y,pw,ph,hex] of look.posters??[])box(colour('banner',hex),e,from(f),.06,Y(y),[pw,ph,.02]); // paper on the inside of the glass
  if(text0){
    const subH=look.sub?Math.min(.17,(w-1)/Math.max(1,look.sub[0].length*1.05)):0,room=w-(look.seal?1.5:.8);
    const h=Math.min(look.signHeight??.48,H-(look.sub?subH+.28:.18),room/(text0.length*1.05-.25)),y0=foot+(look.sub?subH+.2:0)+(H-(look.sub?subH+.2:0)-h)/2;
    pieces(look.sign,e,mid-dir*(look.seal?.35:0),y0,h,.23,.18);
    if(look.sub)text(look.sub[0],e,mid,foot+.1,subH,colour('letters',look.sub[1]),.23,.17);
    if(look.seal)box(colour('fascia',look.seal),e,mid+dir*(lineWidth(text0,h)/2+.15),.24,y0+h/2,[.32,.5,.04]);
  }
  // The storey above, in this shop's own colour.
  if(look.upper){
    const U=look.upper,y0=foot+H,y1=datum+PAR,frame=colour('upper-frame',U.frame),cy=datum+G+1.75;
    wall(colour('wall',U.wall,{roughness:.88}),e,mid,w,y0-.05,y1,.04,.2);
    box(colour('wall',U.wall,{roughness:.88}),e,mid,.08,y1-.09,[w,.18,.36]);
    for(const f of U.windows){const t=from(f),ww=U.pair?1.9:1.35;
      box(frame,e,t,.15,cy,[ww+.16,1.36,.06]);
      for(const s of [-1,1])box(M.window,e,t+s*ww/4,.19,cy,[ww/2-.05,1.2,.04]);
      box(frame,e,t,.2,cy-.72,[ww+.3,.1,.14]);}
    if(U.badge){const [str,f,hex]=U.badge,above=U.text[4]>0,r=above?.42:.52,y=cy+(above?-.12:.35);disc(colour('letters',hex),e,from(f),.16,y,r);disc(colour('wall',U.wall,{roughness:.88}),e,from(f),.18,y,r-.06);text(str,e,from(f),y-.18,.36,colour('letters',hex),.215,.15);}
    for(const line of [U.text,U.sub])if(line){const [str,f,h,hex,dy]=line;text(str,e,from(f),cy+(dy>0?dy-.42:dy+.2),h,colour('letters',hex),.16,.15);}
  }
  if(look.blade){const [str,back,front]=look.blade,t=from(.96),h=.13; // a sign hanging square to the wall
    place(M.metal,BOX,e,t,.65,Y(3.42),[1.1,.05,.05],Math.PI/2);place(colour('fascia',back),BOX,e,t,.72,Y(3.12),[1.02,.42,.07],Math.PI/2);
    for(const s of [-1,1]){const turned={...e,wallNormal:e.normal,normal:[e.d[0]*s,e.d[1]*s]};text(str,turned,0,Y(3.05),h*.8,colour('letters',front),0,.16,[t,.72,s*.04]);}}
  if(look.pole){const [a,b,back,front]=look.pole,t=from(.12),out=1.5,yc=Y(5.75); // a lit box on a post, seen from both ways along the street
    cyl(M.metal,e,t,out,Y(2.6),.07,5.2);place(M.metal,BOX,e,t,out,yc,[2.06,1.5,.24],Math.PI/2);place(colour('fascia',back),BOX,e,t,out,yc,[1.94,1.38,.28],Math.PI/2);
    for(const s of [-1,1]){const turned={...e,wallNormal:e.normal,normal:[e.d[0]*s,e.d[1]*s]};text(a,turned,0,yc+.08,.38,colour('letters',front),0,.16,[t,out,s*.145]);text(b,turned,0,yc-.48,.38,colour('letters',front),0,.16,[t,out,s*.145]);}}
  if(look.slats)for(const [a,b] of [[u.t0+.25,dc-dw/2-.2],[dc+dw/2+.2,u.t1-.25]])for(let t=a;t<b;t+=.24)box(colour('timber',look.slats),e,t,.12,Y(.4),[.2,.8,.08]); // timber under the glass
  if(look.check)for(const [a,b] of [[u.t0+.05,dc-dw/2-.1],[dc+dw/2+.1,u.t1-.05]]){ // a chequered band of tiles under the glass and over it
    const [back,tile]=look.check,n=Math.max(2,Math.round((b-a)/.26)),s=(b-a)/n;
    for(const y of [.26,3.4]){box(colour('tiles',back),e,(a+b)/2,.12,Y(y),[b-a,.5,.05]);
      for(let i=0;i<n;i++)box(colour('tiles',tile),e,a+(i+.5)*s,.15,Y(y+(i%2?.125:-.125)),[s,.25,.03]);}}
  if(look.lanterns)for(const s of [-1,1]){const t=dc+s*(dw/2+.35);box(M.metal,e,t,.22,Y(2.75),[.05,.05,.35]);box(M.lamp,e,t,.38,Y(2.5),[.22,.36,.22]);box(M.metal,e,t,.38,Y(2.71),[.28,.05,.28]);}
  if(look.plants)for(const s of [-1,1]){const t=dc+s*(dw/2+(look.patio?.75:1.5)),o=look.patio?.8:.55;box(M.pot,e,t,o,Y(.27),[.9,.54,.42]);for(const [d,h] of [[-.28,.5],[0,.72],[.28,.55]])box(M.leaf,e,t+d,o,Y(.5+h/2),[.26,h,.32]);}
  const P=look.patio;if(!P)return;

  const timber=colour('timber',0x8a5c36),dark=colour('timber',0x5b3a22),lines=patioLines(u,dc,P),yOf=()=>floor;
  const along=(line,fn)=>{const [[t0,o0],[t1,o1]]=line,side=t0===t1,len=side?o1-o0:t1-t0;fn(side,(t0+t1)/2,(o0+o1)/2,len);};
  const rail=(m,t,out,y,len,side,h,thick=.05)=>place(m,BOX,e,t,out,y,[len,h,thick],side?Math.PI/2:0);
  for(const line of lines)along(line,(side,t,o,len)=>{
    if(P.kind==='shed'){
      rail(timber,t,o,Y(.5),len,side,1,.07);for(const y of [.22,.5,.78])rail(dark,t,o,Y(y),len,side,.02,.09);rail(dark,t,o,Y(1.04),len,side,.09,.16);
    }else if(P.kind==='fence'){
      rail(colour('banner',P.colour),t,o,Y(.55),len-.06,side,.84,.04);rail(M.metal,t,o,Y(1.0),len,side,.05,.05);
      if(!side&&len>1.2){const turned=Math.max(.2,Math.min(.3,len*.16));disc(colour('letters',P.badge),e,t,o+.03,Y(.56),turned);disc(colour('banner',P.colour),e,t,o+.05,Y(.56),turned-.06);}
    }else{for(const y of [.18,.95])rail(M.metal,t,o,Y(y),len,side,.05,.05);const n=Math.max(1,Math.round(len/.28));
      for(let i=0;i<=n;i++){const k=(i/n-.5)*len;box(M.metal,e,side?t:t+k,side?o+k:o,Y(.56),[.025,.8,.025]);}}
  });
  const set=(t,o)=>{cyl(M.metal,e,t,o,Y(.36),.03,.72);cyl(M.board,e,t,o,Y(.74),.36,.04);for(const s of [-1,1]){box(M.metal,e,t+s*.62,o,Y(.44),[.38,.05,.38]);box(M.metal,e,t+s*.8,o,Y(.7),[.04,.5,.36]);box(M.metal,e,t+s*.62,o,Y(.22),[.05,.42,.05]);}};
  const sides=[[u.t0+.2,dc-1],[dc+1,u.t1-.2]].filter(([a,b])=>b-a>1.5);
  for(const [a,b] of sides)set((a+b)/2,P.depth*.55);
  if(P.kind==='shed'){
    // Posts, a mono-pitch corrugated roof and a string of lamps under its eave.
    const y1=3.42,y2=2.86,over=.3,run=P.depth+over,pitch=Math.atan2(y1-y2,run),q=k.at(e,mid,run/2);
    for(const t of [u.t0+.14,dc-1.02,dc+1.02,u.t1-.14])box(dark,e,t,P.depth,Y(y2/2),[.13,y2,.13]);
    box(dark,e,mid,P.depth,Y(y2-.08),[w-.1,.16,.12]);
    const slope=new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0])),lean=new THREE.Matrix4().makeRotationX((e.d[0]*e.normal[1]-e.d[1]*e.normal[0]>0?1:-1)*pitch);
    const sheet=(m,t,lift,sx,sy)=>{const p=k.at(e,t,run/2);B.add(m,BOX,new THREE.Matrix4().makeTranslation(p[0],Y((y1+y2)/2+lift),p[1]).multiply(slope).multiply(lean).multiply(new THREE.Matrix4().makeScale(sx,sy,Math.hypot(run,y1-y2))));};
    sheet(colour('sheet',0x3f4449),mid,.05,w,.05);for(let t=u.t0+.12;t<u.t1;t+=.24)sheet(colour('sheet',0x555b61),t,.09,.09,.05);
    for(let t=u.t0+.4;t<u.t1-.2;t+=.55)box(M.lamp,e,t,P.depth+.12,Y(y2-.24),[.09,.12,.09]);
    if(P.banner){ // the food banner on the fence: three bowls on white
      const [a,b]=dir>0?[dc+1.02,u.t1-.2]:[u.t0+.2,dc-1.02],t=(a+b)/2,bw=b-a;
      if(bw>1){box(colour('banner',0xf2efe8),e,t,P.depth+.07,Y(.62),[bw,.7,.03]);
        for(const [j,hex] of [[-.28,0xb8472a],[.02,0x9c5a2c],[.32,0xc8642e]]){disc(M.board,e,t+j*bw,P.depth+.09,Y(.6),bw*.13);disc(colour('banner',hex),e,t+j*bw,P.depth+.11,Y(.6),bw*.1);}}}
  }
  if(look.umbrella){const m=colour('banner',look.umbrella);
    for(const [a,b] of look.closed?sides.slice(0,1):sides){const t=(a+b)/2,o=P.depth*.55;cyl(M.metal,e,t,o,Y(1.35),.025,2.7);
      if(look.closed)cone(m,e,t,o,Y(1.95),.17,1.5);else cone(m,e,t,o,Y(2.55),1.15,.5);}}
}

export function buildingLook({special,l,e,B,M,colour,box,place,at,text,wall,datum,G,PAR,floorAt,posts,front,low}){
  const main=colour('wall',special.wall,{roughness:.88}),t=e.length/2;
  // Spec 0127: a building with a drawn facade: its own wall, and what stands on it (the flank of a corner building has its own list).
  if(special.facade){
    const list=front?special.facade:special.flank;
    wall(main,e,t,e.length,datum+G,datum+PAR,-.08,.2);
    if(list)drawFacade({e,B,M,colour,box,at,text,datum,floorAt,low},list,{side:!front});
    return;
  }
  if(!front){box(M.trim,e,t,.1,datum+PAR-.1,[e.length+.1,.2,.4]);return;}
  // The timber posts along the kerb.
  for(const p of posts){const y=floorAt(e,p),q=at(e,p,special.posts);B.add(colour('timber',0x7a6a55),BOX,new THREE.Matrix4().makeTranslation(q[0],y+.42,q[1]).multiply(new THREE.Matrix4().makeScale(.2,1.0,.2)));B.add(colour('timber',0x9a8a72),BOX,new THREE.Matrix4().makeTranslation(q[0],y+.94,q[1]).multiply(new THREE.Matrix4().makeScale(.16,.06,.16)));}
  if(special.billboard)for(const s of [-1.6,1.6]){ // a roadside board on the roof; left blank
    box(M.metal,e,t+s,-4,datum+PAR+1.3,[.16,3.6,.16]);if(s>0)for(const o of [-4.12,-3.88])box(M.board,e,t,o,datum+PAR+3.4,[5.4,2.6,.1]);}
  if(special.upper==='parking'){
    // ESTIMATED: a parking level over the shops: two long openings between precast bands, piers over each party wall.
    const dark=colour('opening',0x24272a),band=colour('band',0xe2dac9);
    wall(main,e,t,e.length,datum+G,datum+PAR,-.55,1.1);
    box(dark,e,t,.03,datum+G+1.95,[e.length-1,1.5,.06]);
    for(let y=1.35;y<2.6;y+=.3)box(M.mullion,e,t,.08,datum+G+y,[e.length-1,.05,.05]);
    box(band,e,t,.12,datum+G+.95,[e.length,.35,.3]);box(band,e,t,.12,datum+G+2.95,[e.length,.35,.3]);box(band,e,t,.18,datum+PAR-.12,[e.length+.3,.24,.55]);
    for(const p of [.2,...e.units.map(u=>u.t1)].map(p=>Math.min(p,e.length-.2)))wall(main,e,p,.55,datum+G,datum+PAR-.2,.06,.34);
  }else wall(main,e,t,e.length,datum+G,datum+PAR,-.08,.2);
}
