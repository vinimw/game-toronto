// Specs 0125/0240: the album separates home from Toronto and numbers each collection; locked cards keep their contents private.
// albumMarkup() is a pure function of the save and the view; mountAlbum() keeps the view (tab, page, selection) and the events.
import {COLLECTIONS,collectionSlots} from './memory-collections.js';
import {assetUrl} from './asset-url.js';
import {ALBUM_SLOTS,KINDS,RARITIES,kindOf,localizeMemory,rarityOf} from './memories.js';
import {DEFAULT_LANGUAGE} from './memory-texts.js';
import {langOf,pictureOf,regionName,showPictures,text} from './memory-ui.js';
import {achievementsMarkup} from './progression.js';

export const PAGE_SIZE=15;

// The blocks in order: a memory, or undefined where there is none yet. A memory without a `number` (test fixtures) takes the first free block.
export function albumSlots(memories,total=ALBUM_SLOTS){
  const slots=[];
  for(const memory of memories)if(memory.number)slots[memory.number-1]=memory;
  for(const memory of memories)if(!memory.number){let free=0;while(slots[free])free++;slots[free]=memory;}
  return Array.from({length:Math.max(total,slots.length)},(_,i)=>slots[i]);
}
export function albumProgress(memories,state,total){
  const slots=albumSlots(memories,total);
  return {unlocked:slots.filter(memory=>memory&&state.unlockedMemories.includes(memory.id)).length,total:slots.length};
}

const svg=(body,view='0 0 24 24')=>`<svg viewBox="${view}" aria-hidden="true">${body}</svg>`;
const ICONS={
  photo:svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9" r="1.6"/><path d="m4 18 5.5-5.5 3.5 3.5 3-3 4.5 4.5"/>'),
  trophy:svg('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.2 5 4 5M17 6h3.5c0 3-1.2 5-4 5M12 14v4M8 20h8"/>'),
  pin:svg('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  calendar:svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01"/>'),
  check:svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  dot:svg('<circle cx="12" cy="12" r="7"/>'),
  gem:svg('<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/>'),
  back:svg('<path d="m14.5 6-6 6 6 6"/>'),
  next:svg('<path d="m9.5 6 6 6-6 6"/>'),
};
const LOGO=svg(`<g transform="rotate(-9 48 42)"><rect x="12" y="10" width="72" height="62" rx="9" fill="#fffaf2" stroke="#2c4a3d" stroke-width="5"/>
  <rect x="19" y="17" width="58" height="48" rx="4" fill="#a9a4dd"/><circle cx="34" cy="30" r="6" fill="#fff3e4"/><path d="M19 60 38 42l11 10 13-17 15 17v9a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4z" fill="#fff6ea"/></g>
  <path d="m88 3 3 7 6-2-2 6 5 3-6 3 1 6-6-2-4 5-1-6-7-1 5-4-3-6 6 1z" fill="#dd5a45"/><path d="m8 60 3 6 5-2-1 5 5 3-6 2 1 6-6-3-4 5-1-6-6-1 5-4-3-5 6 1z" fill="#dd5a45"/>`,'-3 0 106 86');
// The same drawing on every locked block, so nothing hints at the memory behind it.
const LOCKED=`${svg('<path d="M0 60V47h9v-9h9v7h8V32h10v13h7v-6h9v8h11V30h9v14h8V22l1.5-15L83 22v20h9v-7h10v11h9v-6h9v20z"/>','0 0 120 60')}<b aria-hidden="true">?</b>${svg('<path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M12 14v3" stroke="#81788a" stroke-width="2.2" stroke-linecap="round"/>')}`;

// A memory without its own cover shows its picture; without either, the soft landscape drawn in CSS.
const coverMarkup=memory=>{
  const picture=pictureOf({image:memory.cover??memory.image});
  return `<span class="album-cover">${picture?`<img data-album-cover ${picture} alt="">`:''}</span>`;
};
const formatDate=at=>new Date(at).toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'});

function tileMarkup(memory,number,unlocked,selected,language,admin=false,collection=null){
  const sequence=collection?`<span class="album-sequence" aria-label="${COLLECTIONS[collection]} memory ${number}">${number}</span>`:'';
  // A locked block gives away only its kind, through its colour; an empty block has none.
  // Spec 0224: in admin mode a locked block that holds a memory can be opened with a tap (the player is asked first).
  if(!unlocked&&admin&&memory)return `<li>${sequence}<button type="button" class="album-tile album-tile-locked album-tile-admin" data-kind="${kindOf(memory)}" data-admin-unlock="${text(memory.id)}" aria-label="Locked memory. Admin: unlock it">${LOCKED}</button></li>`;
  if(!unlocked)return `<li class="album-tile album-tile-locked"${memory?` data-kind="${kindOf(memory)}"`:''}>${LOCKED}${sequence}<span class="album-hidden-label">Locked memory</span></li>`;
  const {title}=localizeMemory(memory,language),rarity=rarityOf(memory);
  return `<li>${sequence}<button type="button" class="album-tile" data-kind="${kindOf(memory)}" data-select-memory="${text(memory.id)}" aria-pressed="${selected}" aria-label="${text(title)}, ${RARITIES[rarity]}">
    ${coverMarkup(memory)}<span class="album-gem" data-rarity="${rarity}">${ICONS.gem}</span></button></li>`;
}

function panelMarkup(definition,number,state,language,admin=false,collection=null){
  if(!definition)return `<section class="album-panel album-panel-empty" aria-label="Selected memory">
    <h3>No memories yet</h3><p>Look for the golden glow as you explore. Each memory you find appears here.</p></section>`;
  const memory=localizeMemory(definition,language),rarity=rarityOf(memory),at=state.memoryDates?.[memory.id];
  return `<section class="album-panel" data-kind="${kindOf(memory)}" aria-label="Selected memory">
    <div class="album-panel-picture">${coverMarkup(memory)}<em>${ICONS.check}Unlocked</em></div>
    <div class="album-panel-words">
      <p class="album-rarity"><span class="album-gem" data-rarity="${rarity}">${ICONS.gem}</span>${RARITIES[rarity]}</p>
      <h3${langOf(memory)}>${text(memory.title)}</h3>
      <p class="album-description"${langOf(memory)}>${text(memory.description??memory.paragraphs?.[0])}</p>
      ${collection?`<p class="album-fact">${COLLECTIONS[collection]} · Memory ${number}</p>`:''}
      <p class="album-fact album-kind">${ICONS.dot}${KINDS[kindOf(memory)]} memory</p>
      <p class="album-fact">${ICONS.pin}${regionName(memory)}</p>
      <p class="album-fact">${ICONS.calendar}${at?'Discovered on '+formatDate(at):'Discovery date not recorded'}</p>
      <button type="button" class="album-open" data-open-memory="${text(memory.id)}">Open memory</button>
      ${admin?`<button type="button" class="album-open album-admin-lock" data-admin-lock="${text(memory.id)}">Lock again (admin)</button>`:''}
    </div>
  </section>`;
}

function pagerMarkup(page,pages){
  if(pages<2)return '';
  const go=(to,body,name)=>`<button type="button" data-album-page="${to}" aria-label="${name}"${to<0||to>=pages?' disabled':''}>${body}</button>`;
  return `<nav class="album-pager" aria-label="Album pages">${go(page-1,ICONS.back,'Previous page')}${Array.from({length:pages},(_,i)=>
    `<button type="button" data-album-page="${i}" aria-label="Page ${i+1}"${i===page?' aria-current="page"':''}>${i+1}</button>`).join('')}${go(page+1,ICONS.next,'Next page')}</nav>`;
}

export function albumMarkup(memories,state,{achievements=[],language=DEFAULT_LANGUAGE,tab='memories',page=0,selected=null,total=ALBUM_SLOTS,admin=false,collection=null}={}){
  const slots=collection?collectionSlots(memories,collection):albumSlots(memories,total),progress=albumProgress(memories,state,total),pages=Math.ceil(slots.length/PAGE_SIZE);
  const collectionTabs=collection?`<div class="album-collections" role="group" aria-label="Memory collection">${Object.entries(COLLECTIONS).filter(([id])=>collectionSlots(memories,id).length).map(([id,label])=>`<button type="button" data-album-collection="${id}" aria-pressed="${collection===id}">${label} <small>${collectionSlots(memories,id).length}</small></button>`).join('')}</div>`:'';
  const isOpen=memory=>Boolean(memory)&&state.unlockedMemories.includes(memory.id);
  const at=slots.findIndex(memory=>isOpen(memory)&&memory.id===selected),first=page*PAGE_SIZE;
  const tabButton=(id,icon,name)=>`<button type="button" role="tab" id="album-tab-${id}" data-album-tab="${id}" aria-controls="album-view" aria-selected="${tab===id}" tabindex="${tab===id?0:-1}">${icon}${name}</button>`;
  return `<div class="album">
    <header class="album-header"><img class="album-header-art" src="${text(assetUrl('/assets/memories/album/header.webp'))}" alt="">
      <span class="album-logo">${LOGO}</span><div><h2 id="modal-title">Memory Album</h2><p>Collect special moments from your journey in Toronto.</p></div></header>
    <div class="album-body">
      <div class="album-tabs" role="tablist" aria-label="Album">${tabButton('memories',ICONS.photo,`Memories (${progress.unlocked} / ${progress.total})`)}${tabButton('achievements',ICONS.trophy,'Achievements')}</div>
      <div id="album-view" role="tabpanel" aria-labelledby="album-tab-${tab}">${tab==='achievements'?achievementsMarkup(achievements,state):`${collectionTabs}<div class="album-spread">
        <div><ol class="album-grid" start="${first+1}">${slots.slice(first,first+PAGE_SIZE).map((memory,i)=>
          tileMarkup(memory,first+i+1,isOpen(memory),first+i===at,language,admin,collection)).join('')}</ol>${pagerMarkup(page,pages)}</div>
        ${panelMarkup(slots[at],at+1,state,language,admin,collection)}</div>`}</div>
    </div>
  </div>`;
}

export function mountAlbum(root,{memories,achievements,state,language,selected,onOpen,total,admin=()=>false,onUnlock=null,onLock=null,collection=null}){
  const ids=(collection?collectionSlots(memories,collection):albumSlots(memories,total)).map(memory=>memory?.id);
  // It opens on the memory asked for, or on the latest one unlocked.
  const view={tab:'memories',collection,selected:selected??state.unlockedMemories.findLast(id=>ids.includes(id))??null};
  view.page=Math.max(0,Math.floor(ids.indexOf(view.selected)/PAGE_SIZE));
  const render=focus=>{
    const scroll=root.querySelector('.album-body')?.scrollTop??0;
    root.innerHTML=albumMarkup(memories,state,{achievements,language,total,admin:Boolean(onUnlock&&admin()),...view});
    showPictures(root);
    root.querySelector('.album-body').scrollTop=scroll;
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  };
  const showTab=tab=>{view.tab=tab;render(`[data-album-tab="${tab}"]`);};
  root.onclick=event=>{
    const button=event.target.closest('.album button');if(!button)return;
    const {selectMemory,openMemory,albumTab,albumPage,albumCollection,adminUnlock,adminLock}=button.dataset;
    if(adminUnlock){
      const memory=memories.find(m=>m.id===adminUnlock);
      if(memory)Promise.resolve(onUnlock(memory)).then(done=>{if(done){view.selected=memory.id;render(`[data-select-memory="${CSS.escape(memory.id)}"]`);}});
    }else if(adminLock){
      const memory=memories.find(m=>m.id===adminLock);
      if(memory&&onLock)Promise.resolve(onLock(memory)).then(done=>{if(done){view.selected=null;render();}});
    }else if(albumCollection&&COLLECTIONS[albumCollection]){
      view.collection=albumCollection;view.page=0;
      const allowed=new Set(collectionSlots(memories,albumCollection).map(memory=>memory.id));
      view.selected=state.unlockedMemories.findLast(id=>allowed.has(id))??null;
      view.page=Math.max(0,Math.floor([...allowed].indexOf(view.selected)/PAGE_SIZE));
      render(`[data-album-collection="${albumCollection}"]`);root.querySelector('.album-body').scrollTop=0;
    }else if(albumTab)showTab(albumTab);
    else if(albumPage){view.page=Number(albumPage);render(`.album-pager [aria-current]`);}
    else if(selectMemory){
      view.selected=selectMemory;render(`[data-select-memory="${CSS.escape(selectMemory)}"]`);
      // On a phone the panel sits above the blocks and may be scrolled away.
      const body=root.querySelector('.album-body'),gap=root.querySelector('.album-panel').getBoundingClientRect().top-body.getBoundingClientRect().top;
      if(gap<0)body.scrollTop+=gap-12;
    }else if(openMemory)onOpen(memories.find(memory=>memory.id===openMemory));
  };
  root.onkeydown=event=>{
    if(event.target.role!=='tab'||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();showTab(view.tab==='memories'?'achievements':'memories');
  };
  render();
}
