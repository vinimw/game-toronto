// Spec 0080 (V13.1): test links that start the game at a landmark. `?spawn=<anchor id>` (for example
// `?spawn=sake-bar-kushi:entrance`) puts the character on that interaction anchor's safe standing point,
// facing its subject, in any build (also GitHub Pages), so the owner can check a new place without walking
// there. A bare landmark id (`?spawn=ec-toronto`) means its `:entrance` anchor. Unknown ids are ignored.
import {parkerAnchors} from './the-parker.js';
import {line5Anchors} from './line-5-condos.js';
import {eglintonWestAnchors} from './eglinton-west.js';
import {redpathRoehamptonAnchors} from './redpath-roehampton.js';
import {chinatownAnchors} from './chinatown.js';

export function spawnAnchors(landmarks){
  const list=landmarks?.landmarks??[];
  return [...parkerAnchors(list),...line5Anchors(list),...eglintonWestAnchors(list),
    ...redpathRoehamptonAnchors(list.find(l=>l.id==='redpath-roehampton')),
    ...chinatownAnchors(list)]; // spec 0082: `?spawn=chinatown:spadina-dundas`, `?spawn=street-grill-bar`
}
export function spawnPoint(landmarks,requested){
  const id=String(requested??'').trim();if(!id)return null;
  const anchors=spawnAnchors(landmarks);
  const a=anchors.find(a=>a.id===id)??anchors.find(a=>a.id===`${id}:entrance`)??anchors.find(a=>a.landmark===id);
  return a?{id:a.id,label:a.label,position:a.position,yaw:a.yaw}:null;
}
