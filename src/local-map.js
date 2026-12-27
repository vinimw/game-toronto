import {deckRing} from './waterfront-geo.js';
import {corridorPolyline} from './toronto-city.js';
import {placeKind,drawPlaceIcon,drawObjectiveRing} from './map-icons.js';
import {latLonToLocal,localToLatLon} from './geo.js';
import {HIGH_PARK_GATE,WOODBINE_ORIGIN} from './regions.js';

// Spec 0131: Woodbine Beach in the city's own frame (it is a separate scene, 4 km past the end of the walkable corridor).
export const WOODBINE_TARGET={id:'woodbine-beach',name:'Woodbine Beach',full:'Woodbine Beach',address:'Lake Shore · The Beaches',place:true,remote:true,get entrance(){return WOODBINE_ON_CITY_MAP;}};
export const WOODBINE_ON_CITY_MAP=latLonToLocal(...(({lat,lon})=>[lat,lon])(localToLatLon([232,33],WOODBINE_ORIGIN)),HIGH_PARK_GATE);

// Spec 0018: in Toronto the map frames the whole extract. Three states: the playable box (drawn in
// full), the surroundings (visual context only, from the sectors' overview streets) and what is not
// in the game (hatched). `arrivals`: [{name,full,entrance,destination,reached,next}].
// `heading`: the character's yaw (avatar.root.rotation.y); it faces local (−sin, −cos), see movement.js.
// Spec 0019: with the V4 corridor the map has two framings: `local` (1.6 km around her) and
// `corridor` (Keele to Union). Playable corridor sectors are drawn as playable and the district
// groups outlined. Spec 0043: the CN Tower district is playable, its landmarks drawn by outline.
const DISTRICTS=[
  {name:'Bloor W · Dufferin–Christie',stations:['lansdowne-station','dufferin-station','ossington-station','christie-station']},
  {name:'Annex · Bathurst–St George',stations:['bathurst-station','spadina-station','st-george-station']},
  {name:"Queen's Park · University Ave · Union",stations:['museum-station','queens-park-station','st-patrick-station','osgoode-station','st-andrew-station','union-station']},
  {name:'CN Tower district · Bremner Blvd',stations:['cn-tower']}, // spec 0043
  {name:'Exhibition Place · Fort York · Billy Bishop Airport',stations:['bmo-field','coca-cola-coliseum','princes-gates','cne-midway','billy-bishop:drop-off']}, // Spec 0133
  {name:'Downtown · Yonge St · King to Wellesley',stations:['king-station','queen-station','dundas-station','sankofa-square','college-station','kream','wellesley-station']}, // Spec 0119
  {name:'Yorkville · Bloor–Yonge · Rosedale',stations:['bay-station','bloor-yonge-station','rosedale-station']}, // Spec 0119
  {name:'Cabbagetown · Sherbourne to Castle Frank',stations:['sherbourne-station','castle-frank-station']}, // Spec 0119
  {name:'Midtown · Yonge & Eglinton',stations:['eglinton-station']}, // spec 0077
  {name:'North York Centre · Yonge & Sheppard',stations:['sheppard-yonge-station','north-york-centre-station']}, // spec 0109
  {name:'Riverdale Park · Broadview Ave',stations:['broadview-station','riverdale-park']}, // spec 0116
  {name:'Midtown · St Clair West · Parkwood',stations:['st-clair-west-station','parkwood-6']}, // spec 0077
  {name:'Casa Loma · Spadina Rd · Austin Terrace',stations:['casa-loma','spadina-museum']}, // spec 0085
  {name:'Chinatown · Spadina & Dundas · Baldwin St',stations:['chinatown','street-grill-bar','japanese-yakitori-izakaya']}, // spec 0083
  {name:'Waterfront · Queens Quay W',stations:['harbourfront-centre','hto-park','toronto-music-garden','love-park','harbour-square','jack-layton-ferry-terminal']}, // spec 0072
];

// Spec 0108: bounds of everything playable, with a margin, clamped to the extract.
function wholeFrame(world,city,sectors){
  const full=[...(city?.context?.bbox??world.bbox)];
  const playable=sectors.filter(sector=>sector.status==='playable');
  if(!playable.length)return full;
  const box=playable.reduce((b,s)=>[Math.min(b[0],s.bounds[0]),Math.min(b[1],s.bounds[1]),Math.max(b[2],s.bounds[2]),Math.max(b[3],s.bounds[3])],[...world.bbox]);
  const margin=250;
  return [Math.max(full[0],box[0]-margin),Math.max(full[1],box[1]-margin),Math.min(full[2],box[2]+margin),Math.min(full[3],box[3]+margin)];
}
const mapBounds=new WeakMap();
const baseCache=new WeakMap();
function mapIntersects(points,frame){
  let bounds=mapBounds.get(points);
  if(!bounds){
    bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(const [x,z] of points){
      bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);
      bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);
    }
    mapBounds.set(points,bounds);
  }
  return bounds[0]<=frame[2]&&bounds[2]>=frame[0]&&bounds[1]<=frame[3]&&bounds[3]>=frame[1];
}

// Spec 0137: the minimap turns so that the direction `up` (a yaw, the camera's) is at its top. The big map stays north up.
const MINIMAP_STEP=40;
export function drawLocalMap(canvas,world,portals,position,memories=[],arrivals=[],heading=null,{zoom='local',center=position,radius=800,navigation=null,jobMarkers=[],travelMarkers=[],up=0}={}){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height)return;
  const compact=zoom==='minimap';
  const ratio=Math.min(devicePixelRatio,2);
  const pixelsWide=Math.round(width*ratio),pixelsHigh=Math.round(height*ratio);
  if(canvas.width!==pixelsWide)canvas.width=pixelsWide;
  if(canvas.height!==pixelsHigh)canvas.height=pixelsHigh;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);

  const city=world.city?.overview?world.city:null;
  // The playable box with 140 m of its surroundings (inside the extract).
  const around=(b,c,m)=>[Math.max(c[0],b[0]-m),Math.max(c[1],b[1]-m),Math.min(c[2],b[2]+m),Math.min(c[3],b[3]+m)];
  const corridor=Boolean(city&&world.city.corridor);
  const sectors=corridor?world.city.sectors:[];
  // Spec 0108: the whole-map view frames the playable sectors (plus a margin), not the empty extract around them.
  const extent=compact?null:wholeFrame(world,city,sectors);
  const padding=compact?0:17;
  const aspect=(height-2*padding)/(width-2*padding);
  const [x,z]=position,miniRadius=115;
  const localCenter=corridor&&zoom==='local'?center:null;
  const frame=compact?[x-miniRadius,z-miniRadius*aspect,x+miniRadius,z+miniRadius*aspect]:!corridor?(city?.context?.bbox?around(world.bbox,city.context.bbox,140):world.bbox):
    zoom==='corridor'?extent:
    [localCenter[0]-radius,localCenter[1]-radius*aspect,localCenter[0]+radius,localCenter[1]+radius*aspect];
  const [west,north,east,south]=frame;
  const scale=Math.max(.01,Math.min((width-2*padding)/(east-west),(height-2*padding)/(south-north)));
  const turnCos=compact?Math.cos(up):1,turnSin=compact?Math.sin(up):0;
  const xy=([x,z])=>{
    const dx=(x-(west+east)/2)*scale,dz=(z-(north+south)/2)*scale;
    return [width/2+dx*turnCos-dz*turnSin,height/2+dx*turnSin+dz*turnCos];
  };
  const [left,top]=xy(world.bbox.slice(0,2)),[right,bottom]=xy(world.bbox.slice(2));
  // Spec 0131: where the beach pin stands on this map (whole-map view only).
  let beachPin=null,beachOff=false;
  if(corridor&&zoom==='corridor'){
    const [bx,by]=xy(WOODBINE_ON_CITY_MAP),inset=22;
    beachPin=[Math.min(width-inset-60,Math.max(inset,bx)),Math.min(height-inset-12,Math.max(inset+8,by))];
    beachOff=bx>width||bx<0||by>height||by<0;
  }
  // The still part of the map, always painted north up.
  const paintBase=(ctx,width,height,frame,xy)=>{
  const [west,north,east,south]=frame;
  const [left,top]=xy(world.bbox.slice(0,2)),[right,bottom]=xy(world.bbox.slice(2));
  ctx.fillStyle='#e8ebd9';ctx.fillRect(0,0,width,height);
  if(city){
    // Not in the game: hatched; the surroundings: plain, with their streets.
    ctx.save();ctx.strokeStyle='#d3d4c6';ctx.lineWidth=1;
    if(!compact)for(let k=-height;k<width;k+=7){ctx.beginPath();ctx.moveTo(k,0);ctx.lineTo(k+height,height);ctx.stroke();}
    ctx.restore();
    const [cl,ct]=xy([west,north]),[cr,cb]=xy([east,south]);
    ctx.fillStyle='#eceee2';ctx.fillRect(cl,ct,cr-cl,cb-ct);
    ctx.lineCap='round';ctx.lineJoin='round';
    // Spec 0019: playable corridor sectors (walkable); `reserved` (hatched) is no longer produced (0043).
    for(const sector of sectors){
      if(compact&&(sector.bounds[0]>east||sector.bounds[2]<west||sector.bounds[1]>south||sector.bounds[3]<north))continue;
      const [l,t]=xy(sector.bounds.slice(0,2)),[r,b]=xy(sector.bounds.slice(2));
      if(sector.status==='playable'&&(sector.corridor||city.mapDetail)){ctx.fillStyle='#dce2cd';ctx.fillRect(l,t,r-l+.5,b-t+.5);}
      else if(sector.status==='reserved'){
        ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();ctx.fillStyle='#efe3dc';ctx.fillRect(l,t,r-l,b-t);
        ctx.strokeStyle='#dcbdb2';for(let k=l-(b-t);k<r;k+=5){ctx.beginPath();ctx.moveTo(k,b);ctx.lineTo(k+(b-t),t);ctx.stroke();}ctx.restore();
      }
    }
    const roadScale=corridor&&zoom==='corridor'?.6:1;
    // Spec 0072: Lake Ontario, the parks and the waterside decks, under the streets.
    const waterfront=world.city.waterfront;
    const shape=(points,fill)=>{ctx.beginPath();points.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
    if(waterfront){
      shape(waterfront.water,'#8fc3d6');
      for(const park of waterfront.parks)shape(park.points,'#b7cb9b');
      for(const beach of waterfront.beaches)shape(beach.points,'#e6d39c');
      for(const building of waterfront.buildings)shape(building.points,'#baaa97');
      for(const deck of waterfront.decks)shape(deckRing(deck),'#b98c5e');
      for(const pier of waterfront.piers)if(pier.walkable)shape(pier.points,'#b98c5e');
    }
    for(const road of city.overview.roads){
      // Spec 0108: sidewalks and side streets are sub-pixel when the whole map is on screen.
      if(scale<.12&&(road.walk||!['primary','secondary','tertiary'].includes(road.highway)))continue;
      if(!mapIntersects(road.points,frame))continue;
      ctx.beginPath();road.points.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));
      ctx.strokeStyle=road.walk?'#e3e1d3':'#cfd1c2';ctx.lineWidth=(road.walk?.7:['primary','secondary'].includes(road.highway)?2.6:1.1)*roadScale;ctx.stroke();
    }
    // Spec 0092: one cartographic style for every imported playable sector.
    const tiles=(city.mapDetail?.tiles??[]).filter(tile=>tile.bounds[0]<=east&&tile.bounds[2]>=west&&tile.bounds[1]<=south&&tile.bounds[3]>=north);
    const detailFills={green:'#b7cb9b',water:'#9dc9c7',building:'#baaa97',landmark:'#baaa97',plaza:'#e3ddcc'};
    // Spec 0108: layers too fine for the zoom are skipped.
    const minimumScale={building:.09,landmark:.09,path:.2,plaza:.09};
    for(const kind of ['green','water','plaza','building','landmark','road','path','rail']){
      if(scale<(minimumScale[kind]??0))continue;
      // One path per polygon: a single giant path per layer made the first zoom freeze for seconds on a real GPU canvas.
      for(const tile of tiles)for(const points of tile.layers[kind]??[]){
        ctx.beginPath();
        for(let i=0;i<points.length;i+=2){const p=xy([points[i],points[i+1]]);if(i)ctx.lineTo(...p);else ctx.moveTo(...p);}
        if(detailFills[kind]){ctx.closePath();ctx.fillStyle=detailFills[kind];ctx.fill();}
        else{
          ctx.strokeStyle=kind==='rail'?'#a18b78':'#fcf7e6';
          ctx.lineWidth=kind==='road'?Math.max(.8,Math.min(3,9*scale)):kind==='path'?Math.max(.5,Math.min(1.4,2*scale)):.7;
          ctx.stroke();
        }
      }
    }
    if(!compact&&scale>.15){
      const named=new Set(),occupied=[];
      ctx.font='600 9px system-ui';ctx.textAlign='center';
      for(const tile of tiles)for(const [name,x,z,direction,length] of tile.names??[]){
        if(named.has(name)||length*scale<28)continue;
        const [px,py]=xy([x,z]),w=ctx.measureText(name).width+12;
        if(px<0||px>width||py<0||py>height||occupied.some(([a,b,c])=>Math.abs(px-a)<(w+c)/2&&Math.abs(py-b)<22))continue;
        let angle=direction;if(angle>Math.PI/2)angle-=Math.PI;if(angle<-Math.PI/2)angle+=Math.PI;
        ctx.save();ctx.translate(px,py);ctx.rotate(angle);ctx.lineWidth=3;ctx.strokeStyle='#fbf8ee';ctx.strokeText(name,0,-3);ctx.fillStyle='#5d6f58';ctx.fillText(name,0,-3);ctx.restore();
        named.add(name);occupied.push([px,py,w]);
      }
    }
    // District groups (illustrative outlines around their stations, 160 m out).
    if(corridor&&!compact)for(const d of DISTRICTS){
      const pts=arrivals.filter(a=>d.stations.includes(a.id)).map(a=>a.entrance);if(!pts.length)continue;
      const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
      const [l,t]=xy([Math.min(...xs)-160,Math.min(...zs)-160]),[r,b]=xy([Math.max(...xs)+160,Math.max(...zs)+160]);
      ctx.setLineDash([3,4]);ctx.strokeStyle='#8a9a83';ctx.lineWidth=1;ctx.strokeRect(l,t,r-l,b-t);ctx.setLineDash([]);
    }
  }
  ctx.fillStyle='#dce2cd';ctx.fillRect(left,top,right-left,bottom-top);
  ctx.save();
  ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
  const fills={green:'#b7cb9b',sand:'#e6d39c',water:'#9dc9c7',building:'#baaa97',sport:'#a6b87b'}; // spec 0131: sand
  for(const kind of ['green','sand','sport','water','building','path','rail']){
    for(const feature of world.features){
      if(feature.kind!==kind||!feature.points.length||compact&&!mapIntersects(feature.points,frame))continue;
      ctx.beginPath();
      feature.points.forEach((point,i)=>{
        const [x,y]=xy(point);
        if(i)ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
      });
      if(fills[kind]){
        ctx.closePath();ctx.fillStyle=fills[kind];ctx.fill();
      }else{
        ctx.lineJoin='round';ctx.lineCap='round';
        ctx.strokeStyle=kind==='rail'?'#a18b78':'#fcf7e6';
        ctx.lineWidth=['primary','secondary','residential'].includes(feature.tags?.highway)?3:1.4;
        ctx.stroke();
      }
    }
  }
  if(world.city){
    const route=corridorPolyline(world);
    if(route){
      ctx.beginPath();route.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));
      ctx.setLineDash([5,4]);ctx.strokeStyle='#b75d70';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([]);
    }
  }
  ctx.restore();
  if(!city?.mapDetail){ctx.strokeStyle=city?'#5f7a5a':'#9faa90';ctx.lineWidth=city?1.6:1;ctx.strokeRect(left,top,right-left,bottom-top);}
  };
  const cached=baseCache.get(canvas);
  const fresh=key=>cached?.world===world&&cached.detail===city?.mapDetail&&cached.key===key;
  const keep=(key,surface)=>baseCache.set(canvas,{world,detail:city?.mapDetail,key,canvas:surface});
  if(compact){
    // Spec 0137: a north-up square larger than the minimap is painted once per MINIMAP_STEP metres; turning and walking only move it.
    const cx=Math.round(x/MINIMAP_STEP)*MINIMAP_STEP,cz=Math.round(z/MINIMAP_STEP)*MINIMAP_STEP;
    const half=Math.hypot(width,height)/2/scale+MINIMAP_STEP*.75,size=2*half*scale;
    const key=[canvas.width,canvas.height,zoom,cx,cz].join(',');
    const surface=cached?.canvas??canvas.ownerDocument.createElement('canvas');
    if(!fresh(key)){
      surface.width=surface.height=Math.ceil(size*ratio);
      const base=surface.getContext('2d');
      base.setTransform(surface.width/size,0,0,surface.height/size,0,0);
      paintBase(base,size,size,[cx-half,cz-half,cx+half,cz+half],([px,pz])=>[(px-cx+half)*scale,(pz-cz+half)*scale]);
      keep(key,surface);
    }
    ctx.save();ctx.translate(width/2,height/2);ctx.rotate(up);
    ctx.drawImage(surface,(cx-half-x)*scale,(cz-half-z)*scale,size,size);
    ctx.restore();
  }else{
    const key=[canvas.width,canvas.height,zoom,...frame].join(',');
    if(fresh(key))ctx.drawImage(cached.canvas,0,0,width,height);
    else{
      paintBase(ctx,width,height,frame,xy);
      const surface=cached?.canvas??canvas.ownerDocument?.createElement('canvas');
      if(surface){
        surface.width=canvas.width;surface.height=canvas.height;
        surface.getContext('2d').drawImage(canvas,0,0);
        keep(key,surface);
      }
    }
  }
  // Spec 0108: labels are queued and drawn by priority; one that would overlap a label already placed, or repeat
  // a name already on the map, is dropped. At any zoom the most useful names stay readable.
  const queued=[];
  const label=(text,point,{color='#3e5346',size=10,align='center',angle=0,anywhere=false,priority=1,marker=null}={})=>{
    const [x,y]=xy(point);if(!anywhere&&(x<left||x>right||y<top||y>bottom))return;
    queued.push({text,x,y,color,size,align,angle,priority,order:queued.length,marker:marker&&xy(marker)});
  };
  const flushLabels=()=>{
    // Spec 0108: icons are obstacles too: labels never sit on the player, a station square or a place marker.
    const icon=([px,py],r=9)=>[px-r,py-r,px+r,py+r];
    const icons=[icon(xy(position),10),...portals.map(p=>icon(xy(p.position))),...arrivals.map(a=>icon(xy(a.entrance),8))],placed=[],seen=new Set();
    const hits=(rect,list)=>list.some(r=>rect[0]<r[2]&&rect[2]>r[0]&&rect[1]<r[3]&&rect[3]>r[1]);
    for(const item of queued.sort((a,b)=>b.priority-a.priority||a.order-b.order)){
      const {text,color,size,angle,priority,marker}=item;
      const name=text.replace(/^✓ /,'');
      if(item.x<-40||item.x>width+40||item.y<-20||item.y>height+20||seen.has(name))continue;
      ctx.font=`700 ${size}px system-ui`;
      const w=(ctx.measureText(text)?.width??text.length*size*.6)+4,h=size+3;
      // A place's name tries above its icon, then below, then to either side, before it is dropped.
      const spots=[[item.x,item.y,item.align]];
      if(marker){const [mx,my]=marker;spots.push([mx,my+8+size,'center'],[mx+10,my+4,'left'],[mx-10,my+4,'right']);}
      let spot=null;
      // Pass 0 avoids labels and icons; pass 1 (stations and landmarks only) accepts sitting beside an icon, never over a label.
      for(const pass of priority>=4?[0,1]:[0]){
        for(const [x,y,align] of spots){
          const x0=align==='right'?x-w:align==='left'?x:x-w/2,rect=[x0,y-h,x0+w,y+2];
          if(priority<6&&(hits(rect,placed)||pass===0&&hits(rect,icons)))continue;
          spot={x,y,align,rect};break;
        }
        if(spot)break;
      }
      if(!spot)continue;
      placed.push(spot.rect);seen.add(name);
      ctx.save();ctx.translate(spot.x,spot.y);ctx.rotate(angle);ctx.font=`700 ${size}px system-ui`;ctx.textAlign=spot.align;
      ctx.lineWidth=3;ctx.strokeStyle='#fbf8eecc';ctx.strokeText(text,0,0);ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
    }
    queued.length=0;
  };
  if(!compact&&world.city&&!city){
    // Older snapshot without the sector overview (spec 0015 layout).
    const station=world.city.station;
    label('Bloor St W',[-100,-128],{angle:-.29});
    label('High Park Ave',[-48,-235],{angle:1.27});
    const [sx,sy]=xy(station.entrance.position);
    ctx.fillStyle='#da291c';ctx.fillRect(sx-5,sy-5,10,10);ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.strokeRect(sx-5,sy-5,10,10);
    label('High Park station',[station.entrance.position[0]-4,station.entrance.position[1]-9],{color:'#9b2418',align:'right'});
    flushLabels();
  }
  if(city&&!compact){
    const named=world.features.filter(f=>f.kind==='path'&&f.tags?.name&&['primary','secondary','tertiary','residential'].includes(f.tags.highway))
      .map(f=>({name:f.tags.name,points:f.points}));
    // Street names where each named street crosses the playable box, along the street.
    for(const name of zoom==='corridor'&&corridor?[]:['Bloor Street West','Keele Street','Dundas Street West','High Park Avenue','Parkside Drive','Indian Road','Indian Grove','Quebec Avenue']){
      const lines=named.filter(r=>r.name===name);
      let best=null;
      for(const r of lines)for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],[w,n,e,so]=world.bbox;
        if(m[0]<w||m[0]>e||m[1]<n||m[1]>so)continue;
        const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(!best||l>best.l)best={l,m,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
      }
      if(!best)continue;
      let angle=best.angle;if(angle>Math.PI/2)angle-=Math.PI;if(angle<-Math.PI/2)angle+=Math.PI;
      label(name.replace('Street','St').replace('Avenue','Ave').replace('Drive','Dr').replace('Road','Rd').replace(' West',' W'),best.m,{angle,size:9});
    }
    label('High Park ↓',[world.city.station.entrance.position[0]-20,world.bbox[3]+24],{color:'#3f6b4c',size:11,anywhere:true});
    // Spec 0043: the district's landmarks, from their OSM outlines (the SkyWalk as its line).
    for(const l of world.city.landmarks?.landmarks??[]){
      ctx.beginPath();l.points.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));
      if(l.id==='skywalk'){ctx.setLineDash([2,2]);ctx.strokeStyle='#7f8f99';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);continue;}
      ctx.closePath();ctx.fillStyle=l.walkable?'#b9d3a4':l.id==='rod-robbie-bridge'?'#c9ccc0':'#cbc6b8';ctx.fill();ctx.strokeStyle='#8f8a7c';ctx.lineWidth=1;ctx.stroke();
      if(l.id==='cn-tower'||l.id==='rod-robbie-bridge'||l.id==='the-parker')continue; // spec 0078: The Parker is named by its discovery marker
      if(/shopfronts/i.test(l.name))continue; // spec 0105: dozens of unnamed strips, one label each, buried the map
      const c=l.points.slice(0,-1).reduce((m,p,_,r)=>[m[0]+p[0]/r.length,m[1]+p[1]/r.length],[0,0]);
      label(l.id==='roundhouse'?'Roundhouse':l.id==='ripleys-aquarium'?"Ripley's":l.name,c,{color:l.walkable?'#3f6b4c':'#6d6658',size:9,anywhere:corridor,priority:2});
    }
    if(world.city.waterfront){
      label('Lake Ontario',[position[0],2050],{color:'#2d6076',size:11,anywhere:true,priority:6});
      label('Queens Quay W',[6330,1505],{angle:-.25,size:9,anywhere:true,priority:2});
    }
    for(const arrival of arrivals){
      const [sx,sy]=xy(arrival.entrance);
      if(arrival.place){
        // Spec 0072: a place of the waterfront; spec 0130: its badge by kind.
        drawPlaceIcon(ctx,placeKind(arrival),sx,sy,8,{done:arrival.reached});
        if(corridor&&zoom!=='corridor')label((arrival.reached?'✓ ':'')+arrival.name,[arrival.entrance[0],arrival.entrance[1]-12/Math.min(1,scale)],{color:'#1f5960',anywhere:true,priority:arrival.next?5:3,marker:arrival.entrance});
        continue;
      }
      if(arrival.landmark){
        // Spec 0043: a landmark discovery, the tower's silhouette instead of a station square.
        drawPlaceIcon(ctx,placeKind(arrival),sx,sy,9,{done:arrival.reached}); // spec 0130
        label((arrival.reached?'✓ ':'')+arrival.full,[arrival.entrance[0],arrival.entrance[1]-18/Math.min(1,scale)],{color:'#93475b',size:11,anywhere:true,priority:arrival.next?5:4,marker:arrival.entrance});
        if(arrival.next){const [dx,dy]=xy(arrival.destination);drawObjectiveRing(ctx,dx,dy,15);}
        continue;
      }
      if(arrival.id==='union-station'){
        // The main destination: a larger marker with a star.
        ctx.beginPath();ctx.arc(sx,sy,9,0,Math.PI*2);ctx.fillStyle='#b75d70';ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.stroke();
        ctx.fillStyle='#fffaf0';ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillText('★',sx,sy+4);
        label((arrival.reached?'✓ ':'')+'Union Station',[arrival.entrance[0],arrival.entrance[1]-16/scale],{color:'#93475b',size:11,anywhere:true,priority:6,marker:arrival.entrance});
        continue;
      }
      drawPlaceIcon(ctx,placeKind(arrival),sx,sy,8,{done:arrival.reached}); // spec 0130
      label((arrival.reached?'✓ ':'')+arrival.name,[arrival.entrance[0],arrival.entrance[1]-12/Math.min(1,scale)],{color:arrival.reached?'#4d5f51':'#9b2418',anywhere:corridor,priority:arrival.next?5:4,marker:arrival.entrance});
      if(arrival.next){const [dx,dy]=xy(arrival.destination);drawObjectiveRing(ctx,dx,dy,14);}
    }
    // Spec 0131: the beach, at its real place. Past the frame it is pinned to the edge, like a signpost.
    if(beachPin){
      const [px,py]=beachPin,off=beachOff;
      drawPlaceIcon(ctx,'beach',px,py,9,{done:false});
      ctx.save();ctx.font='700 10px system-ui';ctx.textAlign='right';ctx.fillStyle='#8a5a12';
      ctx.fillText('Woodbine Beach',px-14,py-2);ctx.font='600 9px system-ui';ctx.fillStyle='#6d6658';ctx.fillText(off?'→ Line 2 · Woodbine':'Line 2 · Woodbine',px-14,py+9);
      ctx.restore();
    }
    // Spec 0108: district names go through the same overlap check as every other label (lowest priority).
    if(corridor)for(const d of DISTRICTS){
      const pts=arrivals.filter(a=>d.stations.includes(a.id)).map(a=>a.entrance);if(!pts.length)continue;
      label(d.name,[Math.min(...pts.map(p=>p[0]))-160,Math.min(...pts.map(p=>p[1]))-160],{color:'#5d6f58',size:9,align:'left',anywhere:true,priority:0});
    }
    flushLabels();
    // Key of the three states, bottom left.
    const key=[['#dce2cd','Playable area'],['#eceee2','Visual context'],...(world.city.landmarks?[['#cbc6b8','Landmarks']]:[]),[null,'Not built yet']];
    ctx.font='600 9px system-ui';ctx.textAlign='left';
    key.forEach(([fill,text],i)=>{
      const x=8,y=height-10-(key.length-1-i)*13;
      if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y-8,10,9);}
      else{ctx.fillStyle='#e8ebd9';ctx.fillRect(x,y-8,10,9);ctx.strokeStyle='#bfc0b2';ctx.beginPath();ctx.moveTo(x,y+1);ctx.lineTo(x+9,y-8);ctx.stroke();}
      ctx.strokeStyle='#9faa90';ctx.lineWidth=1;ctx.strokeRect(x,y-8,10,9);
      ctx.lineWidth=3;ctx.strokeStyle='#fbf8eecc';ctx.strokeText(text,x+14,y);ctx.fillStyle='#3e5346';ctx.fillText(text,x+14,y);
    });
  }

  // Spec 0130: the places near her also carry their badge on the minimap, small.
  if(compact)for(const arrival of arrivals){
    if(!arrival.entrance)continue;
    const [px,py]=xy(arrival.entrance);
    if(px<8||px>width-8||py<8||py>height-8)continue;
    drawPlaceIcon(ctx,arrival.id==='union-station'?'subway':placeKind(arrival),px,py,6,{done:arrival.reached});
  }
  // Spec 0211: High Park has no city layers, but its places (the hot dog carts) still carry their badge on the open map.
  if(!world.city&&!compact)for(const arrival of arrivals){
    if(!arrival.entrance)continue;
    const [px,py]=xy(arrival.entrance);
    if(px<-10||px>width+10||py<-10||py>height+10)continue;
    drawPlaceIcon(ctx,placeKind(arrival),px,py,8,{done:arrival.reached});
  }
  const targets=arrivals.map(arrival=>({...arrival,pixel:xy(arrival.entrance)}));
  if(beachPin)targets.push({...WOODBINE_TARGET,pixel:beachPin}); // a signpost to the subway, not a walk
  if(navigation){
    const points=navigation.points??[];
    ctx.beginPath();
    points.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));
    ctx.strokeStyle='#fffaf0';ctx.lineWidth=6;ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle='#326fa0';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
    const [tx,ty]=xy(navigation.target.entrance);
    let x=Math.max(12,Math.min(width-12,tx)),y=Math.max(12,Math.min(height-12,ty));
    if(compact&&(x!==tx||y!==ty)){
      // Spec 0137: a target off the minimap sits on the edge in its true direction from her.
      const dx=tx-width/2,dy=ty-height/2;
      let k=Math.min((width/2-12)/Math.abs(dx),(height/2-12)/Math.abs(dy));
      if(dx>0)k=Math.min(k,Math.max((width/2-46)/dx,(height/2-36)/Math.abs(dy))); // clear of the N and M badges on the right
      x=width/2+dx*k;y=height/2+dy*k;
    }
    ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.strokeStyle='#326fa0';ctx.lineWidth=3;ctx.stroke();
    if(compact){
      const angle=Math.atan2(ty-y,tx-x);
      if(tx!==x||ty!==y){
        ctx.beginPath();ctx.moveTo(x+Math.cos(angle)*7,y+Math.sin(angle)*7);
        ctx.lineTo(x+Math.cos(angle+2.4)*6,y+Math.sin(angle+2.4)*6);
        ctx.lineTo(x+Math.cos(angle-2.4)*6,y+Math.sin(angle-2.4)*6);ctx.closePath();ctx.fillStyle='#326fa0';ctx.fill();
      }
    }else{
      ctx.font='700 12px system-ui';ctx.textAlign='left';ctx.fillStyle='#245277';
      ctx.fillText(navigation.target.name,12,32);
    }
  }
  function marker(point,{color,radius,square=false,offset=0}){
    const [x,y]=xy(point),at=Math.max(radius+2,Math.min(width-radius-2,x+offset));
    const row=Math.max(radius+2,Math.min(height-radius-2,y));
    if(offset){
      ctx.strokeStyle=color;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(at,row);ctx.stroke();
    }
    ctx.beginPath();
    if(square)ctx.rect(at-radius,row-radius,2*radius,2*radius);
    else ctx.arc(at,row,radius,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.stroke();
  }
  const close=(a,b,pixels)=>Math.hypot(a[0]-b[0],a[1]-b[1])*scale<pixels;
  for(const portal of portals.filter(p=>p.id!=='woodbine-beach:toronto'))marker(portal.position,{color:'#9b6b2f',radius:5,square:true,
    offset:close(portal.position,position,18)?17:0});
  // Spec 0131: the way out of Woodbine Beach is a TTC bus stop: a red "TTC" badge with its name, so it is easy to find.
  for(const portal of portals.filter(p=>p.id==='woodbine-beach:toronto')){
    const [x,y]=xy(portal.position);if(x<-20||x>width+20||y<-20||y>height+20)continue;
    const w=compact?24:28,h=compact?13:15;
    ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,4);ctx.fillStyle='#da291c';ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#fff';ctx.font=`800 ${compact?9:10}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TTC',x,y+.5);
    if(!compact){ctx.fillStyle='#7a1a12';ctx.font='700 11px system-ui';ctx.fillText('TTC bus · Woodbine Beach Loop',x,y-h/2-8);}
    ctx.textBaseline='alphabetic';
  }
  // Spec 0116: the travel portals (subway entrances, ferry gates, the park gate) as blue diamonds, on the map and the minimap.
  // Spec 0130: a diamond over a place badge would hide it; the badge already marks the entrance.
  const stationPixels=arrivals.filter(a=>a.entrance).map(a=>xy(a.entrance));
  for(const travel of travelMarkers){
    const [x,y]=xy(travel.at);if(x<-8||x>width+8||y<-8||y>height+8)continue;
    if(travel.kind==='bus'){ // Spec 0204: a bus stop is a red bus badge with its name
      drawPlaceIcon(ctx,'bus',x,y,compact?9:12);
      if(!compact&&travel.name){ctx.fillStyle='#7a1a12';ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillText(travel.name,x,y+24);}
      continue;
    }
    if(stationPixels.some(([sx,sy])=>Math.hypot(sx-x,sy-y)<14))continue;
    const r=compact?5:6;
    ctx.beginPath();ctx.moveTo(x,y-r-1);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r+1);ctx.lineTo(x-r,y);ctx.closePath();
    ctx.fillStyle='#3d82d6';ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=1.8;ctx.stroke();
  }
  for(const point of memories)marker(point,{color:'#b95164',radius:5,
    offset:close(point,position,18)||portals.some(portal=>close(portal.position,point,14))?-17:0});
  // Spec 0106 (V18): delivery jobs. A gold "?" is someone with work; the gold square with a check is where the parcel goes.
  for(const job of jobMarkers){
    const [x,y]=xy(job.at);if(x<-12||x>width+12||y<-12||y>height+12)continue;
    const r=compact?6:8;
    ctx.beginPath();if(job.kind==='receiver')ctx.rect(x-r,y-r,2*r,2*r);else ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fillStyle='#f7c948';ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#5b3b08';ctx.font=`900 ${r+3}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(job.kind==='receiver'?'✓':'?',x,y+.5);ctx.textBaseline='alphabetic';
  }
  // Spec 0018: the character's dot carries a pointer toward where she faces (north is up, or `up` on the minimap).
  const [playerX,playerY]=xy(position);
  const showPlayer=playerX>=0&&playerX<=width&&playerY>=0&&playerY<=height;
  if(showPlayer&&Number.isFinite(heading)){
    const [x,y]=xy(position),at=Math.max(9,Math.min(width-9,x)),row=Math.max(9,Math.min(height-9,y));
    const turned=heading-(compact?up:0),dx=-Math.sin(turned),dy=-Math.cos(turned),nx=-dy,ny=dx;
    ctx.beginPath();
    ctx.moveTo(at+dx*17,row+dy*17);
    ctx.lineTo(at+dx*4+nx*7,row+dy*4+ny*7);
    ctx.lineTo(at+dx*4-nx*7,row+dy*4-ny*7);
    ctx.closePath();
    ctx.fillStyle='#274c40';ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.lineJoin='round';ctx.stroke();
  }
  if(showPlayer)marker(position,{color:'#274c40',radius:7});
  ctx.fillStyle='#354639';ctx.font='700 12px system-ui';
  if(compact){
    // Spec 0137: the needle turns with the map and keeps pointing north.
    ctx.beginPath();ctx.roundRect(width-37,4,33,20,10);ctx.fillStyle='#fff8e6e6';ctx.fill();
    ctx.fillStyle='#354639';ctx.textAlign='center';ctx.fillText('N',width-13,18.5);
    ctx.save();ctx.translate(width-27,14);ctx.rotate(up);
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4.5,6);ctx.lineTo(0,3.2);ctx.lineTo(-4.5,6);ctx.closePath();ctx.fillStyle='#b75d70';ctx.fill();
    ctx.restore();
    return null;
  }
  ctx.textAlign='right';ctx.fillText('↑ N',width-8,15);
  return {
    targetAt(px,py){
      return targets.filter(t=>t.pixel[0]>=0&&t.pixel[0]<=width&&t.pixel[1]>=0&&t.pixel[1]<=height)
        .map(t=>({target:t,distance:Math.hypot(t.pixel[0]-px,t.pixel[1]-py)}))
        .filter(t=>t.distance<=15).sort((a,b)=>a.distance-b.distance)[0]?.target??null;
    },
    center:localCenter,middle:[(west+east)/2,(north+south)/2],scale,radius:(width-34)/(2*scale),
    pointAt(px,py){
      const x=(px-width/2)/scale+(west+east)/2;
      const z=(py-height/2)/scale+(north+south)/2;
      return x>=west&&x<=east&&z>=north&&z<=south?[x,z]:null;
    },
  };
}
