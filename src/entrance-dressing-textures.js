import * as THREE from 'three';
import {seeded} from './geo.js';

// Procedural canvas art for the arrival dressing: no image files are shipped.
// The foliage atlas holds four 256 px tiles (top row v .5..1, bottom row v 0..0.5).
export const foliageTiles={
  leaves:[0,.5,.5,1],hydrangea:[.5,.5,1,1],daisy:[0,0,.5,.5],wild:[.5,0,1,.5],
};

function canvas(width,height){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(width,height);
  const element=document.createElement('canvas');
  element.width=width;element.height=height;
  return element;
}

function leaf(ctx,x,y,length,angle,width,dark,light){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const gradient=ctx.createLinearGradient(0,-width,0,width);
  gradient.addColorStop(0,light);gradient.addColorStop(.55,dark);gradient.addColorStop(1,dark);
  ctx.fillStyle=gradient;
  ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(length*.2,-width*1.05,length*.62,-width*.95,length,0);
  ctx.bezierCurveTo(length*.62,width*.95,length*.2,width*1.05,0,0);
  ctx.fill();
  ctx.strokeStyle='rgba(18,42,20,.55)';ctx.lineWidth=1.5;ctx.stroke();
  // sun-catching edge, midrib and side veins
  ctx.strokeStyle='rgba(245,255,190,.4)';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(length*.1,-width*.78);ctx.quadraticCurveTo(length*.5,-width*.95,length*.9,-width*.1);ctx.stroke();
  ctx.strokeStyle='rgba(225,250,170,.35)';ctx.lineWidth=1.1;
  ctx.beginPath();ctx.moveTo(length*.04,0);ctx.lineTo(length*.92,0);ctx.stroke();
  ctx.lineWidth=.8;
  for(let i=1;i<=4;i++){
    const t=i*.2;
    ctx.beginPath();ctx.moveTo(length*t,0);ctx.lineTo(length*(t+.14),-width*.62);ctx.moveTo(length*t,0);ctx.lineTo(length*(t+.14),width*.62);ctx.stroke();
  }
  ctx.restore();
}

function blossom(ctx,x,y,radius,tint,rand){
  ctx.fillStyle=tint;
  const turn=rand()*Math.PI;
  for(let i=0;i<4;i++){
    const angle=turn+i*Math.PI/2;
    ctx.beginPath();ctx.arc(x+Math.cos(angle)*radius*.62,y+Math.sin(angle)*radius*.62,radius*.62,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle='rgba(205,208,150,.9)';
  ctx.beginPath();ctx.arc(x,y,radius*.28,0,Math.PI*2);ctx.fill();
}

function paintLeaves(ctx,seed){
  const rand=seeded(seed),greens=[['#3a6a2a','#a5ca5e'],['#44742f','#b6d868'],['#4f8035','#c8e07a'],['#2f5c25','#8fb74c']];
  ctx.save();ctx.beginPath();ctx.rect(6,6,244,244);ctx.clip();
  for(let layer=0;layer<3;layer++){
    for(let i=0;i<28;i++){
      const stem=i%3,rootX=128+(stem-1)*36,spread=(rand()-.5)*2.5;
      const [dark,light]=greens[(i+layer)%greens.length];
      leaf(ctx,rootX+(rand()-.5)*20,246-layer*10-rand()*30,58+rand()*40,-Math.PI/2+spread*.62,15+rand()*12,dark,light);
    }
  }
  ctx.restore();
}

function paintHydrangea(ctx,seed){
  const rand=seeded(seed);
  ctx.save();ctx.beginPath();ctx.rect(6,6,244,244);ctx.clip();
  for(let i=0;i<9;i++)
    leaf(ctx,128+(rand()-.5)*30,238,74+rand()*34,-Math.PI/2+(rand()-.5)*2.7,17+rand()*9,'#244a20','#6f9a3b');
  const heads=[];
  for(let i=0;i<190;i++){
    const angle=rand()*Math.PI*2,distance=Math.sqrt(rand())*88;
    heads.push([128+Math.cos(angle)*distance,112+Math.sin(angle)*distance*.82]);
  }
  heads.sort((a,b)=>b[1]-a[1]);
  for(const [x,y] of heads){
    const lift=1-Math.min(1,(y-24)/190),tint=lift>.6?'#fbf8ef':lift>.3?'#f0eee0':'#dfe5cb';
    blossom(ctx,x,y,8+rand()*5,tint,rand);
  }
  ctx.restore();
}

function paintDaisies(ctx,seed){
  const rand=seeded(seed);
  ctx.save();ctx.beginPath();ctx.rect(6,6,244,244);ctx.clip();
  ctx.lineCap='round';
  for(let i=0;i<16;i++){
    ctx.strokeStyle=i%2?'#3f6d2c':'#5d8b3a';ctx.lineWidth=2.4;
    const x=22+rand()*212;
    ctx.beginPath();ctx.moveTo(x,250);ctx.quadraticCurveTo(x+(rand()-.5)*30,200,x+(rand()-.5)*34,150-rand()*70);ctx.stroke();
  }
  for(let i=0;i<9;i++){
    const x=34+rand()*188,y=76+rand()*92,size=15+rand()*10;
    ctx.save();ctx.translate(x,y);ctx.rotate(rand()*3);
    ctx.fillStyle='#fffdf4';ctx.strokeStyle='rgba(120,130,100,.45)';ctx.lineWidth=1;
    for(let petal=0;petal<11;petal++){
      ctx.rotate(Math.PI*2/11);
      ctx.beginPath();ctx.ellipse(size*.62,0,size*.5,size*.17,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    ctx.fillStyle='#f0bf2b';ctx.beginPath();ctx.arc(0,0,size*.26,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  for(let i=0;i<6;i++)leaf(ctx,40+rand()*176,248,34+rand()*26,-Math.PI/2+(rand()-.5)*1.7,7,'#2f5b25','#6e9a3d');
  ctx.restore();
}

function paintWild(ctx,seed){
  const rand=seeded(seed),colors=['#f2c230','#e46c8e','#9473d6','#f6f2e6'];
  ctx.save();ctx.beginPath();ctx.rect(6,6,244,244);ctx.clip();
  ctx.lineCap='round';
  for(let i=0;i<4;i++)leaf(ctx,58+i*46+rand()*12,248,52+rand()*20,-Math.PI/2+(rand()-.5)*1.5,12,'#2d5a25','#6a9738');
  for(let i=0;i<20;i++){
    const x=20+rand()*216,y=70+rand()*130;
    ctx.strokeStyle='#4a7a30';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x+(rand()-.5)*50,250);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle=colors[i%colors.length];
    const petals=5,size=7+rand()*4;
    for(let p=0;p<petals;p++){
      const angle=p*Math.PI*2/petals;
      ctx.beginPath();ctx.arc(x+Math.cos(angle)*size*.8,y+Math.sin(angle)*size*.8,size*.62,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#f6dc6a';ctx.beginPath();ctx.arc(x,y,size*.34,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

export function createFoliageAtlas(){
  const surface=canvas(512,512),ctx=surface.getContext('2d');
  const tile=(x,y,paint,seed)=>{ctx.save();ctx.translate(x,y);paint(ctx,seed);ctx.restore();};
  tile(0,0,paintLeaves,11);tile(256,0,paintHydrangea,23);tile(0,256,paintDaisies,37);tile(256,256,paintWild,41);
  const texture=new THREE.CanvasTexture(surface);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;texture.name='entrance-foliage-atlas';
  return texture;
}

export function createWireTexture(){
  const surface=canvas(96,96),ctx=surface.getContext('2d');
  ctx.strokeStyle='#26382b';ctx.lineWidth=5;
  ctx.beginPath();ctx.moveTo(0,48);ctx.lineTo(96,48);ctx.moveTo(48,0);ctx.lineTo(48,96);ctx.stroke();
  ctx.lineWidth=1.2;ctx.strokeStyle='#6c8470';
  ctx.beginPath();ctx.moveTo(0,45.6);ctx.lineTo(96,45.6);ctx.moveTo(45.6,0);ctx.lineTo(45.6,96);ctx.stroke();
  const texture=new THREE.CanvasTexture(surface);
  texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=4;texture.name='entrance-wire-mesh';
  return texture;
}

function mapleLeaf(ctx,cx,cy,size){
  // Five pointed lobes around a centre, plus a stem: reads as a maple leaf at sign size.
  const lobes=[[-90,1,.34],[-148,.8,.26],[-32,.8,.26],[150,.52,.2],[30,.52,.2]];
  for(const [degrees,length,width] of lobes){
    const angle=degrees*Math.PI/180;
    ctx.save();ctx.translate(cx,cy+size*.08);ctx.rotate(angle);
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(size*length*.3,-size*width,size*length*.75,-size*width*.6,size*length,0);
    ctx.bezierCurveTo(size*length*.75,size*width*.6,size*length*.3,size*width,0,0);
    ctx.fill();ctx.restore();
  }
  ctx.fillRect(cx-size*.04,cy+size*.1,size*.08,size*.62);
}

export function createSignTexture(){
  const surface=canvas(512,288),ctx=surface.getContext('2d');
  ctx.fillStyle='#244a35';ctx.fillRect(0,0,512,288);
  const sheen=ctx.createLinearGradient(0,0,0,288);
  sheen.addColorStop(0,'rgba(255,255,230,.10)');sheen.addColorStop(1,'rgba(0,0,0,.14)');
  ctx.fillStyle=sheen;ctx.fillRect(0,0,512,288);
  ctx.strokeStyle='#e9dfc1';ctx.lineWidth=5;ctx.strokeRect(14,14,484,260);
  ctx.fillStyle='#efe5c8';mapleLeaf(ctx,96,118,50);
  ctx.textBaseline='alphabetic';
  ctx.font='bold 86px "Playfair Display","Georgia",serif';ctx.fillText('High',170,126);
  ctx.fillText('Park',170,206);
  ctx.font='28px "Georgia",serif';ctx.fillStyle='#d9d2b6';ctx.fillText('Parque High Park',52,252);
  const texture=new THREE.CanvasTexture(surface);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.name='entrance-sign';
  return texture;
}

// Soft dark falloff, used as a contact shadow under shrubs, stones and furniture.
export function createGroundShadowTexture(){
  const surface=canvas(128,128),ctx=surface.getContext('2d');
  const gradient=ctx.createRadialGradient(64,64,6,64,64,62);
  gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.45,'rgba(255,255,255,.62)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const texture=new THREE.CanvasTexture(surface);
  texture.colorSpace=THREE.SRGBColorSpace;texture.name='entrance-contact-shade';
  return texture;
}
