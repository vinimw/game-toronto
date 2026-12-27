import {buildBishopStrachan} from './bishop-strachan.mjs';
import {buildBmoField,buildColiseum,buildPrincesGates,buildBillyBishopTerminal} from './exhibition-place.mjs';
import {buildNorthTorontoCollegiate,buildNtciAthletics,buildStMonicas} from './broadway-campus.mjs';
// Landmark generator of the CN Tower district (docs/specs/0043).
//   node tools/landmarks/build-landmarks.mjs  →  public/assets/landmarks/<id>-<near|far>.glb
// Reads the landmarks' OSM geometry from public/data/toronto-landmarks.json (written by
// tools/import_toronto_city.py). Deterministic: same input, same bytes.
import {readdir,readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {exportGlb,triangles} from './lib.mjs';
import {buildCnTower} from './cn-tower.mjs';
import {buildRogersCentre} from './rogers-centre.mjs';
import {buildRipleysAquarium} from './ripleys-aquarium.mjs';
import {buildRoundhouse} from './roundhouse.mjs';
import {buildSkywalk,buildRodRobbieBridge} from './crossings.mjs';
import {buildTheParker,buildRedpathParkette} from './the-parker.mjs';
import {buildRedpathRoehampton} from './redpath-roehampton.mjs';
import {buildLine5Condos} from './line-5-condos.mjs';
import {buildParkwood6} from './parkwood-6.mjs';
import {buildStreetGrillBar} from './street-grill-bar.mjs';
import {buildCasaLoma} from './casa-loma.mjs';
import {buildCampusBuilding} from './uoft-campus.mjs';
import {buildVarsityStadium,buildBackCampusFields} from './uoft-fields.mjs';
import {CAMPUS_BUILDINGS} from '../../src/uoft-campus.js';
import {buildChurchillPark,buildMontclairParkette} from './park-dressing.mjs';
import {buildSpadinaHouse} from './spadina-house.mjs';
import {buildBaldwin23} from './baldwin-23.mjs';
import {buildSecondCup} from './second-cup.mjs';
import {buildLoblaws} from './loblaws.mjs';
import {buildNoFrills} from './no-frills.mjs';
import {buildVillageShop} from './village-shops.mjs';
import {buildWychwoodLibrary} from './wychwood-library.mjs';
import {buildReferenceLibrary} from './reference-library.mjs';
import {ALL_SHOPS,shopById} from '../../src/village-shops.js';
import {buildTowerHillPlaza} from './tower-hill-plaza.mjs';
import {buildEcToronto,buildNorthernDistrictLibrary,buildSakeBarKushi,buildCommunityCentre} from './eglinton-west.mjs';
import {torontoGround} from '../../src/toronto-ground.js';
import {landmarkOrigin,landmarkBaseY} from '../../src/landmark-frame.js';

const data=JSON.parse(await readFile('public/data/toronto-landmarks.json','utf8'));
// The runtime ground (same HRDEM crop and box), for structures that span uneven ground.
const city=JSON.parse(await readFile('public/data/toronto-city.osm.json','utf8'));
// Spec 0043 (revisão 11): the very ground the game uses (underpasses carved, retaining walls cut,
// caps), so each model meets the ground it is placed on.
const world=torontoGround(JSON.parse(await readFile('public/data/toronto-terrain.json','utf8')),city.terrainBox,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[]});
// Spec 0080: the Eglinton West models meet the runtime ground, streets regraded (map-loader.js passes the same roads).
const overview=city.overview?.file?JSON.parse(await readFile('public/'+city.overview.file,'utf8')):null;
const streetWorld=overview?torontoGround(JSON.parse(await readFile('public/data/toronto-terrain.json','utf8')),city.terrainBox,{underpasses:city.underpasses??[],cutWalls:city.cutWalls??[],roads:(overview.roads??[]).filter(r=>!r.walk)}):world;
const REGRADED=new Set(['rogers-centre','bishop-strachan','north-toronto-collegiate','ntci-athletics','st-monicas-church','ec-toronto','northern-district-library','sake-bar-kushi','north-toronto-community-centre','street-grill-bar','japanese-yakitori-izakaya']); // spec 0083: Baldwin St is regraded too
const byId=Object.fromEntries(data.landmarks.map(l=>[l.id,l]));
// Far models only where the landmark reads from far away (the tower, the stadium roof).
const builders={'cn-tower':[buildCnTower,['near','far']],'rogers-centre':[buildRogersCentre,['near','far']],
  'ripleys-aquarium':[buildRipleysAquarium,['near']],'roundhouse':[buildRoundhouse,['near']],
  'skywalk':[buildSkywalk,['near']],'rod-robbie-bridge':[buildRodRobbieBridge,['near']],
  // Spec 0078 (V12): The Parker reads from Yonge–Eglinton (far), the park only near.
  'the-parker':[buildTheParker,['near','far']],'redpath-parkette':[buildRedpathParkette,['near']],
  // Revisão 4: the crane and the frame read from afar; hoarding, plazas and furniture only near.
  'redpath-roehampton':[buildRedpathRoehampton,['near','far']],
  // Spec 0079 (V13): Line 5 Condos reads from Yonge–Eglinton (far), the details only near.
  'line-5-condos':[buildLine5Condos,['near','far']],
  // Spec 0080 (V13.1): the Eglinton West corridor. The library's co-op tower reads from Yonge St (far).
  'ec-toronto':[buildEcToronto,['near']],'northern-district-library':[buildNorthernDistrictLibrary,['near','far']],
  'sake-bar-kushi':[buildSakeBarKushi,['near']],'north-toronto-community-centre':[buildCommunityCentre,['near']],
// Spec 0081 (V14): 6 Parkwood Ave and its street fronts (the block reads from St Clair, far is the plain massing).
  'parkwood-6':[buildParkwood6,['near','far']],
  // Spec 0083 (V15): Street Grill Bar, 20 Baldwin St (a small two-storey front: near only).
  'street-grill-bar':[buildStreetGrillBar,['near']],
  'japanese-yakitori-izakaya':[buildBaldwin23,['near']], // revisão 1: 23 Baldwin St, across the street
  // Spec 0085 (V15.02): Casa Loma (reads from the whole hill: far is the massing and its tiled roofs).
  'casa-loma':[buildCasaLoma,['near','far']],
  // Revisão 1: Sir Winston Churchill Park's courts, fences, masts, playground, beds and trees (near only); Spadina House
  // reads across the lawn and from Spadina Rd (far is the house without its details).
  'churchill-park':[buildChurchillPark,['near']],'spadina-house':[buildSpadinaHouse,['near','far']],
  'montclair-parkette':[buildMontclairParkette,['near']],
  'second-cup':[buildSecondCup,['near']],
  'loblaws-st-clair':[buildLoblaws,['near','far']],
  'no-frills-mount-pleasant':[buildNoFrills,['near','far']]}; // spec 0096: 755 Mount Pleasant Rd // revisão 2: the store over St Clair West Station // revisão 2: 415 Spadina Rd, its two shopfronts and the room seen through the glass
// Spec 0088: Forest Hill Village's shopfronts, one model per building (far is the plain massing).
for(const {id} of ALL_SHOPS)builders[id]=[buildVillageShop,['near','far']];
for(const s of ALL_SHOPS)if(s.fronts)REGRADED.add(s.id); // spec 0109: the storefronts of Yonge & Sheppard meet the regraded sidewalk
builders['tower-hill-plaza']=[buildTowerHillPlaza,['near']]; // spec 0088
builders['north-toronto-collegiate']=[buildNorthTorontoCollegiate,['near','far']];
builders['ntci-athletics']=[buildNtciAthletics,['near','far']];
builders['st-monicas-church']=[buildStMonicas,['near','far']];
builders['bishop-strachan']=[buildBishopStrachan,['near','far']]; // spec 0104
for(const id of CAMPUS_BUILDINGS){builders[id]=[buildCampusBuilding,['near','far']];REGRADED.add(id);} // spec 0147: the St. George campus
builders['varsity-stadium']=[buildVarsityStadium,['near','far']];builders['back-campus-fields']=[buildBackCampusFields,['near','far']];REGRADED.add('varsity-stadium');REGRADED.add('back-campus-fields');
builders['wychwood-library']=[buildWychwoodLibrary,['near','far']]; // spec 0091
builders['toronto-reference-library']=[buildReferenceLibrary,['near','far']];REGRADED.add('toronto-reference-library'); // spec 0208: 789 Yonge St meets the regraded Yonge St
// Spec 0133: Exhibition Place and the airport's mainland terminal (the stadium and the arena read from afar).
builders['bmo-field']=[buildBmoField,['near','far']];builders['coca-cola-coliseum']=[buildColiseum,['near','far']];
builders['princes-gates']=[buildPrincesGates,['near']];builders['billy-bishop-terminal']=[buildBillyBishopTerminal,['near','far']];
// Spec 0109 (revisão 2): is there another building at this point? A shop's side wall that a neighbour covers gets no windows.
const outlines=[...data.landmarks.map(l=>[l.id,l.points])];
for(const file of await readdir('public/data/toronto-context')){const [,,z]=file.match(/^toronto_(-?\d+)_(-?\d+)\.json$/)??[];if(!z||Number(z)>-57||Number(z)<-70)continue;
  for(const b of JSON.parse(await readFile('public/data/toronto-context/'+file,'utf8')).buildings??[])if(!b.tags?.min_height&&b.tags?.building!=='roof')outlines.push([b.osmId,b.points]);}
const boxed=outlines.filter(([,p])=>p?.length>3).map(([id,p])=>({id,p,x0:Math.min(...p.map(q=>q[0])),x1:Math.max(...p.map(q=>q[0])),z0:Math.min(...p.map(q=>q[1])),z1:Math.max(...p.map(q=>q[1]))}));
const taken=(self,x,z)=>boxed.some(b=>{if(b.id===self||x<b.x0||x>b.x1||z<b.z0||z>b.z1)return false;let hit=false;
  for(let i=0,j=b.p.length-1;i<b.p.length;j=i++){const [ax,az]=b.p[i],[bx,bz]=b.p[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;});
const only=process.argv[2],some=only?.includes(',')?new Set(only.split(',')):null; // spec 0098: a comma-separated list builds just those
for(const [id,[build,details]] of Object.entries(builders)){
  if(some?!some.has(id):only&&only!==id&&!(only.endsWith('*')&&id.startsWith(only.slice(0,-1))))continue; // spec 0089: `shop-*` builds every street shop
  for(const detail of details){
    const scene=new THREE.Scene();scene.name=`${id}-${detail}`;const g=REGRADED.has(id)||shopById(id)?.fronts?streetWorld:world,[ox,oz]=landmarkOrigin(byId[id]),y0=landmarkBaseY(byId[id],(x,z)=>g.at(x,z));
    // Spec 0187: what a model draws on the ground lies on the land under a bridge deck (`standOn`), not up on the deck.
    scene.add(await build(byId[id],detail,{ground:(x,z)=>(g.standOn??g.at)(x+ox,z+oz)-y0,taken:(x,z)=>taken(id,x+ox,z+oz)}));
    const bytes=await exportGlb(scene,`public/assets/landmarks/${id}-${detail}.glb`);
    console.log(id,detail,triangles(scene),'triangles',(bytes/1024).toFixed(0),'KB');
  }
}
