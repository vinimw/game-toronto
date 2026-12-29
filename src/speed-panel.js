import {MAX_MULTIPLIER} from './player-speed-settings.js';
export function speedShortcut(event){
  if(event.ctrlKey||event.metaKey||event.altKey||event.target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]'))return 0;
  return ['+','='].includes(event.key)?1:['-','−'].includes(event.key)?-1:0;
}

export function bindSpeedPanel(root,player,{minimized=false,onFocus=()=>{},enabled=()=>true}={}){
  const slider=root.querySelector('input'),badge=root.querySelector('[data-multiplier]');
  slider.max=String(MAX_MULTIPLIER);
  const configured=root.querySelector('[data-configured]'),actual=root.querySelector('[data-actual]');
  const toggle=root.querySelector('[data-toggle]'),body=root.querySelector('[data-body]');
  const chevron=root.querySelector('[data-chevron]');
  const minus=root.querySelector('[data-minus]'),plus=root.querySelector('[data-plus]');
  const format=value=>value.toLocaleString('en-CA',{minimumFractionDigits:1,maximumFractionDigits:1});
  function render(){
    slider.value=String(player.multiplier);
    badge.textContent=`${player.multiplier.toLocaleString('en-CA')}×`;
    configured.textContent=`Walk ${format(player.configuredSpeed())} · Run ${format(player.configuredSpeed(true))} u/s`;
    slider.setAttribute('aria-valuetext',`${player.multiplier.toLocaleString('en-CA')} times`);
    minus.disabled=!enabled()||player.multiplier===1;plus.disabled=!enabled()||player.multiplier===MAX_MULTIPLIER;
  }
  function collapse(value){
    body.hidden=value;toggle.setAttribute('aria-expanded',String(!value));
    toggle.setAttribute('aria-label',value?'Expand speed control':'Minimize speed control');
    chevron.textContent=value?'⌄':'⌃';
    root.dataset.collapsed=String(value);
  }
  // Spec 0238: checking at action time blocks stale/hidden controls and shortcuts after admin is switched off.
  let access=null;
  function syncAccess(){
    const allowed=Boolean(enabled());
    if(access===allowed)return allowed;
    access=allowed;root.hidden=!allowed;
    for(const control of [slider,toggle,minus,plus,root.querySelector('[data-normal]')])control.disabled=!allowed;
    if(!allowed){player.setMultiplier(1);collapse(true);}
    render();return allowed;
  }
  const change=value=>{if(!syncAccess())return;player.setMultiplier(value);render();};
  root.addEventListener('focusin',onFocus);
  slider.addEventListener('input',()=>change(Number(slider.value)));
  minus.addEventListener('click',()=>change(player.multiplier-.5));
  plus.addEventListener('click',()=>change(player.multiplier+.5));
  root.querySelector('[data-normal]').addEventListener('click',()=>change(1));
  toggle.addEventListener('click',()=>{if(syncAccess())collapse(!body.hidden);});
  render();collapse(minimized);syncAccess();
  let lastSpeed=null;
  return {
    setCollapsed:value=>collapse(enabled()?value:true),
    syncAccess,
    shortcut(event){if(!syncAccess())return false;const direction=speedShortcut(event);if(!direction)return false;event.preventDefault();player.setMultiplier(player.multiplier+direction*.5);render();return true;},
    update(speed){
      syncAccess();
      const value=format(Number.isFinite(speed)?speed:0);
      if(lastSpeed!==value){actual.textContent=`Current: ${value} u/s`;lastSpeed=value;}
    },
  };
}
