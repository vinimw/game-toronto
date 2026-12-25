// Fast stills of campus GLBs (docs/specs/0147): a bare Three.js scene, no game, so a view takes seconds under swiftshader.
// node tools/review/uoft-viewer.mjs <out-dir> <id>[:near|far]:<yawDeg>:<pitchDeg>:<distance>[:ty] ...
import http from 'node:http';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright-core';
const root=process.cwd(),[out,...views]=process.argv.slice(2);
const server=http.createServer(async(req,res)=>{const u=decodeURIComponent(req.url.split('?')[0]);
  const f=u==='/'?null:u.startsWith('/three/')?path.join(root,'node_modules/three',u.slice(7)):path.join(root,'public',u);
  if(!f){res.setHeader('content-type','text/html');return res.end(`<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(1280,800);document.body.append(r.domElement);
const s=new THREE.Scene();s.background=new THREE.Color(0xbcd4e6);s.add(new THREE.HemisphereLight(0xffffff,0x6a6a60,1.4));const d=new THREE.DirectionalLight(0xfff2dd,2.2);d.position.set(60,90,40);s.add(d);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x6c8a58,roughness:1}));ground.position.y=-.3;s.add(ground);
const cam=new THREE.PerspectiveCamera(45,1.6,.5,4000);
window.show=async(file,yaw,pitch,dist,ty)=>{const g=(await new GLTFLoader().loadAsync(file)).scene;s.add(g);const b=new THREE.Box3().setFromObject(g),c=b.getCenter(new THREE.Vector3());
 const a=yaw*Math.PI/180,p=pitch*Math.PI/180,t=new THREE.Vector3(c.x,ty??c.y*.6,c.z);cam.position.set(t.x+Math.sin(a)*Math.cos(p)*dist,t.y+Math.sin(p)*dist,t.z+Math.cos(a)*Math.cos(p)*dist);cam.lookAt(t);r.render(s,cam);s.remove(g);return r.info.render.triangles;};
</script>`);}
  try{const b=await readFile(f);res.setHeader('content-type',f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.glb')?'model/gltf-binary':'application/octet-stream');res.end(b);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,r));const port=server.address().port;
const browser=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});const page=await browser.newPage();
page.on('pageerror',e=>console.log('ERR',e.message));await page.goto(`http://127.0.0.1:${port}/`);
for(const v of views){const [id,detail,yaw,pitch,dist,ty]=v.split(':');
  await page.evaluate(([f,y,p,d,t])=>window.show(f,y,p,d,t),[`/assets/landmarks/${id}-${detail}.glb`,+yaw,+pitch,+dist,ty===undefined?undefined:+ty]);
  await page.locator('canvas').screenshot({path:path.join(out,`${id}-${detail}-${yaw}-${pitch}.png`)});console.log('shot',id,yaw);}
await browser.close();server.close();
