import {movementDelta,movePlayer} from './movement.js';

import {WALK_SPEED,RUN_SPEED,MAX_MULTIPLIER,SPEED_STEP} from './player-speed-settings.js';

export {WALK_SPEED,RUN_SPEED,MAX_MULTIPLIER,SPEED_STEP} from './player-speed-settings.js';

// One controller for the persistent avatar, independent of region and saved progress.
export class PlayerController {
  constructor(){this.multiplier=1;this.boost={walk:1,run:1};this.indoors=false;}
  // Spec 0118: at home she always walks at her normal pace, whatever the run button, the effects or the test multiplier say.
  setIndoors(on){this.indoors=Boolean(on);}
  // Spec 0106 (V16): temporary effects (the café 2× boost) as factors of her normal speed. They never stack on the debug multiplier:
  // while the debug multiplier is above 1 it alone decides the speed, otherwise the effects do.
  setBoost({walk=1,run=1}={}){this.boost={walk:Number.isFinite(walk)&&walk>0?walk:1,run:Number.isFinite(run)&&run>0?run:1};return this.boost;}
  effectiveMultiplier(running=false){return this.indoors?1:this.multiplier>1?this.multiplier:(running?this.boost.run:this.boost.walk);}
  setMultiplier(value){
    if(Number.isFinite(value))this.multiplier=Math.max(1,Math.min(MAX_MULTIPLIER,Math.round(value/SPEED_STEP)*SPEED_STEP));
    return this.multiplier;
  }
  configuredSpeed(running=false){return (running&&!this.indoors?RUN_SPEED:WALK_SPEED)*this.effectiveMultiplier(running);}
  // Spec 0208: `pace` (0 to 1) slows her down when the next block of the city is not built yet, so she eases to its edge instead of hitting it.
  move(position,{right,forward,yaw,running,dt,canWalk,radius,pace=1}){
    const delta=movementDelta(right,forward,yaw,this.configuredSpeed(running)*(Number.isFinite(pace)?Math.max(0,Math.min(1,pace)):1),dt);
    const motion=movePlayer(position,delta,canWalk,dt,radius);
    // Preserve normal walk/run cadence while still stopping animation at walls.
    return {...motion,animationSpeed:motion.speed/this.effectiveMultiplier(running)};
  }
}
