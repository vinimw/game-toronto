// Spec 0152: how strongly a memory makes itself felt as the player walks towards it. Everything is a number from 0 to 1 that
// depends only on the distance to the spot, so the screen filter, the glowing ground and the floating object share one rule.
// Stages (metres beyond the memory's own `radius`): the screen starts to warm up 40 m out, the ground starts to shine 12 m out
// and the object starts to form 8 m out; inside the radius all three are at their strongest and E opens the memory.
export const AURA_REACH={screen:40,ground:12,object:8};

const smooth=(far,near,distance)=>{const t=Math.min(1,Math.max(0,(distance-far)/(near-far)));return t*t*(3-2*t);};

export function memoryAura(distance,radius){
  return {
    screen:smooth(radius+AURA_REACH.screen,radius,distance),
    ground:smooth(radius+AURA_REACH.ground,radius,distance),
    object:smooth(radius+AURA_REACH.object,radius,distance),
    settle:smooth(radius*2,radius,distance), // 0 far, 1 once arrived: the blinking calms down and stops
  };
}

// Only memories marked `aura` (for now memory 09 only) use it. The strongest screen filter among the memories the player has not opened yet, and the nearest of them (for the first hint).
export function strongestAura(points,[x,z],isUnlocked){
  let screen=0,nearest=null,settle=0;
  for(const point of points){
    if(!point.memory.aura||isUnlocked(point.memory.id))continue;
    const aura=memoryAura(Math.hypot(point.position[0]-x,point.position[1]-z),point.memory.radius);
    if(aura.screen>screen){screen=aura.screen;nearest=point;settle=aura.settle;}
  }
  return {screen,nearest,settle};
}
