// Park edge seen from the Toronto scene (docs/specs/0016). Runs High Park's own tree layout
// (createForestPlacements: OSM natural=tree points plus the procedural woodland inside
// natural=wood) over the expanded park data and keeps the band south of Bloor St W that the
// Toronto scene can see. The trees stand at the same spots as in the park scene.
//   node tools/build_toronto_park_edge.mjs
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createForestPlacements} from '../src/park-forest.js';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
export const EDGE_BAND=[-320,-118,200,140]; // local metres [minX,minZ,maxX,maxZ], X east, Z south
const source='public/data/high-park-expanded.osm.json',out='public/data/toronto-park-edge.json';
const raw=readFileSync(join(root,source));
const data=JSON.parse(raw);
const [a,b,c,d]=EDGE_BAND,round=value=>Math.round(value*100)/100;
const trees=createForestPlacements(data)
  .filter(tree=>tree.x>=a&&tree.x<c&&tree.z>=b&&tree.z<d)
  .sort((p,q)=>p.z-q.z||p.x-q.x)
  .map(tree=>[round(tree.x),round(tree.z),tree.variant,round(tree.scale),round(tree.yaw),tree.osmId??0]);
const edge={
  version:1,dataset:'toronto-park-edge',origin:data.origin,band:EDGE_BAND,
  source:{dataset:data.dataset,file:source,sha256:createHash('sha256').update(raw).digest('hex'),
    osmSourceSha256:data.sourceSha256,extractedAt:data.extractedAt,placement:'createForestPlacements (seed 74219, target 1700)'},
  license:data.license,
  variants:['maple-43','maple-79','oak-31','oak-67'],
  fields:['x','z','variant','scale','yaw','osmId (0 = bosque procedural)'],
  trees,
};
writeFileSync(join(root,out),JSON.stringify(edge)+'\n');
console.log(`${out}: ${trees.length} árvores (${trees.filter(tree=>tree[5]).length} do OSM)`);
