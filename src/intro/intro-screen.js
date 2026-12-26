// Spec 0162: the illustrated intro. The screens follow the owner's pictures (assets/intro/01): the drawn characters are
// cut out of them and animated in loops, the panels, highlights and buttons are rebuilt in HTML with the texts of
// the part files. It runs on top of the character selection (whose 3D scene stays loaded for the hand-off) and ends on
// its last step, where the player picks the character.
import './intro.css';
import {assetUrl} from '../asset-url.js';

const A=name=>assetUrl('assets/intro/'+name);
const esc=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const leaf=cls=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LEAF}"/></svg>`;
const CHEVRON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const BACK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const COMPASS='<svg class="il-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="26" r="17" fill="#f6dfa2" stroke="#b07a2a" stroke-width="3"/><circle cx="24" cy="26" r="12" fill="#fff6dc" stroke="#d9a84a" stroke-width="1.5"/><path d="M24 14l5 12-5 3-5-3z" fill="#d6372f"/><path d="M24 38l-5-12 5-3 5 3z" fill="#4a5a68"/><circle cx="24" cy="26" r="2" fill="#b07a2a"/><rect x="21" y="5" width="6" height="6" rx="2" fill="#b07a2a"/></svg>';
const PAD='<svg class="il-icon" viewBox="0 0 48 32" aria-hidden="true"><path d="M12 3h24c6 0 9 6 10 14s-2 13-6 13c-3 0-4-3-7-6H15c-3 3-4 6-7 6-4 0-7-5-6-13S6 3 12 3z" fill="#2c2a30"/><path d="M13 11v8M9 15h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="33" cy="12" r="2.4" fill="#fff"/><circle cx="38" cy="17" r="2.4" fill="#fff"/></svg>';

// Where the eyes are in each cutout (picture pixels: cx, cy, rx, ry, tilt) and where to copy bare skin from (dx, dy), so a lid can close over them now and then.
const FIGURES={
  duo:{src:'duo.webp',x:480,y:95,w:760,h:415,
    eyes:[[722,272,30,19,-14,3,36],[794,244,19,23,-22,-35,-3],[915,248,21,18,0,24,-33],[980,226,24,19,-8,-45,-9]],
    hand:{points:[[503,414],[528,376],[580,376],[626,404],[642,446],[600,464],[540,452]],pivot:[632,432],tilt:4}},
  man:{src:'man-bust.webp',x:235,y:120,w:485,h:663,
    eyes:[[458,313,26,23,0,35,-42],[540,287,24,23,-6,-45,-12]],
    hand:{points:[[250,520],[290,488],[332,498],[378,540],[412,600],[398,658],[330,662],[268,622]],pivot:[395,612],tilt:4}},
  portrait:{src:'woman-portrait.webp',x:280,y:90,w:280,h:224,
    eyes:[[383,199,23,14,-14,2,27],[436,179,13,15,-18,-26,-3]],
    hand:{points:[[455,255],[480,232],[520,236],[545,258],[540,285],[500,300],[462,295]],pivot:[470,285],tilt:5}},
};
const pct=(v,total)=>(v/total*100).toFixed(3)+'%';

function figure(name,extra=''){
  const f=FIGURES[name],at=(x,y)=>`${pct(x-f.x,f.w)} ${pct(y-f.y,f.h)}`;
  // The lid is a patch of the cheek below the eye, so it matches the drawing's own skin and shading.
  const eyes=f.eyes.map(([cx,cy,rx,ry,tilt,dx,dy],i)=>{
    const lw=rx*2,lh=ry*2,sx=cx-rx-f.x,sy=cy-ry-f.y,fromX=Math.max(0,Math.min(f.w-lw,sx+dx)),from=Math.max(0,Math.min(f.h-lh,sy+dy));
    return `<i class="il-lid" style="left:${pct(sx,f.w)};top:${pct(sy,f.h)};width:${pct(lw,f.w)};height:${pct(lh,f.h)};--tilt:${tilt}deg;background-image:url('${A(f.src)}');background-size:${pct(f.w,lw)} ${pct(f.h,lh)};background-position:${pct(fromX,f.w-lw)} ${pct(from,f.h-lh)};animation-delay:${(i%2)*.04}s"></i>`;
  }).join('');
  const hand=f.hand?`<img class="il-hand" src="${A(f.src)}" alt="" style="clip-path:polygon(${f.hand.points.map(([x,y])=>at(x,y)).join(',')});transform-origin:${at(...f.hand.pivot)};--tilt:${f.hand.tilt}deg">`:'';
  return `<div class="il-fig p ${extra}" style="--x:${f.x};--y:${f.y};--w:${f.w};--h:${f.h}"><img class="il-base" src="${A(f.src)}" alt="">${hand}${eyes}</div>`;
}

const sentences=text=>text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g)?.map(s=>s.trim())??[text];
function titleHtml(title){
  const hasLeaf=title.includes('🍁'),clean=title.replace(/🍁/g,'').trim();
  const words=clean.split(/\s+/),keep=Math.max(0,words.length-2);
  const head=esc(words.slice(0,keep).join(' ')),tail=esc(words.slice(keep).join(' '));
  return `${head?head+' ':''}<em>${tail}</em>${hasLeaf?leaf('il-title-leaf'):''}`;
}
function highlightHtml(text){
  if(!text)return '';
  const parts=sentences(text);
  return parts.length>1?`<b>${esc(parts[0])}</b> ${esc(parts.slice(1).join(' '))}`:esc(text);
}

const LOGO=`<div class="il-logo p"><span class="il-game">Game</span><strong>Toronto${leaf('il-logo-leaf')}</strong><span class="il-live">Live</span></div>`;
const STAMP=`<svg class="il-stamp p" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="#c9a79a" stroke-width="2"/><circle cx="50" cy="50" r="38" fill="none" stroke="#c9a79a" stroke-width="1" stroke-dasharray="2 3"/><path transform="translate(20 20) scale(2.5)" d="${LEAF}" fill="#e6b2a6"/></svg>`;
const SKYLINE=`<svg class="il-skyline p" viewBox="0 0 250 120" aria-hidden="true"><g fill="#d9c4b4"><rect x="0" y="86" width="14" height="34"/><rect x="18" y="70" width="14" height="50"/><rect x="36" y="92" width="12" height="28"/><path d="M92 120V50h4V30l-3-8 6-22 6 22-3 8v20h4v70z"/><rect x="62" y="84" width="20" height="36"/><rect x="118" y="78" width="16" height="42"/><rect x="138" y="66" width="22" height="54"/><rect x="164" y="82" width="14" height="38"/><rect x="182" y="58" width="22" height="62"/><rect x="208" y="76" width="16" height="44"/><rect x="228" y="90" width="22" height="30"/></g></svg>`;
const TICKS=side=>`<span class="il-ticks ${side} p" aria-hidden="true"><i></i><i></i><i></i></span>`;
const polaroid=(n,cls)=>`<div class="il-polaroid p ${cls}"><i class="il-tape"></i><img src="${A('photo-'+n+'.webp')}" alt=""></div>`;

function dots(total,index){return `<ol class="il-dots p" aria-hidden="true">${Array.from({length:total},(_,i)=>`<li${i===index?' class="on"':''}></li>`).join('')}</ol>`;}
function buttons(step,steps,scene){
  const back=step.previousButton?`<button type="button" class="il-back p" data-act="back">${BACK}<span>${esc(step.previousButton)}</span></button>`:'';
  return back+`<button type="button" class="il-next p" data-act="next"><span>${esc(step.nextButton)}</span>${CHEVRON}</button>`;
}
function texts(step,icon=''){
  return `<h2 class="il-title p">${titleHtml(step.title)}</h2>
    <p class="il-desc p">${esc(step.description)}</p>
    <p class="il-high p">${icon}<span>${highlightHtml(step.highlight)}</span></p>`;
}

const SCENES={
  // A: both of them (first picture).
  A:(step,steps)=>`${LOGO}${TICKS('left')}${TICKS('right')}${figure('duo')}
    <section class="il-card p" aria-live="polite"><span class="il-tab pink p">${step.number} / ${step.total}</span>${polaroid(1,'tilt-left')}${STAMP}${SKYLINE}${texts(step)}${dots(steps.length,step.index)}${buttons(step,steps)}</section>`,
  // B: him alone, over the card (second picture).
  B:(step,steps)=>`${LOGO}<section class="il-card wide p" aria-live="polite"><span class="il-tab p">${step.number} / ${step.total}</span>${polaroid(2,'tilt-right')}${STAMP}${SKYLINE}${texts(step,COMPASS)}</section>
    ${figure('man','front')}${TICKS('man')}
    <div class="il-bar p">${dots(steps.length,step.index)}${buttons(step,steps)}</div>`,
};

function choose(step,steps,selected){
  const pill=(id,label)=>`<button type="button" role="radio" class="il-name p ${id}" data-character="${id}" aria-checked="${selected===id}">${CHECK}<span>${label}</span></button>`;
  const body=(id,asset,label)=>`<button type="button" class="il-body p ${id}${selected===id?' on':''}" data-character="${id}" tabindex="-1" aria-label="${label}"><i class="il-ring"></i><img src="${A(asset)}" alt=""></button>`;
  return `${LOGO}${TICKS('talk')}
    <section class="il-bubble p" aria-live="polite"><span class="il-tab p">${step.number} / ${step.total}</span>${figure('portrait','talker')}<h2 class="il-title p">${titleHtml(step.title)}</h2><p class="il-desc p">${esc(step.description)}</p><p class="il-high p">${PAD}<span>${highlightHtml(step.highlight)}</span></p></section>
    <div class="il-stage" role="radiogroup" aria-label="Character">${body('man','man-full.webp','Male Character')}${body('woman','woman-full.webp','Female Character')}${pill('man','Male Character')}${pill('woman','Female Character')}</div>
    ${step.previousButton?`<button type="button" class="il-back p" data-act="back">${BACK}<span>${esc(step.previousButton)}</span></button>`:''}
    <button type="button" class="il-start p" data-act="start"><span>${esc(step.nextButton)}</span>${CHEVRON}</button>`;
}

// `steps` come from introSteps(); `select(id)` and `start()` talk to the character selection underneath.
export function createIntro({steps,selected,select,start,landscape,portrait}){
  const element=document.createElement('div');
  element.className='il';
  element.lang='en';
  element.style.setProperty('--il-landscape',`url("${assetUrl(landscape)}")`);
  element.style.setProperty('--il-portrait',`url("${assetUrl(portrait)}")`);
  element.innerHTML='<div class="il-art"></div><button type="button" class="il-skip" hidden>Skip intro</button><div class="il-fade" aria-hidden="true"></div>';
  const art=element.querySelector('.il-art'),skip=element.querySelector('.il-skip');
  let index=0,current=selected,closed=false;

  function show(next){
    index=Math.max(0,Math.min(steps.length-1,next));
    const step=steps[index];
    element.dataset.step=String(index);
    element.dataset.scene=step.last?'C':step.speakers.length===1&&step.speakers[0]==='man'?'B':'A';
    art.dataset.scene=element.dataset.scene;
    art.innerHTML=step.last?choose(step,steps,current):SCENES[element.dataset.scene](step,steps);
    art.classList.remove('enter');void art.offsetWidth;art.classList.add('enter');
    skip.hidden=step.last;
    art.querySelector('[data-act="next"],[data-act="start"]')?.focus({preventScroll:true});
  }
  function pick(id){
    if(closed||id===current)return;
    current=id;select(id);
    for(const node of art.querySelectorAll('[data-character]')){
      const on=node.dataset.character===id;
      node.classList.toggle('on',on&&node.classList.contains('il-body'));
      if(node.getAttribute('role')==='radio')node.setAttribute('aria-checked',String(on));
    }
  }
  element.addEventListener('click',event=>{
    const target=event.target.closest('button');
    if(!target||closed)return;
    if(target===skip)return show(steps.length-1);
    if(target.dataset.character)return pick(target.dataset.character);
    if(target.dataset.act==='next')show(index+1);
    else if(target.dataset.act==='back')show(index-1);
    else if(target.dataset.act==='start'){closed=true;element.classList.add('chosen');start();}
  });
  addEventListener('keydown',event=>{
    if(closed||event.ctrlKey||event.metaKey||event.altKey||!element.isConnected)return;
    const key=event.key.toLowerCase(),step=steps[index];
    if(step.last){
      if(key==='arrowleft'||key==='a')pick('man');
      else if(key==='arrowright'||key==='d')pick('woman');
      else if(key==='enter'&&!event.target.closest?.('button')){event.preventDefault();closed=true;element.classList.add('chosen');start();}
    }else if(key==='arrowright'||(key==='enter'&&!event.target.closest?.('button'))){event.preventDefault();show(index+1);}
    else if(key==='arrowleft'&&index>0){event.preventDefault();show(index-1);}
  });
  show(0);
  return {element};
}
