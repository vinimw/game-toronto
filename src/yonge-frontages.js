// Spec 0082. OSM building and shop IDs from the Midtown tiles. Dimensions and
// finishes are interpreted from the reference views, in metres along the facade.
export const MALL = 34228019;
const BROADWAY = 56522543;
const TIM_HORTONS = 524113889;
const MIZZICA = 11994615445;

const shops = {
  'BMV Books': {color:'#293849', pier:0x62676b, bays:2, sill:.45, display:'books', doorAt:.85},
  'L.A. Tan': {color:'#34484f', pier:0xb9a18e, bays:2, sill:1.45, glass:0x687b7d},
  'Rolltation': {color:'#372b25', pier:0x75533b, bays:3, sill:.52, canopy:0x544b41, display:'menu'},
  'Galleria K-Food Express': {color:'#572c36', pier:0x84545e, bays:3, sill:.32, display:'goods'},
  'Pizza Pizza': {color:'#ad5023', pier:0xa98b76, bays:2, sill:.77, canopy:0xc0642f, display:'menu'},
  'jusil Convenience': {color:'#3c594e', pier:0x8f9782, bays:4, sill:.32, display:'goods'},
  'Stag Shop': {color:'#683943', pier:0x5f494e, bays:2, sill:1.12, glass:0x65575c},
  'Post-Nup Pub': {color:'#32443d', pier:0x555148, bays:3, sill:.95, canopy:0x253a31},
  'Crispy Union': {color:'#6e372a', pier:0x9e7357, bays:2, sill:.64, display:'menu'},
  'Chloe’s Nails': {color:'#665464', pier:0xb6a1aa, bays:2, sill:1.02, glass:0x77707a},
  [TIM_HORTONS]: {name:'Tim Hortons', color:'#211f21', ink:'#ed2635', script:true, bays:5, doubleDoor:true, display:'menu', door:0xc91728, pier:0x9e796f},
  [MIZZICA]: {name:'Mizzica', bays:3, canopy:0x344e42, sill:.42, display:'menu', color:'#192b6c', ink:'#ffffff', pier:0xd6c6a2},
  560649252: {color:'#9c192d'},
  1949582243: {color:'#235237', ink:'#f5d742'},
  1112275283: {color:'#124b86'},
  1112275309: {color:'#65221f'},
};

const cornerSigns = {
  34228019: {
    9: [['CINEPLEX CINEMAS', .5, 7.2, '#223746', '#f4dd9f']],
    20: [['PICKLE BARREL', .5, 5.4, '#ece6d9', '#9c2428']],
    28: [['WINNERS', .53, 6.4, '#253332']],
    31: [['YONGE EGLINTON CENTRE', .35, 4.05, '#233934']],
    32: [['SEPHORA', .62, 3.9, '#17191c'], ['LCBO', .53, 7.6, '#ece8dd', '#212329']],
  },
  804493285: {
    3: [['TD', .32, 7.8, '#158641']],
    4: [['TD', .66, 7.8, '#158641']],
  },
};

export function isYongeFrontage(edge) {
  const [x,z] = edge.mid;
  return edge.length >= 3 && edge.facing > .55 && edge.distance < 23
    && Math.abs(edge.normal[0]) > .8 && edge.road?.tags?.name === 'Yonge Street' && x > 5280 && x < 5410 && z < -6060 && z > -6380;
}

function shopCentre(shop, edge) {
  const dx = (edge.b[0]-edge.a[0])/edge.length;
  const dz = (edge.b[1]-edge.a[1])/edge.length;
  return Math.max(0, Math.min(edge.length, (shop.x-edge.a[0])*dx+(shop.z-edge.a[1])*dz));
}

export function yongeUnits(plan, edge, distance) {
  const names = plan.shops.filter(shop => shop.tags?.name && !shop.tags.level);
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
  const mapped = names.filter(shop => {
    const point = [shop.x, shop.z];
    const closest = frontage.reduce((best,other) =>
      distance(point,other.a,other.b) < distance(point,best.a,best.b) ? other : best,frontage[0]);
    return closest === edge;
  }).map(shop => ({shop, centre:shopCentre(shop, edge)})).sort((a,b) => a.centre-b.centre);
  return mapped.filter((entry,i) => i === 0 || entry.centre-mapped[i-1].centre >= 1.8).map(({shop,centre},i,units) => ({
    name:shop.tags.name, color:'#27292a', ...shops[shop.tags.name], ...shops[shop.osmId],
    start:i === 0 ? 0 : (centre+units[i-1].centre)/2,
    end:i === units.length-1 ? edge.length : (centre+units[i+1].centre)/2,
  }));
}

// Coordinates run along the OSM wall, with a shallow relief for the mullions
// and door frames. All solids are added to the sector's existing trim batch.
export function dressYongeWall(plan, edge, y, height, panel, sign) {
  const id = plan.osmId;
  const entries = cornerSigns[id]?.[edge.index];
  const mall = id === MALL;
  if (!entries && !(mall && [24,25,26,29,30,37].includes(edge.index))) return;
  const atrium = mall && [28,29,30,31].includes(edge.index);
  const top = mall ? Math.max(height, atrium ? 13 : 8.7) : 10.8;
  const glass = atrium || mall && edge.index === 9;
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
    sign({name,color,ink,width,centre,y:y+h,height:name === 'TD' ? 2.15 : 1.05,depth:.45});
  }
}
