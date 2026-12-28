// Spec 0183: buying at Kream is a secondary mission. Its one requirement is to have the money for the Ddujjonku. The mission is saved in
// `progress.kreamMission = {state:'active'|'done'}`. No DOM: main.js shows the tips and gives the main objective (the GPS) for each step.
//   step 1  she cannot pay at the counter -> the work offer ('first'); accepting starts the mission and sets the GPS to the nearest pickup
//   step 2  a delivery is done and the money is still short -> the work offer again ('again'), with the next pickup on the GPS if accepted
//   step 3  a delivery is done and the money is enough -> "Now we have what we need" ('return'), with the GPS back on Kream if accepted
//   declined: the mission stays pending (Objectives -> Continue, or the next delivery); spent on the way: the counter is step 1 again.
export const KREAM_OBJECTIVE_PREFIX='custom:kream:';
export const isKreamObjectiveId=id=>typeof id==='string'&&id.startsWith(KREAM_OBJECTIVE_PREFIX);

export function createKreamMission({progress,save,price=()=>18}){
  const raw=()=>{const m=progress().kreamMission;return m&&typeof m==='object'&&(m.state==='active'||m.state==='done')?m:null;};
  return {
    active:()=>raw()?.state==='active',
    done:()=>raw()?.state==='done',
    start(){if(raw())return false; // once done it never starts again: a later failed purchase is only a hint about work
     progress().kreamMission={state:'active'};save();return true;},
    // She gives the errand up: back to 'not started' (it can start again at the counter while the memory is locked). Only an active one.
    leave(){if(raw()?.state!=='active')return false;delete progress().kreamMission;save();return true;},
    finish(){if(raw()?.state!=='active')return false;progress().kreamMission={state:'done'};save();return true;},
    // What comes next given the wallet: 'work' (still short) or 'return' (enough, back to the shop).
    next:balance=>balance>=price()?'return':'work',
  };
}

// The place of the "go back and buy" objective: the Kream counter.
export function kreamReturnPlace({destination,productName}){
  return {name:'Kream',text:`Go back to Kream and buy a ${productName}`,destination,arrivalRadius:12,
    reached:`You are at Kream. Walk up to the counter and press E to buy a ${productName}.`};
}
export const pickupPlace=near=>({name:near.name,text:`Start a delivery at ${near.name}`,destination:near.at,arrivalRadius:12,
  reached:`You are at ${near.name}. Walk up to the Special Deliveries stand to take a parcel.`});
