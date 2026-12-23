// Spec 0129: the screen of the farewell ride. The car's side window (farewell-scene.js), the street she is on, the words of the ride
// (farewell-lines.js) and a pause that stops all of it: the scene, the words and the clock follow `trip.seconds`, so while it is paused
// nothing moves and she can read for as long as she wants. Space, P and Escape pause; so does leaving the tab.
import {createFarewellScene} from './farewell-scene.js';
import {createTrip} from './farewell-trip.js';

const FADE=1.1; // seconds a line takes to appear and to go
const FRAME=1/30; // the scene is drawn at 30 frames a second at most: it is slow, and the phone has the rest of the game to run
const MARKUP=`
  <canvas class="fw-scene" aria-hidden="true"></canvas>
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

export function createFarewellScreen(host){
  let root=null,scene=null,running=null;
  const find=selector=>root.querySelector(selector);
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mount(){
    root=document.createElement('section');
    root.id='farewell-ride';root.className='farewell hidden';root.setAttribute('aria-label','Ride to the airport');
    root.innerHTML=MARKUP;host.append(root);
    scene=createFarewellScene(find('.fw-scene'));
  }
  const fit=()=>{const {clientWidth,clientHeight}=root;if(clientWidth&&clientHeight)scene.resize(clientWidth,clientHeight,Math.min(devicePixelRatio||1,1.5));};
  return {
    get open(){return Boolean(running);},
    // Resolves when the ride reaches its end, or false when `cancel()` ends it first.
    play(trip=createTrip()){
      if(running)return running.promise;
      if(!root)mount();
      const line=find('.fw-line'),draft=find('.fw-draft'),pauseButton=find('.fw-pause'),paused=find('.fw-paused');
      const before=document.activeElement;
      let last=performance.now(),acc=0,raf=0,shownId=null,finish;
      const promise=new Promise(resolve=>{finish=resolve;});
      const paint=()=>{
        scene.draw(trip.seconds,trip.share);
        find('[data-place]').textContent=trip.place;
        const percent=Math.floor(trip.share*100);
        find('.fw-bar').setAttribute('aria-valuenow',String(percent));find('.fw-bar i').style.width=(trip.share*100).toFixed(2)+'%';
        const current=trip.line;
        if(current&&current.id!==shownId){shownId=current.id;line.textContent=current.text;draft.hidden=!current.draft;line.dataset.system=current.system?'1':'';}
        // Fades follow the ride's clock, so a paused line stays as it is.
        const opacity=current?Math.min(1,(trip.seconds-current.from)/FADE,(current.to-trip.seconds)/FADE):0;
        line.style.opacity=String(Math.max(0,calm()?(opacity>0?1:0):opacity));
        draft.style.opacity=line.style.opacity;
      };
      const syncPause=()=>{
        root.classList.toggle('is-paused',trip.paused);paused.hidden=!trip.paused;
        pauseButton.setAttribute('aria-pressed',String(trip.paused));find('[data-pause-label]').textContent=trip.paused?'Resume':'Pause';
        pauseButton.setAttribute('aria-label',trip.paused?'Resume the ride':'Pause the ride');
        if(trip.paused)paint();
      };
      const toggle=()=>{trip.toggle();syncPause();};
      const onKey=event=>{
        const key=event.key.toLowerCase();
        if(![' ','p','escape'].includes(key))return;
        event.stopPropagation(); // the game behind does not see them
        if(event.target===pauseButton&&key===' ')return; // the focused button answers its own Space (a prevented key would not click it)
        event.preventDefault();
        if(!event.repeat)toggle();
      };
      const onHide=()=>{if(document.hidden&&!trip.paused){trip.pause();syncPause();}};
      const onResize=()=>{fit();paint();};
      const frame=now=>{
        raf=requestAnimationFrame(frame);
        acc+=Math.min(.25,(now-last)/1000);last=now;
        if(acc<FRAME)return;
        const dt=acc;acc=0;
        if(!trip.paused){
          trip.step(dt);paint();
          if(trip.done)end(true);
        }
      };
      function end(result){
        if(!running)return;
        cancelAnimationFrame(raf);
        removeEventListener('keydown',onKey,true);removeEventListener('resize',onResize);document.removeEventListener('visibilitychange',onHide);
        pauseButton.removeEventListener('click',toggle);find('.fw-paused').onclick=null;
        root.classList.add('hidden');running=null;trip.resume();
        try{before?.focus?.({preventScroll:true});}catch{/* the opener may be gone */}
        finish(result);
      }
      running={promise,cancel:()=>end(false)};
      root.classList.remove('hidden','is-paused');paused.hidden=true;shownId=null;line.textContent='';line.style.opacity='0';
      fit();paint();syncPause();
      pauseButton.addEventListener('click',toggle);
      find('.fw-paused').onclick=event=>{if(!event.target.closest('button'))toggle();};
      addEventListener('keydown',onKey,true);addEventListener('resize',onResize);document.addEventListener('visibilitychange',onHide);
      pauseButton.focus({preventScroll:true});
      last=performance.now();raf=requestAnimationFrame(frame);
      return promise;
    },
    cancel(){running?.cancel();},
  };
}

// The phone's own card: where from, where to, and one button. Opened in the game's modal.
export const farewellMenuMarkup=()=>`<p class="eyebrow">UBER</p><h2 id="modal-title" class="memory-title">Ride to the airport</h2>`+
  `<ul class="shop-menu" role="list"><li><button type="button" class="shop-item" data-farewell-go><span class="shop-name">Request a ride</span>`+
  `<small>6 Parkwood Ave to Billy Bishop Toronto City Airport</small><b class="shop-price">Go</b></button></li></ul>`+
  `<p class="map-note">This is the farewell ride. Take your time here first: you can pause the ride whenever you like.</p>`;
