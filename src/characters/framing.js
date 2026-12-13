// Spec 0065: places both characters, head to toe, standing on the pavement of the background,
// in the space the interface leaves free.
export const FOV=30;
export const CHARACTER_TOP=2.12;
// Camera height in metres. It sets how flat the rings on the ground look.
export const CAMERA_HEIGHT=1.6;

// The chosen character steps toward the camera and grows a little; the other steps back.
export const FRONT_Z=.45,BACK_Z=-.65,FRONT_SCALE=1.06;
// Metres per second of the steps between the two places.
export const WALK_PACE=.85;

export const spacingFor=aspect=>aspect<.8?1.15:aspect<1.2?1.6:2.35;

// width/height in CSS pixels; top: pixels covered by the header; bottom: from the feet to the
// bottom edge (names, button and hints).
export function frameSelection({width,height,top=0,bottom=0,fov=FOV}){
  const aspect=width/height,spacing=spacingFor(aspect);
  const boxWidth=spacing+(aspect<.8?1.02:1.25);
  const feet=Math.min(.86,Math.max(.6,(height-bottom)/height));
  const free=Math.max(.2,feet-top/height);
  const half=Math.tan(fov*Math.PI/360);
  // Fit the one in front. How much bigger it looks depends on the distance, so settle both.
  let visibleHeight=Math.max(CHARACTER_TOP/free,boxWidth/.94/aspect),near=1;
  for(let i=0;i<6;i++){
    near=visibleHeight/(2*half)/(visibleHeight/(2*half)-FRONT_Z);
    visibleHeight=Math.max(CHARACTER_TOP*FRONT_SCALE*near/free,boxWidth*near/.94/aspect);
  }
  const distance=visibleHeight/(2*half);
  near=distance/(distance-FRONT_Z);
  // Screen position (0 top, 1 bottom) of the horizon of a level camera. `feet` is the front one's.
  const horizon=feet-CAMERA_HEIGHT*near/visibleHeight;
  return {spacing,distance,horizon,feet,fov,aspect};
}
