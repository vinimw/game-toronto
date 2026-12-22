// Spec 0107: the picture behind the loading screen. Night turns into morning over Toronto while a
// 512 streetcar crosses the screen. The streetcar, the sun and the light follow the measured
// progress; only the scenery (street, clouds, leaves) moves on its own.
// Everything is drawn here as SVG: no image to download before the first picture. Layers move with
// CSS transform/opacity only, so they keep moving while the world is built on the main thread.
import {LOADING_PHASES} from './loading-progress.js';

const TILE=1600;

function seeded(seed){
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6d2b79f5)>>>0;
    let t=Math.imul(state^(state>>>15),1|state);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const rect=(x,y,w,h,fill,extra='')=>`<rect x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" width="${+w.toFixed(1)}" height="${+h.toFixed(1)}" fill="${fill}"${extra}/>`;
const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
const svg=(width,height,body,fit='xMidYMax slice')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="${fit}">${body}</svg>`;

const PALETTES={
  night:{far:'#2b3568',towers:['#1c2550','#222c5c','#18204a','#283264'],side:'#0004',glass:['#ffd98a','#ffc46b','#ffe9b8','#9cc4ff'],lit:.5,
    tower:'#3a4479',towerShade:'#2a3365',pod:'#ff5a5f',dome:'#5d6cc0',domeShade:'#4453a3',
    brick:['#4a2b3c','#3c2a44','#53323a','#343050','#463447'],stone:'#6d6180',roof:'#201d3a',shop:'#ffcf7d',upper:['#ffd48a','#2a2c50','#2a2c50'],trim:'#171631',
    awning:['#a5303f','#2f6b62','#c07a35','#45509a'],stripe:'#e8d6d0',trunk:'#1b1730',leaves:['#7e2338','#963042','#a8473c'],pole:'#11132a',lamp:'#ffe3a1',glow:'#ffd98a'},
  day:{far:'#a9c4d6',towers:['#6f94b0','#86a8bf','#5f86a5','#9ab4c4'],side:'#1b3a5522',glass:['#cfe6f2','#e6f3f8','#b4d5e6','#fff3d6'],lit:.95,
    tower:'#c9cdd0',towerShade:'#a4abb2',pod:'#e9edf0',dome:'#eef3f6',domeShade:'#c9d6df',
    brick:['#b5583f','#a34a3c','#c77d55','#8f4a42','#c9a06f'],stone:'#efe3cd',roof:'#5b4a4a',shop:'#ffe9bd',upper:['#dcecf2','#b9d3df','#cfe3ea'],trim:'#3b3a42',
    awning:['#c8343f','#2f7d6c','#e29a3c','#4c63b0'],stripe:'#fff6ea',trunk:'#5a3d32',leaves:['#c9333a','#dd5236','#e8793a'],pole:'#39424c',lamp:'#f4efe0',glow:'none'},
};

// Downtown from the water: the CN Tower stands near the middle so that phones see it too.
export function skylineSvg(mode){
  const c=PALETTES[mode],random=seeded(512),height=520,base=height;
  let body='';
  for(let x=-10;x<TILE;){const w=26+random()*44,h=70+random()*130;body+=rect(x,base-h,w+1,h,c.far);x+=w;}
  const cx=850;
  const building=(x,w,h,index)=>{
    const top=base-h,fill=c.towers[index%c.towers.length];
    const crown=random();
    if(crown<.25)body+=rect(x+w*.2,top-12,w*.6,13,fill);
    else if(crown<.4)body+=path(`M${x} ${top+1}L${x+w} ${top-20}V${top+1}Z`,fill);
    else if(crown<.52)body+=rect(x+w/2-1.2,top-34,2.4,35,fill);
    body+=rect(x,top,w,h,fill)+rect(x+w*.7,top,w*.3,h,c.side);
    const columns=Math.max(3,Math.floor(w/11)),step=(w-8)/columns;
    // One path per tint keeps the picture small.
    const tints=c.glass.map(()=>'');
    for(let y=top+9;y<base-12;y+=12)for(let i=0;i<columns;i++){
      const on=random(),tint=Math.floor(random()*c.glass.length);
      if(on<c.lit)tints[tint]+=`M${(x+5+i*step).toFixed(1)} ${y.toFixed(1)}h${(step*.6).toFixed(1)}v6h-${(step*.6).toFixed(1)}z`;
    }
    tints.forEach((d,i)=>{if(d)body+=`<path d="${d}" fill="${c.glass[i]}" opacity="${mode==='night'?.85:.55}"/>`;});
  };
  let index=0;
  for(let x=0;x<TILE;){
    const w=48+random()*46,near=Math.min(1,Math.abs(x+w/2-cx)/520),h=(120+random()*190)*(1.18-near*.5);
    const gap=x+w>cx-52&&x<cx+215; // room for the tower and the dome
    if(!gap)building(x,w,h,index);
    index++;x+=w+(random()<.3?10:2);
  }
  // CN Tower
  body+=path(`M${cx-15} ${base}L${cx-5} ${base-318}h10L${cx+15} ${base}Z`,c.tower)+path(`M${cx+2} ${base}L${cx+1} ${base-318}h4L${cx+15} ${base}Z`,c.towerShade);
  body+=path(`M${cx-9} ${base-306}L${cx-22} ${base-321}V${base-331}L${cx-14} ${base-341}H${cx+14}L${cx+22} ${base-331}V${base-321}L${cx+9} ${base-306}Z`,c.tower)+rect(cx-22,base-330,44,6,c.pod);
  body+=rect(cx-4,base-398,8,60,c.tower)+rect(cx-7,base-402,14,8,c.pod)+path(`M${cx-3} ${base-400}L${cx-.6} ${base-486}h1.2L${cx+3} ${base-400}Z`,c.tower);
  // Rogers Centre
  body+=path(`M${cx+34} ${base}V${base-46}Q${cx+122} ${base-122} ${cx+210} ${base-46}V${base}Z`,c.dome)+path(`M${cx+122} ${base-84}Q${cx+176} ${base-82} ${cx+210} ${base-46}V${base}H${cx+122}Z`,c.domeShade)+rect(cx+34,base-44,176,5,c.pod);
  return svg(TILE,height,body);
}

// A main street with brick shops, repeated sideways. Storefronts follow the game: deep window,
// recessed door, sign band and awning.
export function streetSvg(mode){
  const c=PALETTES[mode],random=seeded(81),height=200,base=height;
  let body='';
  const widths=[118,96,132,104,126,92,140,110,122,98,134,108,116,104];
  const scale=TILE/widths.reduce((sum,w)=>sum+w,0);
  let x=0;
  widths.forEach((raw,index)=>{
    const w=raw*scale,h=112+random()*52,top=base-h,brick=c.brick[Math.floor(random()*c.brick.length)];
    body+=rect(x,top,w+.6,h,brick);
    if(index%3===1){ // bay-and-gable house front
      body+=path(`M${x} ${top+1}L${x+w/2} ${top-30}L${x+w} ${top+1}Z`,c.roof)+path(`M${x+14} ${top+1}L${x+w/2} ${top-19}L${x+w-14} ${top+1}Z`,brick);
    }else body+=rect(x-1,top-5,w+2,8,c.stone)+(index%3===0?rect(x+w*.3,top-13,w*.4,9,c.stone):'');
    const windows=w>115?4:3,step=w/windows;
    for(let y=top+16;y<base-78;y+=36)for(let i=0;i<windows;i++){
      const wx=x+step*i+step/2-8;
      body+=rect(wx-2,y-2,20,27,c.stone)+rect(wx,y,16,23,c.upper[Math.floor(random()*c.upper.length)])+rect(wx,y+11,16,1.5,c.stone);
    }
    // Storefront
    const awning=c.awning[index%c.awning.length];
    body+=rect(x+5,base-60,w-10,60,c.trim)+rect(x+9,base-42,w*.56,36,c.shop)+rect(x+w*.7,base-42,w*.18,42,c.shop,' opacity=".7"');
    for(let i=0;i<3;i++)body+=rect(x+16+i*w*.17,base-20-random()*8,w*.09,22,awning,' opacity=".55"');
    body+=rect(x+5,base-66,w-10,13,awning)+rect(x+w*.24,base-62,w*.5,4,c.stripe);
    if(index%2===0){
      const teeth=8,tw=(w-10)/teeth;
      for(let i=0;i<teeth;i++)body+=path(`M${x+5+i*tw} ${base-52}h${tw}v10q-${tw/2} 7 -${tw} 0z`,i%2?c.stripe:awning);
    }
    x+=w;
  });
  return svg(TILE,height,body);
}

// Street trees, lamps and the poles that hold the streetcar wire.
export function curbSvg(mode){
  const c=PALETTES[mode],random=seeded(33),height=200,base=height;
  let body='';
  for(let i=0;i<5;i++){
    const pole=60+i*TILE/5;
    body+=rect(pole-2.5,16,5,base-16,c.pole)+rect(pole-34,27,68,3,c.pole);
    const lamp=pole+110;
    if(c.glow!=='none')body+=`<circle cx="${lamp}" cy="${base-94}" r="26" fill="${c.glow}" opacity=".16"/><circle cx="${lamp}" cy="${base-94}" r="14" fill="${c.glow}" opacity=".22"/>`;
    body+=rect(lamp-1.5,base-90,3,90,c.pole)+`<circle cx="${lamp}" cy="${base-94}" r="6" fill="${c.lamp}"/>`;
    const tree=pole+205+random()*20;
    body+=path(`M${tree-4} ${base}L${tree-2} ${base-70}h4L${tree+4} ${base}Z`,c.trunk);
    for(let k=0;k<24;k++){ // dark leaves first, light ones on top
      const angle=random()*Math.PI*2,radius=random()*(30-k*.55);
      body+=`<circle cx="${(tree+Math.cos(angle)*radius*1.1).toFixed(1)}" cy="${(base-90-k*.5+Math.sin(angle)*radius).toFixed(1)}" r="${(15-k*.35+random()*4).toFixed(1)}" fill="${c.leaves[Math.floor(k/8)]}"/>`;
    }
  }
  return svg(TILE,height,body);
}

// The game's own 512: red body, white roof, dark window band.
function streetcarSvg(){
  const rider=(x,shirt,hair)=>`<circle cx="${x}" cy="52" r="6" fill="#e9b28f"/><path d="M${x-6.5} 52a6.5 7 0 0113 0l-2-3h-9z" fill="${hair}"/><path d="M${x-9} 71q1-12 9-12t9 12z" fill="${shirt}"/>`;
  const section=(x,w)=>rect(x,40,w,31,'#ffe2a0')+rect(x+w/2-1,40,2,31,'#1a1c26');
  const door=x=>rect(x,38,30,59,'#1a1c26')+rect(x+2.5,41,11.5,53,'#ffe9b8')+rect(x+16,41,11.5,53,'#ffe9b8');
  const wheels=x=>`<circle cx="${x}" cy="103" r="7.5" fill="#1b1d27"/><circle cx="${x}" cy="103" r="3" fill="#8b90a0"/>`;
  return `<svg viewBox="0 0 440 112" aria-hidden="true">
    <path d="M196 24L214 6L232 24M206 5h18" fill="none" stroke="#2b2f3d" stroke-width="2.6" stroke-linecap="round"/>
    ${rect(90,18,70,9,'#c9ced6',' rx="3"')}${rect(262,18,86,9,'#c9ced6',' rx="3"')}
    ${[58,84,186,212,340,366].map(wheels).join('')}
    <path d="M12 98V44Q13 25 32 25H392Q412 26 421 50L431 82Q433 98 424 98Z" fill="#cf2030"/>
    <path d="M12 47V44Q13 25 32 25H392Q408 26 416 38H13Z" fill="#f4f1ec"/>
    <path d="M14 38H414L426 71H14Z" fill="#1a1c26"/>
    ${section(20,58)}${section(116,26)}${section(158,62)}${section(262,26)}${section(304,50)}
    ${rider(36,'#3f78c9','#2b1c18')}${rider(63,'#e8a33d','#5b3422')}${rider(176,'#4aa37a','#1d1a1f')}${rider(320,'#d9637c','#7a3b22')}${rider(341,'#3b4a8c','#2b1c18')}
    ${door(82)}${door(228)}
    <path d="M362 42H405L415 71H362Z" fill="#8fb6cf"/><path d="M372 42h12l-10 29h-12z" fill="#fff" opacity=".28"/>
    ${rect(148,27,4,71,'#7d1420')}${rect(294,27,4,71,'#7d1420')}
    ${rect(12,84,412,4,'#a51523')}
    ${rect(320,27,58,10,'#12131b',' rx="2"')}<text x="349" y="35" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="7.6" fill="#ffc64a">512 ST CLAIR</text>
    <circle cx="422" cy="86" r="4.2" fill="#fff3c4"/>
  </svg>`;
}

const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const PETAL='M12 21C4 15 5 6 10 3l2 3 2-3c5 3 6 12-2 18z';
const image=markup=>`url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
const pair=(name,draw)=>['day','night'].map(mode=>`<i class="ls-layer ${name} ls-${mode}" data-art="${draw}-${mode}"></i>`).join('');

function markup(){
  const random=seeded(7);
  const stars=[0,1].map(group=>`<i class="ls-stars" style="box-shadow:${Array.from({length:46},()=>
    `${(random()*100).toFixed(1)}vw ${(random()*52).toFixed(1)}vh 0 ${random()<.2?.6:0}px rgba(255,255,255,${(.45+random()*.55).toFixed(2)})`).join(',')};animation-delay:-${group*2}s"></i>`).join('');
  const leaves=Array.from({length:9},(_,i)=>{
    const seconds=9+random()*8;
    return `<i class="ls-leaf" style="left:${(8+random()*104).toFixed(1)}%;--size:${(13+random()*15).toFixed(0)}px;--turn:${random()<.5?-1:1};animation-duration:${seconds.toFixed(1)}s;animation-delay:-${(random()*seconds).toFixed(1)}s"><svg viewBox="0 0 24 24"><path class="leaf" d="${LEAF}"/><path class="petal" d="${PETAL}"/></svg></i>`;
  }).join('');
  return `<i class="ls-layer ls-dawn"></i><i class="ls-layer ls-daylight"></i>
    <div class="ls-night-sky">${stars}<i class="ls-moon"></i></div>
    <i class="ls-sun"></i>
    <i class="ls-cloud" style="--top:20%;--width:240px;animation-duration:95s;animation-delay:-30s"></i>
    <i class="ls-cloud" style="--top:33%;--width:170px;animation-duration:70s;animation-delay:-52s"></i>
    <i class="ls-cloud" style="--top:12%;--width:310px;animation-duration:120s;animation-delay:-96s"></i>
    <div class="ls-city">${pair('ls-skyline','skyline')}</div>
    <i class="ls-haze"></i>
    <div class="ls-strip ls-street">${pair('ls-tile','street')}</div>
    <div class="ls-strip ls-curb">${pair('ls-tile','curb')}</div>
    <i class="ls-wire"></i><div class="ls-road"><i></i></div>
    <div class="ls-run"><div class="ls-car"><i class="ls-beam"></i><i class="ls-spark"></i>${streetcarSvg()}</div></div>
    ${leaves}`;
}

const touch=()=>matchMedia('(pointer: coarse)').matches;
export const loadingTips=mobile=>[
  mobile?'Swipe the scene to look around.':'Move the mouse to look around. Scroll to zoom.',
  mobile?'Tap the arrow button to switch to running.':'Hold Shift to run.',
  'The 512 streetcar runs along St Clair Ave. You can get on at a stop.',
  mobile?'Open the map and pick a place to get a walking route.':'Press M for the map, then pick a place to get a walking route.',
  'The gate on Bloor St W leads into High Park.',
  'Subway stations take you across the city in one trip.',
  'A ferry crosses the harbour to the Toronto Islands.',
];

let root=null,stops=[];
// Draws the scene once. Safe to call again.
export function mountLoadingScene(){
  const host=document.getElementById('loading-scene');
  if(!host||root)return;
  root=document.getElementById('scene-transition');
  host.innerHTML=markup();
  const draw={skyline:skylineSvg,street:streetSvg,curb:curbSvg};
  for(const layer of host.querySelectorAll('[data-art]')){
    const [name,mode]=layer.dataset.art.split('-');
    layer.style.backgroundImage=image(draw[name](mode));
  }
  // One stop on the line at the end of each measured phase.
  let end=0;
  stops=LOADING_PHASES.map(phase=>{
    end+=phase.weight;
    const stop=document.createElement('i');
    stop.className='load-stop';stop.style.left=(end*100).toFixed(2)+'%';
    document.getElementById('transition-stops').append(stop);
    return {stop,end};
  });
  const tips=loadingTips(touch()),tip=document.getElementById('transition-tip');
  let index=Math.floor(Math.random()*tips.length);
  tip.textContent=tips[index];
  setInterval(()=>{
    if(root.classList.contains('hidden')||document.hidden)return;
    index=(index+1)%tips.length;
    tip.textContent=tips[index];
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)tip.animate([{opacity:0},{opacity:1}],{duration:500});
  },6000);
  paintLoadingScene(0);
}

// `fraction` is the measured progress (0 to 1).
export function paintLoadingScene(fraction){
  if(!root)return;
  const p=Math.min(1,Math.max(0,fraction));
  const ramp=(from,to)=>Math.min(1,Math.max(0,(p-from)/(to-from))).toFixed(3);
  root.style.setProperty('--p',p.toFixed(4));
  root.style.setProperty('--dawn',ramp(.05,.45));
  root.style.setProperty('--day',ramp(.4,.85));
  for(const {stop,end} of stops)stop.classList.toggle('passed',p>=end-.006);
}
