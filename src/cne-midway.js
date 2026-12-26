// Spec 0174: the CNE midway, the travelling carnival of the Canadian National Exhibition, on the open lot north of the Coca-Cola Coliseum
// (pure plan, no rendering: src/cne-midway-build.js draws it). SOURCE: the lot is OSM (parking, no buildings). ESTIMATED: everything on it
// (rides, booths, stalls, signs, colours); no photo is traced. It is a look, not a place to play: nothing here is an interaction.
//
// The midway lives in its own frame: `u` runs east-north-east along the long axis of the lot (the Princes' Blvd side), `v` runs across it to
// the south-south-east, `y` is up. The main lane is v = 0, 13.8 m wide, with the plaza of rides to the west and the games alley and the
// food row to the east. Every piece is listed here with its world position, so the sector that owns it, its collision and the test links
// all agree.
export const MIDWAY_ORIGIN=Object.freeze([3690,1790]);
export const MIDWAY_ANGLE=-18.4*Math.PI/180; // the long axis of the lot, as an angle of (x east, z south)
const COS=Math.cos(MIDWAY_ANGLE),SIN=Math.sin(MIDWAY_ANGLE);
export const AXIS_U=Object.freeze([COS,SIN]),AXIS_V=Object.freeze([-SIN,COS]);
// The yaw of a mesh whose own x runs along u (three.js turns local x to (cos yaw, -sin yaw); movement.js and the obstacles agree).
export const MIDWAY_YAW=-MIDWAY_ANGLE;
export const toWorld=(u,v)=>[MIDWAY_ORIGIN[0]+AXIS_U[0]*u+AXIS_V[0]*v,MIDWAY_ORIGIN[1]+AXIS_U[1]*u+AXIS_V[1]*v];
export const toLocal=(x,z)=>{const dx=x-MIDWAY_ORIGIN[0],dz=z-MIDWAY_ORIGIN[1];return [dx*AXIS_U[0]+dz*AXIS_U[1],dx*AXIS_V[0]+dz*AXIS_V[1]];};
export const sectorOf=(x,z,size=200)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;
// The yaw of a walker (0 faces north) looking along the world direction (dx, dz): she faces (-sin, -cos).
const lookYaw=(dx,dz)=>Math.round(Math.atan2(-dx,-dz)*1000)/1000;

export const LANE={halfWidth:6.9,from:-18,to:258};
export const BOOTH={width:5.6,depth:3.4,pitch:6.3};
export const STALL={width:6.2,depth:3.8,pitch:7.4};

// What each board says. The sign atlas (one canvas for all of them) is laid out from this list, in order.
export const SIGNS=Object.freeze([
  {id:'gate-west',text:'CNE MIDWAY',bg:'#b3202f',ink:'#fff4d6'},{id:'gate-games',text:'GAMES OF SKILL',bg:'#1b5fa8',ink:'#fff4d6'},
  {id:'gate-food',text:'FOOD & TREATS',bg:'#e8a317',ink:'#3a1b10'},
  {id:'ring-toss-a',text:'RING TOSS',bg:'#d7263d',ink:'#fff4d6'},{id:'ring-toss-b',text:'RING A BOTTLE',bg:'#7b3fa0',ink:'#fff4d6'},
  {id:'balloons-a',text:'BALLOON POP',bg:'#1d6fb8',ink:'#fff4d6'},{id:'balloons-b',text:'DART & WIN',bg:'#e8702a',ink:'#fff4d6'},
  {id:'hoops-a',text:'HOOPS',bg:'#2e9e5b',ink:'#fff4d6'},{id:'hoops-b',text:'FREE THROWS',bg:'#d7263d',ink:'#fff4d6'},
  {id:'cans-a',text:"KNOCK 'EM DOWN",bg:'#f2b705',ink:'#3a1b10'},{id:'cans-b',text:'CAN TOSS',bg:'#1d6fb8',ink:'#fff4d6'},
  {id:'ducks-a',text:'DUCK POND',bg:'#2a9ec9',ink:'#fff4d6'},{id:'ducks-b',text:'PICK A DUCK',bg:'#e8702a',ink:'#fff4d6'},
  {id:'donuts',text:'MINI DONUTS',bg:'#c9522d',ink:'#fff4d6'},{id:'corndogs',text:'CORN DOGS',bg:'#f2b705',ink:'#3a1b10'},
  {id:'lemonade',text:'LEMONADE',bg:'#f2d21b',ink:'#3a1b10'},{id:'candy',text:'COTTON CANDY',bg:'#e86aa6',ink:'#fff4d6'},
  {id:'popcorn',text:'POPCORN',bg:'#d7263d',ink:'#fff4d6'},{id:'fries',text:'FRESH FRIES',bg:'#2e9e5b',ink:'#fff4d6'},
  {id:'ice-cream',text:'ICE CREAM',bg:'#4fa3d9',ink:'#fff4d6'},{id:'apples',text:'CARAMEL APPLES',bg:'#7a2d3a',ink:'#fff4d6'},
  {id:'wheel',text:'SUPERWHEEL',bg:'#b3202f',ink:'#fff4d6'},{id:'carousel',text:'MERRY-GO-ROUND',bg:'#7b3fa0',ink:'#fff4d6'},
  {id:'swinger',text:'WAVE SWINGER',bg:'#1d6fb8',ink:'#fff4d6'},{id:'tower',text:'SKY DROP',bg:'#222a36',ink:'#ffd23f'},
  {id:'tickets',text:'TICKETS',bg:'#2e9e5b',ink:'#fff4d6'},{id:'striker',text:'HIGH STRIKER',bg:'#d7263d',ink:'#fff4d6'},
  {id:'pirate',text:'PIRATE SHIP',bg:'#222a36',ink:'#ffd23f'},{id:'bumper',text:'BUMPER CARS',bg:'#1d6fb8',ink:'#fff4d6'},
  {id:'funhouse',text:'FUN HOUSE',bg:'#7b3fa0',ink:'#ffe14d'},{id:'kiddie',text:'KIDDIE RIDES',bg:'#e86aa6',ink:'#fff4d6'},
]);
export const SIGN_COLUMNS=4,SIGN_ROWS=8,SIGN_TILE=[256,64];
// The rectangle of a sign in the atlas, as [u0, v0, u1, v1] in texture space (v up).
export function signRect(id){
  const i=SIGNS.findIndex(s=>s.id===id);if(i<0)return null;
  const col=i%SIGN_COLUMNS,row=Math.floor(i/SIGN_COLUMNS),pad=.002;
  return [col/SIGN_COLUMNS+pad,1-(row+1)/SIGN_ROWS+pad,(col+1)/SIGN_COLUMNS-pad,1-row/SIGN_ROWS-pad];
}

// The games of the alley, in the order they repeat down both sides. Each has two boards.
export const GAME_TYPES=Object.freeze([
  {type:'ring-toss',signs:['ring-toss-a','ring-toss-b']},{type:'balloons',signs:['balloons-a','balloons-b']},
  {type:'hoops',signs:['hoops-a','hoops-b']},{type:'cans',signs:['cans-a','cans-b']},{type:'ducks',signs:['ducks-a','ducks-b']},
]);
export const LAMP_POLES=Object.freeze([129.15,141.75,154.35,166.95,179.55,192.15,201,210.7,225.5,236.5]);
export const FOOD_STALLS=Object.freeze(['donuts','corndogs','lemonade','candy','popcorn','fries','ice-cream','apples']);

// Awning pairs, and the colours of the prizes (soft toys, balloons, rings).
export const AWNINGS=Object.freeze([[0xd7263d,0xf6f1e4],[0x1d6fb8,0xf6f1e4],[0xf2b705,0xf6f1e4],[0x2e9e5b,0xf6f1e4],[0x7b3fa0,0xf6f1e4],[0xe8702a,0xf6f1e4]]);
export const TOYS=Object.freeze([0xe85d75,0xf4c430,0x4fa3d9,0x7bc96f,0xb07cd8,0xf08a3c,0xf6a5c0,0x8fd3c9,0xc8864a,0xf2eee4]);

const box=(id,u,v,halfU,halfV,height,kind='district')=>{const [x,z]=toWorld(u,v);return {id,sector:sectorOf(x,z),kind,x,z,halfX:halfU,halfZ:halfV,yaw:MIDWAY_YAW,height};};
const disc=(id,u,v,radius,height,kind='district')=>{const [x,z]=toWorld(u,v);return {id,sector:sectorOf(x,z),kind,x,z,radius,height};};

// The whole midway: every piece with its local position, the world position and the sector that draws it, and its collision.
export function planMidway(){
  const items=[],obstacles=[];
  const add=item=>{const [x,z]=toWorld(item.u,item.v);items.push({...item,x,z,sector:sectorOf(x,z)});return item;};

  // The gateways: two banner pillars and a board across the lane.
  for(const [id,u,sign,w] of [['gate:west',-14,'gate-west',9],['gate:games',120,'gate-games',8.2],['gate:food',240,'gate-food',8.2]]){
    add({kind:'gate',id,u,v:0,sign,half:w});
    for(const s of [-1,1])obstacles.push(box(`${id}:pillar${s}`,u,s*w,.8,.8,7));
  }
  // The ticket booths at the west gateway.
  for(const s of [-1,1]){
    add({kind:'tickets',id:`tickets:${s}`,u:-5,v:s*11.5,yaw:s<0?0:Math.PI,sign:'tickets'});
    obstacles.push(box(`tickets:${s}`,-5,s*11.5,1.7,1.4,3));
  }
  // The rides of the plaza.
  add({kind:'wheel',id:'wheel',u:46,v:-26,radius:17,sign:'wheel'});
  obstacles.push(box('wheel:legs',46,-26,9.8,3.3,5),box('wheel:platform',46,-19.8,4.4,3.2,1.2));
  add({kind:'carousel',id:'carousel',u:88,v:-29,radius:9,sign:'carousel'});
  obstacles.push(disc('carousel',88,-29,10.2,8));
  add({kind:'swinger',id:'swinger',u:50,v:30,radius:8.6,sign:'swinger'});
  obstacles.push(disc('swinger',50,30,9.4,14));
  add({kind:'tower',id:'tower',u:98,v:30,radius:3,sign:'tower'});
  obstacles.push(disc('tower',98,30,3.4,38));
  // Beyond the alley: a pirate ship and a bumper-car hall to the north, a fun house with a clown face and the kiddie rides to the south.
  add({kind:'pirate',id:'pirate',u:152,v:-31,sign:'pirate'});
  obstacles.push(box('pirate:frame',152,-31,9.2,4.4,14),box('pirate:ship',152,-31,9,6,3));
  add({kind:'bumper',id:'bumper',u:197,v:-32,yaw:0,sign:'bumper'});
  obstacles.push(box('bumper',197,-32,12.2,8.2,6));
  add({kind:'funhouse',id:'funhouse',u:140,v:30,yaw:Math.PI,sign:'funhouse'});
  obstacles.push(box('funhouse',140,30,8,3.4,11));
  add({kind:'kiddie',id:'kiddie',u:184,v:30,yaw:Math.PI,radius:5.6,sign:'kiddie'});
  obstacles.push(disc('kiddie',184,30,6.8,5.5));
  add({kind:'striker',id:'striker',u:110,v:-11.5,yaw:0,sign:'striker'});
  obstacles.push(box('striker',110,-11.5,1.2,1.3,9));
  // The food stalls of the plaza (a taste of the row at the other end).
  [['donuts',10],['corndogs',17.4],['lemonade',24.8]].forEach(([sign,u],i)=>{
    add({kind:'stall',id:`stall:plaza-n${i}`,u,v:-15,yaw:0,sign,tone:i});obstacles.push(box(`stall:plaza-n${i}`,u,-15,STALL.width/2,STALL.depth/2,3.6));
  });
  [['popcorn',10],['candy',17.4],['ice-cream',24.8]].forEach(([sign,u],i)=>{
    add({kind:'stall',id:`stall:plaza-s${i}`,u,v:15,yaw:Math.PI,sign,tone:i+3});obstacles.push(box(`stall:plaza-s${i}`,u,15,STALL.width/2,STALL.depth/2,3.6));
  });
  // The games alley: twelve booths a side facing each other across the lane.
  for(let k=0;k<12;k++){
    const u=126+k*BOOTH.pitch,game=GAME_TYPES[k%GAME_TYPES.length];
    for(const s of [-1,1]){
      const id=`booth:${s<0?'n':'s'}${k}`,variant=(k+(s<0?0:2))%2;
      add({kind:'booth',id,u,v:s*8.7,yaw:s<0?0:Math.PI,type:game.type,sign:game.signs[variant],tone:k+(s<0?0:3)});
      obstacles.push(box(id,u,s*8.7,BOOTH.width/2,BOOTH.depth/2,3.6));
    }
  }
  // The food row beyond the second gateway's twin: four stalls a side.
  for(let k=0;k<4;k++){
    const u=207+k*STALL.pitch;
    for(const s of [-1,1]){
      const id=`stall:row-${s<0?'n':'s'}${k}`,sign=FOOD_STALLS[(k*2+(s<0?0:1))%FOOD_STALLS.length];
      add({kind:'stall',id,u,v:s*8.9,yaw:s<0?0:Math.PI,sign,tone:k+(s<0?1:4)});
      obstacles.push(box(id,u,s*8.9,STALL.width/2,STALL.depth/2,3.6));
    }
  }
  // Lamp poles holding the strings of lights down the alley and the row, one pair every two booths, and the street furniture of the plaza.
  // (in the gaps between booths and stalls, so no pole stands in front of a counter)
  for(const u of LAMP_POLES)add({kind:'lights',id:`lights:${u}`,u,v:0});
  for(const [u,v,yaw] of [[34,5.5,0],[70,5.5,0],[72,-6,Math.PI],[30,-7,Math.PI]])add({kind:'bench',id:`bench:${u}:${v}`,u,v,yaw});
  for(const [u,v] of [[28,8],[60,-6],[106,7],[118,-6],[255,6],[255,-6]])add({kind:'bin',id:`bin:${u}:${v}`,u,v});
  // The paving of the lane (a lighter, dustier strip over the lot's asphalt), cut into pieces of 8 m so each sector draws its own.
  for(let u=LANE.from;u<LANE.to;u+=8)add({kind:'lane',id:`lane:${u}`,u:u+4,v:0,length:Math.min(8,LANE.to-u)});
  return {items,obstacles};
}

// The test links: the west gateway looking down the lane, the Superwheel from the lane, and the entrance of the games alley.
export const MIDWAY_POINTS=Object.freeze({
  'cne-midway':{label:'CNE Midway',u:-9,v:0,look:[1,0]},
  'cne-superwheel':{label:'CNE Midway · Superwheel',u:46,v:-6,look:[0,-1]},
  'cne-games':{label:'CNE Midway · games alley',u:112,v:0,look:[1,0]},
  'cne-food-row':{label:'CNE Midway · food row',u:196,v:0,look:[1,0]},
});
export const midwayPoint=id=>{
  const p=MIDWAY_POINTS[id];if(!p)return null;
  const position=toWorld(p.u,p.v).map(n=>Math.round(n*100)/100),dir=[AXIS_U[0]*p.look[0]+AXIS_V[0]*p.look[1],AXIS_U[1]*p.look[0]+AXIS_V[1]*p.look[1]];
  return {id,label:p.label,position,yaw:lookYaw(...dir),landmark:id};
};
// `cne-midway` itself is listed with the other places of Exhibition Place (src/exhibition-place.js); these are the extra test links.
export const MIDWAY_MAIN='cne-midway';
export const midwayAnchors=()=>Object.keys(MIDWAY_POINTS).filter(id=>id!==MIDWAY_MAIN).map(midwayPoint);
