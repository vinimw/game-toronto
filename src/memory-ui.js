import {assetUrl} from './asset-url.js';
import {regionManifest} from './regions.js';
import {localizeMemory} from './memories.js';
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

// Spec 0123: paper, stamp and drawings are pictures; every word is text.
function postcardMarkup(memory){
  const src=imagePath(memory),last=memory.paragraphs.length-1;
  return `<div class="postcard"${langOf(memory)}>
      <div class="postcard-picture">${src?`<img src="${src}" alt="${text(memory.image.alt)}">`:''}</div>
      ${decor('sparkles-top')}${decor('sparkles-bottom')}${decor('stamp')}${decor('branch')}
      <div class="postcard-words">
        <p class="postcard-label">${decor('leaves-left')}<span>${text(memory.label)}</span>${decor('leaves-right')}</p>
        <h2 id="modal-title" class="postcard-title">${text(memory.title)}</h2>
        ${decor('divider')}
        <div class="postcard-message">${memory.paragraphs.map((p,i)=>`<p>${i===last?`<span class="postcard-closing">${text(p)}</span>${decor('heart')}`:text(p)}</p>`).join('')}</div>
        ${languageMarkup(memory)}
      </div>
    </div>`;
}

export function memoryMarkup(definition,firstOpening,{language=DEFAULT_LANGUAGE,nav=null}={}){
  const memory=localizeMemory(definition,language),open=`<article data-memory-id="${text(memory.id)}"`;
  if(memory.style==='postcard')return `${open} class="memory-postcard${firstOpening?' memory-reveal':''}">${postcardMarkup(memory)}${nav?navMarkup(nav):''}</article>`;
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
