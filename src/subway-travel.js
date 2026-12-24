// Spec 0112: the screen of a subway trip, after the owner's picture. The picture (a train entering a
// platform) carries no text: the hanging sign, the display of the train, the two stations, the stops
// between them and the tip are written here for each trip, from the TTC network (src/ttc-network.js).
// The bar and the small train show the measured work of building the streets around the exit, never a timer.
import {assetUrl} from './asset-url.js';
import {TTC_LINES,TTC_NAMES,ttcRoute} from './ttc-network.js';

// The round picture (public/assets/subway/stations/<id>.webp) and the tip of each destination. Text
// between asterisks is highlighted. A station that is not listed here still gets the whole screen,
// with the subway icon as its picture and the general tip.
export const STATION_TIPS={
  'high-park-station':'The gate of *High Park* is right across *Bloor St W*.',
  'keele-station':'*High Park* is a short walk west along *Bloor St W*.',
  'dundas-west-station':'*Dundas St W* and *Bloor St W* meet outside the station.',
  'lansdowne-station':'Shops line *Bloor St W* on both sides of *Lansdowne Ave*.',
  'dufferin-station':'Walk along *Bloor St W* to see the shops around *Dufferin St*.',
  'ossington-station':'*Christie Pits* is a short walk east along *Bloor St W*.',
  'christie-station':'*Christie Pits* park is just across the street.',
  'bathurst-station':'Walk up *Bathurst St* to find more shops.',
  'spadina-station':'Follow *Spadina Ave* south to reach *Chinatown*.',
  'st-george-station':'*St George* is where *Line 1* and *Line 2* meet.',
  'museum-station':'The *Royal Ontario Museum* is next to the station.',
  'queens-park-station':"*Queen's Park* is just north, up *University Ave*.",
  'st-patrick-station':'Walk west along *Dundas St W* to reach *Chinatown* and *Baldwin Village*.',
  'osgoode-station':'*Queen St W* crosses *University Ave* right at the station.',
  'st-andrew-station':'The *CN Tower* is a short walk southwest of the station.',
  'union-station':'The *CN Tower* and the ferry to the *Toronto Islands* are within walking distance.',
  'eglinton-station':'*Yonge St* and *Eglinton Ave* are full of shops and restaurants to discover.',
  'st-clair-west-station':'The *512* streetcar stops here, and *Casa Loma* is a walk to the south.',
  'sheppard-yonge-station':'*Yonge St* is lined with restaurants in both directions.',
  'north-york-centre-station':'*Mel Lastman Square* is just across *Yonge St*.',
  'broadview-station':'Walk south on *Broadview Ave* to watch the sunset from *Riverdale Park*, or ride *Line 2* east to *Woodbine* for the beach.',
};
// Spec 0119: the stations east of University Ave. Their tips are written, their round pictures are not made yet (the screen uses the subway icon).
export const NEW_STATION_TIPS={
  'king-station':'*King St* runs east and west from the station; *Union Station* is a short walk south on *Yonge St*.',
  'queen-station':'*Queen St* meets *Yonge St* here, with the *Eaton Centre* just to the north.',
  'dundas-station':'*Sankofa Square* and the billboards of *Dundas St* are right outside the station.',
  'college-station':'*College Park* and *Carlton St* are at the doors; *Yonge St* runs both ways.',
  'wellesley-station':'*Yonge St* carries on north to *Bloor St*; *Church St* is a block east.',
  'bloor-yonge-station':'*Bloor St* and *Yonge St* cross above the platforms; *Yorkville* is a short walk west.',
  'rosedale-station':'The *Rosedale Valley* ravine is just north and *Bloor St E* runs south of the station.',
  'bay-station':'*Yorkville* and the shops of *Bloor St W* are on both sides of *Bay St*.',
  'sherbourne-station':'*Bloor St E* leads east to the *Prince Edward Viaduct*; *Cabbagetown* is to the south.',
  'castle-frank-station':'The *Don Valley* starts just east; *Bloor St E* crosses it on the viaduct.',
  // Spec 0134: Line 2 along Danforth Ave.
  'chester-station':'*Danforth Ave* runs east from here; *Broadview Station* is a short walk back west.',
  'pape-station':'*Danforth Ave* is lined with bakeries and restaurants on both sides of *Pape Ave*.',
  'donlands-station':'*Danforth Ave* continues east to *Greenwood* and *Coxwell*.',
  'greenwood-station':'*Danforth Ave* keeps going east; the next stops are *Coxwell* and *Woodbine*.',
  'coxwell-station':'*Danforth Ave* meets *Coxwell Ave*; *Woodbine Station* is three blocks east.',
  'woodbine-station':'Walk south down *Woodbine Ave*, past *Woodbine Park*, to *Woodbine Beach* and the boardwalk along *Lake Ontario*.',
};
// Spec 0131: Woodbine is the way to the beach.
export const BEACH_TIPS={'woodbine-station':NEW_STATION_TIPS['woodbine-station']};
export const GENERAL_TIP='Use *subway stations* to move quickly around *Toronto*.';

// Everything the screen shows about one trip, or null when there is no route.
export function subwayTrip(from,to,names={}){
  const legs=ttcRoute(from,to);
  if(!legs?.length)return null;
  const name=id=>names[id]??TTC_NAMES[id]??id;
  const stops=[];
  for(const leg of legs)for(const id of leg.stops)
    if(stops.at(-1)?.id===id)stops.at(-1).transfer=true;
    else stops.push({id,name:name(id),line:leg.line,transfer:false});
  const last=stops.length-1;
  stops.forEach((stop,index)=>{stop.at=index/last;});
  let start=0;
  const segments=legs.map(leg=>{
    const end=start+(leg.stops.length-1)/last,segment={line:leg.line,color:TTC_LINES[leg.line].color,start,end};
    start=end;return segment;
  });
  return {
    from:{id:from,name:name(from)},to:{id:to,name:name(to)},
    color:segments.at(-1).color,stops,segments,
    transfers:stops.filter(stop=>stop.transfer).map(stop=>stop.name),
    tip:STATION_TIPS[to]??NEW_STATION_TIPS[to]??BEACH_TIPS[to]??GENERAL_TIP,
  };
}

// Long names get smaller letters instead of leaving the sign.
export const fitText=(text,fits)=>Math.min(1,fits/text.length);

const PLATFORM='assets/subway/platform.webp';
const photo=id=>Object.hasOwn(STATION_TIPS,id)?assetUrl(`assets/subway/stations/${id}.webp`):null;
const TRAIN_ICON='<svg viewBox="0 0 48 60" aria-hidden="true"><path fill-rule="evenodd" d="M13 0h22a11 11 0 0 1 11 11v29a9 9 0 0 1-9 9H11a9 9 0 0 1-9-9V11A11 11 0 0 1 13 0zM16 4v4h16V4zM8 13v16h32V13zM11 35a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM37 35a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM10 51h7l-5 9H4zM31 51h7l6 9h-8z"/></svg>';
const LEAF='M12 2l2 4 2.4-1.2-.9 6 3.3-3.4.8 2.2 3-.5-1.4 4.4 1.3 1-5.3 4.3.6 2.1-4.6-.7.2 3.8h-.8l.2-3.8-4.6.7.6-2.1L3.5 14.5l1.3-1L3.4 9.1l3 .5.8-2.2 3.3 3.4-.9-6L12 6z';
const STATION_END=side=>`<div class="st-end ${side}"><div class="st-photo">${TRAIN_ICON}<img alt="" hidden/></div><i class="st-ring"></i><strong data-${side}></strong><small>Station</small></div>`;
const MARKUP=`<div class="st-scene" aria-hidden="true"><div class="st-picture">
    <img class="st-platform" width="1672" height="941" alt=""/>
    <i class="st-lights"></i><i class="st-headlight"></i><i class="st-headlight right"></i>
    <span class="st-display" data-display></span>
  </div>
  <div class="st-sign">${TRAIN_ICON}<div><small>Next Stop</small><strong data-sign></strong></div><svg class="st-arrow" viewBox="0 0 64 52"><path d="M0 21h42L25 0h15l24 26-24 26H25l17-21H0z"/></svg><i></i></div></div>
  <div class="loading-brand" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${LEAF}"/></svg><strong>Toronto</strong><span>Live</span></div>
  <div class="st-panel">
    <div class="st-trip">
      <div class="st-title" role="status"><span>${TRAIN_ICON}Travelling to</span><strong data-title></strong><small data-origin></small></div>
      <div class="st-route" aria-hidden="true">
        <div class="st-rail"><div class="st-done"><div><div></div></div></div><div class="st-stops"></div>
          <div class="st-train"><svg viewBox="0 0 108 30"><path class="speed" d="M0 9h26v1.4H0zM10 16h18v1.4H10zM4 22h22v1.4H4z"/><path fill="#fff" d="M30 2h60c8 0 13 9 17 20 1 3-1 5-4 5H30c-2 0-3-1-3-3V5c0-2 1-3 3-3z"/><path fill="#d8232f" d="M28 2.6C28.500 2.200 29 2 30 2h60c3 0 5.500 1.300 7.700 3.400H27.100zM27 19h79l1 3c1 3-1 5-4 5H30c-2 0-3-1-3-3z"/><path fill="#20242e" d="M31 8h9v8h-9zM42 8h9v8h-9zM53 8h9v8h-9zM64 8h9v8h-9zM75 8h9v8h-9zM87 8h8.500c2.500 2.500 4.500 5.500 6 8H87z"/></svg></div></div>
        ${STATION_END('from')}${STATION_END('to')}
      </div>
    </div>
    <div class="st-load">
      <strong>Changing Stations…</strong><b data-percent>0%</b>
      <span>Please wait while we travel through the Toronto subway system.</span>
      <div class="st-bar" role="progressbar" aria-label="Subway trip" aria-valuemin="0" aria-valuemax="100"><i></i></div>
      <p><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v.5"/></svg><span><b>TIP:</b> <span data-tip></span></span></p>
      <svg class="st-skyline" viewBox="0 0 390 94" aria-hidden="true"><path d="M0 92l36-2V80h20v-6h14v10h16v6h30V44h22v36h12V70h12v14h12V74h16v-8h16v14h8V62h16v-8h14v20h8l3-34c-5-1-7-3-7-6 0-4 4-6 8-7L250 0l2 27c4 1 8 3 8 7 0 3-2 5-7 6l3 34h10V58h18v20h8V66h16v12h12V60h20v24h16v5l34 3z"/></svg>
    </div>
  </div>`;

// The picture is asked for when the station map opens, so it is ready when the trip starts.
let platform=null;
export function preloadSubwayTravel(){
  if(platform)return platform;
  const image=new Image();image.src=assetUrl(PLATFORM);
  platform=image.decode().catch(()=>{platform=null;});
  return platform;
}

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// The sign must be readable even when the exit is already built; the bar never waits for this.
const SHORTEST_TRIP=2600;
const FADE=260;

export function createSubwayTravel(host){
  let root=null,shown=0,progress=0,stops=[];
  const find=selector=>root.querySelector(selector);
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function mount(){
    root=document.createElement('section');
    root.id='subway-travel';root.className='subway-travel hidden';root.setAttribute('aria-label','Subway trip');
    root.innerHTML=MARKUP;host.append(root);
  }
  function paintPhoto(side,id){
    const image=find(`.st-end.${side} img`),url=photo(id);
    image.hidden=true;image.onload=()=>{image.hidden=false;};
    if(url)image.src=url;else image.removeAttribute('src');
  }
  function write(trip){
    const text=(key,value)=>{find(`[data-${key}]`).textContent=value;};
    const station=trip.to.name+' Station';
    root.style.setProperty('--line',trip.color);
    root.style.setProperty('--sign-fit',fitText(station,13.5).toFixed(3));
    root.style.setProperty('--display-fit',fitText(trip.to.name,7).toFixed(3));
    root.style.setProperty('--title-fit',fitText(station,17).toFixed(3));
    text('sign',station);text('display',trip.to.name);text('title',station);
    text('origin',`From ${trip.from.name} Station`+(trip.transfers.length?`, change at ${trip.transfers.join(' and ')}`:''));
    for(const side of ['from','to'])find(`.st-end.${side}`).style.setProperty('--name-fit',fitText(trip[side].name,14.5).toFixed(3));
    text('from',trip.from.name);text('to',trip.to.name);
    paintPhoto('from',trip.from.id);paintPhoto('to',trip.to.id);
    find('[data-tip]').replaceChildren(...trip.tip.split('*').map((part,index)=>{
      if(index%2===0)return part;
      const mark=document.createElement('em');mark.textContent=part;return mark;
    }));
    find('.st-done>div>div').style.background=`linear-gradient(90deg,${trip.segments
      .map(({color,start,end})=>`${color} ${(start*100).toFixed(2)}% ${(end*100).toFixed(2)}%`).join(',')})`;
    stops=trip.stops.slice(1,-1).map(stop=>{
      const dot=document.createElement('i');
      dot.style.left=(stop.at*100).toFixed(2)+'%';dot.classList.toggle('transfer',stop.transfer);
      return {at:stop.at,dot};
    });
    find('.st-stops').replaceChildren(...stops.map(({dot})=>dot));
  }
  function paint(value){
    progress=Math.max(progress,Math.min(1,value));
    const percent=Math.floor(progress*100);
    root.style.setProperty('--p',progress.toFixed(4));
    find('[data-percent]').textContent=percent+'%';
    find('.st-bar').setAttribute('aria-valuenow',String(percent));
    for(const {at,dot} of stops)dot.classList.toggle('passed',progress>=at);
    root.classList.toggle('arrived',progress===1);
  }
  async function fade(from,to){
    const animation=root.animate([{opacity:from},{opacity:to}],{duration:calm()?0:FADE,fill:'forwards'});
    try{await animation.finished;}finally{root.style.opacity=String(to);animation.cancel();}
  }
  return {
    async open(trip){
      if(!root)mount();
      find('.st-platform').src=assetUrl(PLATFORM);
      write(trip);
      // A new trip starts at the first station: the last one must not be seen rolling back.
      progress=0;root.classList.add('still');paint(0);
      await Promise.race([preloadSubwayTravel(),pause(1500)]);
      root.style.opacity='0';root.classList.remove('hidden');
      void root.offsetWidth;root.classList.remove('still');
      shown=performance.now();
      await fade(0,1);
    },
    // `done` of `total` parts of the exit are built.
    report({done,total}){if(root&&total)paint(done/total*.98);},
    // The exit is ready: the train reaches the station, then the street appears.
    async arrive(){
      paint(1);
      await pause(Math.max(calm()?0:700,SHORTEST_TRIP-(performance.now()-shown)));
    },
    async close(){
      if(!root||root.classList.contains('hidden'))return;
      try{await fade(1,0);}finally{root.classList.add('hidden');}
    },
  };
}
