import {residentTestSpawn} from './street-resident.js';
import {broadwayAnchors} from './broadway-campus.js';
// Spec 0080 (V13.1): test links that start the game at a landmark. `?spawn=<anchor id>` (for example
// `?spawn=sake-bar-kushi:entrance`) puts the character on that interaction anchor's safe standing point,
// facing its subject, in any build (also GitHub Pages), so the owner can check a new place without walking
// there. A bare landmark id (`?spawn=ec-toronto`) means its `:entrance` anchor; `?spawn=x,z,yaw` a spot. Unknown ids are ignored.
import {parkerAnchors} from './the-parker.js';
import {line5Anchors} from './line-5-condos.js';
import {eglintonWestAnchors} from './eglinton-west.js';
import {redpathRoehamptonAnchors} from './redpath-roehampton.js';
import {chinatownAnchors} from './chinatown.js';
import {parkwoodAnchors,homeEntry} from './parkwood.js';
import {casaLomaAnchors} from './casa-loma.js';
import {spadinaAnchors} from './spadina-house.js';
import {secondCupAnchors} from './second-cup.js';
import {timHortonsAnchors} from './tim-hortons.js'; // spec 0198: `?spawn=tim-hortons:<OSM id>`
import {loblawsAnchors} from './loblaws.js';
import {noFrillsAnchors} from './no-frills.js';
import {villageShopAnchors} from './village-shops.js';
import {plazaAnchors} from './tower-hill-plaza.js';
import {libraryAnchors} from './wychwood-library.js';
import {schoolAnchors} from './bishop-strachan.js';
import {churchillAnchors} from './park-dressing.js';
import {START_SPOTS} from './home/home-layout.js';
import {riverdaleAnchors} from './riverdale-park.js';
import {downtownAnchors} from './downtown-east.js'; // Spec 0119
import {couchMonsterAnchors} from './couch-monster.js'; // Spec 0143
import {parkBenchAnchors} from './park-bench.js'; // Spec 0146
import {squareMemoryAnchors} from './square-memory.js';
import {islandMemoryAnchors} from './island-memory.js'; // Spec 0226
import {loblawsMemoryAnchors} from './loblaws-memory.js'; // Spec 0151
import {casaLomaMemoryAnchors} from './casa-loma-memory.js'; // Spec 0154
import {libraryMemoryAnchors} from './library-memory.js'; // Spec 0155
import {mujaeMemoryAnchors} from './mujae-memory.js'; // Spec 0169
import {coliseumMemoryAnchors} from './coliseum-memory.js'; // Spec 0175
import {riverdaleMemoryAnchors} from './riverdale-memory.js'; // Spec 0186
import {ecEnglishMemoryAnchors} from './ec-english-memory.js'; // Spec 0189
import {haySushiMemoryAnchors} from './hay-sushi-memory.js'; // Spec 0189
import {theParkerMemoryAnchors} from './the-parker-memory.js'; // Spec 0189
import {noFrillsMemoryAnchors} from './no-frills-memory.js'; // Spec 0192
import {rogersCentreMemoryAnchors} from './rogers-centre-memory.js'; // Spec 0193
import {referenceLibraryMemoryAnchors} from './reference-library-memory.js'; // Spec 0208
import {cneMemoryAnchors} from './cne-memory.js'; // Spec 0212
import {exhibitionAnchors} from './exhibition-place.js'; // Spec 0133
import {midwayAnchors} from './cne-midway.js'; // Spec 0174
import {marketAnchors} from './night-market.js'; // Spec 0215
import {standAnchors as beaverTailsAnchors} from './beavertails-spot.js'; // Spec 0223
import {busAnchors} from './bus/bus-line.js'; // Spec 0204
import {campusAnchors} from './uoft-campus.js'; // spec 0147
import {hotDogStandAnchors} from './hot-dog-stand.js'; // Spec 0211

export function spawnAnchors(landmarks){
  const list=landmarks?.landmarks??[];
  return [residentTestSpawn(),...riverdaleAnchors(),...riverdaleMemoryAnchors(),...downtownAnchors(),...exhibitionAnchors(),...midwayAnchors(),...marketAnchors(),...beaverTailsAnchors(),...busAnchors(),...hotDogStandAnchors(),...campusAnchors(list),...couchMonsterAnchors(),...parkBenchAnchors(),...loblawsMemoryAnchors(),...casaLomaMemoryAnchors(),...libraryMemoryAnchors(),...mujaeMemoryAnchors(),...coliseumMemoryAnchors(),...ecEnglishMemoryAnchors(),...haySushiMemoryAnchors(),...theParkerMemoryAnchors(),...noFrillsMemoryAnchors(),...rogersCentreMemoryAnchors(),...referenceLibraryMemoryAnchors(),...cneMemoryAnchors(),...islandMemoryAnchors(),...squareMemoryAnchors(),...broadwayAnchors(list),...schoolAnchors(list), // spec 0104: `?spawn=bishop-strachan`
    ...parkerAnchors(list),...line5Anchors(list),...eglintonWestAnchors(list),
    ...redpathRoehamptonAnchors(list.find(l=>l.id==='redpath-roehampton')),
    ...chinatownAnchors(list), // spec 0083: `?spawn=chinatown:spadina-dundas`, `?spawn=street-grill-bar`
    ...parkwoodAnchors(list),...libraryAnchors(list),...casaLomaAnchors(list),...spadinaAnchors(list),...churchillAnchors(list),...secondCupAnchors(list),...timHortonsAnchors(),...loblawsAnchors(list),...noFrillsAnchors(list),...villageShopAnchors(list),...plazaAnchors(list)]; // spec 0085: `?spawn=parkwood-6`, `?spawn=casa-loma`, the route corners
}
export function spawnPoint(landmarks,requested){
  const id=String(requested??'').trim();if(!id)return null;
  // Spec 0118 (V20): `?spawn=home` starts inside the apartment (outside it, she stands at its front door).
  // Spec 0123: `?spawn=home-bed` (or another memory of the home) starts inside, next to that memory; `home-kitchen` is at the stove,
  // `home-coffee` at the coffee machine and `home-delivery` at the table, where food is ordered.
  const spot=id.startsWith('home-')&&(id.slice(5) in START_SPOTS||id==='home-phone')?id.slice(5):undefined; // `home-phone`: Spec 0129
  if(id==='home'||id==='parkwood-6:home'||spot){
    const entry=homeEntry(landmarks?.landmarks);
    return entry?{id:'parkwood-6:home',label:'the apartment at 6 Parkwood Ave',...entry.exteriorArrival,interior:entry.interiorScene,interiorSpot:spot}:null;
  }
  // Spec 0083 (revisão 3): `?spawn=x,z[,yaw]` starts at those Toronto coordinates (the HUD shows x E and -z N), so a
  // spot from a screenshot can be checked; yaw 0 faces north.
  const at=id.match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?$/);
  if(at){const [x,z,yaw=0]=at.slice(1).filter(v=>v!==undefined).map(Number);
    return {id:'coordinates',label:`${Math.round(x)} m E · ${Math.round(-z)} m N`,position:[x,z],yaw};}
  const anchors=spawnAnchors(landmarks);
  const a=anchors.find(a=>a.id===id)??anchors.find(a=>a.id===`${id}:entrance`)??anchors.find(a=>a.landmark===id);
  return a?{id:a.id,label:a.label,position:a.position,yaw:a.yaw}:null;
}
