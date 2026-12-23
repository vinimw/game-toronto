import {assetUrl} from './asset-url.js';
import {regionManifest} from './regions.js';
import {RARITIES,localizeMemory,rarityOf} from './memories.js';
import {DEFAULT_LANGUAGE,LANGUAGES} from './memory-texts.js';

const text=value=>String(value??'').replace(/[&<>"']/g,char=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[char]);
const regionName=memory=>text(memory.place??regionManifest[memory.regionId]?.name??memory.regionId);

// Published images use paths under public/. Reject external and special URLs.
function imagePath(memory){
  const path=memory.image?.src;
  return typeof path==='string'&&/^\/(?!\/)[\p{L}\p{N}._/ -]+$/u.test(path)&&
    !path.split('/').some(part=>part==='..'||part==='.')?text(assetUrl(path)):null;
}
const landscape=()=>'<div class="memory-art" aria-hidden="true"><div class="memory-sun">✦</div><div class="memory-hill"></div></div>';

const langOf=memory=>memory.language?` lang="${text(memory.language)}"`:'';
const decor=name=>`<img class="postcard-${name}" src="${text(assetUrl('/assets/memories/'+name+'.webp'))}" alt="">`;

// One button per language the memory was written in. Memories in a single language show nothing.
function languageMarkup(memory){
  const codes=Object.keys(LANGUAGES).filter(code=>memory.texts?.[code]);
  return codes.length<2?'':`<div class="memory-languages" role="group" aria-label="Language of this memory">${codes.map(code=>
    `<button type="button" lang="${code}" data-memory-language="${code}" aria-pressed="${code===memory.language}">${LANGUAGES[code]}</button>`).join('')}</div>`;
}
// Opened memories, in album order: `previous` and `next` are ids, or null at the ends.
const navMarkup=({previous,next})=>`<nav class="memory-nav" aria-label="Memories">
    <button type="button" data-memory-go="${text(previous)}"${previous?'':' disabled'}><span aria-hidden="true">‹</span> Previous</button>
    <button type="button" data-memory-album>Album</button>
    <button type="button" data-memory-go="${text(next)}"${next?'':' disabled'}>Next <span aria-hidden="true">›</span></button>
  </nav>`;

// How long the entrance of each rarity lasts, with its last word on the card. Matches the delays in memory.css.
export const ENTRANCE_MS={normal:3000,rare:4100,legendary:5400};
// What moves behind and around the card. Rare and legendary keep a quiet part of it after the entrance.
const MOTES={normal:10,rare:20,legendary:34};
function effectsMarkup(rarity){
  const motes=Array.from({length:MOTES[rarity]},(_,i)=>{
    const angle=i*2.39996,reach=26+(i*37%23); // golden angle: spread evenly, never the same line twice
    return `<i style="--x:${(Math.cos(angle)*reach*1.5).toFixed(1)}vmax;--y:${(Math.sin(angle)*reach).toFixed(1)}vmax;--d:${(i*53%40)/100}s;--s:${8+i*7%13}px"></i>`;
  }).join('');
  return `<div class="postcard-effects" aria-hidden="true">${rarity==='legendary'?'<b class="postcard-rays"></b>':''}<b class="postcard-halo"></b>${motes}</div>`;
}
const previewMarkup=rarity=>`<div class="memory-nav" role="group" aria-label="Preview rarity">${Object.entries(RARITIES).map(([id,name])=>
    `<button type="button" data-preview-rarity="${id}" aria-pressed="${id===rarity}">▶ ${name}</button>`).join('')}</div>`;

// Spec 0123: paper, stamp and drawings are pictures; every word is text.
function postcardMarkup(memory,rarity){
  const src=imagePath(memory),last=memory.paragraphs.length-1;
  return `<div class="postcard"${langOf(memory)}>
      <div class="postcard-picture">${src?`<img src="${src}" alt="${text(memory.image.alt)}">`:''}
        ${rarity==='normal'?'':`<p class="postcard-rarity" lang="en"><span>${RARITIES[rarity]}</span></p>`}</div>
      ${decor('sparkles-top')}${decor('sparkles-bottom')}${decor('stamp')}${decor('branch')}
      <div class="postcard-words">
        <p class="postcard-label">${decor('leaves-left')}<span>${text(memory.label)}</span>${decor('leaves-right')}</p>
        <h2 id="modal-title" class="postcard-title">${text(memory.title)}</h2>
        ${decor('divider')}
        <div class="postcard-message">${memory.paragraphs.map((p,i)=>`<p>${i===last?`<span class="postcard-closing">${text(p)}</span>${decor('heart')}`:text(p)}</p>`).join('')}</div>
        ${languageMarkup(memory)}
      </div>
      <span class="postcard-shine" aria-hidden="true"></span>
      <span class="postcard-back" aria-hidden="true">${decor('heart')}</span>
    </div>`;
}

export function memoryMarkup(definition,firstOpening,{language=DEFAULT_LANGUAGE,nav=null,entrance=false,preview=false}={}){
  const memory=localizeMemory(definition,language),open=`<article data-memory-id="${text(memory.id)}"`;
  if(memory.style==='postcard'){
    const rarity=rarityOf(memory);
    return `${open} data-rarity="${rarity}" class="memory-postcard${entrance?' postcard-entering':''}">${effectsMarkup(rarity)}
      <div class="postcard-stage">${postcardMarkup(memory,rarity)}${nav?navMarkup(nav):''}${preview?previewMarkup(rarity):''}</div></article>`;
  }
  const src=imagePath(memory);
  const art=src?'<div class="memory-photo"><img src="'+src+'" alt="'+text(memory.image.alt)+'">'+landscape()+'</div>':landscape();
  return `${open}${firstOpening?' class="memory-reveal"':''}>
    <p class="eyebrow">${memory.demo?'Fictional demo memory':'Memory'}</p>
    <h2 id="modal-title" class="memory-title"${langOf(memory)}>${text(memory.title)}</h2>
    <p class="memory-sub">${regionName(memory)}</p>
    ${art}
    <p class="memory-copy memory-narrative"${langOf(memory)}>${text(memory.narrative)}</p>
    ${languageMarkup(memory)}${nav?navMarkup(nav):''}
  </article>`;
}

export function albumMarkup(memories,state,language=DEFAULT_LANGUAGE){
  const rows=memories.map(definition=>{
    const memory=localizeMemory(definition,language);
    const unlocked=state.unlockedMemories.includes(memory.id);
    const discovered=state.discoveredMemories.includes(memory.id);
    const title=discovered?`<b${langOf(memory)}>${text(memory.title)}</b>`:'<b>A memory yet to be found</b>';
    const status=unlocked?'Unlocked':discovered?'Discovered · locked':'Locked';
    const src=unlocked?imagePath(memory):null;
    const thumbnail=src?`<img class="album-entry-image" src="${src}" alt="">`:'';
    const body=`<span class="album-entry-icon" aria-hidden="true">${thumbnail}${unlocked?'✦':'◇'}</span>
      <span>${title}<small>${regionName(memory)} · ${status}</small>
      ${unlocked&&memory.description?`<small>${text(memory.description)}</small>`:''}</span>`;
    return unlocked?`<button type="button" class="album-entry" data-open-memory="${text(memory.id)}">${body}<span aria-hidden="true">›</span></button>`:
      `<div class="album-entry album-locked" data-locked-memory="${text(memory.id)}">${body}</div>`;
  });
  return `<h2 id="modal-title" class="memory-title">Memory album</h2><ul class="memory-album">${rows.map(row=>'<li>'+row+'</li>').join('')}</ul>`;
}

export function showPhotoFallbacks(root){
  for(const image of root.querySelectorAll('.memory-photo img, .postcard img, .album-entry-image')){
    const hide=()=>{image.hidden=true;};
    image.addEventListener('error',hide,{once:true});
    if(image.complete&&!image.naturalWidth)hide();
  }
}
