// Spec 0080 (V13.1): the Eglinton West corridor landmarks, shared by the landmark generator
// (tools/landmarks/eglinton-west.mjs) and the runtime, so each model, its anchors and its discovery
// point come from the same numbers. World metres (x east, z south), from the OSM outlines in
// toronto-landmarks.json:
// - EC Toronto: the school is on the 2nd floor ("Suite 200") of 124 Eglinton Ave W, a four-storey office
//   block of 1987 (OSM 78288184) on the north side of Eglinton Ave W. Exterior only.
// - Northern District Library (Toronto Public Library, 40 Orchard View Blvd, 1975): the two-storey podium
//   (OSM 56476847) under the Stanley Knowles Co-op tower (part 167925820). Its mapped main entrance
//   (OSM node 1300861036) is the discovery point. Exterior only.
// - Sake Bar Kushi (257 Eglinton Ave W): one unit of the one-storey retail row OSM 104938638 on the south
//   side of Eglinton Ave W, just west of Oriole Pkwy. Exterior only; no menu, no interior.

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
export const inPoly=([x,z],ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [ax,az]=ring[i],[bx,bz]=ring[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
// The outline's edges with outward normals, tested against the ring itself (the library's outline has
// enough notches that the signed-area rule of the-parker.js turns some normals inward).
export function edges(points){
  const r=open(points);
  return r.map((a,i)=>{const b=r[(i+1)%r.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/(length||1),(b[1]-a[1])/(length||1)];
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];let normal=[d[1],-d[0]];
    if(inPoly([mid[0]+normal[0]*.3,mid[1]+normal[1]*.3],r))normal=[-normal[0],-normal[1]];
    return {a,b,d,length,mid,normal};}).filter(e=>e.length>.3);
}
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
// Eglinton Ave W runs east-south-east here (about 16° off the x axis): its two frontages.
export const SOUTH=[.27,.963],NORTH=[-.27,-.963],EAST=[.963,-.27];
export const LANDMARK_IDS=['ec-toronto','northern-district-library','sake-bar-kushi','north-toronto-community-centre'];

// The edge whose outward normal points most along `dir` (among edges at least `min` m long).
export const facing=(points,dir,min=8)=>edges(points).filter(e=>e.length>=min).reduce((best,e)=>
  (e.normal[0]*dir[0]+e.normal[1]*dir[1])>(best.normal[0]*dir[0]+best.normal[1]*dir[1])?e:best);

// ESTIMATED: storey heights (office 3.9 m, library podium 4.2 m, co-op 2.8 m, retail row 4.6 m).
export const EC={levels:4,storey:3.9,ground:4.4};
export const LIBRARY={podium:8.4,storey:2.8,levels:15};
export const KUSHI={height:7.4,ground:4.1,parapet:.6,width:10,recess:1.3};

// EC Toronto: the Eglinton front (south side of the block) with the building entrance at its middle.
export function ecLayout(l){
  const front=facing(l.points,SOUTH,20),along=front.d,door=front.mid;
  return {front,door,normal:front.normal,along,height:EC.ground+(EC.levels-1)*EC.storey};
}
// The library: its Orchard View front (south; Helendale Ave is behind it, to the north) and its mapped main entrance on the east side.
export function libraryLayout(l){
  const front=facing(l.points,SOUTH,15),entrance=l.entrances?.find(e=>e.osmId===1300861036)?.point??front.mid;
  const side=edges(l.points).filter(e=>e.length>=2).reduce((best,e)=>
    Math.hypot(e.mid[0]-entrance[0],e.mid[1]-entrance[1])<Math.hypot(best.mid[0]-entrance[0],best.mid[1]-entrance[1])?e:best);
  const tower=l.parts?.find(p=>p.osmId===167925820);
  return {front,entrance,normal:side.normal,side,tower:tower?{ring:tower.points.slice(0,-1),base:LIBRARY.podium,top:LIBRARY.podium+LIBRARY.levels*LIBRARY.storey}:null};
}
// Sake Bar Kushi: the row's Eglinton front (north). Revisão 1 (owner's street-level reference): Kushi is a two-storey
// dark-brick front of about 10 m centred on the OSM point of 257 Eglinton Ave W (node 6358860983, 43.70478 N
// 79.40690 W); west of it (on the viewer's right) a light-grey modern front with a black door and a large window;
// east of it the rest of the row. `t` runs along the front from its east end (front.a) to its west end.
export const KUSHI_POINT=[4679.9,-5836.7];
export function kushiLayout(l){
  const front=facing(l.points,NORTH,15),L=front.length;
  const at=Math.max(0,Math.min(L,(KUSHI_POINT[0]-front.a[0])*front.d[0]+(KUSHI_POINT[1]-front.a[1])*front.d[1]));
  const t0=Math.max(1.5,at-KUSHI.width/2),t1=Math.min(L-4.5,t0+KUSHI.width);
  const mid=(t0+t1)/2,door=add(front.a,front.d,mid);
  return {front,door,normal:front.normal,along:front.d,kushi:[t0,t1],west:[t1,L],east:[0,t0],mid};
}

// North Toronto Memorial Community Centre (200 Eglinton Ave W, OSM 42474462): the City's community centre with the
// gymnasium and the rooftop pool (OSM 121510308, `location=roof`), set into the slope of Eglinton Park. Its long
// front faces Eglinton Ave W (south); the mapped entrance (OSM node 2065748023) opens on the east side.
export const CC={height:9.2,poolDeck:9.2};
export function ccLayout(l){
  const front=facing(l.points,SOUTH,30),pool=l.extras?.find(e=>e.osmId===121510308)?.points?.slice(0,-1)??null;
  const entrance=l.entrances?.[0]?.point??front.mid;
  const side=edges(l.points).filter(e=>e.length>=2).reduce((best,e)=>
    Math.hypot(e.mid[0]-entrance[0],e.mid[1]-entrance[1])<Math.hypot(best.mid[0]-entrance[0],best.mid[1]-entrance[1])?e:best);
  // A mapped entrance in an inside corner: stand 3.4 m out where the ground is clear of the outline (most clearance wins).
  const ring=l.points.slice(0,-1),clear=p=>inPoly(p,ring)?-1:Math.min(...edges(l.points).map(e=>{const vx=e.b[0]-e.a[0],vz=e.b[1]-e.a[1],t=Math.max(0,Math.min(1,((p[0]-e.a[0])*vx+(p[1]-e.a[1])*vz)/(vx*vx+vz*vz||1)));return Math.hypot(p[0]-e.a[0]-vx*t,p[1]-e.a[1]-vz*t);}));
  const standing=Array.from({length:24},(_,i)=>add(entrance,[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)],3.4)).reduce((best,p)=>clear(p)>clear(best)?p:best);
  return {front,pool,entrance,side,standing,normal:front.normal};
}

// Stable ids for future memory interactions (V17 engine, V19 owner content). `content: 'pending'`: nothing is
// invented. Safe standing points on public sidewalks, facing their subject; `<id>:entrance` is also the spawn point.
export function eglintonWestAnchors(landmarks){
  const out=[],by=id=>landmarks?.find(x=>x.id===id);
  const anchor=(landmark,id,label,position,look)=>out.push({id,label,landmark,position:round(position),yaw:Math.round(yawTo(position,look)*1000)/1000,content:'pending'});
  const ec=by('ec-toronto');
  if(ec){const E=ecLayout(ec);
    anchor('ec-toronto','ec-toronto:entrance','EC Toronto · 124 Eglinton Ave W entrance',add(E.door,E.normal,3.4),E.door);
    anchor('ec-toronto','ec-toronto:eglinton-view','EC Toronto from across Eglinton Ave W',add(E.door,E.normal,24),E.door);}
  const lib=by('northern-district-library');
  if(lib){const L=libraryLayout(lib);
    anchor('northern-district-library','northern-district-library:entrance','Northern District Library entrance',add(L.entrance,L.normal,3.4),L.entrance);
    anchor('northern-district-library','northern-district-library:orchard-view','Northern District Library from Orchard View Blvd',add(L.front.mid,L.front.normal,8),L.front.mid);}
  const k=by('sake-bar-kushi');
  if(k){const K=kushiLayout(k);
    anchor('sake-bar-kushi','sake-bar-kushi:entrance','Sake Bar Kushi · 257 Eglinton Ave W',add(K.door,K.normal,2.6),K.door);
    anchor('sake-bar-kushi','sake-bar-kushi:eglinton-view','Sake Bar Kushi from across Eglinton Ave W',add(K.door,K.normal,21),K.door);}
  const cc=by('north-toronto-community-centre');
  if(cc){const C=ccLayout(cc);
    anchor('north-toronto-community-centre','north-toronto-community-centre:entrance','North Toronto Memorial Community Centre entrance',C.standing,C.entrance);
    anchor('north-toronto-community-centre','north-toronto-community-centre:eglinton-front','North Toronto Memorial Community Centre from Eglinton Ave W',add(C.front.mid,C.front.normal,12),C.front.mid);}
  return out;
}
// The discovery points just outside the doors (reached within 7 m, from outside). The library uses its mapped
// entrance node through the generic landmark arrival (toronto-objectives.js).
export const ecEntrance=l=>l?{point:round(add(ecLayout(l).door,ecLayout(l).normal,1.2))}:null;
export const kushiEntrance=l=>l?{point:round(add(kushiLayout(l).door,kushiLayout(l).normal,1.2))}:null;
