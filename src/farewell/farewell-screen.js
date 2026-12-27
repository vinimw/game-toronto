// Spec 0129: what is on the screen during the farewell ride: the street she is on, the words of the ride (farewell-lines.js) and a
// pause that stops all of it. The 3D city is the picture; this is only the layer above it. The words follow the car along the route,
// and while it is paused nothing moves, so she can read for as long as she wants. Space, P and Escape pause; so does leaving the tab.
const FADE=.012; // of the whole way: the share over which a line appears and goes
const MARKUP=`
  <header class="fw-top">
    <p class="fw-place"><small>Heading to the airport</small><b data-place></b></p>
    <button type="button" class="fw-pause" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="fw-icon-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="fw-icon-play" d="M8 5l11 7-11 7z"/></svg><span data-pause-label>Pause</span></button>
  </header>
  <div class="fw-words">
    <p class="fw-draft" hidden>Draft text</p>
    <p class="fw-line" role="status" aria-live="polite"></p>
  </div>
  <p class="fw-paused" hidden><b>Paused</b><span>Nothing moves until you go on. Press Space or Resume.</span></p>
  <div class="fw-bar" role="progressbar" aria-label="Ride to the airport" aria-valuemin="0" aria-valuemax="100"><i></i></div>`;

export function createFarewellScreen(host,{id='farewell-ride',label='Ride to the airport',kicker='Heading to the airport'}={}){
  let root=null,shown=null;
  const find=selector=>root.querySelector(selector);
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mount(){
    root=document.createElement('section');
    root.id=id;root.className='farewell hidden';root.setAttribute('aria-label',label);
    root.innerHTML=MARKUP;find('.fw-place small').textContent=kicker;find('.fw-bar').setAttribute('aria-label',label);host.append(root);
  }
  return {
    get open(){return Boolean(shown);},
    // Shows the layer for `trip` (farewell-trip.js). `onPause(paused)` tells the game to stop or go on.
    show(trip,{onPause=()=>{},title=null}={}){
      if(shown)return;
      if(!root)mount();
      if(title)find('.fw-place small').textContent=title; // Spec 0204: the bus names where it is heading
      const line=find('.fw-line'),draft=find('.fw-draft'),button=find('.fw-pause'),card=find('.fw-paused'),before=document.activeElement;
      let shownId=null;
      const sync=()=>{
        root.classList.toggle('is-paused',trip.paused);card.hidden=!trip.paused;
        button.setAttribute('aria-pressed',String(trip.paused));find('[data-pause-label]').textContent=trip.paused?'Resume':'Pause';
        button.setAttribute('aria-label',trip.paused?'Resume the ride':'Pause the ride');
        onPause(trip.paused);
      };
      const toggle=()=>{trip.toggle();sync();};
      const onKey=event=>{
        const key=event.key.toLowerCase();
        if(![' ','p','escape'].includes(key))return;
        event.stopPropagation(); // the game behind does not see them
        if(event.target===button&&key===' ')return; // the focused button answers its own Space (a prevented key would not click it)
        event.preventDefault();
        if(!event.repeat)toggle();
      };
      const onHide=()=>{if(document.hidden&&!trip.paused){trip.pause();sync();}};
      card.onclick=event=>{if(!event.target.closest('button'))toggle();};
      button.addEventListener('click',toggle);addEventListener('keydown',onKey,true);document.addEventListener('visibilitychange',onHide);
      root.classList.remove('hidden','is-paused');card.hidden=true;line.textContent='';line.style.opacity='0';draft.hidden=true;
      shown={
        trip,
        // Called every frame by the game: the street, the bar and the words that belong to where the car is.
        update(){
          find('[data-place]').textContent=trip.place;
          const share=trip.share;find('.fw-bar').setAttribute('aria-valuenow',String(Math.floor(share*100)));find('.fw-bar i').style.width=(share*100).toFixed(2)+'%';
          const current=trip.line;
          if(current&&current.id!==shownId){shownId=current.id;line.textContent=current.text;draft.hidden=!current.draft;line.dataset.system=current.system?'1':'';}
          const opacity=current?Math.max(0,Math.min(1,(share-current.from)/FADE,(current.to-share)/FADE)):0;
          line.style.opacity=String(calm()?(opacity>0?1:0):opacity);draft.style.opacity=line.style.opacity;
        },
        hide(){
          removeEventListener('keydown',onKey,true);document.removeEventListener('visibilitychange',onHide);
          button.removeEventListener('click',toggle);card.onclick=null;
          root.classList.add('hidden');trip.resume();onPause(false);shown=null;
          try{before?.focus?.({preventScroll:true});}catch{/* the opener may be gone */}
        },
      };
      sync();shown.update();
      button.focus({preventScroll:true});
    },
    update(){shown?.update();},
    hide(){shown?.hide();},
  };
}

// The phone's own card: where from, where to, and one button. Opened in the game's modal.
export const farewellMenuMarkup=()=>`<p class="eyebrow">UBER</p><h2 id="modal-title" class="memory-title">Ride to the airport</h2>`+
  `<ul class="shop-menu" role="list"><li><button type="button" class="shop-item" data-farewell-go><span class="shop-name">Request a ride</span>`+
  `<small>6 Parkwood Ave to Billy Bishop Toronto City Airport</small><b class="shop-price">Go</b></button></li></ul>`+
  `<p class="map-note">This is the farewell ride, a few minutes by car through the city. Take your time here first: you can pause the ride whenever you like.</p>`;
