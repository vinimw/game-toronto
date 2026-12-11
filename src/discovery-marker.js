import * as THREE from 'three';

// Spec 0043: the discovery point of a landmark arrival (the CN Tower's entrance). A thin warm ring
// on the ground with a slow breath, unlike the TTC portal's blue aura; once visited it stays as a
// faint ring. No beam, no text in the world (the floating name is the station label's).
export function createDiscoveryMarker([x,z],y,{radius=2.4}={}){
  const ring=new THREE.RingGeometry(radius-.12,radius,64,1);ring.rotateX(-Math.PI/2);
  const dot=new THREE.CircleGeometry(.22,24);dot.rotateX(-Math.PI/2);
  const material=new THREE.MeshBasicMaterial({color:0xf4e7c8,transparent:true,opacity:.6,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const root=new THREE.Group();root.name='discovery-marker';root.position.set(x,y+.04,z);
  root.add(new THREE.Mesh(ring,material),new THREE.Mesh(dot,material));
  root.renderOrder=2;
  let visited=false;
  return {
    root,
    setVisited(on){visited=on;},
    update(seconds){
      if(visited){material.opacity=.22;root.scale.setScalar(1);return;}
      const breath=.5+.5*Math.sin(seconds*1.6);
      material.opacity=.42+.28*breath;root.scale.setScalar(1+.06*breath);
    },
    dispose(){root.removeFromParent();ring.dispose();dot.dispose();material.dispose();},
  };
}
