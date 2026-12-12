// Spec 0065: entry point. Character selection first, then the game (main.js).
// No top-level await here (spec 0040).
import './styles.css';
import {directEntry} from './characters/entry.js';
import {setHandoff} from './characters/handoff.js';

async function boot(){
  const flags=new URLSearchParams(location.search);
  if(!directEntry(flags,{dev:import.meta.env.DEV})){
    const {chooseCharacter}=await import('./characters/selection-screen.js');
    setHandoff(await chooseCharacter({flags}));
  }
  await import('./main.js');
}

boot().catch(error=>{
  console.error('Boot failed:',error);
  const $=id=>document.getElementById(id);
  $('transition-label').textContent='Não foi possível abrir Toronto.';
  $('transition-stage').textContent=error?.message??'Erro desconhecido.';
  const retry=$('transition-retry');
  retry.hidden=false;retry.onclick=()=>location.reload();
});
