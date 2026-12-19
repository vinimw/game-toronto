// Spec 0076 (V10): the flags that fly from the OSM flagpoles of the islands (man_made=flagpole with flag:name / subject).
// Pure drawing to a canvas (no DOM outside `document`): Canada, Toronto, Ontario and the Progress Pride flag. The simplified
// designs are ESTIMATED from the flags' public descriptions; anything else flies the Canadian flag.
import * as THREE from 'three';

export const FLAG_KINDS=Object.freeze(['canada','toronto','ontario','pride']);
// A flag's design from the OSM tags of its pole.
export function flagKind(tags={}){
  const text=`${tags['flag:name']??''} ${tags.subject??''} ${tags.description??''}`.toLowerCase();
  if(text.includes('pride'))return 'pride';
  if(text.includes('ontario'))return 'ontario';
  if(text.includes('toronto'))return 'toronto';
  return 'canada';
}

// An 11-point maple leaf in a unit box (x −1..1, y −1..1, y down).
const LEAF=[[0,-1],[.18,-.62],[.5,-.7],[.4,-.3],[.78,-.42],[.7,-.1],[1,.08],[.55,.34],[.62,.62],[.12,.5],[.06,.95],[-.06,.95],[-.12,.5],[-.62,.62],[-.55,.34],[-1,.08],[-.7,-.1],[-.78,-.42],[-.4,-.3],[-.5,-.7],[-.18,-.62]];

export function drawFlag(ctx,kind,w=256,h=128){
  const poly=(pts,cx,cy,sx,sy,fill)=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(cx+x*sx,cy+y*sy):ctx.moveTo(cx+x*sx,cy+y*sy));ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
  if(kind==='pride'){
    ['#e40303','#ff8c00','#ffed00','#008026','#004dff','#750787'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(0,i*h/6,w,h/6+1);});
    poly([[0,0],[.5,.5],[0,1]],0,0,w*.42,h,'#ffffff');poly([[0,.25],[.3,.5],[0,.75]],0,0,w*.42,h,'#f5a9b8');poly([[0,.4],[.15,.5],[0,.6]],0,0,w*.42,h,'#5bcefa');
    return;
  }
  if(kind==='ontario'){
    ctx.fillStyle='#b4262b';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#1f3a7a';ctx.fillRect(0,0,w*.5,h*.5);
    ctx.fillStyle='#ffffff';ctx.fillRect(w*.22,0,w*.06,h*.5);ctx.fillRect(0,h*.22,w*.5,h*.06);
    ctx.fillStyle='#b4262b';ctx.fillRect(w*.235,0,w*.03,h*.5);ctx.fillRect(0,h*.235,w*.5,h*.03);
    ctx.fillStyle='#f3efe4';ctx.fillRect(w*.66,h*.5,w*.22,h*.34);ctx.fillStyle='#2e6b3a';ctx.fillRect(w*.66,h*.5,w*.22,h*.12);
    return;
  }
  if(kind==='toronto'){
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#1d4e9e';ctx.fillRect(0,h*.62,w,h*.38);
    ctx.fillStyle='#4f8fc0';ctx.fillRect(0,h*.5,w,h*.14);
    ctx.fillStyle='#1d4e9e';ctx.fillRect(w*.4,h*.1,w*.2,h*.1);ctx.fillRect(w*.47,h*.1,w*.06,h*.42);
    return;
  }
  ctx.fillStyle='#d52b1e';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ffffff';ctx.fillRect(w*.25,0,w*.5,h);
  poly(LEAF,w/2,h/2,h*.42,h*.42,'#d52b1e');
}

const textures=new Map();
// One shared texture per design, null where there is no canvas (tests, workers).
export function flagTexture(kind){
  if(typeof document==='undefined')return null;
  if(textures.has(kind))return textures.get(kind);
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  drawFlag(canvas.getContext('2d'),kind);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  textures.set(kind,texture);return texture;
}

// Wind: one shared clock drives every flag cloth in the vertex shader (a travelling wave that grows from the pole to the free end),
// so a flag costs no per-frame JavaScript beyond one uniform write for all of them.
const wind={value:0};
let started=false;
function startWind(){
  if(started||typeof requestAnimationFrame==='undefined')return;
  started=true;
  const tick=now=>{wind.value=now/1000;requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
}
// A flag cloth: a 2.4 x 1.2 m plane with its pole edge at x=0 (the geometry is shifted so the hoist stays put).
export function flagMesh(kind,seed=0){
  const texture=flagTexture(kind);if(!texture)return null;
  startWind();
  const geometry=new THREE.PlaneGeometry(2.4,1.2,16,6).translate(1.2,0,0);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.8,side:THREE.DoubleSide});
  const phase=seed%97*.37;
  material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=wind;shader.uniforms.windPhase={value:phase};
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nuniform float windTime;uniform float windPhase;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float reach=clamp(position.x/2.4,0.,1.);
        float wave=windTime*4.2+windPhase-position.x*2.6;
        transformed.z+=sin(wave)*.22*reach+sin(wave*1.7+position.y*3.)*.07*reach;
        transformed.y+=sin(wave*.8+1.3)*.05*reach-reach*reach*.12;`);
  };
  return {geometry,material};
}
