// Spec 0088: the shopfronts of Forest Hill Village (Spadina Rd, between Lonsdale Rd and Montclair Ave), drawn with the
// depth of the Second Cup (spec 0085, revisão 2): a recessed door, an awning, a fascia with the shop's name and the
// room seen through the glass. Shared by the generator (tools/landmarks/village-shops.mjs), the importer's landmark list
// (tools/toronto_corridor.py `VILLAGE_SHOPS`), the runtime and the tests. World metres (x east, z south).
// Each building is one landmark (`fhv-<OSM way>`): its outline and the OSM shop nodes inside it. Houses are not touched.
import {edges} from './the-parker.js';

const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k];
const round=p=>p.map(v=>Math.round(v*100)/100);
const yawTo=(from,to)=>Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])); // the game's yaw: 0 faces north (-z)
const W=[-1,0],E=[1,0],S=[.27,.96],N=[-.28,-.96],BE=[.96,-.27],VR=[.72,-.69],VN=[.74,-.67]; // BE: Bathurst St's east-facing frontage

// `faces`: the street directions the building's shopfronts look to (the outline edge best aligned with each, at least 4 m
// long). `nodes`: OSM shop nodes standing in the building. `extra`: units without an OSM node (name known from the
// building's own tags, or none: a plain shop with a blank fascia).
export const VILLAGE_SHOPS=[
  {osmId:1316550312,faces:[W],nodes:[1138450911]},
  {osmId:1316550313,faces:[W],nodes:[1138451426,12332810169,12081878574,1231698315,1231698009]},
  {osmId:1316550315,faces:[S],nodes:[12021255630]},
  {osmId:113804496,faces:[S],nodes:[12219457910,1286589501,12185219807]},
  {osmId:113804493,faces:[W],nodes:[1138453116]},
  {osmId:113804490,faces:[W],nodes:[538159522]},
  {osmId:113804494,faces:[W],nodes:[12081810336,12219457909]},
  {osmId:113804495,faces:[W],nodes:[],extra:[{name:'',kind:'shop'}]},
  {osmId:113804491,faces:[W],nodes:[1138447708]},
  {osmId:1316550308,faces:[E],nodes:[1138448894,12185229349]},
  {osmId:1316550309,faces:[E],nodes:[3818765674]},
  {osmId:1316550310,faces:[E],nodes:[7383486878]},
  {osmId:1316550311,faces:[E,S],nodes:[],extra:[{name:'Scotiabank',kind:'bank'}]},
  {osmId:113804338,faces:[S,E],nodes:[538159523,1286596195,8843597558]},
  {osmId:113804335,faces:[E],nodes:[7383486879,12236543558,12236543557,12737982067]},
  {osmId:113804339,faces:[E],nodes:[],extra:[{name:'Forest Hill Optical',kind:'optician'}]},
  {osmId:113804337,faces:[E],nodes:[538159521,12081878516]},
  {osmId:113804336,faces:[E],nodes:[12717309161,12717309162]},
  {osmId:113804334,faces:[E],nodes:[],extra:[{name:'',kind:'shop'}]},
  {osmId:113806283,faces:[E],nodes:[1138449976]},
  // Spec 0089: the same treatment for the shops of St Clair Ave W near St Clair West station and Bathurst St.
  {osmId:43804666,faces:[S],nodes:[158714275],street:'St Clair Ave W'},
  {osmId:106972669,faces:[N],nodes:[7580751034],street:'St Clair Ave W'},
  {osmId:106972670,faces:[N],nodes:[7580751033],street:'St Clair Ave W'},
  {osmId:106972674,faces:[N],nodes:[5335713721],street:'St Clair Ave W'},
  {osmId:106972671,faces:[N],nodes:[2814052302,2813977204,2813977203,4454621305,10086078868],street:'St Clair Ave W'},
  // Spec 0090: the one-storey strip on the east side of Bathurst St (Blue Paisley Fine Rugs, Club Pilates, Dollarama), tan siding.
  {osmId:106972596,faces:[BE],nodes:[2532689983,7580751039,7580751038,12271169803,3687539220],street:'Bathurst St',levels:1,wall:'siding'},
  // Spec 0090 (cont.): the shops on Vaughan Rd at Bathurst St (Dutch Dreams, Source Organics, Vaughan Road Dental, Booyah...).
  {osmId:514923983,faces:[VR],nodes:[1286668963,6550513538],street:'Vaughan Rd'},
  {osmId:1321968396,faces:[VR],nodes:[5029781056],street:'Vaughan Rd'},
  {osmId:663869099,faces:[VN],nodes:[5029781058,6550513539,6550513540],street:'Vaughan Rd',levels:1},
].map(s=>({...s,id:`fhv-${s.osmId}`}));
export const VILLAGE_SHOP_IDS=new Set(VILLAGE_SHOPS.map(s=>s.id));
export const shopById=id=>VILLAGE_SHOPS.find(s=>s.id===id);

// ESTIMATED proportions (no photo is used or shipped): storeys, the brick, the glass.
export const SHOP={ground:4.1,storey:3.3,parapet:.85,depth:4.6,minUnit:3.4,doorWidth:1.9};

// Signs: the OSM name shortened to what fits one fascia in the game's block letters (A–Z, digits, a few marks).
const SIGNS={'excellent custom cleaners':'EXCELLENT CLEANERS','forest hill barber shop':'FOREST HILL BARBER','niro & orna hair design':'NIRO + ORNA HAIR',
  'francesca salon & spa':'FRANCESCA SALON',"tina's health centre":"TINA'S HEALTH",'greenhouse juice co.':'GREENHOUSE JUICE CO.','forest hill cigars':'FOREST HILL CIGARS','fantasy dry cleaning & alteration':'FANTASY CLEANING','evergreen natural foods':'EVERGREEN FOODS','the medicine shoppe':'MEDICINE SHOPPE','gourmet kitchens social catering':'GOURMET KITCHENS','mimi & ri inc.':'MIMI + RI','blue paisley fine rugs':'BLUE PAISLEY FINE RUGS','smilesquad kids dental':'SMILESQUAD KIDS DENTAL',
  'lunaloom boutique':'LUNALOOM','village juicery':'VILLAGE JUICERY','forest hill pets':'FOREST HILL PETS','the village chill':'THE VILLAGE CHILL',
  'kitchen table':'KITCHEN TABLE','le petit pain':'LE PETIT PAIN','what a bagel!':'WHAT A BAGEL!','type books':'TYPE BOOKS'};
export const signText=name=>{const key=String(name??'').trim().toLowerCase();return (SIGNS[key]??key.toUpperCase()).replace(/[^A-Z0-9 +.'!-]/g,'').trim();};

export function unitKind(tags={}){
  const {amenity,shop}=tags;
  if(amenity==='pub')return 'restaurant';
  if(amenity==='bank')return 'bank';
  if(amenity==='cafe')return 'cafe';
  if(amenity==='restaurant'||amenity==='fast_food')return 'restaurant';
  if(amenity==='pharmacy')return 'pharmacy';
  if(['supermarket','convenience','alcohol','greengrocer'].includes(shop))return 'market';
  if(shop==='hairdresser'||shop==='beauty')return 'salon';
  if(shop==='books')return 'books';
  if(shop==='dry_cleaning')return 'cleaner';
  if(shop==='optician')return 'optician';
  return 'shop';
}
// Fascia, letters and awning. Well-known banks and chains keep their familiar colours (the name is set in the game's
// block letters: no logotype is drawn); the rest take a muted village palette picked from the name.
const BRANDS={td:{fascia:0x2f8a3e,letters:0xffffff},bmo:{fascia:0x0a6fb7,letters:0xffffff},rbc:{fascia:0x0b3d91,letters:0xfdd835},cibc:{fascia:0x8f1d2c,letters:0xf4efe6},
  scotiabank:{fascia:0xc8202f,letters:0xffffff},starbucks:{fascia:0x0b5d44,letters:0xf4efe6,awning:0x0b5d44},subway:{fascia:0x0a7a3d,letters:0xfdd835},
  joefresh:{fascia:0x1c1c1c,letters:0xffffff},harveys:{fascia:0x9d1c24,letters:0xfdd835},bluepaisley:{fascia:0xb8a586,letters:0x3b2f27},clubpilates:{fascia:0xb8a586,letters:0x2b2b2b},dollarama:{fascia:0x1c8a4a,letters:0xffffff},smilesquadkidsdental:{fascia:0xc23b6b,letters:0xffffff},kidcrew:{fascia:0x2f7fc1,letters:0xffffff},rexall:{fascia:0xb3202a,letters:0xffffff},lcbo:{fascia:0x1d3b2f,letters:0xf4efe6}};
const VILLAGE=[[0x6b1f27,0xf3e7cf],[0x1f3a5f,0xf0ebe0],[0x2f4f3f,0xf4efe6],[0x3b2a20,0xe9d9b5],[0x2d2d30,0xf1ede4],[0x4a3b6b,0xf1ede4],[0x7a5a2b,0xfaf3e0]];
const hash=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
export function unitStyle(name,kind){
  const key=String(name??'').toLowerCase().replace(/[^a-z]/g,''),brand=Object.entries(BRANDS).find(([k])=>key===k||key.startsWith(k));
  const [fascia,letters]=VILLAGE[hash(key||kind)%VILLAGE.length],own=brand?.[1],base=own?.fascia??fascia;
  const awning=['cafe','restaurant','market','books','salon','cleaner','optician'].includes(kind);
  return {fascia:base,letters:own?.letters??letters,awning:awning?base:null};
}

const edgeFor=(l,dir)=>{
  const list=edges(l.points).filter(e=>e.length>=4);
  return list.reduce((b,e)=>e.normal[0]*dir[0]+e.normal[1]*dir[1]>b.normal[0]*dir[0]+b.normal[1]*dir[1]?e:b);
};
const segPoint=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/n));return {t:t*Math.sqrt(n),d:Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)};};

// The street fronts and, on each, the units in order along it (`t0`..`t1` metres from the front's start).
export function villageShopLayout(l){
  const spec=shopById(l.id);if(!spec)return null;
  const fronts=[];
  for(const dir of spec.faces){const e=edgeFor(l,dir);if(!fronts.some(f=>f.a===e.a&&f.b===e.b))fronts.push({...e,units:[]});}
  const units=[];
  for(const f of l.features??[]){
    if(!f.tags?.name)continue;
    let best=null;
    fronts.forEach((fr,i)=>{const s=segPoint(f.point,fr.a,fr.b);if(!best||s.d<best.d)best={i,...s};});
    fronts[best.i].units.push({name:f.tags.name,kind:unitKind(f.tags),osmId:f.osmId,at:best.t,tags:f.tags});
  }
  for(const x of spec.extra??[])fronts[0].units.push({name:x.name,kind:x.kind,at:fronts[0].length/2,tags:{}});
  fronts.forEach((fr,fi)=>{
    fr.units.sort((p,q)=>p.at-q.at);
    if(!fr.units.length&&fi===0)fr.units.push({name:'',kind:'shop',at:fr.length/2,tags:{}});
    const n=fr.units.length;if(!n)return;
    // Boundaries midway between neighbours, then no unit narrower than `minUnit`.
    const lo=.4,hi=fr.length-.4,cut=[lo,...fr.units.slice(1).map((u,i)=>(fr.units[i].at+u.at)/2),hi];
    for(let i=1;i<n;i++)cut[i]=Math.max(cut[i],cut[i-1]+SHOP.minUnit);
    for(let i=n-1;i>=1;i--)cut[i]=Math.min(cut[i],cut[i+1]-SHOP.minUnit);
    fr.units.forEach((u,i)=>{u.t0=cut[i];u.t1=cut[i+1];u.sign=signText(u.name);u.style=unitStyle(u.name,u.kind);u.front=fi;
      u.slug=(u.name||`unit-${l.osmId}`).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');});
  });
  return {spec,fronts:fronts.filter(f=>f.units.length)};
}
// The unit's door: centred in a narrow unit, a third of the way in a wide one.
export const unitDoor=u=>{const w=u.t1-u.t0;return u.t0+(w<6.2?w/2:Math.min(w/2,w*.34+.4));};

// Stable ids for `?spawn=`: `fhv:<slug>` stands on the walk in front of that shop, looking at its door.
export function villageShopAnchors(landmarks){
  const out=[],seen=new Set();
  for(const l of landmarks??[]){
    if(!VILLAGE_SHOP_IDS.has(l.id))continue;
    const L=villageShopLayout(l);if(!L)continue;const spec=L.spec;
    for(const fr of L.fronts)for(const u of fr.units){
      const door=add(fr.a,fr.d,unitDoor(u)),position=round(add(door,fr.normal,3.2));
      let id=`fhv:${u.slug}`;if(seen.has(id))id=`${id}-${l.osmId}`;seen.add(id);
      out.push({id,label:`${u.name||'Shop'} · ${spec.street??'Spadina Rd'}`,landmark:l.id,position,yaw:Math.round(yawTo(position,door)*1000)/1000,content:'pending'});
    }
  }
  return out;
}
