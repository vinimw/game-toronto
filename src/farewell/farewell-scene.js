// Spec 0129: the view from the car's side window, drawn on a 2D canvas. It is a picture of a ride, not a map: a night sky and moon, a
// far and a near skyline that slide by at different speeds, the CN Tower, houses and trees in the first streets, the lake and the
// airport lights at the end, streetlights and the lane dashes of the road. Everything depends on `seconds` alone, so a paused ride is
// a still picture and goes on from the same place. The two skylines are drawn once and only moved afterwards.
import {seeded} from '../geo.js';

const HORIZON=.5,ROAD=.8;
const layer=(w,h,draw)=>{const c=document.createElement('canvas');c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));draw(c.getContext('2d'),c.width,c.height);return c;};

function farSkyline(g,w,h){
  const r=seeded(11);
  for(let x=0;x<w;){
    const bw=h*(.03+r()*.05),bh=h*(.06+Math.pow(r(),2)*.2);
    g.fillStyle=['#18234a','#1b2850','#16204a'][Math.floor(r()*3)];g.fillRect(x,h-bh,bw,bh);
    for(let a=x+3;a<x+bw-3;a+=5)for(let b=h-bh+4;b<h-3;b+=6)if(r()<.3){g.fillStyle=r()<.8?'rgba(255,214,140,.7)':'rgba(214,230,255,.65)';g.fillRect(a,b,2,2.4);}
    x+=bw+r()*h*.012;
  }
}
function nearSkyline(g,w,h){
  const r=seeded(23);
  for(let x=0;x<w;){
    const bw=h*(.07+r()*.1),bh=h*(.2+Math.pow(r(),1.6)*.7);
    g.fillStyle=['#0d1530','#101a38','#0b122b'][Math.floor(r()*3)];g.fillRect(x,h-bh,bw,bh);
    for(let a=x+5;a<x+bw-5;a+=9)for(let b=h-bh+8;b<h-6;b+=12)if(r()<.38){g.fillStyle=r()<.7?'rgba(255,205,125,.85)':'rgba(190,215,255,.75)';g.fillRect(a,b,4,5);}
    x+=bw+r()*h*.02;
  }
}
// Houses and trees of the first streets.
function streets(g,w,h){
  const r=seeded(37);
  for(let x=0;x<w;){
    if(r()<.45){ // a pine
      const th=h*(.5+r()*.45),tw=th*.34;g.fillStyle='#0a1426';g.beginPath();g.moveTo(x+tw/2,h-th);g.lineTo(x+tw,h);g.lineTo(x,h);g.fill();x+=tw*.7;
    }else{ // a house with one lit window
      const hw=h*(.5+r()*.3),hh=h*(.3+r()*.15);g.fillStyle='#0c1328';g.fillRect(x,h-hh,hw,hh);
      g.beginPath();g.moveTo(x-6,h-hh);g.lineTo(x+hw/2,h-hh-hh*.45);g.lineTo(x+hw+6,h-hh);g.fill();
      g.fillStyle='rgba(255,201,120,.9)';g.fillRect(x+hw*.2,h-hh*.7,hw*.16,hh*.28);if(r()<.5)g.fillRect(x+hw*.62,h-hh*.7,hw*.16,hh*.28);
      x+=hw+h*.08;
    }
  }
}

export function createFarewellScene(canvas){
  const g=canvas.getContext('2d');
  let w=0,h=0,far,near,town,stars;
  function resize(width,height,ratio=1){
    w=canvas.width=Math.round(width*ratio);h=canvas.height=Math.round(height*ratio);
    const hh=h*HORIZON;
    far=layer(w*2,hh*.55,farSkyline);near=layer(w*2.4,hh*.8,nearSkyline);town=layer(w*2.4,hh*.6,streets);
    const r=seeded(5);stars=Array.from({length:130},()=>({x:r()*w,y:r()*hh*.8,s:.5+r()*1.1,p:r()*7}));
  }
  // `t` seconds of the ride, `share` 0..1 of the way.
  function draw(t,share){
    if(!w)return;
    const horizon=h*HORIZON,road=h*ROAD;
    const sky=g.createLinearGradient(0,0,0,horizon);
    for(const [k,c] of [[0,'#050a1c'],[.5,'#0c1a3d'],[.85,'#1d3365'],[1,'#53598f']])sky.addColorStop(k,c);
    g.fillStyle=sky;g.fillRect(0,0,w,horizon+1);
    for(const s of stars){g.globalAlpha=.35+.35*Math.sin(t*1.3+s.p);g.fillStyle='#e8efff';g.fillRect(s.x,s.y,s.s,s.s);}
    g.globalAlpha=1;
    // The moon, low over the road ahead, a little higher as the ride goes on.
    const mx=w*.78,my=horizon*(.46-.12*share),halo=g.createRadialGradient(mx,my,0,mx,my,w*.16);
    halo.addColorStop(0,'rgba(200,215,255,.45)');halo.addColorStop(1,'rgba(150,170,240,0)');g.fillStyle=halo;g.fillRect(mx-w*.16,my-w*.16,w*.32,w*.32);
    g.fillStyle='#f6f1de';g.beginPath();g.arc(mx,my,Math.max(10,w*.014),0,7);g.fill();
    // The lake shows in the last third: a band of dark water with the lights of the islands across it.
    const lake=Math.max(0,Math.min(1,(share-.55)/.2));
    const wrap=(img,x,y,hOut)=>{const iw=img.width,off=((x%iw)+iw)%iw;for(let a=-off;a<w;a+=iw)g.drawImage(img,a,y-hOut,iw,hOut);};
    g.fillStyle='#0a1124';g.fillRect(0,horizon,w,road-horizon+1); // the ground behind the skylines
    wrap(far,t*w*.012,horizon,far.height);
    // The CN Tower stands far off and slowly comes round to the front.
    const tx=w*(1.1-.8*Math.min(1,share*1.15)),tb=horizon,tt=horizon-horizon*.62;
    g.fillStyle='#141f45';g.beginPath();g.moveTo(tx-3,tb);g.lineTo(tx-1.2,tt+horizon*.24);g.lineTo(tx-1,tt);g.lineTo(tx+1,tt);g.lineTo(tx+1.2,tt+horizon*.24);g.lineTo(tx+3,tb);g.fill();
    g.fillRect(tx-9,tt+horizon*.3,18,6);g.fillStyle='rgba(255,120,120,.9)';g.fillRect(tx-1,tt-3,2,3);
    if(lake>0){
      g.globalAlpha=lake;const water=g.createLinearGradient(0,horizon-h*.03,0,road);
      water.addColorStop(0,'#101c40');water.addColorStop(1,'#060b1c');g.fillStyle=water;g.fillRect(0,horizon-h*.03,w,road-horizon+h*.03);
      for(let i=0;i<26;i++){const lx=(i*w/26+((i*977)%61)),ly=horizon-h*.02+((i*37)%9);g.fillStyle='rgba(255,214,140,.7)';g.fillRect(lx,ly,2,2);g.fillStyle='rgba(255,214,140,.14)';g.fillRect(lx-1,ly+4,3,h*.05);}
      g.globalAlpha=1;
    }
    // Near skyline downtown, houses and pines in the first streets, both sliding past faster than the far one.
    const city=1-Math.min(1,lake*1.2);
    g.globalAlpha=city;wrap(near,t*w*.05,road,near.height);g.globalAlpha=1;
    const homes=Math.max(0,1-share/.3);
    if(homes>0){g.globalAlpha=homes;wrap(town,t*w*.07,road,town.height);g.globalAlpha=1;}
    // The road and its dashes.
    g.fillStyle='#070b18';g.fillRect(0,road,w,h-road);
    g.fillStyle='#1a2038';g.fillRect(0,road,w,Math.max(2,h*.012));
    const dash=w*.14,dashOff=(t*w*.62)%(dash*2);
    g.fillStyle='rgba(235,235,225,.55)';
    for(let a=-dash*2+dashOff;a<w;a+=dash*2)g.fillRect(a,road+(h-road)*.5,dash,Math.max(2,h*.008));
    // Streetlights: poles with a soft cone of light on the road, passing in front of everything.
    const gap=w*.42,lights=(t*w*.3)%gap;
    for(let a=-gap+lights;a<w+gap;a+=gap){
      g.fillStyle='#02050e';g.fillRect(a-2,road-h*.3,4,h*.3);g.fillRect(a-2,road-h*.3,w*.03,3);
      // A soft pool of light: the square is exactly the gradient's reach, so no edge shows.
      const cx=a+w*.03,cy=road-h*.2,reach=h*.34,cone=g.createRadialGradient(cx,cy,0,cx,cy,reach);
      cone.addColorStop(0,'rgba(255,214,150,.34)');cone.addColorStop(1,'rgba(255,214,150,0)');g.fillStyle=cone;g.fillRect(cx-reach,cy-reach,reach*2,reach*2);
    }
    // The inside of the car: the dark door below the window and a vignette.
    g.fillStyle='#04060d';g.fillRect(0,h*.94,w,h*.06);
    const vignette=g.createRadialGradient(w/2,h*.55,h*.2,w/2,h*.55,Math.max(w,h)*.75);
    vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=vignette;g.fillRect(0,0,w,h);
    // The airport at the end: a row of runway lights low on the right, and a plane's lights crossing the sky.
    const near_end=Math.max(0,(share-.8)/.2);
    if(near_end>0){
      g.globalAlpha=near_end;
      for(let i=0;i<16;i++){g.fillStyle=i%4?'rgba(130,200,255,.9)':'rgba(255,240,200,.95)';g.fillRect(w*(.55+i*.026),horizon+h*.03-i*.5,3,3);}
      const px=w*(.1+.5*near_end),py=horizon*(.5-.25*near_end);
      g.fillStyle=Math.floor(t*1.4)%2?'rgba(255,70,70,1)':'rgba(255,255,255,1)';g.fillRect(px,py,3,3);
      g.globalAlpha=1;
    }
  }
  return {resize,draw};
}
