// Spec 0065: entry point. Character selection first, then the game (main.js). Spec 0072: with a
// saved choice the game opens straight away; ?select=1 shows the screen again.
// No top-level await here (spec 0040).
import './styles.css';
import './loading-screen.css';
import {directEntry} from './characters/entry.js';
import {setHandoff} from './characters/handoff.js';
import {mountLoadingScene} from './loading-scene.js';
import {savedCharacterChoice} from './characters/selection-store.js';
import {pageJourney,usableStorage} from './journey/journey.js';
import {consumeNewGameRequest} from './journey/new-game.js';
import {openMemories} from './memory-vault.js';
import {mark,showPreviousTrace} from './crash-log.js';

// Spec 0126: whose journey this is, before choosing a character. A journey already in this browser opens straight away; the cloud
// gets a few seconds to say whether another device went further, and otherwise the browser's save is what opens.
const CLOUD_WAIT=3000;
let journey;
const saved=()=>savedCharacterChoice(journey.storage);
async function openJourney(flags){
  if(!journey.name||flags.get('journey')==='1'){
    const {askJourney}=await import('./journey/journey-screen.js');
    await askJourney(journey);
    const url=new URL(location.href);url.searchParams.delete('journey');history.replaceState(null,'',url);
  }else{
    let acceptPull=true;
    let timer;
    try{
      await Promise.race([
        journey.sync({pull:true,acceptPull:()=>acceptPull}).catch(error=>console.warn('Journey not checked online:',error)),
        new Promise(resolve=>{timer=setTimeout(()=>{acceptPull=false;resolve();},CLOUD_WAIT);}),
      ]);
    }finally{clearTimeout(timer);}
  }
}

mountLoadingScene();
mark('boot');
showPreviousTrace(); // spec 0149

// Spec 0135: only the published site asks for the code. Every address goes through here, direct links included.
const ACCESS=typeof __ACCESS__==='undefined'?null:__ACCESS__;

async function boot(){
  consumeNewGameRequest(usableStorage());
  journey=pageJourney();
  let memoryKey='';
  if(ACCESS){
    const {askAccessCode}=await import('./access-gate.js');
    ({memoryKey}=await askAccessCode(ACCESS));
  }
  await openMemories(memoryKey); // Spec 0145: before the game reads any memory.
  mark('boot:memories-open');
  const flags=new URLSearchParams(location.search);
  let direct=directEntry(flags,{dev:import.meta.env.DEV});
  const switching=flags.get('journey')==='1';
  if(!direct||switching)await openJourney(flags);
  // Spec 0243: an explicit new/continued journey must not inherit old developer spawn/character flags.
  if(journey.fresh||switching){
    for(const key of [...flags.keys()])flags.delete(key);
    const url=new URL(location.href);url.search='';url.hash='';history.replaceState(null,'',url);direct=false;
  }
  // Spec 0167: a new player (no saved character) sees the intro before choosing; ?intro=1 shows it again.
  const intro=flags.get('intro')==='1';
  if(!direct&&(flags.get('select')==='1'||intro||!saved())){
    const {chooseCharacter}=await import('./characters/selection-screen.js');
    const steps=intro||!saved()?(await import('./intro/intro-parts.js')).introSteps():null;
    setHandoff(await chooseCharacter({flags,intro:steps}));
  }
  mark('boot:game-code');
  await import('./main.js');
}

boot().catch(error=>{
  console.error('Boot failed:',error);
  const $=id=>document.getElementById(id);
  $('transition-label').textContent='Could not open Toronto.';
  $('transition-stage').textContent=error?.message??'Unknown error.';
  const retry=$('transition-retry');
  retry.hidden=false;retry.onclick=()=>location.reload();
});
