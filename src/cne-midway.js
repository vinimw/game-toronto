// Spec 0174: the CNE midway, the travelling carnival of the Canadian National Exhibition, in the big parking lot on the east side of BMO Field
// (pure plan, no rendering: src/cne-midway-build.js draws it). SOURCE: the lot is OSM (an asphalt parking lot with its aisles, no buildings, no
// tracks) and the CNE's own map (theex.com/map) for what a fair has: a Superwheel, a kiddie midway, games, food, the Coliseum next door.
// ESTIMATED: the layout, every ride, booth, stall, sign and colour; no photo is traced. It is a look, not a place to play: nothing here is an interaction.
//
// The midway lives in its own frame: `u` runs along the lot from its north gate down to the south hedge (about 20 degrees east of south), `v` runs
// across it to the west-south-west (towards BMO Field), `y` is up. The main lane is v = 0, 13.8 m wide, with the plaza of the gate and the ticket
// booths at the north, the games alley in the middle, the food row at the south, and the rides on both sides of it. Every piece is listed here with
// its world position, so the sector that owns it, its collision and the test links all agree.
export const MIDWAY_ORIGIN=Object.freeze([3881.8,2020.2]);
export const MIDWAY_ANGLE=70*Math.PI/180; // the long axis of the lot, as an angle of (x east, z south)
const COS=Math.cos(MIDWAY_ANGLE),SIN=Math.sin(MIDWAY_ANGLE);
export const AXIS_U=Object.freeze([COS,SIN]),AXIS_V=Object.freeze([-SIN,COS]);
// The yaw of a mesh whose own x runs along u (three.js turns local x to (cos yaw, -sin yaw); movement.js and the obstacles agree).
export const MIDWAY_YAW=-MIDWAY_ANGLE;
export const toWorld=(u,v)=>[MIDWAY_ORIGIN[0]+AXIS_U[0]*u+AXIS_V[0]*v,MIDWAY_ORIGIN[1]+AXIS_U[1]*u+AXIS_V[1]*v];
export const toLocal=(x,z)=>{const dx=x-MIDWAY_ORIGIN[0],dz=z-MIDWAY_ORIGIN[1];return [dx*AXIS_U[0]+dz*AXIS_U[1],dx*AXIS_V[0]+dz*AXIS_V[1]];};
export const sectorOf=(x,z,size=200)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;
// The yaw of a walker (0 faces north) looking along the world direction (dx, dz): she faces (-sin, -cos).
const lookYaw=(dx,dz)=>Math.round(Math.atan2(-dx,-dz)*1000)/1000;

// The ground the fair stands on: the parking lot between its service roads, flattened (spec 0174, revisão 2) and drawn as lawn with paved
// paths. `FOOTPRINT` is the rectangle of the lot inside its ring of service roads; the ground is levelled over it and a little beyond.
export const FOOTPRINT=Object.freeze({u0:-14,u1:123,v0:-52,v1:52});
// The plane the lot is levelled to ([x0, z0, height at (x0, z0), slope per m in x, slope per m in z], the units of `ground.at`): the lot falls
// 1.4 m over its length in the HRDEM, and the plane follows that fall so the roads around it meet it without a step.
export const LEVEL_PLANE=Object.freeze([3880,2020,-29.5,.0017,-.0117]);
export const LANE={halfWidth:6.9,from:-14,to:122};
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
  {id:'gaming-garage',text:'GAMING GARAGE',bg:'#222a36',ink:'#7cf0ff'},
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
// Inside the Coca-Cola Coliseum (the south door of the hall opens at u = -49.4, v = -127 of this frame; src/exhibition-place.js has the door itself):
// the CNE Gaming Garage, an arcade, and a short alley of game booths, along the aisle that runs from the door straight into the hall.
export const HALL={aisleV:-127,doorU:-49.4,floor:{u0:-101,u1:-50.6,v0:-217,v1:-103},booths:{from:-62,count:5},arcade:{u0:-97,u1:-56}};
// The hall's floor in tiles of the same size as the ground's, each owned by the sector that holds its centre.
export function hallTiles(){
  const out=[],{u0,u1,v0,v1}=HALL.floor;
  for(let u=u0;u<u1;u+=TILE)for(let v=v0;v<v1;v+=TILE){
    const a=u,b=Math.min(u+TILE,u1),c=v,d=Math.min(v+TILE,v1),[x,z]=toWorld((a+b)/2,(c+d)/2);
    out.push({u0:a,u1:b,v0:c,v1:d,x,z,sector:sectorOf(x,z)});
  }
  return out;
}
export const LAMP_POLES=Object.freeze([40.15,52.75,65.35,77.95,98.7,113.5]);
export const FOOD_STALLS=Object.freeze(['donuts','corndogs','lemonade','candy','popcorn','fries','ice-cream','apples']);

// The paved ground, over the lawn: shapes in the midway's frame. `kind: 'rect'` is [u0, u1] x [v0, v1]; `'disc'` is a circle at (u, v).
// The lane and the plaza of the gate, the aprons in front of the booths and stalls, the paths along the two rows of rides, and one pad under
// each ride with the short path that joins it to the nearest path.
export const PAVING=Object.freeze([
  {id:'lane',kind:'rect',u0:-14,u1:122,v0:-6.9,v1:6.9,tone:0},
  {id:'forecourt',kind:'rect',u0:-14,u1:31,v0:-20,v1:20,tone:1},
  {id:'path:w',kind:'rect',u0:31,u1:122,v0:15,v1:19,tone:1},{id:'path:e',kind:'rect',u0:31,u1:122,v0:-19,v1:-15,tone:1},
  {id:'cross',kind:'rect',u0:84,u1:92,v0:-19,v1:19,tone:1},
  {id:'apron:games-w',kind:'rect',u0:33,u1:86,v0:6.9,v1:12.6,tone:2},{id:'apron:games-e',kind:'rect',u0:33,u1:86,v0:-12.6,v1:-6.9,tone:2},
  {id:'apron:food-w',kind:'rect',u0:90,u1:122,v0:6.9,v1:12.6,tone:2},{id:'apron:food-e',kind:'rect',u0:90,u1:122,v0:-12.6,v1:-6.9,tone:2},
  // the pads under the rides, east side (v < 0) and west side (v > 0), and their short paths
  {id:'pad:pirate',kind:'rect',u0:5,u1:31,v0:-43,v1:-25,tone:3},{id:'link:pirate',kind:'rect',u0:16,u1:20,v0:-26,v1:-19,tone:1},
  {id:'pad:swinger',kind:'disc',u:50,v:-33,r:12,tone:3},{id:'link:swinger',kind:'rect',u0:48,u1:52,v0:-22,v1:-18,tone:1},
  {id:'pad:wheel',kind:'rect',u0:73,u1:111,v0:-43,v1:-27,tone:3},{id:'link:wheel',kind:'rect',u0:90,u1:94,v0:-28,v1:-18,tone:1},
  {id:'pad:tower',kind:'disc',u:117,v:-31,r:6,tone:3},{id:'link:tower',kind:'rect',u0:115,u1:119,v0:-26,v1:-18,tone:1},
  {id:'pad:bumper',kind:'rect',u0:5,u1:35,v0:24,v1:44,tone:3},{id:'link:bumper',kind:'rect',u0:18,u1:22,v0:19,v1:25,tone:1},
  {id:'pad:funhouse',kind:'rect',u0:37,u1:59,v0:28,v1:40,tone:3},{id:'link:funhouse',kind:'rect',u0:46,u1:50,v0:18,v1:29,tone:1},
  {id:'pad:carousel',kind:'disc',u:76,v:34,r:12.5,tone:3},{id:'link:carousel',kind:'rect',u0:74,u1:78,v0:18,v1:22,tone:1},
  {id:'pad:kiddie',kind:'disc',u:100,v:31,r:9,tone:3},{id:'link:kiddie',kind:'rect',u0:98,u1:102,v0:18,v1:23,tone:1},
]);
// Does a paved shape (grown by `grow` metres) hold (u, v)?
export const onPaving=(u,v,grow=0)=>PAVING.some(p=>p.kind==='disc'?Math.hypot(u-p.u,v-p.v)<=p.r+grow:u>=p.u0-grow&&u<=p.u1+grow&&v>=p.v0-grow&&v<=p.v1+grow);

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
  for(const [id,u,sign,w] of [['gate:west',2,'gate-west',9],['gate:games',31,'gate-games',8.2],['gate:food',90,'gate-food',8.2]]){
    add({kind:'gate',id,u,v:0,sign,half:w});
    for(const s of [-1,1])obstacles.push(box(`${id}:pillar${s}`,u,s*w,.8,.8,7));
  }
  // The ticket booths at the north gateway.
  for(const s of [-1,1]){
    add({kind:'tickets',id:`tickets:${s}`,u:-6,v:s*11.5,yaw:s<0?0:Math.PI,sign:'tickets'});
    obstacles.push(box(`tickets:${s}`,-6,s*11.5,1.7,1.4,3));
  }
  // The rides, east side of the lane (v < 0)...
  add({kind:'pirate',id:'pirate',u:18,v:-34,sign:'pirate'});
  obstacles.push(box('pirate:frame',18,-34,9.2,4.4,14),box('pirate:ship',18,-34,9,6,3));
  add({kind:'swinger',id:'swinger',u:50,v:-33,radius:8.6,sign:'swinger'});
  obstacles.push(disc('swinger',50,-33,9.4,14));
  add({kind:'wheel',id:'wheel',u:92,v:-35,radius:17,sign:'wheel'});
  obstacles.push(box('wheel:legs',92,-35,9.8,3.3,5),box('wheel:platform',92,-28.8,4.4,3.2,1.2));
  add({kind:'tower',id:'tower',u:117,v:-31,radius:3,sign:'tower'});
  obstacles.push(disc('tower',117,-31,3.4,38));
  // ...and the west side (v > 0), towards BMO Field.
  add({kind:'bumper',id:'bumper',u:20,v:34,yaw:Math.PI,sign:'bumper'});
  obstacles.push(box('bumper',20,34,12.2,8.2,6));
  add({kind:'funhouse',id:'funhouse',u:48,v:34,yaw:Math.PI,sign:'funhouse'});
  obstacles.push(box('funhouse',48,34,8,3.4,11));
  add({kind:'carousel',id:'carousel',u:76,v:34,radius:9,sign:'carousel'});
  obstacles.push(disc('carousel',76,34,10.2,8));
  add({kind:'kiddie',id:'kiddie',u:100,v:31,yaw:Math.PI,radius:5.6,sign:'kiddie'});
  obstacles.push(disc('kiddie',100,31,6.8,5.5));
  add({kind:'striker',id:'striker',u:26,v:-10.5,yaw:0,sign:'striker'});
  obstacles.push(box('striker',26,-10.5,1.2,1.3,9));
  // The food stalls of the plaza (a taste of the row at the south end).
  [['donuts',8],['corndogs',15.4],['lemonade',22.8]].forEach(([sign,u],i)=>{
    add({kind:'stall',id:`stall:plaza-n${i}`,u,v:-15,yaw:0,sign,tone:i});obstacles.push(box(`stall:plaza-n${i}`,u,-15,STALL.width/2,STALL.depth/2,3.6));
  });
  [['popcorn',8],['candy',15.4],['ice-cream',22.8]].forEach(([sign,u],i)=>{
    add({kind:'stall',id:`stall:plaza-s${i}`,u,v:15,yaw:Math.PI,sign,tone:i+3});obstacles.push(box(`stall:plaza-s${i}`,u,15,STALL.width/2,STALL.depth/2,3.6));
  });
  // The games alley: eight booths a side facing each other across the lane.
  for(let k=0;k<8;k++){
    const u=37+k*BOOTH.pitch,game=GAME_TYPES[k%GAME_TYPES.length];
    for(const s of [-1,1]){
      const id=`booth:${s<0?'n':'s'}${k}`,variant=(k+(s<0?0:2))%2;
      add({kind:'booth',id,u,v:s*8.7,yaw:s<0?0:Math.PI,type:game.type,sign:game.signs[variant],tone:k+(s<0?0:3)});
      obstacles.push(box(id,u,s*8.7,BOOTH.width/2,BOOTH.depth/2,3.6));
    }
  }
  // The food row beyond the second gateway: four stalls a side.
  for(let k=0;k<4;k++){
    const u=95+k*STALL.pitch;
    for(const s of [-1,1]){
      const id=`stall:row-${s<0?'n':'s'}${k}`,sign=FOOD_STALLS[(k*2+(s<0?0:1))%FOOD_STALLS.length];
      add({kind:'stall',id,u,v:s*8.9,yaw:s<0?0:Math.PI,sign,tone:k+(s<0?1:4)});
      obstacles.push(box(id,u,s*8.9,STALL.width/2,STALL.depth/2,3.6));
    }
  }
  // Inside the Coliseum: the Gaming Garage. A board across the aisle, two rows of game booths facing each other, three rows of arcade cabinets
  // (one against the wall, two back to back) and strings of lights down the aisle.
  {
    const av=HALL.aisleV,hb=HALL.booths;
    add({kind:'gate',id:'hall:gate',u:-99,v:av,sign:'gaming-garage',half:8.2});
    for(const s of [-1,1])obstacles.push(box(`hall:gate:pillar${s}`,-99,av+s*8.2,.8,.8,7));
    for(let k=0;k<hb.count;k++){
      const u=hb.from-k*BOOTH.pitch,game=GAME_TYPES[(k+2)%GAME_TYPES.length];
      for(const s of [-1,1]){
        const id=`hall:booth:${s<0?'a':'b'}${k}`;
        add({kind:'booth',id,u,v:av+s*8.7,yaw:s<0?0:Math.PI,type:game.type,sign:game.signs[(k+(s<0?0:1))%2],tone:k+(s<0?2:5)});
        obstacles.push(box(id,u,av+s*8.7,BOOTH.width/2,BOOTH.depth/2,3.6));
      }
    }
    const a0=HALL.arcade.u0,a1=HALL.arcade.u1,mid=(a0+a1)/2,half=(a1-a0)/2;
    for(const [id,v,yaw,tone] of [['hall:arcade:wall',-106,Math.PI,0],['hall:arcade:islandA',-149.5,0,1],['hall:arcade:islandB',-151.3,Math.PI,2]]){
      add({kind:'arcade',id,u:mid,v,halfU:half,yaw,tone});
      obstacles.push(box(id,mid,v,half,.55,2.2));
    }
    const poles=Array.from({length:hb.count+1},(_,k)=>hb.from+BOOTH.pitch/2-k*BOOTH.pitch);
    poles.forEach((u,k)=>add({kind:'lights',id:`hall:lights:${k}`,u,v:av,next:k<poles.length-1?BOOTH.pitch:0}));
    for(const u of poles)for(const s of [-1,1])obstacles.push(box(`hall:lights:${u}:${s}`,u,av+s*7.05,.1,.1,5.5));
  }
  // Lamp poles holding the strings of lights down the alley and the row (in the gaps between booths and stalls, so no pole stands in front of
  // a counter), and the street furniture of the plaza and the paths.
  for(const u of LAMP_POLES)add({kind:'lights',id:`lights:${u}`,u,v:0});
  for(const [u,v,yaw] of [[-2,5.5,0],[-2,-5.5,Math.PI],[10,5.5,0],[10,-5.5,Math.PI],[36,17,Math.PI],[64,17,Math.PI],[36,-17,0],[64,-17,0],[104,-17,0],[104,17,Math.PI]])add({kind:'bench',id:`bench:${u}:${v}`,u,v,yaw});
  for(const [u,v] of [[28,8],[88,10],[88,-10],[6,17],[6,-17],[120,5],[120,-5],[60,20.5],[60,-20.5]])add({kind:'bin',id:`bin:${u}:${v}`,u,v});

  // The trees of the lawn: where the lawn is wide enough (clear of paving and of everything solid), in rows near the hedges and in groups.
  const solid=(u,v,r)=>obstacles.some(o=>{const [ou,ov]=toLocal(o.x,o.z);return o.radius!==undefined?Math.hypot(u-ou,v-ov)<o.radius+r:Math.abs(u-ou)<o.halfX+r&&Math.abs(v-ov)<o.halfZ+r;});
  let seed=1741;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
  const trees=[];
  const tryTree=(u,v)=>{
    if(u<FOOTPRINT.u0+3||u>FOOTPRINT.u1-3||Math.abs(v)>FOOTPRINT.v1-3||onPaving(u,v,2)||solid(u,v,2.8)||trees.some(t=>Math.hypot(t.u-u,t.v-v)<6.5))return;
    const kind=rnd()<.4?'conifer':'round',size=.85+rnd()*.5;
    trees.push({u,v,kind,size});
  };
  for(let u=-6;u<=120;u+=8)for(const v of [-46.5,46.5,-42,42])tryTree(u+(rnd()-.5)*3,v+(rnd()-.5)*2);
  for(let u=0;u<=118;u+=9)for(const v of [-22,22,-30,30,-38,38])tryTree(u+(rnd()-.5)*6,v+(rnd()-.5)*4);
  trees.slice(0,80).forEach((t,i)=>{
    add({kind:'tree',id:`tree:${i}`,u:Math.round(t.u*10)/10,v:Math.round(t.v*10)/10,type:t.kind,size:Math.round(t.size*100)/100});
    obstacles.push(disc(`tree:${i}`,t.u,t.v,.45,4));
  });
  // The hedges: low runs along the two long sides, at the south end and either side of the north gate, with gaps to walk through.
  const hedge=(id,u0,u1,v0,v1)=>{
    add({kind:'hedge',id,u:(u0+u1)/2,v:(v0+v1)/2,halfU:(u1-u0)/2,halfV:(v1-v0)/2});
    obstacles.push(box(id,(u0+u1)/2,(v0+v1)/2,(u1-u0)/2,(v1-v0)/2,1.1));
  };
  for(const s of [-1,1])for(let u=-8,k=0;u<112;u+=15,k++)hedge(`hedge:${s<0?'e':'w'}${k}`,u,u+10,s*50.2-.55,s*50.2+.55);
  for(let v=-44,k=0;v<44;v+=14,k++)if(v+9<-LANE.halfWidth||v>LANE.halfWidth)hedge(`hedge:s${k}`,121.6,122.8,v,v+9);
  for(const s of [-1,1])hedge(`hedge:n${s}`,-13.4,-12.4,s*26,s*46);
  return {items,obstacles};
}

// The ground tiles: the footprint cut into squares of 23 m, so each streamed sector draws the lawn and the paving of the tiles whose centre it holds.
export const TILE=23;
export function groundTiles(){
  const tiles=[],{u0,u1,v0,v1}=FOOTPRINT;
  for(let u=u0;u<u1;u+=TILE)for(let v=v0;v<v1;v+=TILE){
    const cu=(u+Math.min(u+TILE,u1))/2,cv=(v+Math.min(v+TILE,v1))/2,[x,z]=toWorld(cu,cv);
    tiles.push({u0:u,u1:Math.min(u+TILE,u1),v0:v,v1:Math.min(v+TILE,v1),x,z,sector:sectorOf(x,z)});
  }
  return tiles;
}

// The ground of the fair as ONE surface (revisão 3). Stacked layers at nearly the same height (a curb under each body, bodies over each other, a
// lawn under all of it) flickered on a real graphics card. Here the footprint is cut along every edge of every paved rectangle (and of its curb,
// 0.35 m wider, and of each slab of the checkered lane and plaza) into cells; each cell has exactly one owner: the first paved shape whose body holds
// its centre, else the curb colour if a shape's curb does, else lawn. Runs of equal colour along v are merged. The discs (the pads under the
// round rides) are not part of it: they are a platform 4 cm above, drawn separately.
export const TONES=Object.freeze([[0xb9b3a6,0xb0aa9d],[0xcfc8b8,0xc6bfae],[0xb7aa92,0xb0a38b],[0x8f9193,0x888a8c]]);
export const CURB_COLOUR=0xdcd6c8,LAWN_COLOURS=[0x6f9a4c,0x78a455];
export const CURB=.35,SLABS={lane:8,forecourt:5.5};
export function groundCells(){
  const rects=PAVING.filter(p=>p.kind==='rect'),{u0:fu0,u1:fu1,v0:fv0,v1:fv1}=FOOTPRINT;
  const us=new Set([fu0,fu1]),vs=new Set([fv0,fv1]);
  const add=(set,x,lo,hi)=>{if(x>lo&&x<hi)set.add(Math.round(x*1000)/1000);};
  for(const p of rects){
    for(const g of [0,CURB]){add(us,p.u0-g,fu0,fu1);add(us,p.u1+g,fu0,fu1);add(vs,p.v0-g,fv0,fv1);add(vs,p.v1+g,fv0,fv1);}
    const k=SLABS[p.id];
    if(k){for(let u=p.u0+k;u<p.u1;u+=k)add(us,u,fu0,fu1);if(p.id==='forecourt')for(let v=p.v0+k;v<p.v1;v+=k)add(vs,v,fv0,fv1);}
  }
  for(let u=fu0+23;u<fu1;u+=23)add(us,u,fu0,fu1);for(let v=fv0+23;v<fv1;v+=23)add(vs,v,fv0,fv1);
  const U=[...us].sort((a,b)=>a-b),V=[...vs].sort((a,b)=>a-b),out=[];
  const colourAt=(u,v)=>{
    const body=rects.find(p=>u>p.u0&&u<p.u1&&v>p.v0&&v<p.v1);
    if(body){
      const k=SLABS[body.id],i=k?Math.floor((u-body.u0)/k):0,j=body.id==='forecourt'?Math.floor((v-body.v0)/k):0;
      return {kind:'paved',color:TONES[body.tone][(i+j)%2]};
    }
    if(rects.some(p=>u>p.u0-CURB&&u<p.u1+CURB&&v>p.v0-CURB&&v<p.v1+CURB))return {kind:'curb',color:CURB_COLOUR};
    return {kind:'lawn',color:LAWN_COLOURS[(Math.floor((u-fu0)/23)+Math.floor((v-fv0)/23))%2]};
  };
  for(let i=0;i<U.length-1;i++){
    let run=null;
    for(let j=0;j<V.length-1;j++){
      const cu=(U[i]+U[i+1])/2,cv=(V[j]+V[j+1])/2,c=colourAt(cu,cv);
      if(run&&run.color===c.color&&run.kind===c.kind){run.v1=V[j+1];continue;}
      if(run)out.push(run);
      run={u0:U[i],u1:U[i+1],v0:V[j],v1:V[j+1],...c};
    }
    if(run)out.push(run);
  }
  for(const c of out){const [x,z]=toWorld((c.u0+c.u1)/2,(c.v0+c.v1)/2);c.x=x;c.z=z;c.sector=sectorOf(x,z);}
  return out;
}

// The test links: the west gateway looking down the lane, the Superwheel from the lane, and the entrance of the games alley.
export const MIDWAY_POINTS=Object.freeze({
  'cne-coliseum':{label:'Coca-Cola Coliseum · south door',u:-42,v:-127,look:[-1,0]},
  'cne-gaming-garage':{label:'Coca-Cola Coliseum · Gaming Garage',u:-56,v:-127,look:[-1,0]},
  'cne-midway':{label:'CNE Midway',u:-9,v:0,look:[1,0]},
  'cne-superwheel':{label:'CNE Midway · Superwheel',u:92,v:-12,look:[0,-1]},
  'cne-games':{label:'CNE Midway · games alley',u:33,v:0,look:[1,0]},
  'cne-food-row':{label:'CNE Midway · food row',u:88,v:0,look:[1,0]},
});
export const midwayPoint=id=>{
  const p=MIDWAY_POINTS[id];if(!p)return null;
  const position=toWorld(p.u,p.v).map(n=>Math.round(n*100)/100),dir=[AXIS_U[0]*p.look[0]+AXIS_V[0]*p.look[1],AXIS_U[1]*p.look[0]+AXIS_V[1]*p.look[1]];
  return {id,label:p.label,position,yaw:lookYaw(...dir),landmark:id};
};
// `cne-midway` itself is listed with the other places of Exhibition Place (src/exhibition-place.js); these are the extra test links.
export const MIDWAY_MAIN='cne-midway';
export const midwayAnchors=()=>Object.keys(MIDWAY_POINTS).filter(id=>id!==MIDWAY_MAIN).map(midwayPoint);
