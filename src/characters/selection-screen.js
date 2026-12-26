// Spec 0065: loads both characters, shows the selection screen and resolves once the player
// confirms. Nothing of the game (controls, world, save) exists while this runs.
import '../selection.css';
import {createCharacter} from '../character.js';
import {assets} from '../asset-fetch.js';
import {LoadingProgress,formatBytes} from '../loading-progress.js';
import {paintLoadingScene} from '../loading-scene.js';
import {createRenderer} from '../renderer.js';
import {disposeScene,collectResources} from '../scene-resources.js';
import {Group,Scene,PCFShadowMap} from 'three';
import {characters,characterAssets} from './registry.js';
import {characterLoader} from './loaders.js';
import {loadCharacterChoice,saveCharacterChoice} from './selection-store.js';
import {pageJourney} from '../journey/journey.js';
import {selectionText as text} from './selection-config.js';
import {createSelectionScene} from './selection-scene.js';

const $=id=>document.getElementById(id);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function loadingScreen(){
  const progress=new LoadingProgress();
  $('transition-label').textContent=text.loading;
  const paint=()=>{
    const snapshot=progress.snapshot();
    $('transition-fill').style.transform='scaleX('+snapshot.fraction.toFixed(4)+')';
    paintLoadingScene(snapshot.fraction);
    $('transition-bar').setAttribute('aria-valuenow',String(snapshot.percent));
    $('transition-percent').textContent=snapshot.percent+'%';
    $('transition-stage').textContent=snapshot.label;
    $('transition-bytes').textContent=snapshot.bytesTotal>0?formatBytes(snapshot.bytesDone)+' of '+formatBytes(snapshot.bytesTotal):'';
  };
  progress.subscribe(()=>requestAnimationFrame(paint));
  paint();
  return progress;
}

// Resolves to the loaded characters, or null when the player gives up after a failure.
async function loadCharacters(greeting){
  const progress=loadingScreen();
  for(const path of new Set(characters.flatMap(characterAssets)))progress.addTotal('download',assets.expectedBytes(path));
  progress.begin('download',{detail:'Characters'});
  const loaded=characters.map(character=>{
    const loader=characterLoader(character.id);
    const onBytes=(bytes,cached)=>progress.advance('download',bytes,{network:!cached&&bytes>0});
    return {character,avatar:createCharacter(new Group(),{greeting,prepare:loader.prepare,load:()=>loader.load({onBytes})})};
  });
  for(;;){
    const ok=await Promise.all(loaded.map(entry=>entry.avatar.ready));
    // Spec 0110: the man stands on the selection screen without his backpack; he only wears it carrying a delivery.
    if(ok.every(Boolean)){loaded.forEach(({character,avatar})=>{if(character.id==='man')avatar.setBackpackWorn(false);});return loaded;}
    $('transition-stage').textContent=text.failed;
    const retry=$('transition-retry'),skip=$('transition-alt');
    retry.hidden=skip.hidden=false;retry.textContent=text.retry;skip.textContent=text.skip;
    retry.focus();
    const again=await new Promise(resolve=>{retry.onclick=()=>resolve(true);skip.onclick=()=>resolve(false);});
    retry.hidden=skip.hidden=true;retry.onclick=skip.onclick=null;
    if(!again)return null;
    loaded.forEach((entry,index)=>{if(!ok[index])entry.avatar.retryApproved();});
  }
}

// Interface icons, drawn here.
const icon=(path,extra='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}><path d="${path}"/></svg>`;
const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const CHEVRON='M9 5l7 7-7 7';
const CHECK='M5 12.5l4.5 4.5L19 7.5';
const HAND='M9 11V5a1.6 1.6 0 013.2 0v5.5l5 1.2a2 2 0 011.5 2.2l-.8 5.1a3 3 0 01-3 2.5h-3.4a3 3 0 01-2.3-1.1L5.5 15.8a1.6 1.6 0 012.4-2.1L9 14.6';
const PLAY='M7 4.5l12 7.5-12 7.5z';

// Spec 0162: the intro card (steps before the last) and the pieces the last step adds to the selection screen.
const BACK='M15 5l-7 7 7 7';
function introMarkup(steps){
  return `
    <section class="intro-card" aria-live="polite" hidden>
      <span class="intro-counter"></span>
      <h2 class="intro-title"></h2>
      <p class="intro-description"></p>
      <p class="intro-highlight"></p>
      <button type="button" class="intro-skip">${text.skipIntro}</button>
      <div class="intro-bar">
        <button type="button" class="intro-back">${icon(BACK)}<span></span></button>
        <ol class="intro-dots" aria-hidden="true">${steps.map(()=>'<li></li>').join('')}</ol>
        <button type="button" class="intro-next"><span></span>${icon(CHEVRON)}</button>
      </div>
    </section>`;
}

function markup(touch,steps){
  const element=document.createElement('section');
  element.className='selection';
  element.lang='en';
  element.setAttribute('aria-labelledby','selection-title');
  element.innerHTML=`
    <header class="selection-header">
      <div class="selection-brand"><span>${text.overline}</span><strong>${text.brand}${icon(LEAF)}</strong></div>
      <h1 id="selection-title">${text.title}</h1>
      <p>${text.subtitle}</p>
      <div class="selection-highlight" hidden></div>
    </header>
    <div class="selection-names" role="radiogroup" aria-labelledby="selection-title">${characters.map(character=>`
      <button type="button" role="radio" class="selection-name" data-character="${character.id}" aria-label="${character.name}">
        ${icon(CHECK)}<span class="full">${character.name}</span><span class="short">${character.shortName}</span>
      </button>`).join('')}
    </div>
    ${steps?introMarkup(steps):''}
    <footer class="selection-footer">
      ${steps?`<button type="button" class="selection-back" hidden>${icon(BACK)}<span></span></button>`:''}
      ${touch?`<span class="selection-hint">${icon(HAND)}${text.touch}</span>`
        :`<span class="selection-hint"><kbd>A</kbd><kbd>D</kbd>${text.select}</span>`}
      <button type="button" class="selection-start"><span>${text.start}</span>${icon(CHEVRON)}</button>
      ${touch?`<span class="selection-hint">${icon(PLAY)}${text.confirm}</span>`
        :`<span class="selection-hint"><kbd>Enter</kbd>${text.confirm}</span>`}
    </footer>
    <div class="selection-fade" aria-hidden="true"></div>`;
  return element;
}

export async function chooseCharacter({flags,greeting,intro=null}){
  const mobile=matchMedia('(pointer: coarse)').matches;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const {storage}=pageJourney();
  const loaded=await loadCharacters(greeting);
  if(!loaded)return null;

  const stage=await createSelectionScene({mobile,calm});
  const renderer=createRenderer(flags);
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:1.75));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;
  loaded.forEach(({character,avatar},index)=>stage.add(character.id,index===0?-1:1,avatar,character.selection));

  const app=$('app');
  const steps=intro?.length?intro:null;
  const element=markup(mobile,steps);
  element.prepend(renderer.domElement);
  document.body.append(element);
  app.inert=true;
  document.title='Game Toronto · '+text.title;
  const names=new Map([...element.querySelectorAll('[data-character]')].map(button=>[button.dataset.character,button]));
  const start=element.querySelector('.selection-start');
  const listeners=new AbortController(),{signal}=listeners;
  let selected=null,confirmed=false,done,stepIndex=0;
  const result=new Promise(resolve=>done=resolve);

  function select(id){
    if(confirmed||id===selected||!names.has(id))return;
    selected=id;
    stage.select(id);
    for(const [key,button] of names){
      button.setAttribute('aria-checked',String(key===id));
      button.tabIndex=key===id?0:-1;
    }
  }
  function layout(){
    const width=innerWidth,height=innerHeight;
    renderer.setSize(width,height);
    const top=element.querySelector('.selection-header').getBoundingClientRect().bottom+4;
    if(steps&&!steps[stepIndex].last){
      // Intro: the feet stand just above the card.
      const card=element.querySelector('.intro-card').getBoundingClientRect().top;
      stage.resize({width,height,top,bottom:height-card+10});
    }else{
      const footer=element.querySelector('.selection-footer').getBoundingClientRect().top;
      const name=names.values().next().value.offsetHeight;
      // Feet, then the ring, then the name, then the footer.
      stage.resize({width,height,top,bottom:height-footer+name*1.9});
    }
    stage.update(0);
    placeNames();
  }
  function placeNames(){
    for(const [id,button] of names){
      const [x,y]=stage.feet(id,innerWidth,innerHeight);
      // Whole pixels, so the names (touch targets) rest once the camera settles.
      const place=`translate(${Math.round(x)}px,${Math.round(y+button.offsetHeight*.55)}px) translateX(-50%)`;
      if(button.dataset.place!==place)button.style.transform=button.dataset.place=place;
    }
  }

  // Spec 0162: one step of the intro. The last one is the character choice with its text on top.
  function showStep(index){
    stepIndex=Math.max(0,Math.min(steps.length-1,index));
    const step=steps[stepIndex],card=element.querySelector('.intro-card');
    const choosing=step.last;
    element.dataset.mode=choosing?'choose':'intro';
    if(choosing){
      card.hidden=true;
      element.querySelector('.selection-header h1').textContent=step.title;
      element.querySelector('.selection-header > p').textContent=step.description;
      const highlight=element.querySelector('.selection-highlight');
      highlight.textContent=step.highlight??'';highlight.hidden=!step.highlight;
      start.querySelector('span').textContent=step.nextButton;
      const back=element.querySelector('.selection-back');
      back.hidden=!step.previousButton;back.querySelector('span').textContent=step.previousButton??'';
      stage.select(selected);
    }else{
      card.hidden=false;
      card.dataset.speaker=step.character;
      card.querySelector('.intro-counter').textContent=step.number+' / '+step.total;
      card.querySelector('.intro-title').textContent=step.title;
      card.querySelector('.intro-description').textContent=step.description;
      const highlight=card.querySelector('.intro-highlight');
      highlight.textContent=step.highlight??'';highlight.hidden=!step.highlight;
      const back=card.querySelector('.intro-back');
      back.hidden=!step.previousButton;back.querySelector('span').textContent=step.previousButton??'';
      card.querySelector('.intro-next span').textContent=step.nextButton;
      card.querySelectorAll('.intro-dots li').forEach((dot,i)=>dot.classList.toggle('on',i===stepIndex));
      // Replays the entrance of the card.
      card.classList.remove('enter');void card.offsetWidth;card.classList.add('enter');
      stage.present(step.speakers);
    }
    layout();
  }

  async function confirm(){
    if(confirmed)return;
    confirmed=true;
    saveCharacterChoice(storage,selected);
    start.disabled=true;start.querySelector('span').textContent=text.starting;
    for(const button of names.values())button.disabled=true;
    element.classList.add('confirmed');
    const chosen=loaded.find(entry=>entry.character.id===selected);
    // The gesture started on selection; a new one only if the character is free.
    await wait((chosen.avatar.playConfirm()?chosen.character.selection.confirmSeconds:.7)*1000);
    const fade=element.querySelector('.selection-fade');
    fade.classList.add('in');
    await wait(calm?0:650);

    renderer.setAnimationLoop(null);
    listeners.abort();
    stage.dispose();
    // The one who stays behind is freed: GPU resources and the cached file.
    const keep=collectResources(chosen.avatar.root);
    for(const entry of loaded){
      if(entry===chosen)continue;
      const bin=new Scene();bin.add(entry.avatar.root);
      disposeScene(bin,keep);
      characterLoader(entry.character.id).release();
    }
    chosen.avatar.root.removeFromParent();
    chosen.avatar.root.position.set(0,0,0);
    chosen.avatar.root.rotation.set(0,0,0);
    chosen.avatar.resetMotion();
    renderer.domElement.remove();
    // Behind the black layer is the game's own loading screen.
    $('transition-label').textContent='Loading Toronto…';
    $('transition-stage').textContent='Preparing';
    $('transition-bytes').textContent='';
    for(const child of [...element.children])if(child!==fade)child.remove();
    element.classList.add('leaving');
    app.inert=false;
    setTimeout(()=>element.remove(),calm?0:500);
    done({id:selected,avatar:chosen.avatar,renderer});
  }

  for(const [id,button] of names)button.addEventListener('click',()=>select(id),{signal});
  start.addEventListener('click',confirm,{signal});
  if(steps){
    const next=()=>showStep(stepIndex+1),back=()=>showStep(stepIndex-1);
    element.querySelector('.intro-next').addEventListener('click',next,{signal});
    element.querySelector('.intro-back').addEventListener('click',back,{signal});
    element.querySelector('.selection-back').addEventListener('click',back,{signal});
    element.querySelector('.intro-skip').addEventListener('click',()=>showStep(steps.length-1),{signal});
  }
  let press=null;
  renderer.domElement.addEventListener('pointerdown',event=>{press=[event.clientX,event.clientY,event.pointerId];},{signal});
  renderer.domElement.addEventListener('pointerup',event=>{
    if(!press||press[2]!==event.pointerId||Math.hypot(event.clientX-press[0],event.clientY-press[1])>12)return;
    press=null;
    const id=stage.pick(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    if(id)select(id);
  },{signal});
  renderer.domElement.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse')return;
    renderer.domElement.style.cursor=stage.pick(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)?'pointer':'default';
  },{signal});
  addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||confirmed)return;
    const key=event.key.toLowerCase();
    if(element.dataset.mode==='intro'){
      if(key==='enter'||key==='arrowright'){
        if(event.target.closest?.('button'))return; // a focused button handles its own Enter
        event.preventDefault();showStep(stepIndex+1);
      }else if(key==='arrowleft'&&stepIndex>0){event.preventDefault();showStep(stepIndex-1);}
      return;
    }
    const side=key==='arrowleft'||key==='a'?0:key==='arrowright'||key==='d'?characters.length-1:null;
    if(side!==null){
      event.preventDefault();
      select(characters[side].id);
      if(document.activeElement?.dataset.character)names.get(selected).focus();
    }else if(key==='enter'&&!event.repeat&&!event.target.dataset?.character){
      event.preventDefault();confirm();
    }
  },{signal});
  addEventListener('resize',layout,{signal});

  select(loadCharacterChoice(storage));
  if(steps)showStep(0);else layout();
  // Web fonts change the header's height after the first layout.
  document.fonts?.ready.then(()=>{if(!confirmed)layout();});
  let previous=performance.now();
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.05,Math.max(0,(now-previous)/1000));
    previous=now;
    stage.update(dt);
    placeNames();
    renderer.render(stage.scene,stage.camera);
  });
  return result;
}
