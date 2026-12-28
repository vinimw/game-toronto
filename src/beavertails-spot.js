// Spec 0223: the BeaverTails stand on Centre Island, on the lawn between the sidewalk and the path, about 8 m from the sidewalk, with its counter turned to
// the sidewalk, one picnic table beside it and memory 27 at the table. The spot is the one the owner chose in the game (7320 m E, 3593 m S); the kiosk, its sign and
// its sizes are ESTIMATED (not surveyed, no photo traced). It sells one product, the BeaverTail ($4, the meal boost), straight from the action key (shops.js).
// Positions are Toronto's local metres (x east, z south).
export const STAND_ID='beavertails';
export const STAND=Object.freeze({x:7320,z:3593,yaw:0,width:3.2,depth:2.2,height:2.5}); // yaw 0: the counter (local +z) faces south, to the sidewalk
export const TABLE=Object.freeze({x:7326.4,z:3593.3,yaw:0,width:2.1,depth:.8});
// The memory waits at the table, a few steps from the counter, on the sidewalk side of the table.
export const BEAVERTAILS_MEMORY=Object.freeze([7326.4,3595.4]);
export const STAND_SECTOR_SIZE=200;
export const standSector=(x=STAND.x,z=STAND.z,size=STAND_SECTOR_SIZE)=>`toronto:${Math.floor(x/size)}:${Math.floor(z/size)}`;
const round=n=>Math.round(n*100)/100;
const facing=(from,to)=>round(Math.atan2(-(to[0]-from[0]),-(to[1]-from[1])));

// The spot she buys from: in front of the counter, looking at it. The game's yaw: 0 faces north (-z).
export function standAnchors(){
  const {x,z,yaw}=STAND,position=[round(x+Math.sin(yaw)*2.3),round(z+Math.cos(yaw)*2.3)];
  const near=[round(BEAVERTAILS_MEMORY[0]-.4),round(BEAVERTAILS_MEMORY[1]+2.9)],far=[round(BEAVERTAILS_MEMORY[0]+21),round(BEAVERTAILS_MEMORY[1]+4.5)];
  return [
    {id:STAND_ID,label:'BeaverTails stand · Centre Island',landmark:STAND_ID,position,yaw:facing(position,[x,z]),content:'pending'},
    {id:'memory-beavertails',label:'Centre Island · the memory spot',landmark:'memory-beavertails',position:near,yaw:facing(near,BEAVERTAILS_MEMORY)},
    {id:'memory-beavertails-far',label:'Centre Island · a short walk from the memory',landmark:'memory-beavertails-far',position:far,yaw:facing(far,BEAVERTAILS_MEMORY)},
  ];
}
export const standShop=()=>({id:STAND_ID,name:'BeaverTails',kind:'stand',anchor:STAND_ID,district:'Toronto Islands',products:['beavertail'],approved:true});

// Collision: the kiosk and the table.
export function standObstacles(){
  const {x,z,yaw,width,depth,height}=STAND;
  return [
    {id:STAND_ID+':kiosk',sector:standSector(x,z),kind:'wall',x,z,yaw,halfX:width/2+.1,halfZ:depth/2+.1,height},
    {id:STAND_ID+':table',sector:standSector(TABLE.x,TABLE.z),kind:'wall',x:TABLE.x,z:TABLE.z,yaw:TABLE.yaw,halfX:TABLE.width/2+.1,halfZ:TABLE.depth/2+.45,height:.8},
  ];
}

