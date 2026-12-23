// Spec 0126: "Your journey" inside Config: the code to continue on another device, and the way to open another journey.
import {formatCode} from './journey-code.js';

const esc=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lastSave=at=>at?`Last saved online at ${new Date(at).toLocaleTimeString('en-CA',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}.`:'Saved online every 2 minutes and at each discovery.';

export function journeyPanelMarkup(journey){
  if(!journey.name)return '';
  const code=journey.online?journey.code:null;
  const {memoriesFound,memoriesTotal,memoriesPercent,jobsDone,placesFound}=journey.stats();
  return `<section class="journey-panel" aria-label="Your journey"><p><strong>${esc(journey.name)}’s journey</strong></p>
    <div class="journey-progress"><span>Memories found: ${memoriesFound} of ${memoriesTotal}</span><b>${memoriesPercent}%</b>
      <div role="progressbar" aria-label="Memories found" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${memoriesPercent}"><i style="width:${memoriesPercent}%"></i></div></div>
    <p>${jobsDone} ${jobsDone===1?'delivery':'deliveries'} done, ${placesFound} ${placesFound===1?'place':'places'} reached.</p>${code?
    `<p>To continue on another device, enter this code there. Keep it to yourself: whoever has it can open your journey.</p>
    <div class="journey-code"><output>${formatCode(code)}</output><button type="button" data-journey-copy>Copy</button></div>
    <p>${lastSave(journey.savedAt)}</p><button type="button" class="journey-switch" data-journey-switch>Open another journey</button>`
    :'<p>Your journey is saved in this browser.</p>'}</section>`;
}
export async function copyCode(button,code){
  try{await navigator.clipboard.writeText(formatCode(code));button.textContent='Copied';}
  catch{ // no clipboard permission: the code is left selected
    const output=button.parentElement.querySelector('output');
    getSelection().selectAllChildren(output);button.textContent='Selected';
  }
  setTimeout(()=>{button.textContent='Copy';},2000);
}
export function bindJourneyPanel(root,journey){
  const copy=root.querySelector('[data-journey-copy]'),change=root.querySelector('[data-journey-switch]');
  if(copy)copy.onclick=()=>copyCode(copy,journey.code);
  if(change)change.onclick=()=>{const url=new URL(location.href);url.searchParams.set('journey','1');location.assign(url);};
}
