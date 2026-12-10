import {Vector3} from 'three';

// Top-facing trouser samples from character_deformacao.glb. One vertex per
// model-space grid cell, selected from vertices weighted to each thigh/shin.
const clothVertices=[
  [33264,33284,33291,33318,33377,33395,33424,33435,33451,33459,33461,33465,33473,33475,33483,33484,33504,34028,34878,34889,34935,35283,35289,35338,35549,35599,42532,42559,42570,45754,45877,46405,46514,46515,46634,46705,46825,46963,46973,47018,50152,50182,50184,50212,50405,50764,50766,50785,55800,55835],
  [15946,16000,16286,16288,16368,16373,16604,16616,16619,16629,16761,16778,17451,18114,18330,26710,26735,26743,26748,26749,26768,26769,26808,26814,26817,26826,26839,26861,26919,27066,27127,27129,27149,27155,27181,27320,27412,27426,28574,28689,28746,28813,29296,29332,29334,29361,29524,29537,29556,29637,29643,29644,29679,29680,29705,29738],
];

export function createSeatedLap(mesh) {
  if(mesh?.geometry.attributes.position.count!==125240)return null;
  const samples=clothVertices.flatMap(vertices=>vertices.map(vertex=>({vertex,point:new Vector3()})));
  return {
    update() {
      mesh.updateWorldMatrix(true,false);
      mesh.updateMatrixWorld(true);
      for(const {vertex,point} of samples)mesh.getVertexPosition(vertex,point).applyMatrix4(mesh.matrixWorld);
    },
    heightAt(x,z) {
      let height=-Infinity;
      for(const {point} of samples){
        const distanceSquared=(x-point.x)**2+(z-point.z)**2;
        if(distanceSquared<.055**2)height=Math.max(height,point.y-Math.sqrt(distanceSquared)*.38);
      }
      return height;
    },
  };
}
