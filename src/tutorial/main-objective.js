// Spec 0181: the main objective. One place the player is asked to go to, shown on the HUD chip and in Objectives, with a route she can draw on
// the map by clicking it. No DOM, no scene: the state is `progress.mainObjective = {id, state}` in the saved game (`active` or `done`).
// It is reusable: a tip gives it with `give(id)`; later hints after a memory will give other places by adding them to `PLACES`.
//   destination: [x, z] in world metres; arrivalRadius: how close counts as arrived; reached: the toast on arrival.
export const PLACES={
  // The loop of the 512 streetcar, where the line ends (the centre of its platform ring, public/data/toronto-streetcar.json).
  'st-clair-station':{id:'st-clair-station',name:'St Clair Station',text:'Ride the streetcar to St Clair Station',destination:[5873.2,-3953.2],arrivalRadius:45,
    reached:'You reached St Clair Station. The subway can carry you to other parts of Toronto from here.'},
};

export function createMainObjective({progress,save,places=PLACES}){
  // Spec 0183: a place made on the spot (the delivery pickup a shop offers) is saved with the objective, so it survives a reload.
  const valid=place=>Boolean(place)&&typeof place.name==='string'&&typeof place.text==='string'&&typeof place.reached==='string'&&Array.isArray(place.destination)&&place.destination.length===2&&place.destination.every(Number.isFinite)&&Number.isFinite(place.arrivalRadius);
  const raw=()=>{const o=progress().mainObjective;return o&&typeof o==='object'&&!Array.isArray(o)&&(places[o.id]||valid(o.place))?o:null;};
  const placeOf=o=>places[o.id]??o.place;
  return {
    // Gives the player a place to go to. A place she already reached is not given again. `place` (id starting with `custom:`) is a place made on the spot.
    give(id,place=null){
      if(place){if(!valid(place))return false;progress().mainObjective={id,state:'active',place:{...place}};save();return true;}
      if(!places[id])return false;
      const o=raw();if(o?.id===id&&o.state==='done')return false;
      progress().mainObjective={id,state:'active'};save();return true;
    },
    // The place now, or null when there is none (never given, or reached).
    current(){const o=raw();return o?.state==='active'?placeOf(o):null;},
    // Marks it reached; true only the first time.
    complete(){const o=raw();if(o?.state!=='active')return false;const {place}=o;progress().mainObjective={id:o.id,state:'done',...(place?{place}:{})};save();return true;},
    // Spec 0188: drops the objective when its id starts with `prefix` (a hint mission given up); true when something was dropped.
    clearIf(prefix){const o=raw();if(!o||!String(o.id).startsWith(prefix))return false;delete progress().mainObjective;save();return true;},
    // Is `position` ([x,z]) within reach of the place?
    reached(position){const p=this.current();return Boolean(p)&&Math.hypot(p.destination[0]-position[0],p.destination[1]-position[1])<=p.arrivalRadius;},
    // The map's target for the route (what a click on a place on the map selects).
    target(){const p=this.current();return p?{id:'objective:'+p.id,name:p.name,regionId:p.regionId??'toronto',destination:p.destination,entrance:p.destination,arrivalRadius:p.arrivalRadius,objective:true,...(p.completeOn==='memory'?{cityIntro:true}:{} )}:null;},
  };
}
