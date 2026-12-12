// One WebGL renderer for the whole visit: the selection screen creates it and hands it to the game.
import * as THREE from 'three';

export function createRenderer(flags){
  const renderer=new THREE.WebGLRenderer({antialias:flags.get('aa')!=='0',alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.16;
  return renderer;
}
