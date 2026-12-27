// Spec 0130: one small badge per kind of place, so a place is recognised on the map at a glance.
// The kind comes from the place's id and name, so a place added later gets an icon without extra work.
const RULES=[
  ['subway',/-station\b|^union-station|sankofa-square|subway|metro/],
  ['ferry',/ferry|dock\b|-dock$/],
  ['beach',/beach/],
  ['ride',/ferris|carousel|coaster|maze|farm|amusement|centreville|midway/],
  ['church',/church|chapel|cathedral|temple/],
  ['school',/collegiate|bishop-strachan|school|university|college|ec-toronto|athletics|field/],
  ['food',/hot-dog|grill|izakaya|kushi|restaurant|cafe|coffee|tim-hortons|pizza|bakery|diner|bar\b/],
  ['home',/parkwood|house|home|apartment/],
  ['civic',/library|community|centre-hall|city-hall|museum|gallery|centre$|harbourfront/],
  ['building',/the-parker|condos?|plaza|tower-hill|chinatown/],
  ['park',/park|garden|music|square|woods|ravine|lookout/],
  ['landmark',/tower|castle|casa-loma|lighthouse|statue|bridge|monument/],
];
export const PLACE_KINDS={
  subway:'#da291c',ferry:'#2f7d86',beach:'#d9a441',ride:'#b0527d',church:'#7d6a58',bus:'#c8102e',school:'#6a5aa8',
  food:'#d2693a',home:'#3b7ea1',civic:'#4f7a9a',building:'#7c8791',park:'#4f8f55',landmark:'#b75d70',place:'#2f7d86',
};
export function placeKind(place){
  const text=[place.id,place.landmark].filter(Boolean).join(' ').toLowerCase(),full=(place.full??place.name??'').toLowerCase();
  for(const [kind,pattern] of RULES)if(pattern.test(text)||pattern.test(full.replace(/\s+/g,'-')))return kind;
  return 'place';
}
const GLYPHS={
  subway(c){c.beginPath();c.roundRect(-5,-6,10,10,2.5);c.stroke();c.beginPath();c.moveTo(-5,-1);c.lineTo(5,-1);c.moveTo(-3,6.5);c.lineTo(-4.5,8);c.moveTo(3,6.5);c.lineTo(4.5,8);c.stroke();c.beginPath();c.arc(-2.4,1.8,.9,0,7);c.arc(2.4,1.8,.9,0,7);c.fill();},
  ferry(c){c.beginPath();c.moveTo(-7,2);c.lineTo(7,2);c.lineTo(4.5,7);c.lineTo(-4.5,7);c.closePath();c.fill();c.beginPath();c.moveTo(0,-8);c.lineTo(0,1);c.stroke();c.beginPath();c.moveTo(1.5,-7);c.lineTo(6,0);c.lineTo(1.5,0);c.closePath();c.fill();},
  beach(c){c.beginPath();c.arc(0,-1.5,4,0,7);c.fill();c.beginPath();c.moveTo(-8,4);c.quadraticCurveTo(-4,1,0,4);c.quadraticCurveTo(4,7,8,4);c.stroke();},
  ride(c){c.beginPath();c.arc(0,-1,6,0,7);c.stroke();c.beginPath();c.moveTo(-6,-1);c.lineTo(6,-1);c.moveTo(0,-7);c.lineTo(0,5);c.moveTo(-4.2,-5.2);c.lineTo(4.2,3.2);c.moveTo(4.2,-5.2);c.lineTo(-4.2,3.2);c.moveTo(-3,8);c.lineTo(0,-1);c.lineTo(3,8);c.stroke();},
  bus(c){c.beginPath();c.roundRect(-7,-6.5,14,11,2.2);c.fill();c.save();c.fillStyle=c.badge;c.fillRect(-5,-4.2,10,4);c.restore();c.beginPath();c.arc(-4,6,1.6,0,7);c.arc(4,6,1.6,0,7);c.fill();},
  church(c){c.beginPath();c.moveTo(0,-8);c.lineTo(0,8);c.moveTo(-5,-3);c.lineTo(5,-3);c.stroke();},
  school(c){c.beginPath();c.moveTo(0,-7);c.lineTo(8,-2.5);c.lineTo(0,2);c.lineTo(-8,-2.5);c.closePath();c.fill();c.beginPath();c.moveTo(-4.5,1);c.lineTo(-4.5,5);c.quadraticCurveTo(0,8,4.5,5);c.lineTo(4.5,1);c.stroke();},
  food(c){c.beginPath();c.moveTo(-3.5,-7);c.lineTo(-3.5,8);c.moveTo(-6,-7);c.lineTo(-6,-2);c.quadraticCurveTo(-3.5,1,-1,-2);c.lineTo(-1,-7);c.moveTo(3.5,8);c.lineTo(3.5,-7);c.quadraticCurveTo(7.5,-4,6.5,1);c.lineTo(3.5,1);c.stroke();},
  home(c){c.beginPath();c.moveTo(-8,0);c.lineTo(0,-7);c.lineTo(8,0);c.closePath();c.fill();c.fillRect(-5,0,10,7);},
  civic(c){c.beginPath();c.moveTo(-8,-3);c.lineTo(0,-8);c.lineTo(8,-3);c.closePath();c.fill();for(const x of [-5,-1.5,2,5.5])c.fillRect(x-.9,-2,1.8,8);c.fillRect(-8,6.5,16,1.8);},
  building(c){c.fillRect(-5,-8,10,16);c.save();c.fillStyle=c.badge;for(const y of [-5,-1,3])for(const x of [-2.6,.9])c.fillRect(x,y,1.8,2);c.restore();},
  park(c){c.beginPath();c.arc(0,-2.5,5.2,0,7);c.fill();c.fillRect(-1,2,2,6);},
  landmark(c){c.beginPath();c.moveTo(-1.2,-9);c.lineTo(1.2,-9);c.lineTo(2.2,2);c.lineTo(5,8);c.lineTo(-5,8);c.lineTo(-2.2,2);c.closePath();c.fill();c.beginPath();c.ellipse(0,-1,3.8,1.6,0,0,7);c.fill();},
  place(c){c.beginPath();c.arc(0,0,3,0,7);c.fill();},
};
// The next objective: a dashed gold ring around a place's badge (not a red alert circle).
export function drawObjectiveRing(ctx,x,y,radius=14){
  ctx.save();ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
  ctx.strokeStyle='#fffaf0';ctx.lineWidth=5;ctx.stroke();
  ctx.setLineDash([4,3]);ctx.strokeStyle='#c98a12';ctx.lineWidth=2.4;ctx.stroke();ctx.restore();
}
export const KIND_LABELS={subway:'Subway station',bus:'Bus stop',ferry:'Ferry',beach:'Beach',ride:'Ride or farm',church:'Church',school:'School',food:'Food',home:'Home',civic:'Library or centre',building:'Building',park:'Park or garden',landmark:'Landmark',place:'Other place'};
// Fills the map key with the same badges the map draws, one per kind, plus the objective ring.
export function renderPlaceKey(container,doc=document){
  const entry=(label,draw)=>{
    const span=doc.createElement('span'),canvas=doc.createElement('canvas');
    canvas.width=canvas.height=44;canvas.className='key-badge';canvas.setAttribute('aria-hidden','true');
    draw(canvas.getContext('2d'));span.append(canvas,label);return span;
  };
  const items=Object.keys(KIND_LABELS).map(kind=>entry(KIND_LABELS[kind],c=>drawPlaceIcon(c,kind,22,22,19)));
  items.push(entry('Next objective',c=>{c.save();c.scale(1.5,1.5);c.translate(0,0);drawObjectiveRing(c,14.7,14.7,10);c.restore();}));
  container.replaceChildren(...items);
}
// A round badge of the kind's colour with a white glyph. `done` softens it once the place is reached.
export function drawPlaceIcon(ctx,kind,x,y,radius=8,{done=false}={}){
  const color=PLACE_KINDS[kind]??PLACE_KINDS.place;
  ctx.save();ctx.translate(x,y);
  ctx.globalAlpha=done?.72:1;
  ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#fffaf0';ctx.lineWidth=Math.max(1.2,radius*.2);ctx.stroke();
  if(radius>=6){
    ctx.scale(radius/11.5,radius/11.5);
    ctx.fillStyle='#fffaf0';ctx.strokeStyle='#fffaf0';ctx.lineWidth=1.7;ctx.lineCap='round';ctx.lineJoin='round';ctx.badge=color;
    (GLYPHS[kind]??GLYPHS.place)(ctx);
    delete ctx.badge;
  }
  ctx.restore();
}
