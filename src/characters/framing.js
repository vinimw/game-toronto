// Spec 0065: places both characters, head to toe, standing on the pavement of the background,
// in the space the interface leaves free.
export const FOV=30;
export const CHARACTER_TOP=2.12;
// Camera height in metres. It sets how flat the rings on the ground look.
export const CAMERA_HEIGHT=1.6;

export const spacingFor=aspect=>aspect<.8?1.15:aspect<1.2?1.6:2.35;

// width/height in CSS pixels; top: pixels covered by the header; bottom: from the feet to the
// bottom edge (names, button and hints).
export function frameSelection({width,height,top=0,bottom=0,fov=FOV}){
  const aspect=width/height,spacing=spacingFor(aspect);
  const boxWidth=spacing+(aspect<.8?1.02:1.25);
  const feet=Math.min(.86,Math.max(.6,(height-bottom)/height));
  const free=Math.max(.2,feet-top/height);
  const half=Math.tan(fov*Math.PI/360);
  const visibleHeight=Math.max(CHARACTER_TOP/free,boxWidth/.94/aspect);
  const distance=visibleHeight/(2*half);
  // Screen position (0 top, 1 bottom) of the horizon of a level camera.
  const horizon=feet-CAMERA_HEIGHT/visibleHeight;
  return {spacing,distance,horizon,feet,fov,aspect};
}
