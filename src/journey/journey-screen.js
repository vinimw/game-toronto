// Spec 0126: the first screen. A name begins a journey; a code continues one from another device. Resolves when a journey is open.
import './journey.css';
import {assetUrl} from '../asset-url.js';
import {selectionConfig} from '../characters/selection-config.js';
import {NAME_LENGTH,formatCode,parseCode} from './journey-code.js';
import {copyCode} from './journey-panel.js';

const $=id=>document.getElementById(id);
const FIRST_SAVE_WAIT=5000;

export function askJourney(journey){
  const element=document.createElement('section');
  element.className='journey';
  element.setAttribute('aria-labelledby','journey-title');
  element.style.setProperty('--journey-landscape',`url("${assetUrl(selectionConfig.landscape.image)}")`);
  element.style.setProperty('--journey-portrait',`url("${assetUrl(selectionConfig.portrait.image)}")`);
  document.body.append(element);
  $('app').inert=true;
  document.title='Toronto Live · Your journey';

  return new Promise(resolve=>{
    const current=journey.name; // opened from Config: there is a journey to go back to
    function finish(){
      element.remove();$('app').inert=false;resolve();
    }
    function show(html,focus){
      element.innerHTML=`<div class="journey-card"><p class="journey-brand">Toronto Live</p>${html}</div>`;
      element.querySelector(focus)?.focus({preventScroll:true});
    }
    const say=text=>{element.querySelector('[role="alert"]').textContent=text;};
    // Runs one action at a time and shows its refusal in the form.
    async function attempt(button,action,then){
      const label=button.textContent;
      button.disabled=true;button.textContent='One moment…';say('');
      let result;
      try{result=await action();}
      catch(error){result={ok:false,message:error.message||'Could not save this journey.'};}
      if(result.ok){await then(result);return;}
      button.disabled=false;button.textContent=label;say(result.message);
    }
    function askName(){
      show(`<h1 id="journey-title">${current?'Begin a new journey':'What is your name?'}</h1>
        <p>${current?`${journey.online?'The current journey stays safe under its own code.':''}`:'A new journey starts from the beginning. Use your journey code to continue an existing game.'}</p>
        <form><label for="journey-name">Name</label>
        <input id="journey-name" maxlength="${NAME_LENGTH}" autocomplete="nickname" enterkeyhint="go" spellcheck="false" required>
        <p role="alert"></p><button type="submit" class="journey-main">Start journey</button></form>
        ${journey.online?'<button type="button" class="journey-second" data-other>I have a journey code</button>':''}
        ${current?'<button type="button" class="journey-link" data-back>Back to the current journey</button>':''}`,'#journey-name');
      const form=element.querySelector('form');
      form.onsubmit=event=>{
        event.preventDefault();
        void attempt(form.querySelector('button'),()=>journey.start($('journey-name').value),({continued})=>continued?finish():showCode());
      };
      bindLinks(askCode);
    }
    function askCode(){
      show(`<h1 id="journey-title">Continue your journey</h1>
        <p>On your other device, open Config. The code is under your name.</p>
        <form><label for="journey-code">Journey code</label>
        <input id="journey-code" class="journey-code-input" maxlength="20" autocomplete="off" autocapitalize="characters" enterkeyhint="go" spellcheck="false" placeholder="XXXX-XXXX-XXXX" required>
        <p role="alert"></p><button type="submit" class="journey-main">Continue journey</button></form>
        <button type="button" class="journey-link" data-other>${current?'Begin a new journey':'I am new here'}</button>
        ${current?'<button type="button" class="journey-link" data-back>Back to the current journey</button>':''}`,'#journey-code');
      const form=element.querySelector('form'),input=$('journey-code');
      input.onblur=()=>{const code=parseCode(input.value);if(code)input.value=formatCode(code);};
      form.onsubmit=event=>{
        event.preventDefault();
        void attempt(form.querySelector('button'),()=>journey.adopt(input.value),finish);
      };
      bindLinks(askName);
    }
    function bindLinks(other){
      const link=element.querySelector('[data-other]'),back=element.querySelector('[data-back]');
      if(link)link.onclick=other;
      if(back)back.onclick=finish;
    }
    // A new journey: its first online save, then the code that opens it elsewhere.
    async function showCode(){
      if(!journey.code){finish();return;}
      const online=await Promise.race([journey.sync().then(()=>true,()=>false),new Promise(done=>setTimeout(()=>done(false),FIRST_SAVE_WAIT))]);
      show(`<h1 id="journey-title">Your journey code</h1>
        <p>With it you continue on any other device. Write it down: it is the only way back to your journey if you lose this browser.</p>
        <div class="journey-code"><output>${formatCode(journey.code)}</output><button type="button" data-copy>Copy</button></div>
        <p>${online?'You can see it again at any time in Config.':'There is no connection right now. The code starts to work at the first online save.'}</p>
        <button type="button" class="journey-main" data-go>Continue</button>`,'[data-go]');
      const copy=element.querySelector('[data-copy]');
      copy.onclick=()=>copyCode(copy,journey.code);
      element.querySelector('[data-go]').onclick=finish;
    }
    if(current&&journey.online)askCode();else askName();
  });
}
