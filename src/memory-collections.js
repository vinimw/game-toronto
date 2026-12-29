// Spec 0240: album numbering is separate from the approved source-art filenames/numbers and saved memory IDs.
export const COLLECTIONS=Object.freeze({home:'Home',toronto:'Toronto',demo:'Demo'});
export const TORONTO_ORDER=Object.freeze(['ec-english','reference-library','street-grill','mujae','the-parker',
 'second-cup','park-bench','loblaws-market','casa-loma','wychwood-library','coliseum','kream','riverdale','hay-sushi','no-frills','rogers-centre','cne','woodbine','cherry-blossoms','island','beavertails','square','kushi','second-home']);
export const collectionOf=memory=>memory?.demo?'demo':memory?.regionId==='parkwood-home'||memory?.kind==='home'?'home':'toronto';
export const collectionNumber=memory=>collectionOf(memory)==='toronto'&&TORONTO_ORDER.includes(memory?.id)?TORONTO_ORDER.indexOf(memory.id)+1:collectionOf(memory)==='demo'?1:memory?.number;
export function collectionSlots(memories,collection){
 return memories.filter(memory=>collectionOf(memory)===collection).sort((a,b)=>(collectionNumber(a)??Infinity)-(collectionNumber(b)??Infinity));
}
