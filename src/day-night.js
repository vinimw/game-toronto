// Spec 0153: the light of the game clock. From the hour of src/game-clock.js it moves the sky, the fog, the sun (the moon after dark), the
// hemisphere light, the shadow direction and the "night amount" (windows, street lights) of the city and the beach. Everything is a
// uniform or a colour of lights that already exist: no light is added, so the night costs the phone nothing.
import * as THREE from 'three';
import {CITY_SKY} from './city-sky.js';
import {night as nightLighting} from './night-lighting.js';
import {snowTheme} from './snow-theme.js'; // Spec 0172

// Where the sun and the moon stand. The sun rises in the east-south-east, crosses the south and sets in the west-south-west.
export const SUNRISE=7,SUNSET=18;
const SOUTH_TILT=.45,HEIGHT=.26; // noon elevation = atan(HEIGHT/SOUTH_TILT) ≈ 30 degrees, the authored sun's
export function sunDirection(hour,out=new THREE.Vector3()){
  const h=((hour%24)+24)%24,since=h>=SUNRISE?h-SUNRISE:h+24-SUNRISE;
  // The sun's path below the horizon is slower, as the night is longer than the day in hours.
  const theta=since<=SUNSET-SUNRISE?Math.PI*since/(SUNSET-SUNRISE):Math.PI+Math.PI*(since-(SUNSET-SUNRISE))/(24-(SUNSET-SUNRISE));
  return out.set(-Math.cos(theta),Math.sin(theta)*HEIGHT,Math.sin(theta)*SOUTH_TILT).normalize();
}

const c=hex=>new THREE.Color().setHex(hex,THREE.LinearSRGBColorSpace); // sky colours are display colours (src/city-sky.js)
// Keyframes by hour. `sun` and `hemi` multiply the authored strengths; `lamps` is how lit the windows and street lights are (0 to 1);
// `night` how dark the sky is (stars, moon). The day keyframes are the authored daylight, so noon looks as it always did.
function keyframes(base){
  const day={horizon:c(CITY_SKY.horizon),low:c(CITY_SKY.low),middle:c(CITY_SKY.middle),zenith:c(CITY_SKY.zenith),glow:c(CITY_SKY.glow),lit:c(CITY_SKY.lit),shade:c(CITY_SKY.shade),
    sunColor:base.sunColor.clone(),hemiSky:base.hemiSky.clone(),hemiGround:base.hemiGround.clone(),sun:1,hemi:1,lamps:0,night:0};
  const COLOURS=['horizon','low','middle','zenith','glow','lit','shade','sunColor','hemiSky','hemiGround'];
  const k=(hour,v)=>({hour,...Object.fromEntries(Object.entries(v).map(([n,x])=>[n,COLOURS.includes(n)&&!x.isColor?c(x):x]))});
  const deep={horizon:0x2c3a5e,low:0x1c2848,middle:0x111b38,zenith:0x070d22,glow:0x000000,lit:0x59668c,shade:0x1a2340,
    sunColor:0xaebfff,hemiSky:0x5470b0,hemiGround:0x232c48,sun:.26,hemi:.62,lamps:1,night:1};
  return [
    k(0,deep),k(5.2,deep),
    k(6.3,{horizon:0x5d5b7e,low:0x353f6c,middle:0x1d2a58,zenith:0x0d1636,glow:0xff9a62,lit:0x8a82a0,shade:0x2a3052,
      sunColor:0xc8b4d8,hemiSky:0x6a7ab0,hemiGround:0x2e3450,sun:.3,hemi:.6,lamps:.85,night:.8}),
    k(7.1,{horizon:0xf0b690,low:0xe2a9a6,middle:0x86a2cc,zenith:0x466ba9,glow:0xffa866,lit:0xffe2c4,shade:0x8c88a8,
      sunColor:0xffc08a,hemiSky:0xd8d4e8,hemiGround:0x6e6a62,sun:.62,hemi:.82,lamps:.4,night:.15}),
    k(8.6,{...day,horizon:0xe6e3df,glow:0xffe9c4,sunColor:0xffe8c8,sun:.95,hemi:.97,lamps:0,night:0}),
    k(10.5,day),k(15.8,day),
    k(16.9,{...day,horizon:0xf0dcc0,low:0xc6d6e6,glow:0xffdca8,lit:0xfff0d8,sunColor:0xffd9a8,sun:.88,hemi:.92,lamps:.1}),
    k(17.7,{horizon:0xf4b27a,low:0xe79a86,middle:0x7c8cc0,zenith:0x38559a,glow:0xffa468,lit:0xffd2a8,shade:0x7a7298,
      sunColor:0xffae70,hemiSky:0xe0cad8,hemiGround:0x70645c,sun:.56,hemi:.78,lamps:.55,night:.12}),
    k(18.5,{horizon:0xa07c98,low:0x6a6498,middle:0x34447e,zenith:0x182a60,glow:0xff8a58,lit:0x9a8aa8,shade:0x2c3258,
      sunColor:0xb9b0e0,hemiSky:0x7886c0,hemiGround:0x383a54,sun:.3,hemi:.62,lamps:.95,night:.62}),
    k(19.5,deep),k(24,deep),
  ];
}

const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
export function createDayNight({scene,hemi,sun,shadow,sky=null,clock,sunset=null}){
  const base={sunColor:sun.color.clone(),sunStrength:sun.intensity,hemiSky:hemi.color.clone(),hemiGround:hemi.groundColor.clone(),hemiStrength:hemi.intensity};
  const frames=keyframes(base),colourNames=['horizon','low','middle','zenith','glow','lit','shade','sunColor','hemiSky','hemiGround'];
  const dayFog=scene.fog,background=new THREE.Color().copy(dayFog?.color??0xdde6ea);
  const look=Object.fromEntries(colourNames.map(n=>[n,new THREE.Color()]));look.sun=1;look.hemi=1;look.lamps=0;look.night=0;
  // What the Riverdale sunset (src/sunset.js) mixes its own light from: the live light of the clock.
  const state={background,fog:dayFog,sun:new THREE.Color(),sunStrength:base.sunStrength,sky:new THREE.Color(),ground:new THREE.Color(),hemiStrength:base.hemiStrength};
  const sunDir=new THREE.Vector3(),moonDir=new THREE.Vector3(),lightDir=new THREE.Vector3(),moonLight=new THREE.Vector3();
  let skyline=null,landmarks=null,lit=false;
  const sample=hour=>{
    let i=1;while(i<frames.length-1&&frames[i].hour<hour)i++;
    const a=frames[i-1],b=frames[i],t=ease(Math.min(1,Math.max(0,(hour-a.hour)/(b.hour-a.hour))));
    for(const n of colourNames)look[n].copy(a[n]).lerp(b[n],t);
    for(const n of ['sun','hemi','lamps','night'])look[n]=mix(a[n],b[n],t);
    overcast();
  };
  // Spec 0172: under the snow theme the sky turns to a soft grey-white overcast (the sun weaker, the light more even). At 0 it does nothing.
  const grey=new THREE.Color();
  function overcast(){
    const w=snowTheme.amount;if(w<=0)return;
    const lum=Math.max(.35,look.horizon.r*.3+look.horizon.g*.59+look.horizon.b*.11); // keep the night dark: the grey follows the sky's own brightness
    grey.setRGB(.8*lum+.1,.83*lum+.1,.9*lum+.1);
    for(const n of ['horizon','low','middle','zenith'])look[n].lerp(grey,w*.5*(1-look.night*.7));
    look.glow.lerp(grey,w*.7);look.sun*=1-.45*w;look.hemi*=1+.12*w;
  }
  // Spec 0186: while the Riverdale memory is still closed, the light around its viewpoint stays at the golden hour (`lock.hour`). `lock.amount` (0 to 1)
  // blends from the clock's own light to that one, so walking in or out never snaps; the sun follows the same blend.
  const lock={hour:17.5,amount:0},held={};for(const n of colourNames)held[n]=new THREE.Color();const heldDir=new THREE.Vector3();
  function apply(){
    const hour=clock.hour,w=lock.amount;
    sample(hour);
    sunDirection(hour,sunDir);
    if(w>0){
      for(const n of colourNames)held[n].copy(look[n]);
      const real={sun:look.sun,hemi:look.hemi,lamps:look.lamps,night:look.night};heldDir.copy(sunDir);
      sample(lock.hour);sunDirection(lock.hour,sunDir);
      for(const n of colourNames)look[n].lerp(held[n],1-w);
      for(const n in real)look[n]=mix(real[n],look[n],w);
      sunDir.lerp(heldDir,1-w).normalize();
    }
    moonDir.copy(sunDir).negate();
    // The sky: the same dome, new colours and the two discs.
    background.copy(look.horizon);dayFog?.color.copy(look.horizon);
    const u=sky?.uniforms;
    if(u){
      for(const n of ['horizon','low','middle','zenith','glow','lit','shade'])u[n].value.copy(look[n]);
      u.sun.value.copy(sunDir);u.moon.value.copy(moonDir);u.night.value=look.night;
    }
    // The light: the sun by day, the moon after dark, never lower than a floor so the ground never lies in full shade.
    const floor=.2,toward=(from,out)=>out.set(from.x,Math.max(from.y,floor*Math.hypot(from.x,from.z)),from.z).normalize();
    toward(sunDir,lightDir);toward(moonDir,moonLight);
    lightDir.lerp(moonLight,ease(Math.min(1,Math.max(0,(look.night-.35)/.5)))).normalize();
    state.sun.copy(look.sunColor);state.sunStrength=base.sunStrength*look.sun;
    state.sky.copy(look.hemiSky);state.ground.copy(look.hemiGround);state.hemiStrength=base.hemiStrength*look.hemi;
    if(shadow?.authored)shadow.authored.copy(lightDir);
    nightLighting.amount.value=look.lamps;
    if(!sunset?.active){
      scene.background=background;if(dayFog)scene.fog=dayFog;
      sun.color.copy(state.sun);sun.intensity=state.sunStrength;
      hemi.color.copy(state.sky);hemi.groundColor.copy(state.ground);hemi.intensity=state.hemiStrength;
      shadow?.setDirection?.(null);
    }
    // The lit parts of the city: the towers' windows and the landmarks' lamps.
    skyline?.setGlow(Math.max(look.lamps,sunset?.amount??0));
    const on=lit?look.lamps>.4:look.lamps>.55;
    if(on!==lit){lit=on;landmarks?.setEvening(on);}
  }
  apply();
  return {
    state,look,
    // Riverdale's authored sunset belongs to the golden hour: it fades out as the sky goes dark and the plain night takes over.
    get sunsetWeight(){return 1-ease(Math.min(1,Math.max(0,(look.night-.2)/.5)));},
    attach(parts){skyline=parts.skyline??null;landmarks=parts.landmarks??null;lit=false;skyline?.setGlow(look.lamps);if(look.lamps>.55){lit=true;landmarks?.setEvening(true);}},
    // How much of the golden-hour lock applies now (0 to 1), set by the game each frame.
    setLock(amount){lock.amount=Math.min(1,Math.max(0,amount));},
    update(){apply();},
    dispose(){nightLighting.amount.value=0;},
  };
}
