// Spec 0152: how strongly a memory makes itself felt as the player walks towards it. Everything is a number from 0 to 1 that
// depends only on the distance to the spot, so the screen filter, the glowing ground and the floating object share one rule.
// Stages (metres beyond the memory's own `radius`): the screen starts to warm up 45 m out, the ground starts to shine 30 m out
// and the postcard starts to form 28 m out (spec 0153: it used to be 8 m); inside the radius all three are at their strongest and E opens the memory.
// Spec 0152 (revision 3): every memory with a spot in the city has the highlight, and so will the ones added later. Only the apartment's memories do not
// (inside the home the places to look are already lit), and `aura:false` on a memory opts it out.
export const HOME_REGION='parkwood-home';
// A memory that opens through an interaction of its own (buying a coffee, cooking) has no spot to walk up to, so it never gets it either.
export const hasAura=memory=>memory?.aura??(memory?.regionId!==HOME_REGION&&!memory?.trigger);
export const AURA_REACH={screen:45,ground:30,object:28};

const smooth=(far,near,distance)=>{const t=Math.min(1,Math.max(0,(distance-far)/(near-far)));return t*t*(3-2*t);};

export function memoryAura(distance,radius){
  return {
    screen:smooth(radius+AURA_REACH.screen,radius,distance),
    ground:smooth(radius+AURA_REACH.ground,radius,distance),
    object:smooth(radius+AURA_REACH.object,radius,distance),
    settle:smooth(radius*2,radius,distance), // 0 far, 1 once arrived: the blinking calms down and stops
  };
}

// Home memories do not use it (hasAura). The strongest screen filter among the memories the player has not opened yet, and the nearest of them (for the first hint).
export function strongestAura(points,[x,z],isUnlocked){
  let screen=0,nearest=null,settle=0;
  for(const point of points){
    if(!hasAura(point.memory)||isUnlocked(point.memory.id))continue;
    const aura=memoryAura(Math.hypot(point.position[0]-x,point.position[1]-z),point.memory.radius);
    if(aura.screen>screen){screen=aura.screen;nearest=point;settle=aura.settle;}
  }
  return {screen,nearest,settle};
}
