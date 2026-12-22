// Spec 0106 (V17/V18): SYNTHETIC fixtures for the owner's manual checks. They are off by default and appear only with
// `?demo-fixtures=1` in the address. Nothing here is a real memory, a real achievement or a real binding: the titles say so,
// and the production data (memories.js, shops.js) never imports this file's content unless the flag is on.
export const DEMO_FLAG='demo-fixtures';
export const demoEnabled=search=>new URLSearchParams(search).get(DEMO_FLAG)==='1';

export const DEMO_MEMORIES=Object.freeze([
  {id:'demo-location-memory',regionId:'toronto',title:'Demo · a place on the map',shortTitle:'Demo place',
    description:'Synthetic test memory: unlocked by reaching Chinatown.',
    narrative:'This is a synthetic test memory. It exists only to check that reaching a place unlocks an album entry once, and that the album can replay it.',
    image:null,demo:true,synthetic:true,trigger:{type:'arrival',id:'chinatown'}},
  {id:'demo-object-memory',regionId:'toronto',title:'Demo · a household object',shortTitle:'Demo object',
    description:'Synthetic test memory: unlocked by using a demo object.',
    narrative:'This is a synthetic test memory for an object interaction. No real home, person or story is described.',
    image:null,demo:true,synthetic:true,trigger:{type:'interaction',objectId:'demo-household-object'}},
  {id:'demo-purchase-memory',regionId:'toronto',title:'Demo · a specific purchase',shortTitle:'Demo purchase',
    description:'Synthetic test memory: unlocked by buying Matcha at Second Cup.',
    narrative:'This is a synthetic test memory. It unlocks only for one product at one establishment; the same product elsewhere, or another product here, leaves it locked.',
    image:null,demo:true,synthetic:true,trigger:{type:'purchase',locationId:'second-cup',productId:'matcha'}},
]);
export const DEMO_ACHIEVEMENTS=Object.freeze([
  {id:'demo-matcha-at-second-cup',name:'Demo · Matcha at Second Cup',description:'Synthetic test achievement: Matcha bought at Second Cup.',
    synthetic:true,trigger:{type:'purchase',locationId:'second-cup',productId:'matcha'}},
]);
// Items granted once so the 30-slot bag, stacking and Use can be tried (spec 0106, owner check 1).
export const DEMO_BAG=Object.freeze(['soft-drink','soft-drink','soft-drink','fixture-snack','fixture-snack','fixture-snack','fixture-snack','fixture-keepsake','fixture-key']);
export function grantDemoBag(gs,addItem){
  if(gs.state.progress.demoBagGranted)return false;
  for(const id of DEMO_BAG)addItem(id);
  gs.state.progress.demoBagGranted=true;gs.save();return true;
}
