import {assetUrl} from './asset-url.js';
import {MOTION_LAYERS,isLocked} from './memory-art.js';
import {memoryPicture} from './memory-vault.js';
import {regionManifest} from './regions.js';
import {RARITIES,localizeMemory,rarityOf} from './memories.js';
import {DEFAULT_LANGUAGE,LANGUAGES} from './memory-texts.js';

export const text=value=>String(value??'').replace(/[&<>"']/g,char=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[char]);
export const regionName=memory=>text(memory.place??regionManifest[memory.regionId]?.name??memory.regionId);

// Published images use paths under public/. Reject external and special URLs. Returns the attribute that shows the picture: `src`, or for a
// locked one its path, which showPictures() opens once the markup is on the page.
const pictureAttribute=path=>isLocked(path)?`data-memory-picture="${text(path)}"`:`src="${text(assetUrl(path))}"`;
export function pictureOf({image}){
  const path=image?.src;
  return typeof path==='string'&&/^\/(?!\/)[\p{L}\p{N}._/ -]+$/u.test(path)&&
    !path.split('/').some(part=>part==='..'||part==='.')?pictureAttribute(path):null;
}
const landscape=()=>'<div class="memory-art" aria-hidden="true"><div class="memory-sun">✦</div><div class="memory-hill"></div></div>';

export const langOf=memory=>memory.language?` lang="${text(memory.language)}"`:'';
const decor=name=>`<img class="postcard-${name}" src="${text(assetUrl('/assets/memories/'+name+'.webp'))}" alt="">`;

// One button per language the memory was written in. Memories in a single language show nothing.
function languageMarkup(memory){
  const codes=Object.keys(LANGUAGES).filter(code=>memory.texts?.[code]);
  return codes.length<2?'':`<div class="memory-languages" role="group" aria-label="Language of this memory">${codes.map(code=>
    `<button type="button" lang="${code}" data-memory-language="${code}" aria-pressed="${code===memory.language}">${LANGUAGES[code]}</button>`).join('')}</div>`;
}
// Opened memories, in album order: `previous` and `next` are ids, or null at the ends.
// The memory is seen alone; from it one can only go to the album. `preview`: the owner's buttons to see each rarity (?postcard-preview=1).
const navMarkup=preview=>`<nav class="memory-nav" aria-label="Memories"><button type="button" data-memory-album>Album</button>${preview?previewMarkup(preview):''}</nav>`;
const previewMarkup=rarity=>Object.entries(RARITIES).map(([id,name])=>
  `<button type="button" data-preview-rarity="${id}" aria-pressed="${id===rarity}">▶ ${name}</button>`).join('');

// How long the entrance of each rarity lasts, with its last word on the card. Matches the delays in memory.css.
export const ENTRANCE_MS={normal:3000,rare:4100,legendary:5400};
// What moves behind and around the card. Rare and legendary keep a quiet part of it after the entrance.
const MOTES={normal:10,rare:20,legendary:34};
function effectsMarkup(rarity){
  const motes=Array.from({length:MOTES[rarity]},(_,i)=>{
    const angle=i*2.39996,reach=26+(i*37%23); // golden angle: spread evenly, never the same line twice
    return `<i style="--x:${(Math.cos(angle)*reach*1.5).toFixed(1)}vmax;--y:${(Math.sin(angle)*reach).toFixed(1)}vmax;--d:${(i*53%40)/100}s;--s:${8+i*7%13}px"></i>`;
  }).join('');
  return `<div class="postcard-effects" aria-hidden="true">${rarity==='legendary'?'<b class="postcard-rays"></b><b class="legendary-seed"></b><b class="legendary-orbit"></b><b class="legendary-orbit legendary-orbit-cross"></b><b class="legendary-wave"></b><b class="legendary-wave legendary-wave-echo"></b>':''}<b class="postcard-halo"></b>${motes}</div>`;
}

// Spec 0128: layers laid over the picture that make it move (blinking eyelids, a swaying arm, candle light, flour, steam), bottom first. All are decoration.
const motionMarkup=({motion})=>(MOTION_LAYERS[motion]??[]).map(name=>
  `<img class="postcard-motion postcard-motion-${name}" ${pictureAttribute('/assets/memories/'+motion+'-'+name+'.webp')} alt="" aria-hidden="true">`).join('');

// Spec 0234: actual sky pixels drift behind the title; maple leaves fall inside the illustration only.
// Vector leaves keep the effect small and crisp on phones. No new private image copies are needed.
function sceneWeather(memory){
  if(memory.scene==='second-home'){
    const sparks=[[158,150],[1434,12],[188,1010],[994,946],[767,116]].map(([x,y],i)=>`<path class="second-home-spark" d="M${x} ${y-8}l2 6 8 2-8 2-2 8-2-8-8-2 8-2Z" style="--t:${4.5+i*.7}s;--d:-${i*1.3}s"/>`).join('');
    return `<svg class="second-home-gold" viewBox="0 0 1536 1024" aria-hidden="true"><rect class="second-home-trace" x="14" y="12" width="1508" height="999" rx="35"/>${sparks}</svg>`;
  }
  if(memory.scene==='street-grill'){
    const snow=Array.from({length:22},(_,i)=>`<circle class="street-grill-snow" cx="${660+i*97%850}" cy="${-15+i*31%120}" r="${1.4+i%4*.45}" style="--t:${6+i%5}s;--d:-${i*.87}s"/>`).join('');
    return `<svg class="street-grill-weather" viewBox="0 0 1536 1024" aria-hidden="true"><defs><clipPath id="street-grill-window"><path d="M651 0H1536V290H651Z"/></clipPath></defs><g clip-path="url(#street-grill-window)">${snow}</g></svg>`;
  }
  if(memory.scene==='kushi'){
    const bubbles=[257,274,289,265,295,876,894,909,884,915].map((x,i)=>
      `<circle class="kushi-beer-bubble" cx="${x}" cy="${934-(i%5)*6}" r="${1.7+(i%3)*.55}" style="--t:${2.8+(i%4)*.4}s;--d:-${(i*.67).toFixed(2)}s"/>`).join('');
    return `<svg class="kushi-bubbles" viewBox="0 0 1536 1024" aria-hidden="true"><defs><radialGradient id="kushi-lantern-gradient"><stop stop-color="#ffd483" stop-opacity=".8"/><stop offset=".4" stop-color="#ffac49" stop-opacity=".25"/><stop offset="1" stop-color="#ff8b32" stop-opacity="0"/></radialGradient></defs><ellipse class="kushi-lantern-halo" cx="68" cy="315" rx="200" ry="255" fill="url(#kushi-lantern-gradient)"/>${Array.from({length:7},(_,i)=>`<circle class="kushi-ember" cx="${25+i*23}" cy="${450+i%3*24}" r="${1.4+i%3*.5}" style="--d:-${i*1.3}s;--sway:${i%2?12:-10}px"/>`).join('')}${bubbles}</svg>`;
  }
  if(memory.scene!=='square')return '';
  const positions=[6,16,23,61,70,80,88,95,12,74,92,20];
  const leaves=positions.map((left,i)=>`<span class="square-maple-track" style="--left:${left}%;--fall:${10+i*7%9}s;--delay:-${(i*3.7+2).toFixed(1)}s;--drift:${i%2?'-':''}${3+i%4}cqw;--size:${1.2+(i%4)*.35}cqw;--turn:${5+i%4}s;--leaf:${['#d89836','#bc572c','#e9b94c','#a83e2b'][i%4]}">
    <svg class="square-maple" viewBox="0 0 64 76" aria-hidden="true"><path fill="currentColor" stroke="#743916" stroke-width="1" stroke-linejoin="round" d="M31 59 14 63 17 55 3 42 12 40 8 27 21 31 20 16 27 20 33 2 40 21 46 16 44 32 57 27 53 40 62 43 47 55 50 63 35 59 35 73 31 75Z"/><path d="M33 59V17m0 39L15 39m18 9 17-11m-17 2-8-11m9 1 6-6" fill="none" stroke="#ffe2a2" stroke-opacity=".55" stroke-width="1.1"/></svg>
  </span>`).join('');
  return `<div class="square-weather" aria-hidden="true"><div class="square-clouds"><img ${pictureAttribute(memory.image.src)} alt=""></div>${leaves}</div>`;
}

// Spec 0168: the sealed labels end in the memory's number ("HOME · MEMORY 01"); the number is dropped when shown, in every language.
export const unnumbered=label=>String(label??'').replace(/\s*\d+\s*$/u,'');
// In letters; a Korean one is as wide as two.
const titleWidth=title=>title.length+(title.match(/[\uac00-\ud7a3]/g)?.length??0);
// Spec 0123: paper, stamp and drawings are pictures; every word is text. Spec 0142: with a `scene` the whole card is one picture, stamp and
// branch included, and `image` is its left side cut out, for narrow screens.
function postcardMarkup(memory,rarity){
  const picture=pictureOf(memory),last=memory.paragraphs.length-1;
  return `<div class="postcard"${memory.scene?` data-scene="${text(memory.scene)}"`:''}${memory.long?` data-long${memory.long==='extra'||titleWidth(memory.title)>30?'="extra"':''}`:''}${langOf(memory)}>${memory.scene?`
      <img class="postcard-scene" ${pictureAttribute(memory.image.src.replace('illustration','scene'))} alt="">`:''}
      <div class="postcard-picture"${memory.motion&&picture?` data-motion="${text(memory.motion)}"`:''}>${picture?`<img ${picture} alt="${text(memory.image.alt)}">`:''}${picture?motionMarkup(memory)+sceneWeather(memory):''}
        ${rarity==='normal'?'':`<p class="postcard-rarity" lang="en"><span>${RARITIES[rarity]}</span></p>`}</div>
      ${memory.scene?'':decor('sparkles-top')+decor('sparkles-bottom')+decor('stamp')+decor('branch')}
      <div class="postcard-words">
        <p class="postcard-label">${decor('leaves-left')}<span>${text(unnumbered(memory.label))}</span>${decor('leaves-right')}</p>
        <h2 id="modal-title" class="postcard-title">${text(memory.title)}</h2>
        ${decor('divider')}
        <div class="postcard-message">${memory.paragraphs.map((p,i)=>`<p>${i===last?`<span class="postcard-closing">${text(p)}</span>${decor('heart')}`:text(p)}</p>`).join('')}</div>
        ${languageMarkup(memory)}
      </div>
      <span class="postcard-shine" aria-hidden="true"></span>
      <span class="postcard-back" aria-hidden="true">${decor('heart')}</span>
    </div>`;
}

export function memoryMarkup(definition,firstOpening,{language=DEFAULT_LANGUAGE,entrance=false,preview=false}={}){
  const memory=localizeMemory(definition,language),open=`<article data-memory-id="${text(memory.id)}"`;
  if(memory.style==='postcard'){
    const rarity=rarityOf(memory);
    return `${open} data-rarity="${rarity}" class="memory-postcard${entrance?' postcard-entering':''}">${effectsMarkup(rarity)}
      <div class="postcard-stage">${postcardMarkup(memory,rarity)}</div>${navMarkup(preview&&rarity)}</article>`;
  }
  const picture=pictureOf(memory);
  const art=picture?'<div class="memory-photo"><img '+picture+' alt="'+text(memory.image.alt)+'">'+landscape()+'</div>':landscape();
  return `${open}${firstOpening?' class="memory-reveal"':''}>
    <p class="eyebrow">${memory.demo?'Fictional demo memory':'Memory'}</p>
    <h2 id="modal-title" class="memory-title"${langOf(memory)}>${text(memory.title)}</h2>
    <p class="memory-sub">${regionName(memory)}</p>
    ${art}
    <p class="memory-copy memory-narrative"${langOf(memory)}>${text(memory.narrative)}</p>
    ${languageMarkup(memory)}${navMarkup()}
  </article>`;
}

// Call it after putting any of this markup on the page. A picture that cannot be shown is hidden.
export function showPictures(root){
  for(const image of root.querySelectorAll('.memory-photo img, .postcard img, [data-album-cover]')){
    const hide=()=>{image.hidden=true;};
    image.addEventListener('error',hide,{once:true});
    const locked=image.dataset.memoryPicture;
    if(locked)memoryPicture(locked).then(address=>{image.src=address;},error=>{console.warn('Memory picture not shown:',error);hide();});
    else if(image.complete&&!image.naturalWidth)hide();
  }
}
