import {entranceDependencies} from './north-entrance-asset-manifest.js';
import {cherryHill} from './cherry-hill-manifest.js';

// Which public files each region needs before the player is released. Files
// outside these lists still load lazily through the streaming code.
export const avatarAsset='assets/characters/character_deformacao.glb';

export function parkAssets({expanded,quality='high'}){
  if(!expanded)return ['data/high-park.osm.json'];
  const environment=key=>'assets/north-entrance/'+key;
  const sakura=cherryHill.lods.filter(lod=>lod==='low'||lod===quality)
    .flatMap(lod=>cherryHill.models.map(model=>model+'-'+lod+'.glb'));
  return [
    'data/high-park-expanded.osm.json','data/high-park-terrain.json',
    'data/high-park-station.osm.json','data/high-park-station-terrain.json',
    ...[...new Set([...entranceDependencies,...sakura])].map(environment),
  ];
}

export function regionAssets(regionId,options){
  if(regionId==='high-park')return parkAssets(options);
  return [];
}

// Whether to download park files while the player is still in Toronto. 3G is
// fine (the demo scene downloads nothing else); data saver and 2G are not.
export function shouldPrefetch({saveData=false,verySlow=false,demo=false}={}){
  return !saveData&&!verySlow&&!demo;
}
