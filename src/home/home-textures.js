// Spec 0118 (V20): the textures of the apartment, all painted here on canvases (original art; the wall pictures only evoke the kind of
// painting seen in the owner's home, they copy none). Seeded, so every visit looks the same.
import * as THREE from 'three';
import {seeded} from '../geo.js';

function canvas(w,h,draw,{repeat=true}={}){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  return t;
}
const fill=(g,color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
const blob=(g,color,x,y,rx,ry,a=0)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,a,0,Math.PI*2);g.fill();};
const poly=(g,color,...p)=>{g.fillStyle=color;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
// Draws at every wrapped position, so a pattern has no seam.
const wrapped=(g,w,h,draw)=>{for(const x of [-w,0,w])for(const y of [-h,0,h]){g.save();g.translate(x,y);draw();g.restore();}};

const wood=(w,h,{base,planks,seed,seam})=>canvas(w,h,g=>{
  const r=seeded(seed),ph=h/planks;
  for(let i=0;i<planks;i++){
    const cut=r()*w;
    for(const [x,len] of [[cut,w-cut],[0,cut]]){
      const k=.9+r()*.17;
      fill(g,`rgb(${base.map(v=>Math.round(v*k)).join()})`,x,i*ph,len,ph);
    }
    for(let j=0;j<34;j++){g.fillStyle=r()<.5?'rgba(60,48,42,.07)':'rgba(255,250,240,.07)';g.fillRect(r()*w,i*ph+r()*ph,60+r()*220,1+r()*2);}
    fill(g,seam,0,i*ph,w,1.5);fill(g,seam,cut,i*ph,1.5,ph);
  }
});
const tiles=(w,h,cols,rows,color,grout,shine=.06,seed=5)=>canvas(w,h,g=>{
  const r=seeded(seed),tw=w/cols,th=h/rows;fill(g,grout,0,0,w,h);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){fill(g,color,i*tw+1.5,j*th+1.5,tw-3,th-3);fill(g,`rgba(255,255,255,${r()*shine})`,i*tw+1.5,j*th+1.5,tw-3,th-3);}
});
const floral=(ground,size=512,seed=11)=>canvas(size,size,(g,w,h)=>{
  const r=seeded(seed);fill(g,ground,0,0,w,h);
  const reds=['#b8545a','#cf7d74','#a63f4b','#d99a83'],greens=['#8c946a','#a3a67c','#6f7f62'],gold=['#c9a05e','#d8b878'];
  for(let i=0;i<46;i++){
    const x=r()*w,y=r()*h,s=13+r()*24,c=reds[Math.floor(r()*4)],k=greens[Math.floor(r()*3)],a=r()*6.28,kind=r();
    wrapped(g,w,h,()=>{
      g.strokeStyle=k;g.lineWidth=2.4;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*s*1.6,y+Math.sin(a)*s,x+Math.cos(a+.7)*s*2.5,y+Math.sin(a+.7)*s*2.5);g.stroke();
      for(let n=1;n<4;n++)blob(g,k,x+Math.cos(a+.2*n)*s*.8*n,y+Math.sin(a+.2*n)*s*.8*n,s*.36,s*.15,a+n);
      if(kind<.62){for(let n=0;n<7;n++)blob(g,c,x+Math.cos(n*.9)*s*.48,y+Math.sin(n*.9)*s*.48,s*.4,s*.26,n*.9);blob(g,gold[n2(r)],x,y,s*.26,s*.26);}
      else blob(g,gold[0],x,y,s*.5,s*.3,a);
    });
  }
});
const n2=r=>r()<.5?0:1;

// Pictures on the walls -----------------------------------------------------------------------------------------------------------------
const village=seed=>(g,w,h)=>{
  const r=seeded(seed);fill(g,'#3f63a6',0,0,w,h*.5);blob(g,'#8fa9d3',w*.6,h*.14,w*.3,h*.05);
  poly(g,'#b8703c',[0,h*.12],[w*.42,h*.3],[w*.42,h],[0,h]);poly(g,'#d99a55',[w,h*.05],[w*.66,h*.3],[w*.66,h*.8],[w,h]);
  poly(g,'#c96a45',[w*.4,h*.36],[w*.68,h*.36],[w*.68,h*.66],[w*.4,h*.66]);poly(g,'#7d3b2a',[w*.37,h*.36],[w*.54,h*.27],[w*.71,h*.36]);
  poly(g,'#cdb79a',[w*.42,h*.62],[w*.68,h*.62],[w,h],[0,h]);
  for(let i=0;i<26;i++)blob(g,`rgba(110,84,66,${.2+r()*.3})`,r()*w,h*(.72+r()*.28),8+r()*20,3+r()*4);
  for(const [x,y] of [[.1,.42],[.26,.48],[.82,.36],[.5,.46]]){fill(g,'#34495a',w*x,h*y,w*.09,h*.13);fill(g,'#e8d9b6',w*x+3,h*y+3,w*.035,h*.05);}
  for(let i=0;i<80;i++)blob(g,['#5d7a35','#83a048','#c93f4a','#e6b8c2'][Math.floor(r()*4)],w*(r()*.4),h*(.24+r()*.16),5,4);
};
const PAINTINGS={
  village:village(3),alley:village(17),
  sea:(g,w,h)=>{
    const s=g.createLinearGradient(0,0,0,h*.5);s.addColorStop(0,'#1a7fa8');s.addColorStop(1,'#a8dbe0');fill(g,'#2c9cba',0,0,w,h);g.fillStyle=s;g.fillRect(0,0,w,h*.45);
    fill(g,'#1f86ab',0,h*.45,w,h*.2);poly(g,'#3b7d74',[w*.5,h*.45],[w*.8,h*.42],[w,h*.45]);
    const r=seeded(23);for(let i=0;i<30;i++){const x=w*(r()*.42),y=h*(.3+r()*.5);fill(g,r()<.5?'#f4f1ea':'#d5d3d6',x,y,w*.15,h*.09);fill(g,'#4b5c78',x+8,y+10,8,12);}
    poly(g,'#e9e4da',[0,h*.8],[w*.5,h*.62],[w,h*.8],[w,h],[0,h]);poly(g,'#8d4256',[w*.5,h*.56],[w*.8,h*.5],[w*.84,h*.7],[w*.54,h*.76]);
    for(let i=0;i<60;i++)blob(g,['#3f6b3c','#6f9a4b','#c23d62'][Math.floor(r()*3)],w*(.28+r()*.22),h*(.5+r()*.2),7,6);
  },
  street:(g,w,h)=>{
    const r=seeded(31);fill(g,'#b9c2c4',0,0,w,h);
    for(let i=0;i<4;i++){const x=i*w*.26;fill(g,['#c8b89c','#b59d86','#d3c6ad','#a98f7e'][i],x,h*.1,w*.25,h*.7);poly(g,'#7e4a3c',[x,h*.12],[x+w*.125,h*.02],[x+w*.25,h*.12]);
      for(let a=0;a<3;a++)for(let b=0;b<3;b++)fill(g,'#4b5a63',x+w*(.03+a*.075),h*(.18+b*.15),w*.04,h*.09);fill(g,['#b13c3e','#2f7f86','#b13c3e','#3c6a55'][i],x+w*.02,h*.62,w*.2,h*.06);}
    poly(g,'#8a8078',[0,h*.8],[w,h*.8],[w,h],[0,h]);for(let i=0;i<120;i++)blob(g,`rgba(66,96,60,${.4+r()*.4})`,w*(.02+r()*.2),h*(.2+r()*.42),6,5);
    for(let i=0;i<14;i++)fill(g,'#3a3536',w*r(),h*(.76+r()*.06),5,18);
  },
  winter:(g,w,h)=>{
    fill(g,'#d9d9d6',0,0,w,h);const r=seeded(41);for(let i=0;i<60;i++){const x=r()*w,s=20+r()*36;poly(g,`rgb(${60+r()*50|0},${62+r()*50|0},${62+r()*50|0})`,[x-s*.35,h*.42],[x,h*.42-s*1.6],[x+s*.35,h*.42]);}
    for(let i=0;i<13;i++){const x=w*(.04+i*.074),y=h*(.48+r()*.16);fill(g,'#77736f',x,y,w*.06,h*.14);poly(g,'#f7f7f4',[x-5,y],[x+w*.03,y-h*.1],[x+w*.06+5,y]);}
    fill(g,'#4b4b4b',w*.5,h*.26,w*.022,h*.3);poly(g,'#4b4b4b',[w*.49,h*.26],[w*.511,h*.06],[w*.532,h*.26]);poly(g,'#f1f1ee',[0,h*.72],[w*.5,h*.66],[w,h*.74],[w,h],[0,h]);
  },
  kettle:(g,w,h)=>{fill(g,'#8fa09c',0,0,w,h);fill(g,'#6b2f35',0,h*.62,w,h*.38);for(let i=0;i<8;i++)for(let j=0;j<3;j++)if((i+j)%2)fill(g,'#e8e2d6',i*w/8,h*(.7+j*.1),w/8,h*.1);blob(g,'#e8e6dd',w/2,h*.38,w*.24,h*.18);blob(g,'#7e8f8b',w/2,h*.38,w*.17,h*.12);fill(g,'#e8e6dd',w*.36,h*.55,w*.28,h*.09);},
};

export function createHomeTextures(){
  const t={
    floor:wood(1024,1024,{base:[158,143,134],planks:6,seed:7,seam:'rgba(74,62,56,.5)'}),
    cabinet:canvas(256,256,(g,w,h)=>{const r=seeded(9);fill(g,'#dfe3dc',0,0,w,h);for(let i=0;i<150;i++)fill(g,r()<.5?'rgba(150,158,148,.13)':'rgba(255,255,255,.2)',r()*w,0,1+r()*2,h);}),
    tile:tiles(512,512,2,4,'#6b6e72','#a3a5a7'),
    subway:tiles(512,512,4,8,'#76767a','#57575c',.12),
    slate:tiles(512,512,2,2,'#5c5b5b','#4b4a4a',.05),
    deck:canvas(512,512,(g,w)=>{fill(g,'#414547',0,0,w,w);const s=w/2;for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<4;k++){const c=['#83898b','#8b9193','#7b8183'][(i+j+k)%3];(i+j)%2?fill(g,c,i*s+3,j*s+k*s/4+3,s-6,s/4-6):fill(g,c,i*s+k*s/4+3,j*s+3,s/4-6,s-6);}}),
    sofa:floral('#eadcc4'),
    cloth:floral('#c08a5c',512,29),
    marble:canvas(512,512,(g,w)=>{const r=seeded(13);fill(g,'#e6e7e8',0,0,w,w);for(let i=0;i<46;i++){let x=r()*w,y=r()*w;g.strokeStyle=`rgba(104,112,122,${.1+r()*.32})`;g.lineWidth=1+r()*4;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++)g.lineTo(x+=(r()-.3)*70,y+=(r()-.4)*70);g.stroke();}}),
    duvet:canvas(1024,1024,(g,w)=>{
      const r=seeded(19);fill(g,'#e9e4e1',0,0,w,w);
      const branch=(x,y,a,len,k)=>{if(k<.7||len<16)return;g.strokeStyle='#4d464a';g.lineWidth=k;g.beginPath();g.moveTo(x,y);
        for(let i=0;i<5;i++){a+=(r()-.5)*.45;x+=Math.cos(a)*len/5;y+=Math.sin(a)*len/5;g.lineTo(x,y);if(r()<.3){g.stroke();branch(x,y,a+(r()<.5?-1:1)*(.5+r()*.4),len*.6,k*.66);g.strokeStyle='#4d464a';g.lineWidth=k;g.beginPath();g.moveTo(x,y);}}
        g.stroke();if(r()<.3)blob(g,'#c98463',x,y,5,8,a);};
      for(let i=0;i<20;i++)branch(r()*w,r()*w,-.8+r()*1.3,230+r()*200,4.6);
    }),
    curtain:canvas(512,512,(g,w)=>{const r=seeded(27);fill(g,'#edebe4',0,0,w,w);for(let i=0;i<520;i++)blob(g,['#3f6f6e','#5d8f87','#5b5b60','#8b9a94'][Math.floor(r()*4)],r()*w,r()*w,2+r()*5,1+r()*2,r()*3);for(let i=0;i<16;i++){const x=r()*w,y=r()*w;for(let k=0;k<9;k++)blob(g,'#2f8a7f',x+Math.sin(k*.7)*12,y+k*9,7,4,k);}}),
    rug:canvas(256,256,(g,w)=>{const c=['#54607f','#8b8a90','#2f2d33','#a34f63','#6f7ba6','#3a3a42','#c7a24e','#7d8790','#8e3f56'];const r=seeded(33);let x=0,i=0;while(x<w){const s=6+r()*14;fill(g,c[i++%c.length],x,0,s,w);x+=s;}for(let k=0;k<500;k++)fill(g,'rgba(255,255,255,.09)',r()*w,r()*w,2,5);}),
    terrazzo:canvas(256,256,(g,w)=>{const r=seeded(35);fill(g,'#d9d5cf',0,0,w,w);for(let i=0;i<70;i++){const x=r()*w,y=r()*w,s=6+r()*14,a=r()*6;poly(g,['#8d6f5c','#5b6a62','#b9998a','#77777b','#a89a80'][Math.floor(r()*5)],...[0,1,2,3,4].map(k=>[x+Math.cos(a+k*1.26)*s*(.6+r()*.5),y+Math.sin(a+k*1.26)*s*(.6+r()*.5)]));}}),
    mosaic:canvas(512,512,(g,w)=>{
      const c=w/2,colors=['#8e2f45','#3c3fae','#d9d6cc','#3d5a3b','#5a6068'],r=seeded(37);fill(g,'#cfc8ba',0,0,w,w);
      for(let ring=0;ring<12;ring++)for(let k=0,n=8+ring*6;k<n;k++){const a=k/n*6.283,b=(k+1)/n*6.283,r0=ring*c/12,r1=(ring+1)*c/12-3,at=(q,ang)=>[c+Math.cos(ang)*q,c+Math.sin(ang)*q];
        const col=colors[Math.floor(((a+ring*.13)/6.283*10)%10)%5];g.globalAlpha=.86+r()*.14;poly(g,col,at(r0+1,a+.02),at(r1,a+.02),at(r1,b-.03),at(r0+1,b-.03));}
      g.globalAlpha=1;
    },{repeat:false}),
    napkin:canvas(256,256,(g,w)=>{const r=seeded(43);fill(g,'#a9bde0',0,0,w,w);for(let i=0;i<180;i++)blob(g,r()<.7?'#4a66b8':'#e8eefa',r()*w,r()*w,4+r()*6,3+r()*4,r()*3);}),
    wicker:canvas(128,128,(g,w)=>{fill(g,'#6f675e',0,0,w,w);for(let y=0;y<8;y++)for(let x=0;x<4;x++)blob(g,['#aca294','#bdb3a4','#9a9082'][(x+y)%3],x*32+(y%2)*16,y*16+8,17,6);}),
    towel:canvas(64,64,(g,w)=>{fill(g,'#fbfaf5',0,0,w,w);for(let i=0;i<4;i++)fill(g,'#b2454d',0,i*16+3,w,4);}),
    shade:canvas(4,128,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#dcdcdc');s.addColorStop(.12,'#fff');s.addColorStop(.8,'#fff');s.addColorStop(1,'#cfcac6');g.fillStyle=s;g.fillRect(0,0,w,h);},{repeat:false}),
    brick:tiles(128,128,4,8,'#8d5244','#b59a8c',.1),
    // Night: grey panels, dark glass, and a few flats with the lights on.
    facade:canvas(1024,1024,(g,w)=>{
      const r=seeded(63);fill(g,'#2b3242',0,0,w,w);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const x=i*256,y=j*256;for(let k=0;k<5;k++)fill(g,'#394154',x+k*51,y,3,256);fill(g,'#3b4356',x,y,256,8);fill(g,'#1f2532',x,y+8,256,26);
        for(const dx of [54,158]){
          const lit=r()<.34;fill(g,'#465064',x+dx-3,y+59,52,196);
          if(lit){const s=g.createLinearGradient(0,y+62,0,y+252);s.addColorStop(0,'#ffe0a0');s.addColorStop(1,r()<.5?'#d98f45':'#e9b26a');g.fillStyle=s;g.fillRect(x+dx,y+62,46,190);fill(g,'rgba(120,70,40,.35)',x+dx,y+62,10+r()*10,190);}
          else{const s=g.createLinearGradient(x+dx,y+62,x+dx+46,y+252);s.addColorStop(0,'#33466b');s.addColorStop(.5,'#1b2740');s.addColorStop(1,'#131c30');g.fillStyle=s;g.fillRect(x+dx,y+62,46,190);}
          fill(g,'#465064',x+dx,y+150,46,5);
        }
      }
    }),
    // A television that is off: dark glass with the room's light sliding across it.
    screen:canvas(512,288,(g,w,h)=>{
      const s=g.createLinearGradient(0,0,w,h);s.addColorStop(0,'#2c3646');s.addColorStop(.45,'#151b26');s.addColorStop(1,'#0b0f17');g.fillStyle=s;g.fillRect(0,0,w,h);
      poly(g,'rgba(190,210,240,.07)',[w*.08,0],[w*.4,0],[w*.18,h],[-w*.14,h]);poly(g,'rgba(190,210,240,.045)',[w*.46,0],[w*.53,0],[w*.31,h],[w*.24,h]);
    },{repeat:false}),
  };
  for(const [name,draw] of Object.entries(PAINTINGS))t['art-'+name]=canvas(512,name==='winter'?256:name==='street'?400:600,draw,{repeat:false});
  return t;
}
