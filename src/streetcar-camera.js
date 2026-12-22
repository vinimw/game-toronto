// Spec 0099 (revisão 2): the streetcar's own view while she rides. The camera orbits the car, not her, and stays over the street: it never
// goes behind the trees or into the buildings beside the avenue, so nothing has to pull it in or hide on the way (the on-foot camera's
// checks made the picture jump at every tree and passing car). Pure (no Three.js).
export const STREETCAR_VIEW={distance:25,min:13,max:36,pitch:.27,minPitch:.18,maxPitch:.95,side:.4,target:1.9,
  lateral:8.6,   // the camera's furthest from the car's middle, across the street
  clear:4.6};    // and its lowest height over the rail: above the traffic and the other streetcars
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const angleDelta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

// Eases towards the car's heading and height, whose steps at every vertex of the line would shake the picture.
export function createStreetcarView(){
  let heading=null,y=0;
  return {
    get heading(){return heading;},
    start(car){heading=car.heading;y=car.y;},
    // car: {x, y, z, heading}. Returns how far the view turned with it.
    follow(car,dt){
      if(heading===null)this.start(car);
      const turn=angleDelta(car.heading,heading)*-Math.expm1(-3*dt);
      heading+=turn;y+=(car.y-y)*-Math.expm1(-5*dt);return turn;
    },
    // view: {yaw, pitch, distance}, as for the on-foot camera (the camera stands at +sin(yaw), +cos(yaw) of its target).
    place(car,view){
      const V=STREETCAR_VIEW,pitch=clamp(view.pitch,V.minPitch,V.maxPitch),distance=clamp(view.distance,V.min,V.max),flat=distance*Math.cos(pitch);
      const relative=view.yaw-heading,along=flat*Math.cos(relative),across=V.lateral*Math.tanh(flat*Math.sin(relative)/V.lateral);
      const s=Math.sin(heading),c=Math.cos(heading),target=[car.x,y+V.target,car.z];
      return {target,position:[car.x+s*along+c*across,Math.max(y+V.clear,target[1]+distance*Math.sin(pitch)),car.z+c*along-s*across]};
    },
    reset(){heading=null;},
  };
}
