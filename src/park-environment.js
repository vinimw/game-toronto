import {latLonToLocal,nearestOnPath} from './geo.js';
import {parkStyle,realParkStyle} from './visual-settings.js';

// The offsets are scenic composition in metres from a verified sidewalk
// anchor. They are intentionally distinct from surveyed tree locations.
export const westRoadSakura={
  id:'west-road-sakura',
  anchor:{lat:43.65200405,lon:-79.46581113,pathId:174188399},
  trees:[
    [-9,-18,1.04],[-16,-12,.81],[-7,-5,1.16],[-14,2,.97],
    [-9,9,1.04],[-23,11,.91],[-16,18,1.11],[-24,24,.85],[-29,32,1],
    [18,-14,.87],[14,-4,1.13],[9,8,.94],[17,10,.78],[6,18,.89],
  ],
};

export const environmentPresets={
  'toronto-default':{style:parkStyle},
  'high-park-default':{style:realParkStyle},
  // Toronto scene (spec 0017): clearer air so the towers up High Park Ave read, mown boulevard
  // grass, and the late-afternoon sun of the park kept.
  'toronto-city':{
    style:{
      ...realParkStyle,
      sky:0xdfe4e3,fog:[150,620],
      hemisphere:{sky:0xe8f0fa,ground:0x747c68,strength:1.28}, // Spec 0122: shade lit by a blue sky
      ground:0x87985f,meadow:0x8a9c62,woodland:0x7c8d5f,
      paved:0xb4b1aa,road:0x5a5b5d,
    },
  },
  // Spec 0131: Woodbine Beach on a clear afternoon: far air, bright sand, a blue lake and an oak-brown boardwalk. The sky dome is the city's.
  'woodbine-beach':{
    style:{
      ...realParkStyle,
      sky:0xdde6ea,fog:[260,1500],
      hemisphere:{sky:0xe8f0fa,ground:0x8c8a78,strength:1.3},
      sun:{color:0xfff0d6,strength:2.5,position:[-65,52,-54]},
      ground:0x8fa466,meadow:0x93a869,woodland:0x7d9261,
      paved:0xb9b6ae,road:0x5e5f61,trail:0xe2cf9f,
      sand:0xe9d9a8,wetSand:0xc9b88a,boardwalk:0xb08a5c,water:0x3f87b4,
      treeLimit:420,detailLimit:2000,treeSpacing:5.2,
    },
  },
  'high-park-sakura':{
    grove:westRoadSakura,
    style:{
      ...realParkStyle,
      sky:0xeee8db,
      hemisphere:{sky:0xfff5e8,ground:0x849276,strength:1.31},
      sun:{...realParkStyle.sun,color:0xffe0be,strength:2.36},
      ground:0xa0b47f,meadow:0x9db77b,woodland:0x879c70,
      trail:0xcfb78d,paved:0xbab6ac,
    },
  },
};
const demo={id:'demo',style:parkStyle};

export function parkEnvironment(world){
  const id=world.environment??(['high-park-north','high-park-expanded'].includes(world.dataset)?'high-park-sakura':
    world.mode==='osm'?'high-park-default':null);
  const preset=environmentPresets[id];
  if(!preset||world.mode!=='osm'&&id!=='toronto-default')return demo;
  return {id,...preset};
}

export function grovePosition(world,{anchor}){
  const projected=latLonToLocal(anchor.lat,anchor.lon,world.origin);
  const match=nearestOnPath(projected,world.features,feature=>feature.kind==='path'&&feature.osmId===anchor.pathId);
  return match.dist<=2?match.point:null;
}
