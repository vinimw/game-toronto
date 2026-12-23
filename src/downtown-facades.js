// Spec 0119: facade variety for the towers of downtown east of University Ave (Yonge, Dundas, Bloor). Illustrative, by OSM
// building type and a stable hash of the OSM id: office towers are curtain wall in different glass tints, residential towers
// are glass condos or precast/brick slabs, and retail and institutional blocks are precast concrete. The CF Toronto Eaton Centre
// (OSM way 4321312) is a pale precast block, not the apartment slab the generic tower style would draw.
import * as THREE from 'three';
import {centroid,normalizeRing} from './building-shape.js';

export const DOWNTOWN_AREA=[5800,-2995,8210,790]; // world metres: west, north, east, south
export const EATON_CENTRE=4321312;
export const inDowntown=([x,z])=>x>=DOWNTOWN_AREA[0]&&x<=DOWNTOWN_AREA[2]&&z>=DOWNTOWN_AREA[1]&&z<=DOWNTOWN_AREA[3];

// Glass tints (multiply the curtain-wall texture): sky blue, sea green, bronze, silver, teal, slate.
export const DOWNTOWN_GLASS=[[.74,.9,1],[.76,1,.88],[1,.84,.68],[.94,.95,1],[.68,.95,.95],[.82,.86,.95]];
// Slab and precast tones: warm grey, sand, buff, pale grey, tan, cream.
export const DOWNTOWN_STONE=[[.9,.88,.84],[.96,.9,.78],[.88,.82,.7],[.86,.88,.9],[.82,.74,.64],[1,.96,.88]];
const OFFICE=new Set(['office','commercial','hotel']);
const HOMES=new Set(['apartments','residential']);
const hash=id=>{let h=(Number(id)%2147483647)>>>0;h=Math.imul(h^h>>>16,0x45d9f3b)>>>0;h=Math.imul(h^h>>>16,0x45d9f3b)>>>0;return (h^h>>>16)>>>0;};

// {style, glass, stone} for a tower of the area, or null elsewhere. `style` is one of the generator's tower styles.
export function downtownStyle(plan){
  const ring=normalizeRing(plan.ring??[]);if(!ring||!inDowntown(centroid(ring)))return null;
  const id=Number(plan.osmId),h=hash(id),kind=plan.feature?.tags?.building;
  const glass=new THREE.Color(...DOWNTOWN_GLASS[h%DOWNTOWN_GLASS.length]),stone=new THREE.Color(...DOWNTOWN_STONE[(h>>>3)%DOWNTOWN_STONE.length]);
  let style;
  if(id===EATON_CENTRE)style='concrete';
  else if(OFFICE.has(kind))style=['glass','condo','concrete','tower','glass'][h%5]; // curtain wall is dark: only two in five
  else if(HOMES.has(kind))style=h%3===0?'tower':'condo';
  else style=['glass','tower','condo','concrete'][(h>>>5)%4];
  return {style,glass,stone};
}
