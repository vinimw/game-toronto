import {TTC_NAMES} from './ttc-network.js';

// Spec 0111: the schematic subway map of the travel screen, drawn in the style of the TTC's own diagram (coloured lines,
// white dots, names around them). It shows the whole network of Lines 1, 2 and 4, also where the game has no station yet;
// `metro.js` says which ones can be travelled to. Positions are diagram units, not geography. A station the game adds later
// only needs the same id here and in `ttc-network.js`.

export const METRO_MAP_BOX=[-14,16,1258,612]; // x, y, width, height

// Label sides: l/r/t/b beside the dot; nw/sw/ne/se slanted away from the dot, so close stations do not collide.
// [id, name, x, y, label side, options]
const S=(id,name,x,y,side,extra)=>({id:id+'-station',name,x,y,side,...extra});

export const METRO_MAP_STATIONS=[
  // Line 1, Spadina branch, from the north-west end down to St George
  S('vaughan-metropolitan-centre','Vaughan Metropolitan Centre',170,40,'l',{rows:['Vaughan','Metropolitan Centre']}),
  S('highway-407','Highway 407',210,40,'sw'),S('pioneer-village','Pioneer Village',250,40,'sw'),S('york-university','York University',290,40,'sw'),
  S('finch-west','Finch West',330,62,'r'),S('downsview-park','Downsview Park',376,90,'b'),S('sheppard-west','Sheppard West',440,102,'r'),
  S('wilson','Wilson',468,130,'l'),S('yorkdale','Yorkdale',468,158,'l'),S('lawrence-west','Lawrence West',468,186,'l'),
  S('glencairn','Glencairn',468,214,'l'),S('eglinton-west','Eglinton West',468,242,'l'),S('st-clair-west','St Clair West',508,282,'l'),
  S('dupont','Dupont',548,328,'l'),
  // The two platforms of Spadina are joined by a walkway: one station, two rings.
  S('spadina','Spadina',548,400,'l',{also:[548,362],labelY:380}),
  S('st-george','St George',592,400,'r',{rows:['St','George'],labelY:367,labelX:600}),
  // University and Yonge
  S('museum','Museum',592,438,'l'),S('queens-park',"Queen's Park",592,468,'l'),S('st-patrick','St Patrick',592,498,'l'),
  S('osgoode','Osgoode',592,528,'l'),S('st-andrew','St Andrew',592,558,'l'),S('union','Union',657,596,'b'),
  S('king','King',722,558,'r'),S('queen','Queen',722,528,'r'),S('dundas','Dundas',722,498,'r'),S('college','College',722,468,'r'),
  S('wellesley','Wellesley',722,438,'r'),S('bloor-yonge','Bloor–Yonge',722,400,'l',{rows:['Bloor–','Yonge'],labelY:367,labelX:706}),
  S('rosedale','Rosedale',722,358,'r'),S('summerhill','Summerhill',722,330,'r'),S('st-clair','St Clair',722,302,'r'),
  S('davisville','Davisville',722,272,'r'),S('eglinton','Eglinton',722,242,'r'),S('lawrence','Lawrence',722,212,'r'),
  S('york-mills','York Mills',722,182,'r'),S('sheppard-yonge','Sheppard–Yonge',722,142,'l'),
  S('north-york-centre','North York Centre',722,110,'l'),S('finch','Finch',722,80,'r'),
  // Line 2, west to east
  S('kipling','Kipling',62,420,'l'),S('islington','Islington',92,400,'nw'),S('royal-york','Royal York',127,400,'sw'),S('old-mill','Old Mill',162,400,'nw'),
  S('jane','Jane',197,400,'sw'),S('runnymede','Runnymede',232,400,'nw'),S('high-park','High Park',267,400,'sw'),S('keele','Keele',302,400,'nw'),
  S('dundas-west','Dundas West',337,400,'sw'),S('lansdowne','Lansdowne',372,400,'nw'),S('dufferin','Dufferin',407,400,'sw'),
  S('ossington','Ossington',442,400,'nw'),S('christie','Christie',477,400,'sw'),S('bathurst','Bathurst',512,400,'sw'),
  S('bay','Bay',657,400,'b'),S('sherbourne','Sherbourne',786,400,'ne'),S('castle-frank','Castle Frank',821,400,'se'),
  S('broadview','Broadview',856,400,'ne'),S('chester','Chester',891,400,'se'),S('pape','Pape',926,400,'ne'),S('donlands','Donlands',961,400,'se'),
  S('greenwood','Greenwood',996,400,'ne'),S('coxwell','Coxwell',1031,400,'se'),S('woodbine','Woodbine',1066,400,'ne'),
  S('main-street','Main Street',1101,400,'se'),S('victoria-park','Victoria Park',1131,376,'r'),S('warden','Warden',1156,346,'r'),S('kennedy','Kennedy',1181,316,'l'),
  // Line 4
  S('bayview','Bayview',800,142,'t'),S('bessarion','Bessarion',870,142,'b'),S('leslie','Leslie',940,142,'t'),S('don-mills','Don Mills',1010,142,'r'),
];

export const METRO_MAP_LINES=[
  {id:2,name:'Line 2 Bloor–Danforth',color:'#00a54f',points:[[62,420],[92,400],[1101,400],[1131,376],[1181,316]]},
  {id:4,name:'Line 4 Sheppard',color:'#a8518a',points:[[722,142],[1010,142]]},
  {id:1,name:'Line 1 Yonge–University',color:'#ffc72c',points:[[170,40],[308,40],[358,90],[428,90],[468,130],[468,242],[548,322],[548,362],[592,400],
    [592,574],[614,596],[700,596],[722,574],[722,80]]},
];
const INTERCHANGES=new Set(['spadina-station','st-george-station','bloor-yonge-station','sheppard-yonge-station']);

const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export const metroMapName=station=>TTC_NAMES[station.id]??station.name;

function label(station){
  const {x,y,side}=station,gap=INTERCHANGES.has(station.id)?18:14;
  const rows=station.rows??[metroMapName(station)];
  let at,anchor='middle',turn='';
  if(side==='l'||side==='r'){
    at=[station.labelX??x+(side==='r'?gap:-gap),(station.labelY??y)+5];anchor=side==='r'?'start':'end';
  }else if(side==='t'||side==='b')at=[x,side==='t'?y-16:y+26];
  else{
    // The slanted names start or end just past the line; the baseline shift centres the letters on the diagonal.
    const west=side.endsWith('w'),north=side.startsWith('n');
    at=[x+(west?-1:1)*(north?11:10),y+(north?-13:13)];anchor=west?'end':'start';
    turn=` transform="rotate(${west===north?45:-45} ${at.join(' ')})"`;
    at=[at[0],at[1]+5];
  }
  const body=rows.length===1?escape(rows[0]):rows.map((row,i)=>`<tspan x="${at[0]}" dy="${i?16:0}">${escape(row)}</tspan>`).join('');
  return `<text class="subway-name" x="${at[0]}" y="${at[1]}" text-anchor="${anchor}"${turn}>${body}</text>`;
}

function dot(station,[x,y],state){
  const interchange=INTERCHANGES.has(station.id);
  return `<circle class="subway-hit" cx="${x}" cy="${y}" r="17"/>`+
    (state.current?`<circle class="subway-halo" cx="${x}" cy="${y}" r="17"/>`:'')+
    (interchange?`<circle class="subway-ring" cx="${x}" cy="${y}" r="11"/>`:'')+
    `<circle class="subway-dot" cx="${x}" cy="${y}" r="${state.current||state.open?6:4.5}"/>`;
}

// `stateOf(id)` → {current, available, open, visited, text}: `available` can be chosen now; `open` is a station the game has (gray until visited,
// spec 0180); `text` is the route, or why the station cannot be chosen.
export function metroMapSvg(stateOf){
  const lines=METRO_MAP_LINES.map(line=>`<polyline class="subway-line" data-line="${line.id}" stroke="${line.color}" points="${line.points.map(p=>p.join()).join(' ')}"/>`).join('');
  const stations=METRO_MAP_STATIONS.map(station=>{
    const state=stateOf(station.id),name=metroMapName(station);
    const role=state.available?` role="button" tabindex="0" data-metro-go="${station.id}"`:' role="img"';
    const kind=(state.current?' current':state.open?(state.visited?' open visited':' open unvisited'):'')+(state.available&&!state.current?' available':'');
    const link=station.also?`<path class="subway-link" d="M${station.x} ${station.y}L${station.also.join(' ')}"/>`:'';
    return `<g class="subway-stop${kind}" data-station="${station.id}" data-info="${escape(`${name} · ${state.text}`)}" aria-label="${escape(`${name}, ${state.text}`)}"${role}>`+
      link+[[station.x,station.y],...(station.also?[station.also]:[])].map(at=>dot(station,at,state)).join('')+label(station)+'</g>';
  }).join('');
  return `<svg class="subway-svg" viewBox="${METRO_MAP_BOX.join(' ')}" role="group" aria-label="Subway map">${lines}${stations}</svg>`;
}

export function metroMapLegend({viewOnly=false}={}){
  const line=l=>`<li><i class="subway-key" style="background:${l.color}"></i>${l.name}</li>`;
  return `<ul class="subway-legend">${[...METRO_MAP_LINES].sort((a,b)=>a.id-b.id).map(line).join('')}`+
    (viewOnly?'':'<li><i class="subway-key-dot here"></i>You are here</li>')+
    '<li><i class="subway-key-dot open"></i><b>Visited</b></li><li><i class="subway-key-dot gray"></i>Not visited yet'+(viewOnly?'':' (you can still go)')+'</li>'+
    '<li><i class="subway-key-dot"></i>Not available yet</li></ul>';
}

// Browser side: choosing by click, touch or keyboard, the line of text under the map, and the first scroll position.
export function bindMetroMap(root,{onTravel}){
  const info=root.querySelector('.subway-info'),scroller=root.querySelector('.subway-scroll'),rest=info.textContent;
  for(const stop of root.querySelectorAll('.subway-stop')){
    const show=()=>{info.textContent=stop.dataset.info;},hide=()=>{info.textContent=rest;};
    stop.addEventListener('pointerenter',show);stop.addEventListener('pointerleave',hide);
    stop.addEventListener('focus',show);stop.addEventListener('blur',hide);
    if(!stop.dataset.metroGo){stop.addEventListener('click',show);continue;}
    const go=()=>onTravel(stop.dataset.metroGo);
    stop.addEventListener('click',go);
    stop.addEventListener('keydown',event=>{
      if(event.key!=='Enter'&&event.key!==' ')return;
      event.preventDefault();event.stopPropagation();go();
    });
  }
  // On a phone the map is wider than the screen: open it on the station she is at.
  const here=root.querySelector('.subway-stop.current .subway-dot');
  if(!here)return;
  const box=scroller.getBoundingClientRect(),at=here.getBoundingClientRect();
  scroller.scrollLeft+=at.left+at.width/2-box.left-box.width/2;
  scroller.scrollTop+=at.top+at.height/2-box.top-box.height/2;
}
