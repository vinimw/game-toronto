// Spec 0065: entry point. Character selection first, then the game (main.js). Spec 0072: with a
// saved choice the game opens straight away; ?select=1 shows the screen again.
// No top-level await here (spec 0040).
import './styles.css';
import './loading-screen.css';
import {directEntry} from './characters/entry.js';
import {setHandoff} from './characters/handoff.js';
import {mountLoadingScene} from './loading-scene.js';
import {savedCharacterChoice} from './characters/selection-store.js';
import {pageJourney} from './journey/journey.js';

// Spec 0126: whose journey this is, before choosing a character. A journey already in this browser opens straight away; the cloud
// gets a few seconds to say whether another device went further, and otherwise the browser's save is what opens.
const CLOUD_WAIT=3000;
const journey=pageJourney();
const saved=()=>savedCharacterChoice(journey.storage);
async function openJourney(flags){
  if(!journey.name||flags.get('journey')==='1'){
    const {askJourney}=await import('./journey/journey-screen.js');
    await askJourney(journey);
    const url=new URL(location.href);url.searchParams.delete('journey');history.replaceState(null,'',url);
  }else await Promise.race([journey.sync({pull:true}).catch(error=>console.warn('Journey not checked online:',error)),
    new Promise(resolve=>setTimeout(resolve,CLOUD_WAIT))]);
}

mountLoadingScene();

// Spec 0135: only the published site has a verifier. Every address goes through here, direct links included.
const ACCESS_VERIFIER=typeof __ACCESS_VERIFIER__==='undefined'?'':__ACCESS_VERIFIER__;

async function boot(){
  if(ACCESS_VERIFIER){
    const {askAccessCode}=await import('./access-gate.js');
    await askAccessCode(ACCESS_VERIFIER);
  }
  const flags=new URLSearchParams(location.search);
  const direct=directEntry(flags,{dev:import.meta.env.DEV});
  if(!direct)await openJourney(flags);
  if(!direct&&(flags.get('select')==='1'||!saved())){
    const {chooseCharacter}=await import('./characters/selection-screen.js');
    setHandoff(await chooseCharacter({flags}));
  }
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
