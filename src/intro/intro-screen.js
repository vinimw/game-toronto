// Spec 0167: the illustrated intro. The screens follow the owner's pictures (assets/intro/01): the drawn characters are
// cut out of them and animated in loops, the panels, highlights and buttons are rebuilt in HTML with the texts of
// the part files. It runs on top of the character selection (whose 3D scene stays loaded for the hand-off) and ends on
// its last step, where the player picks the character.
import './intro.css';
import {assetUrl} from '../asset-url.js';
import {createIntroImagePreloader} from './intro-preload.js';

const A=name=>assetUrl('assets/intro/'+name);
const esc=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const leaf=cls=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${LEAF}"/></svg>`;
const CHEVRON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const BACK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const COMPASS='<svg class="il-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="26" r="17" fill="#f6dfa2" stroke="#b07a2a" stroke-width="3"/><circle cx="24" cy="26" r="12" fill="#fff6dc" stroke="#d9a84a" stroke-width="1.5"/><path d="M24 14l5 12-5 3-5-3z" fill="#d6372f"/><path d="M24 38l-5-12 5-3 5 3z" fill="#4a5a68"/><circle cx="24" cy="26" r="2" fill="#b07a2a"/><rect x="21" y="5" width="6" height="6" rx="2" fill="#b07a2a"/></svg>';
const PAD='<svg class="il-icon" viewBox="0 0 48 32" aria-hidden="true"><path d="M12 3h24c6 0 9 6 10 14s-2 13-6 13c-3 0-4-3-7-6H15c-3 3-4 6-7 6-4 0-7-5-6-13S6 3 12 3z" fill="#2c2a30"/><path d="M13 11v8M9 15h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="33" cy="12" r="2.4" fill="#fff"/><circle cx="38" cy="17" r="2.4" fill="#fff"/></svg>';

// Each eye has a closed-eye patch cut for it (tools in the spec): [x, y, w, h] inside the cutout, in picture pixels. The
// patch is the face's own skin, smoothed, with a curved lash line, and fades in over the open eye for a blink.
// `top` is where the cutout's flat bottom edge sits (the balloon's bottom edge for the woman).
const FIGURES={
  duo:{src:'duo.webp',x:480,y:95,w:760,h:415,eyes:[[198,146,84,64],[283,107,71,75],[403,120,65,62],[471,105,58,58]]},
  man:{src:'man-bust.webp',x:235,y:120,w:485,h:663,eyes:[[183,157,77,72],[269,132,71,72]]},
  portrait:{src:'woman-portrait.webp',x:280,y:90,w:280,h:224,top:107,eyes:[[67,82,71,55],[129,61,55,56]]},
};
const pct=(v,total)=>(v/total*100).toFixed(3)+'%';

function figure(name,extra=''){
  const f=FIGURES[name];
  const lids=f.eyes.map(([x,y,w,h],i)=>`<img class="il-lid" src="${A('lids/lid-'+name+'-'+i+'.webp')}" alt="" style="left:${pct(x,f.w)};top:${pct(y,f.h)};width:${pct(w,f.w)};height:${pct(h,f.h)};animation-delay:${(i%2)*.04}s">`).join('');
  return `<div class="il-fig p ${extra}" style="--x:${f.x};--y:${f.top??f.y};--w:${f.w};--h:${f.h}"><img class="il-base" src="${A(f.src)}" alt="">${lids}</div>`;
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
    ${figure('man','front')}
    <div class="il-bar p">${dots(steps.length,step.index)}${buttons(step,steps)}</div>`,
};

// The last step: the drawn woman speaks from her balloon; the characters and their controls are the selection screen
// underneath, which this layer lets through.
function choose(step){
  return `${LOGO}${TICKS('talk')}
    <section class="il-bubble" aria-live="polite"><span class="il-tab p">${step.number} / ${step.total}</span>${figure('portrait','talker')}<h2 class="il-title p">${titleHtml(step.title)}</h2><p class="il-desc p">${esc(step.description)}</p><p class="il-high p">${PAD}<span>${highlightHtml(step.highlight)}</span></p></section>
    ${step.previousButton?`<button type="button" class="il-back p" data-act="back">${BACK}<span>${esc(step.previousButton)}</span></button>`:''}`;
}

// `steps` come from introSteps(); `select(id)` and `start()` talk to the character selection underneath.
export function createIntro({steps,landscape,portrait,reveal,startAt=0,sounds}){
  const images=createIntroImagePreloader(),listeners=new AbortController();
  let disposed=false,appearance=0;
  const element=document.createElement('div');
  element.className='il';
  element.lang='en';
  element.style.setProperty('--il-landscape',`url("${assetUrl(landscape)}")`);
  element.style.setProperty('--il-portrait',`url("${assetUrl(portrait)}")`);
  element.innerHTML='<div class="il-bgimg" aria-hidden="true"></div><div class="il-art"></div><button type="button" class="il-skip" hidden>Skip intro</button>';
  const art=element.querySelector('.il-art'),skip=element.querySelector('.il-skip');
  let index=0;
  const sceneFor=step=>step.last?'C':step.speakers.length===1&&step.speakers[0]==='man'?'B':'A';
  const markupFor=step=>step.last?choose(step):SCENES[sceneFor(step)](step,steps);
  function prepareNext(){
    if(index+1>=steps.length)return;
    const preview=document.createElement('template');preview.innerHTML=steps.slice(index+1).map(markupFor).join('');
    void images.preload([...preview.content.querySelectorAll('img[src]')].map(image=>image.src));
  }

  function show(next){
    index=Math.max(0,Math.min(steps.length-1,next));
    const step=steps[index];
    element.dataset.step=String(index);
    element.dataset.scene=sceneFor(step);
    art.dataset.scene=element.dataset.scene;
    art.innerHTML=markupFor(step);
    prepareNext();
    const page=++appearance;
    requestAnimationFrame(()=>{if(!disposed&&element.isConnected&&page===appearance)sounds?.appear();});
    element.classList.toggle('reveal',step.last);
    reveal(step);
    art.classList.remove('enter');void art.offsetWidth;art.classList.add('enter');
    skip.hidden=step.last;
    art.querySelector('[data-act="next"]')?.focus({preventScroll:true});
  }
  element.addEventListener('click',event=>{
    const target=event.target.closest('button');
    if(!target)return;
    if(target===skip)return show(steps.length-1);
    if(target.dataset.act==='next')show(index+1);
    else if(target.dataset.act==='back')show(index-1);
  });
  // The last step is the selection screen's: its own keys work there.
  addEventListener('keydown',event=>{
    if(!element.isConnected||event.ctrlKey||event.metaKey||event.altKey||steps[index].last)return;
    const key=event.key.toLowerCase();
    if(key==='arrowright'||(key==='enter'&&!event.target.closest?.('button'))){event.preventDefault();show(index+1);}
    else if(key==='arrowleft'&&index>0){event.preventDefault();show(index-1);}
  },{signal:listeners.signal});
  // Parallax: the layers drift slowly and endlessly, each at its own depth (--px/--py, -1..1, drive the CSS).
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const frame=now=>{
      if(!element.isConnected)return;
      element.style.setProperty('--px',(Math.sin(now/3800)*.85).toFixed(3));
      element.style.setProperty('--py',(Math.sin(now/5100+1.3)*.6).toFixed(3));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  // Pixel under the balloon, for placing the 3D characters below it.
  const bubbleBottom=()=>{
    const bubble=art.querySelector('.il-bubble'),box=art.getBoundingClientRect();
    if(!bubble)return 0;
    return getComputedStyle(bubble).position==='relative'?bubble.getBoundingClientRect().bottom:box.top+box.height*(336/941);
  };
  show(startAt);
  return {element,bubbleBottom,get last(){return steps[index].last;},dispose(){disposed=true;listeners.abort();images.dispose();sounds?.dispose();}};
}
