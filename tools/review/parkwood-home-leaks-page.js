// Runs in the browser for parkwood-home-leaks.mjs, served by the dev server.
import * as THREE from 'three';
import {buildHomeArt} from '/src/home/home-art.js';
import {homeSolids,toWorld,WALLS,HOME_SCALE,CEILING,HOME_BBOX} from '/src/home/home-layout.js';
import {createWalkTest} from '/src/movement.js';
const S=192,scene=new THREE.Scene(),art=buildHomeArt(scene,null);
scene.getObjectByName('home:outdoors').visible=scene.getObjectByName('home:sky').visible=false;
scene.traverse(m=>{if(m.isMesh&&['home:glass','home:frosted'].includes(m.name))m.visible=false;});
for(const h of Object.values(art.hung))h.visible=false;
scene.background=new THREE.Color(1,0,1);
const [w,z]=toWorld([0,-.02]),[e]=toWorld([4,-.02]),shut=new THREE.Mesh(new THREE.PlaneGeometry(e-w,CEILING*HOME_SCALE),new THREE.MeshBasicMaterial({color:0,side:THREE.DoubleSide}));
shut.position.set((w+e)/2,CEILING*HOME_SCALE/2,z);scene.add(shut);
const renderer=new THREE.WebGLRenderer(),camera=new THREE.PerspectiveCamera(90,1,.02,60),gl=renderer.getContext(),px=new Uint8Array(S*S*4);renderer.setSize(S,S);
const walls=homeSolids().filter(s=>WALLS.some(v=>'home:'+v.id===s.id)),free=createWalkTest([...walls,...homeSolids().filter(s=>s.id==='home:kitchen')],HOME_BBOX),leaks=new Map();let spots=0,bad=0;
for(let x=HOME_BBOX[0]-4;x<HOME_BBOX[2];x+=.45)for(let zz=.35;zz<HOME_BBOX[3];zz+=.45){
  if(!inside(x,zz)||!free(x,zz,.1))continue;
  for(const y of [1.5,2.7]){spots++;let seen=0;
    for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,.001],[0,-1,.001]]){
      camera.position.set(x,y,zz);camera.lookAt(x+dx,y+dy,zz+dz);renderer.render(scene,camera);gl.readPixels(0,0,S,S,gl.RGBA,gl.UNSIGNED_BYTE,px);
      for(let i=0;i<S*S;i++)if(px[i*4]>250&&px[i*4+1]<5&&px[i*4+2]>250){
        seen++;const ray=new THREE.Vector3(((i%S)+.5)/S*2-1,(Math.floor(i/S)+.5)/S*2-1,.5).unproject(camera).sub(camera.position).normalize();
        let best=null;for(const s of walls){const t=hit(s.points,x,zz,ray.x,ray.z);if(t!==null&&(!best||t<best.t))best={t,id:s.id};}
        const t=best?best.t:0,key=(best?.id??'none')+' x '+(x+ray.x*t).toFixed(1)+' z '+(zz+ray.z*t).toFixed(1)+' y '+(Math.round(y+ray.y*t)).toFixed(0);
        const l=leaks.get(key)??{pixels:0,from:[x,y,zz].map(v=>+v.toFixed(2))};l.pixels++;leaks.set(key,l);
      }
    }
    bad+=seen>3; // a stray pixel on an edge is not a gap
  }
}
function inside(x,z){const [w0]=toWorld([0,0]),[e0]=toWorld([4,0]),[,s0]=toWorld([0,8.1]),[hw]=toWorld([2.75,9]),[,j]=toWorld([0,10.55]),[,k]=toWorld([0,12.1]),[bw]=toWorld([-.5,11]),[ew]=toWorld([2.2,11]),[bd]=toWorld([2.05,11]),[,end]=toWorld([0,12.9]);
  return (x>w0&&x<e0&&z<s0)||(x>hw&&x<e0&&z>=s0&&z<end)||(x>ew&&x<e0&&z>j&&z<end)||(x>bw&&x<bd&&z>j&&z<k);}
function hit(p,x,z,dx,dz){let best=null;for(let i=0;i<p.length;i++){const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length],ex=bx-ax,ez=bz-az,d=dx*ez-dz*ex;if(Math.abs(d)<1e-9)continue;const t=((ax-x)*ez-(az-z)*ex)/d,u=((ax-x)*dz-(az-z)*dx)/d;if(t>0&&u>=0&&u<=1&&(best===null||t<best))best=t;}return best;}
window.result={spots,bad,leaks:[...leaks].sort((a,b)=>b[1].pixels-a[1].pixels)};
