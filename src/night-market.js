// Spec 0215: the Lunar New Year night market on the lawn in front of the Stanley Barracks (Exhibition Place), pure plan, no rendering
// (src/night-market-build.js draws it). It follows what the owner photographed at the real event: rows of red paper lanterns hung from black
// trusses, a red arched bridge over a shallow black pond edged with truss, pink blossom trees, amber paper lanterns floating on the water, a lit
// fountain, a red and teal backdrop with pagodas and white market tents around it all.
// SOURCE: the lawn, the paths and the barracks are OSM. ESTIMATED: the layout, every size, colour and sign; no photo is traced.
//
// The market lives in its own frame: `u` runs along the long side of the barracks (about 29 degrees north of east), `v` runs across it to the
// south-south-east (towards the barracks), `y` is up. The pond and the bridge are on the axis u = 0..., the lantern portals cross it, and the
// tents form a ring of lanes round them. Every piece is listed here with its world position so the sector that owns it, its collision and the
// test link agree.
export const MARKET_ORIGIN=Object.freeze([4150,2146]);
export const MARKET_ANGLE=-29*Math.PI/180; // the long axis of the barracks, as an angle of (x east, z south)
const COS=Math.cos(MARKET_ANGLE),SIN=Math.sin(MARKET_ANGLE);
export const AXIS_U=Object.freeze([COS,SIN]),AXIS_V=Object.freeze([-SIN,COS]);
// The yaw of a mesh whose own x runs along u (three.js turns local x to (cos yaw, -sin yaw); movement.js and the obstacles agree).
export const MARKET_YAW=-MARKET_ANGLE;
export const toWorld=(u,v)=>[MARKET_ORIGIN[0]+AXIS_U[0]*u+AXIS_V[0]*v,MARKET_ORIGIN[1]+AXIS_U[1]*u+AXIS_V[1]*v];
export const toLocal=(x,z)=>{const dx=x-MARKET_ORIGIN[0],dz=z-MARKET_ORIGIN[1];return [dx*AXIS_U[0]+dz*AXIS_U[1],dx*AXIS_V[0]+dz*AXIS_V[1]];};
export const sectorOf=(x,z,size=200)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;

// The ground the market takes over: no tree stands inside it (the lawn's mapped and estimated trees are kept off it).
export const PLAZA=Object.freeze({u0:-33,u1:33,v0:-24,v1:21});
export const inPlaza=(x,z,grow=0)=>{const [u,v]=toLocal(x,z);return u>=PLAZA.u0-grow&&u<=PLAZA.u1+grow&&v>=PLAZA.v0-grow&&v<=PLAZA.v1+grow;};

// The pond: a raised black liner in a truss frame (the water is `LEVEL` above the highest ground under it).
export const POND=Object.freeze({u0:-13.5,u1:13.5,v0:-6,v1:6.5,rim:.5,level:.38});
// The red bridge crosses the pond along u at v = BRIDGE.v; its two red landings stand on the pond's short ends.
export const BRIDGE=Object.freeze({u0:-7.2,u1:7.2,v:.25,width:2.7,rise:1.35,deck:.62,landing:3.4});
export const PLATFORMS=Object.freeze([-1,1].map(s=>({side:s,u:s*(BRIDGE.u1+BRIDGE.landing/2),v:BRIDGE.v,halfU:BRIDGE.landing/2,halfV:BRIDGE.width/2+.35,height:BRIDGE.deck})));
export const FOUNTAIN=Object.freeze({u:-1.5,v:-3.4,radius:.9});
export const BACKDROP=Object.freeze({v:11.2,u0:-9.6,u1:9.6,gap:1.2,bottom:.5,height:3.9});
// The lantern portals: black truss frames across the market; red lanterns hang from the cables strung between them.
export const PORTALS=Object.freeze({us:[-18,-9,0,9,18],v:13.2,top:6.8});
export const CABLES=Object.freeze({v0:-12,v1:12,step:2.4,spacing:1.95});

// What each board says. The sign atlas (one canvas) is laid out from this list, in order.
export const SIGN_COLUMNS=4,SIGN_ROWS=6,SIGN_TILE=Object.freeze([256,72]);
export const SIGNS=Object.freeze([
  {id:'dumplings',text:'DUMPLINGS',bg:'#b3202f',ink:'#fff4d6'},{id:'bubble-tea',text:'BUBBLE TEA',bg:'#2f9a8f',ink:'#fff4d6'},
  {id:'skewers',text:'GRILLED SKEWERS',bg:'#8a1f1f',ink:'#ffe9b0'},{id:'waffles',text:'EGG WAFFLES',bg:'#e8a317',ink:'#3a1b10'},
  {id:'bao',text:'BAO BUNS',bg:'#f2e6cf',ink:'#a1222c'},{id:'noodles',text:'NOODLES',bg:'#c9402a',ink:'#fff4d6'},
  {id:'spring-rolls',text:'SPRING ROLLS',bg:'#2e7d4f',ink:'#fff4d6'},{id:'taiyaki',text:'TAIYAKI',bg:'#e8702a',ink:'#fff4d6'},
  {id:'mochi',text:'MOCHI',bg:'#e98aa8',ink:'#fff7ef'},{id:'candied-fruit',text:'CANDIED FRUIT',bg:'#d7263d',ink:'#fff4d6'},
  {id:'tea-treats',text:'TEA & TREATS',bg:'#6a3d8f',ink:'#fff4d6'},{id:'lanterns',text:'LANTERNS',bg:'#a1222c',ink:'#ffd76a'},
  {id:'toys',text:'TOYS & GIFTS',bg:'#1d6fb8',ink:'#fff4d6'},{id:'fruit',text:'FRESH FRUIT',bg:'#3f9d4b',ink:'#fff4d6'},
  {id:'potato',text:'TORNADO POTATO',bg:'#e8a317',ink:'#3a1b10'},{id:'takoyaki',text:'TAKOYAKI',bg:'#2a2f3a',ink:'#ffd76a'},
  {id:'mango',text:'MANGO DESSERTS',bg:'#f2a900',ink:'#4a1d12'},{id:'soy',text:'SOYBEAN DRINKS',bg:'#f2e6cf',ink:'#2f6b3a'},
  {id:'banner',text:'WATERFRONT NIGHT MARKET',bg:'#8e1b2c',ink:'#fff4d6'},
]);
export const signRect=id=>{
  const i=SIGNS.findIndex(s=>s.id===id);if(i<0)return null;
  const [w,h]=SIGN_TILE,cw=SIGN_COLUMNS*w,ch=SIGN_ROWS*h;
  return {u0:i%SIGN_COLUMNS*w/cw,u1:(i%SIGN_COLUMNS+1)*w/cw,v0:1-(Math.floor(i/SIGN_COLUMNS)+1)*h/ch,v1:1-Math.floor(i/SIGN_COLUMNS)*h/ch};
};

// The tents. `yaw` turns the stall about its own y in the market frame (0 faces +v, towards the barracks); its front is its local +z.
// `goods` names what lies on the counter (see the builder): steam pots, cups, grill, trays, lanterns, fruit or toys.
export const STALL={width:3.1,depth:2.5,pitch:6.4};
const stall=(id,u,v,yaw,sign,goods,cloth)=>({id,kind:'stall',u,v,yaw,sign,goods,cloth});
const NORTH_V=-16.5,SOUTH_V=17,EAST_U=24;
export const STALLS=Object.freeze([
  stall('n1',-6.4,NORTH_V,0,'dumplings','steam',0xb3202f),stall('n2',-12.8,NORTH_V,0,'bubble-tea','cups',0x2f9a8f),
  stall('n3',-19.2,NORTH_V,0,'skewers','grill',0x8a1f1f),stall('n4',-25.6,NORTH_V,0,'waffles','trays',0xe8a317),
  stall('n5',6.4,NORTH_V,0,'bao','steam',0xf2e6cf),stall('n6',12.8,NORTH_V,0,'noodles','steam',0xc9402a),
  stall('n7',19.2,NORTH_V,0,'spring-rolls','trays',0x2e7d4f),stall('n8',25.6,NORTH_V,0,'taiyaki','trays',0xe8702a),
  stall('w1',-EAST_U,-8,Math.PI/2,'mochi','trays',0xe98aa8),stall('w2',-EAST_U,-1.6,Math.PI/2,'candied-fruit','fruit',0xd7263d),
  stall('w3',-EAST_U,4.8,Math.PI/2,'tea-treats','cups',0x6a3d8f),
  stall('e1',EAST_U,-8,-Math.PI/2,'lanterns','lanterns',0xa1222c),stall('e2',EAST_U,-1.6,-Math.PI/2,'toys','toys',0x1d6fb8),
  stall('e3',EAST_U,4.8,-Math.PI/2,'fruit','fruit',0x3f9d4b),
  stall('s1',-14,SOUTH_V,Math.PI,'potato','grill',0xe8a317),stall('s2',-20.4,SOUTH_V,Math.PI,'takoyaki','grill',0x2a2f3a),
  stall('s3',14,SOUTH_V,Math.PI,'mango','trays',0xf2a900),stall('s4',20.4,SOUTH_V,Math.PI,'soy','cups',0xf2e6cf),
]);

// Pink blossom trees round the pond and the stage (u, v, height scale).
export const BLOSSOMS=Object.freeze([
  [-16.5,-9.6,1.05],[16.5,-9.6,1],[-10,-10.4,.9],[10,-10.4,.95],[-17.5,5.2,1],[17.5,5.4,1.05],[-12.6,9.2,.95],[12.6,9.2,1],[-3,-11.6,.8],[3.5,-11.8,.85],
  [-19.5,-1.5,.9],[19.5,-1.2,.95],[-8.4,14,.85],[8.6,14.2,.9],
]);
export const MARKET_SEED=215215;

// Collision: stalls, the pond and its landings, the portal feet, the backdrop and the trees (the lanterns hang above her head).
const stallWorldYaw=s=>MARKET_YAW+s.yaw;
export function marketObstacles(){
  const out=[];
  for(const s of STALLS){
    const [x,z]=toWorld(s.u,s.v);
    // the footprint is its tent: width along its own x, depth along its own z (the counter sits at the front)
    out.push({id:`night-market:${s.id}`,sector:sectorOf(x,z),kind:'wall',x,z,yaw:stallWorldYaw(s),halfX:STALL.width/2+.1,halfZ:STALL.depth/2+.1,height:2.6});
  }
  const [px,pz]=toWorld((POND.u0+POND.u1)/2,(POND.v0+POND.v1)/2);
  out.push({id:'night-market:pond',sector:sectorOf(px,pz),kind:'wall',x:px,z:pz,yaw:MARKET_YAW,halfX:(POND.u1-POND.u0)/2+.45,halfZ:(POND.v1-POND.v0)/2+.45,height:1.2});
  const [bx,bz]=toWorld(0,(BACKDROP.v));
  out.push({id:'night-market:backdrop',sector:sectorOf(bx,bz),kind:'wall',x:bx,z:bz,yaw:MARKET_YAW,halfX:(BACKDROP.u1-BACKDROP.u0)/2+.4,halfZ:.45,height:4});
  for(const u of PORTALS.us)for(const side of [-1,1]){
    const [x,z]=toWorld(u,side*PORTALS.v);
    out.push({id:`night-market:portal:${u}:${side}`,sector:sectorOf(x,z),kind:'furniture',x,z,radius:.42,height:PORTALS.top});
  }
  BLOSSOMS.forEach(([u,v],i)=>{const [x,z]=toWorld(u,v);out.push({id:`night-market:tree:${i}`,sector:sectorOf(x,z),kind:'furniture',x,z,radius:.55,height:3});});
  return out;
}

// Where she arrives: at the north gap between the two rows of tents, looking down the axis at the lanterns, the bridge and the backdrop.
export const ARRIVAL=Object.freeze({u:0,v:-21.5});
const lookYaw=(dx,dz)=>Math.round(Math.atan2(-dx,-dz)*1000)/1000;
export function marketPoint(){
  const [x,z]=toWorld(ARRIVAL.u,ARRIVAL.v),[tx,tz]=toWorld(0,0);
  return {id:'night-market',label:'Lunar New Year night market · Stanley Barracks lawn',position:[Math.round(x*100)/100,Math.round(z*100)/100],yaw:lookYaw(tx-x,tz-z),landmark:'night-market'};
}
export const marketAnchors=()=>[marketPoint()];
