// Spec 0135: asks for the access code before anything of the game loads. Same look as the journey screen (spec 0126).
import './journey/journey.css';
import {assetUrl} from './asset-url.js';
import {selectionConfig} from './characters/selection-config.js';
import {normalizeAccessCode,rememberAccess,rememberedAccess,tryAccessCode} from './access-code.js';

// Resolves with {memoryKey} once the code is right.
export function askAccessCode(access){
  const known=rememberedAccess(access);
  if(known)return Promise.resolve(known);
  const app=document.getElementById('app');
  const element=document.createElement('section');
  element.className='journey';
  element.setAttribute('aria-labelledby','access-title');
  element.style.setProperty('--journey-landscape',`url("${assetUrl(selectionConfig.landscape.image)}")`);
  element.style.setProperty('--journey-portrait',`url("${assetUrl(selectionConfig.portrait.image)}")`);
  element.innerHTML=`<div class="journey-card"><p class="journey-brand">Toronto Live</p>
    <h1 id="access-title">Enter the access code</h1>
    <p>This game is private. You only need the code once in this browser.</p>
    <form><label for="access-code">Access code</label>
    <input id="access-code" type="password" autocomplete="current-password" autocapitalize="none" enterkeyhint="go" spellcheck="false" required>
    <p role="alert"></p><button type="submit" class="journey-main">Enter</button></form></div>`;
  document.body.append(element);
  app.inert=true;
  const form=element.querySelector('form'),input=element.querySelector('input'),button=element.querySelector('button'),alert=element.querySelector('[role="alert"]');
  input.focus({preventScroll:true});

  return new Promise(resolve=>{
    form.onsubmit=async event=>{
      event.preventDefault();
      if(button.disabled)return;
      button.disabled=true;button.textContent='One moment…';alert.textContent='';
      let problem='';
      if(!normalizeAccessCode(input.value))problem='Type the access code.';
      else try{
        const opened=await tryAccessCode(input.value,access);
        if(opened){
          rememberAccess(access,opened);
          element.remove();app.inert=false;resolve(opened);
          return;
        }
        problem='That code is not right. Check it and try again.';
      }catch(error){
        console.error('Access code not checked:',error); // crypto.subtle only exists on https:// and localhost
        problem='This browser could not check the code. Open the game through its https:// address.';
      }
      button.disabled=false;button.textContent='Enter';alert.textContent=problem;input.select();
    };
  });
}
