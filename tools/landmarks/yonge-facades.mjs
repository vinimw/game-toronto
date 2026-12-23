// The storeys above the shops of Kream's block (docs/specs/0127), west side of Yonge St between Breadalbane St and Grosvenor St. Each building's
// `facade` in src/shop-looks.js lists what stands on its wall; this draws it with boxes and simple hulls, so it merges by colour like the rest.
// Proportions and colours are ESTIMATED by eye from the street (nothing is traced, measured on an image or shipped).
// Along the front, positions are fractions from the reader's left (south on this side of the street); heights are metres above the floor.
import * as THREE from 'three';

const BOX=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,16);

// A convex solid from two quads (or strips) of points: faces wound away from its middle.
function hull(quads){
  const all=quads.flat(),c=[0,1,2].map(i=>all.reduce((s,p)=>s+p[i],0)/all.length),out=[];
  for(const q of quads)for(let i=1;i<q.length-1;i++){
    let [a,b,d]=[q[0],q[i],q[i+1]];
    const u=b.map((v,k)=>v-a[k]),w=d.map((v,k)=>v-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    if(n[0]*(a[0]-c[0])+n[1]*(a[1]-c[1])+n[2]*(a[2]-c[2])<0)[b,d]=[d,b];
    out.push(...a,...b,...d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.computeVertexNormals();return g;
}

export function drawFacade(k,facade,{side=false}={}){
  const {e,B,M,colour,box,at,text,datum,low}=k,L=e.length,dir=Math.sign(e.normal[1]*e.d[0]-e.normal[0]*e.d[1])||1;
  const T=f=>dir>0?f*L:L-f*L,Y=y=>datum+y,wall=hex=>colour('wall',hex,{roughness:.88}),paint=hex=>colour('upper-frame',hex);
  const point=(t,out,y)=>{const q=at(e,t,out);return [q[0],Y(y),q[1]];};
  const disc=(m,t,out,y,r,thick=.05)=>{const q=at(e,t,out);B.add(m,CYL,new THREE.Matrix4().makeTranslation(q[0],Y(y),q[1])
    .multiply(new THREE.Matrix4().makeRotationY(Math.atan2(e.normal[0],e.normal[1]))).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)).multiply(new THREE.Matrix4().makeScale(r,thick,r)));};

  const glass=colour('upper-glass',0x4d5d66,{roughness:.2,metalness:.1});
  const window=(t,y,w,h,r,out=0)=>{
    const F=paint(r.frame),b=r.border??.1;
    box(F,e,t,out+.06,Y(y),[w+b*2,h+b*2,.1]);box(glass,e,t,out+.1,Y(y),[w,h,.06]);
    if(r.arch){disc(F,t,out+.06,y+h/2,w/2+b,.1);disc(glass,t,out+.1,y+h/2,w/2,.06);}
    if(r.rail!==false)box(F,e,t,out+.14,Y(y),[w,.06,.04]);
    for(let i=1;i<(r.panes??1);i++)box(F,e,t-w/2+w*i/r.panes,out+.14,Y(y),[.07,h,.04]);
    if(r.blind)box(colour('blind',0xc9cdca),e,t,out+.135,Y(y+h*.27),[w-.06,h*.42,.02]);
    if(r.hood){const H=paint(r.hood),top=y+h/2+b+(r.arch?w/2:0);box(H,e,t,out+.17,Y(top+.1),[w+.55,.16,.34]);box(H,e,t,out+.11,Y(top+.24),[w+.2,.14,.22]);
      for(const s of [-1,1])box(H,e,t+s*(w/2+.18),out+.12,Y(top-.08),[.13,.3,.22]);}
    if(r.sill){box(paint(r.sill),e,t,out+.13,Y(y-h/2-b-.04),[w+.36,.12,.26]);}
  };
  for(const r of facade.rows??[]){
    const spots=r.every?Array.from({length:Math.max(1,Math.floor((L-2)/r.every))},(_,i,n=Math.max(1,Math.floor((L-2)/r.every)))=>1/L+(i+.5)*(1-2/L)/n):r.at;
    for(const f of spots)window(T(f),r.y,r.w,r.h,r);
  }
  // Courses and cornices, with brackets under the big ones.
  for(const c of facade.courses??[]){
    const out=c.out??.2;box(paint(c.colour),e,L/2,out/2,Y(c.y),[L+(c.wrap??.1),c.h??.2,out+.1]);
    if(c.brackets)for(let i=0;i<c.brackets;i++){const t=(i+.5)*L/c.brackets;box(paint(c.colour),e,t,out*.42,Y(c.y-(c.h??.2)/2-.16),[.14,.32,out*.75]);}
  }
  for(const p of facade.piers??[])box(p.brick?M.brickRed:wall(p.colour),e,T(p.at),.08,Y((p.y0+p.y1)/2),[p.w,p.y1-p.y0,.22]);
  // Panels of plain wall over the shell: what gives a building its own colour below the storeys.
  for(const p of facade.panels??[])box(wall(p.colour),e,T((p.from+p.to)/2),(p.out??.04)/2,Y((p.y0+p.y1)/2),[(p.to-p.from)*L,p.y1-p.y0,p.out??.04]);
  // Curtain wall: panes between mullions, with a solid band wherever `solid` names a row.
  for(const c of facade.curtain??[]){
    const t0=c.from*L,t1=c.to*L,w=(t1-t0)/c.cols,h=(c.y1-c.y0)/c.rows;
    for(let j=0;j<c.rows;j++)for(let i=0;i<c.cols;i++){
      const hex=c.solid?.includes(j)?c.band:c.glass[(i*5+j*3)%c.glass.length];
      box(colour(c.solid?.includes(j)?'band':'pane',hex,{roughness:.25}),e,T((t0+w*(i+.5))/L),.05,Y(c.y0+h*(j+.5)),[w-.07,h-.07,.06]);}
    for(let i=0;i<=c.cols;i++)box(paint(c.frame),e,T((t0+w*i)/L),.09,Y((c.y0+c.y1)/2),[.08,c.y1-c.y0,.12]);
    for(let j=0;j<=c.rows;j++)box(paint(c.frame),e,T((t0+t1)/2/L),.09,Y(c.y0+h*j),[t1-t0,.08,.12]);
  }
  // A mansard: a steep slope behind the cornice, its flanks and flat top, and dormers standing out of it.
  if(facade.mansard&&!side){
    const {y0,h,lean=.9,depth=9,colour:hex,dormers}=facade.mansard,base=[[.02,-.02],[L-.02,-.02],[L-.02,-depth],[.02,-depth]].map(([t,o])=>point(t,o,y0)),top=[[.02,-lean],[L-.02,-lean],[L-.02,-depth],[.02,-depth]].map(([t,o])=>point(t,o,y0+h));
    B.add(wall(hex),hull([base,top,...[0,1,2,3].map(i=>[base[i],base[(i+1)%4],top[(i+1)%4],top[i]])]));
    box(paint(facade.mansard.trim??hex),e,L/2,-lean,Y(y0+h),[L+.1,.16,.3]);
    for(const f of dormers?.at??[]){const t=T(f),{w,frame,roof}=dormers,dh=dormers.h,y=y0+(dormers.y??.35)+dh/2;
      box(paint(roof),e,t,-lean/2-.05,Y(y),[w+.3,dh+.3,lean+.1]);
      window(t,y,w,dh,{frame,border:.07,arch:dormers.arch,panes:dormers.panes},.02);
      if(dormers.shed)box(paint(roof),e,t,.08,Y(y+dh/2+.2),[w+.7,.14,.8]);else box(paint(roof),e,t,0,Y(y+dh/2+(dormers.arch?w/2:0)+.18),[w+.5,.16,.5]);}
  }
  // A curved gable: the parapet rises to a round top in the middle; an oval moulding sits in it.
  if(facade.gable&&!side){
    const {y0,shoulder,rise,span,colour:hex,cap,oval}=facade.gable,n=24,s=L/n;
    const height=f=>shoulder+(Math.abs(f-.5)<span?rise*Math.cos((f-.5)/span*Math.PI/2)**.8:0);
    // Sloped slices, so the curve is smooth: the wall, and a coping that follows it.
    const slice=(m,i,o0,o1,low0,low1,high0,high1)=>{const t0=i*s,t1=t0+s,front=[point(t0,o1,low0),point(t1,o1,low1),point(t1,o1,high1),point(t0,o1,high0)],back=[point(t0,o0,low0),point(t1,o0,low1),point(t1,o0,high1),point(t0,o0,high0)];
      B.add(m,hull([front,back,[front[3],front[2],back[2],back[3]],[front[0],front[1],back[1],back[0]]]));};
    for(let i=0;i<n;i++){const h0=y0+height(i/n),h1=y0+height((i+1)/n);slice(wall(hex),i,-.27,.07,y0,y0,h0,h1);slice(paint(cap),i,-.31,.15,h0-.02,h1-.02,h0+.12,h1+.12);}
    for(const f of [.02,.98])box(wall(hex),e,f*L,-.05,Y(y0+shoulder/2+.2),[.36,shoulder+.5,.5]);
    if(oval)for(let i=0;i<44;i++){const a=i/44*Math.PI*2,q=at(e,L/2+Math.cos(a)*oval.rx,.1),tilt=Math.atan2(oval.ry*Math.cos(a),-oval.rx*Math.sin(a));
      B.add(paint(cap),BOX,new THREE.Matrix4().makeTranslation(q[0],Y(oval.y+Math.sin(a)*oval.ry),q[1]).multiply(new THREE.Matrix4().makeRotationY(-Math.atan2(e.d[1],e.d[0])))
        .multiply(new THREE.Matrix4().makeRotationZ(tilt)).multiply(new THREE.Matrix4().makeScale(.22,.1,.12)));}
  }
  // A doorway in the wall beside the shops: a private entrance to the storeys above.
  for(const d of facade.doors??[]){
    const t0=d.from,t1=d.to,mid=dir>0?(t0+t1)/2:L-(t0+t1)/2,w=t1-t0,f=k.floorAt(e,mid)-datum,H=4.1;
    box(wall(d.wall),e,mid,-.1,Y((low-datum+H)/2),[w,H-(low-datum),.3]);
    box(paint(d.frame),e,mid,.07,Y(f+1.2),[1.12,2.4,.08]);box(colour('door',d.door,{roughness:.5}),e,mid,.12,Y(f+1.13),[.92,2.2,.05]);
    if(d.arch){disc(paint(d.frame),mid,.07,f+2.35,.56,.08);disc(colour('door',d.door,{roughness:.5}),mid,.12,f+2.35,.46,.05);}
    box(M.brass,e,mid+.34,.17,Y(f+1.05),[.05,.22,.05]);
    if(d.lamps)for(const s of [-1,1])box(M.metal,e,mid+s*.72,.14,Y(f+2.45),[.16,.3,.2]);
    if(d.sign)box(colour('fascia',d.sign),e,mid,.12,Y(4.25),[w+.1,1.05,.18]);
  }
  // Boards and banners on the storeys, some with lettering.
  for(const s of facade.boards??[]){const t=T(s.at);
    box(colour('fascia',s.colour),e,t,.24,Y(s.y),[s.w,s.h,.14]);
    (s.lines??[]).forEach(([str,h,dy])=>text(str,e,t,Y(s.y+dy-h/2),h,colour('letters',s.ink),.33,.17));}
  for(const r of facade.badges??[]){disc(colour('letters',r.ring),T(r.at),.1,r.y,r.r);disc(colour('fascia',r.colour),T(r.at),.13,r.y,r.r-.07);}
  for(const p of facade.posters??[])box(colour('fascia',p.colour),e,T(p.at),.1,Y(p.y),[p.w,p.h,.06]);
}
