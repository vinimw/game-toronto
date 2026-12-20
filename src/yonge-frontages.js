// Spec 0082. OSM building and shop IDs from the Midtown tiles. Dimensions and
// finishes are interpreted from the reference views, in metres along the facade.
export const MALL = 34228019;
export const ECONDOS = 804493285;
export const EDISON = 96001394;
const BROADWAY = 56522543;
const TIM_HORTONS = 524113889;
const MIZZICA = 11994615445;

const shops = {
  12770986189: {color:'#432654',ink:'#fff3cc',pier:0x796381,bays:3,canopy:0x4e2b60,display:'menu',preserveCase:true},
  11146808599: {color:'#365d80',ink:'#f9eed1',pier:0xb8a98d,bays:3,canopy:0x446f90,sill:.45,display:'goods',preserveCase:true},
  RBC: {color:'#173c73', ink:'#f2cf54', pier:0xa0a6a9, bays:3},
  'BMV Books': {color:'#293849', pier:0x62676b, bays:2, sill:.45, display:'books', doorAt:.85},
  'L.A. Tan': {color:'#34484f', pier:0xb9a18e, bays:2, sill:1.45, glass:0x687b7d},
  'Rolltation': {color:'#372b25', pier:0x75533b, bays:3, sill:.52, canopy:0x544b41, display:'menu'},
  'Galleria K-Food Express': {color:'#384c31', ink:'#fff0a5', pier:0x565a4d, bays:3, sill:.24, canopy:0x526441, display:'goods'},
  'Pizza Pizza': {color:'#ad5023', pier:0xa98b76, bays:2, sill:.77, canopy:0xc0642f, display:'menu'},
  'jusil Convenience': {color:'#3c594e', pier:0x8f9782, bays:4, sill:.32, display:'goods'},
  'Stag Shop': {color:'#683943', pier:0x5f494e, bays:2, sill:1.12, glass:0x65575c},
  'Post-Nup Pub': {color:'#32443d', pier:0x555148, bays:3, sill:.95, canopy:0x253a31},
  'Crispy Union': {color:'#6e372a', pier:0x9e7357, bays:2, sill:.64, display:'menu'},
  'Chloe’s Nails': {color:'#665464', pier:0xb6a1aa, bays:2, sill:1.02, glass:0x77707a},
  [TIM_HORTONS]: {name:'Tim Hortons', color:'#211f21', ink:'#ed2635', script:true, bays:5, doubleDoor:true, display:'menu', door:0xc91728, pier:0x9e796f},
  [MIZZICA]: {name:'Mizzica', bays:3, canopy:0x344e42, sill:.42, display:'menu', color:'#192b6c', ink:'#ffffff', pier:0xd6c6a2},
  560649252: {color:'#f3f1ec', ink:'#234877', pier:0xb7b5b0, sill:.36, bays:3, canopy:0x9e2937, display:'goods'},
  392512316: {hideSign:true, color:'#28313a', ink:'#f0f2f6', pier:0x8f9396, bays:8, sill:.27, display:'books', doorAt:.7},
  7779253324: {color:'#087a41', ink:'#ffffff', pier:0x476356, bays:5, sill:.38},
  7779302416: {color:'#28231e', pier:0x5c4b3c, bays:3, canopy:0x262420, sill:.42, display:'menu'},
  13764023918: {color:'#282629', pier:0x77664c, bays:3, canopy:0x67523d, sill:.63, display:'menu'},
  10573344276: {color:'#a62831', pier:0x9c9994, bays:3},
  10235874896: {color:'#422f2a', ink:'#efd196', pier:0x775341, bays:3, canopy:0x493d31, display:'menu'},
  1949582243: {color:'#235237', ink:'#f5d742'},
  1112275283: {color:'#124b86'},
  1112275309: {color:'#65221f'},
};

const cornerSigns = {
  34228019: {
    0: [['Indigo', .52, 5.7, '#263745']],
    9: [['CINEPLEX CINEMAS', .5, 7.2, '#223746', '#f4dd9f']],
    20: [['PICKLE BARREL', .5, 5.4, '#ece6d9', '#9c2428']],
    28: [['WINNERS', .53, 6.4, '#253332']],
    31: [['YONGE EGLINTON CENTRE', .35, 4.05, '#233934']],
    32: [['SEPHORA', .62, 3.9, '#17191c'], ['LCBO', .53, 7.6, '#ece8dd', '#212329'], ['Metro', .26, 4.85, '#a52d32']],
  },
  804493285: {
    3: [['TD', .24, 5.1, '#158641']],
    4: [['TD', .32, 5.1, '#158641']],
  },
};

export function isYongeFrontage(edge) {
  const [x,z] = edge.mid;
  const street=edge.road?.tags?.name;
  const yonge=street==='Yonge Street'&&x>5280&&x<5580&&z<-4800&&z>-6380;
  const manor=/^Manor Road (East|West)$/.test(street??'')&&x>5410&&x<5575&&z>-5630&&z<-5460;
  return edge.length>=3&&edge.facing>.55&&edge.distance<23
    &&((yonge&&Math.abs(edge.normal[0])>.8)||manor);
}

function shopCentre(shop, edge) {
  const dx = (edge.b[0]-edge.a[0])/edge.length;
  const dz = (edge.b[1]-edge.a[1])/edge.length;
  return Math.max(0, Math.min(edge.length, (shop.x-edge.a[0])*dx+(shop.z-edge.a[1])*dz));
}

export function yongeUnits(plan, edge, distance) {
  const names = plan.shops.filter(shop => shop.tags?.name && !shop.tags.level);
  const namedUnit = (shop,start,end) => ({
    name:shop.tags.name, osmId:shop.osmId, color:'#27292a', ...shops[shop.tags.name], ...shops[shop.osmId],start,end,
  });
  const assigned = plan.osmId === MALL ? {0:392512316}
    : plan.osmId === ECONDOS ? {1:13764023918,3:7779302416,4:7779253324}
    : plan.osmId === EDISON ? {21:560649252} : null;
  if(assigned){
    const shop=names.find(item=>item.osmId===assigned[edge.index]);
    return shop?[namedUnit(shop,0,edge.length)]:[];
  }
  if (plan.osmId === BROADWAY && edge.index === 4
    && names.some(shop => shop.osmId === TIM_HORTONS)
    && names.some(shop => shop.osmId === MIZZICA)) {
    const grazie = names.find(shop => shop.tags.name === 'Grazie Ristorante');
    const split = edge.length*.52;
    const start = grazie ? edge.length*.2 : 0;
    return [
      ...(grazie ? [{name:grazie.tags.name, color:'#34312e', bays:2, canopy:0x334e3e, sill:.75,start:0,end:start}] : []),
      {...shops[MIZZICA],start,end:split},
      {...shops[TIM_HORTONS],start:split,end:edge.length},
    ];
  }
  const frontage = plan.edges.filter(isYongeFrontage);
  if(!frontage.includes(edge))return [];
  const tags=plan.feature.tags;
  if(!names.length&&tags?.name&&(tags.shop||tags.amenity==='bank')){
    const main=frontage.reduce((a,b)=>b.length>a.length?b:a);
    return main===edge?[namedUnit({tags},0,edge.length)]:[];
  }
  // The survey can put tenants in the same bay. Keep their names and order,
  // assigning enough space to read each one on the frontage.
  const normalized=shop=>shop.tags.name.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]/g,'');
  const unique=names.filter((shop,i)=>names.findIndex(other=>normalized(other)===normalized(shop))===i);
  const mapped = unique.filter(shop => {
    const point = [shop.x,shop.z];
    const addressStreet=shop.tags['addr:street']??(shop.osmId===11146808599?'Manor Road East':null);
    const addressed=addressStreet?frontage.filter(e=>e.road.tags.name===addressStreet):[];
    const eligible=addressed.length?addressed:frontage;
    const closest=eligible.reduce((best,other)=>
      distance(point,other.a,other.b)<distance(point,best.a,best.b)?other:best,eligible[0]);
    return closest===edge;
  }).map(shop=>({shop,centre:shopCentre(shop,edge)})).sort((a,b)=>a.centre-b.centre);
  const pitch=edge.length/Math.max(1,mapped.length);
  const minimum=Math.min(2.1,pitch*.72);
  let previous=0;
  return mapped.map(({shop,centre},i)=>{
    const next=mapped[i+1];
    const end=next?Math.min(edge.length-minimum*(mapped.length-i-1),
      Math.max(previous+minimum,(centre+next.centre)/2)):edge.length;
    const unit=namedUnit(shop,previous,end);
    previous=end;
    return unit;
  });
}

// Coordinates run along the OSM wall, with a shallow relief for the mullions
// and door frames. All solids are added to the sector's existing trim batch.
export function dressYongeWall(plan, edge, y, height, panel, sign) {
  const id = plan.osmId;
  const entries = cornerSigns[id]?.[edge.index];
  const mall = id === MALL;
  if(id===EDISON&&[14,15,16,17,18,19,20,21,22,23,24].includes(edge.index)){
    panel(0,edge.length,y+.12,y+4.26,.075,.12,0xc2c2ba);
    if(edge.index!==21){
      panel(.15,edge.length-.15,y+.51,y+3.26,.16,.08,0x455e66);
      panel(edge.length*.48,edge.length*.52,y+.51,y+3.26,.235,.07,0xb0aaa2);
      panel(0,edge.length,y+3.49,y+3.72,.21,.2,0xa52f3e);
    }
    return;
  }
  if (!entries && !(mall && [24,25,26,29,30,37].includes(edge.index))) return;
  const atrium = mall && [28,29,30,31].includes(edge.index);
  const top = mall ? Math.max(height, atrium ? 13 : 8.7) : 10.8;
  const glass = atrium || mall && [0,9].includes(edge.index);
  const count = Math.max(2, Math.round(edge.length / 1.45));
  panel(0, edge.length, y+.15, y+top, .12, .16, mall && !glass ? 0xb9bdbe : 0x273941);
  for (let i=0;i<count;i++) {
    const a = i*edge.length/count;
    const b = (i+1)*edge.length/count;
    panel(a+.045,b-.045,y+.4,y+3.47,.23,.09,i%3===0 ? 0x405454 : 0x304447);
    if (glass || !mall) {
      panel(a+.045,b-.045,y+4.35,y+top-.15,.23,.09,i%3===0 ? 0x526d70 : 0x3b565e);
    }
  }
  if (glass) {
    for (let h=4.3;h<top;h+=2.4) panel(0,edge.length,y+h,y+h+.12,.29,.16,0x485758);
  }
  panel(0,edge.length,y+3.52,y+3.72,.32,.48,mall ? 0xb2bbba : 0x272b2c);
  for (const [name,t,h,color,ink] of entries ?? []) {
    const width = Math.min(edge.length*.87, name === 'TD' ? 3.1 : Math.max(3.6,name.length*.44));
    const centre = Math.max(width/2,Math.min(edge.length-width/2,t*edge.length));
    sign({name,color,ink,width,centre,y:y+h,height:name === 'TD' ? 2.15 : 1.05,depth:.45, preserveCase:name==='Indigo'||name==='Metro'});
  }
}
