// Spec 0065: entry point. Character selection first, then the game (main.js). Spec 0072: with a
// saved choice the game opens straight away; ?select=1 shows the screen again.
// No top-level await here (spec 0040).
import './styles.css';
import './loading-screen.css';
import {directEntry} from './characters/entry.js';
import {setHandoff} from './characters/handoff.js';
import {mountLoadingScene} from './loading-scene.js';
import {savedCharacterChoice} from './characters/selection-store.js';

const saved=()=>{try{return savedCharacterChoice(localStorage);}catch{return null;}};

mountLoadingScene();

async function boot(){
  const flags=new URLSearchParams(location.search);
  if(!directEntry(flags,{dev:import.meta.env.DEV})&&(flags.get('select')==='1'||!saved())){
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
