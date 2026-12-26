// Spec 0179: the main objective. One place the player is asked to go to, shown on the HUD chip and in Objectives, with a route she can draw on
// the map by clicking it. No DOM, no scene: the state is `progress.mainObjective = {id, state}` in the saved game (`active` or `done`).
// It is reusable: a tip gives it with `give(id)`; later hints after a memory will give other places by adding them to `PLACES`.
//   destination: [x, z] in world metres; arrivalRadius: how close counts as arrived; reached: the toast on arrival.
export const PLACES={
  // The loop of the 512 streetcar, where the line ends (the centre of its platform ring, public/data/toronto-streetcar.json).
  'st-clair-station':{id:'st-clair-station',name:'St Clair Station',text:'Ride the streetcar to St Clair Station',destination:[5873.2,-3953.2],arrivalRadius:45,
    reached:'You reached St Clair Station. The subway can carry you to other parts of Toronto from here.'},
};

export function createMainObjective({progress,save,places=PLACES}){
  const raw=()=>{const o=progress().mainObjective;return o&&typeof o==='object'&&!Array.isArray(o)&&places[o.id]?o:null;};
  return {
    // Gives the player a place to go to. A place she already reached is not given again.
    give(id){
      if(!places[id])return false;
      const o=raw();if(o?.id===id&&o.state==='done')return false;
      progress().mainObjective={id,state:'active'};save();return true;
    },
    // The place now, or null when there is none (never given, or reached).
    current(){const o=raw();return o?.state==='active'?places[o.id]:null;},
    // Marks it reached; true only the first time.
    complete(){const o=raw();if(o?.state!=='active')return false;progress().mainObjective={id:o.id,state:'done'};save();return true;},
    // Is `position` ([x,z]) within reach of the place?
    reached(position){const p=this.current();return Boolean(p)&&Math.hypot(p.destination[0]-position[0],p.destination[1]-position[1])<=p.arrivalRadius;},
    // The map's target for the route (what a click on a place on the map selects).
    target(){const p=this.current();return p?{id:'objective:'+p.id,name:p.name,destination:p.destination,arrivalRadius:p.arrivalRadius,objective:true}:null;},
  };
}
