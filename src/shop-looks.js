// Spec 0109 (revisão 1): the two blocks of Yonge & Sheppard that keep a place for a memory, Mapo Gamjatang (4916 Yonge St) and Mujae (41 Spring
// Garden Ave), have a look of their own instead of the village brick. Colours, signs and patios of the Yonge St row follow a photo the
// owner sent (June 2025); nothing of it is traced or shipped. Spring Garden Ave has no photo yet: its materials are ESTIMATED.
// Keys: the building's OSM way, then the shop's OSM node (or its position in the row, for a unit with no name).
//   sign: [text, colour] pieces, read left to right; `board`: height of the sign; `sub`: a second, smaller line; `frame`: the shopfront's timber;
//   upper: the storey above the shop (wall colour, windows as fractions of its width from the left, lettering, a round badge);
//   patio: what stands on the sidewalk (`shed`: timber with a roof; `fence`: fabric panels; `rail`: metal), `depth` metres deep.
export const SHOP_LOOKS={
  // 4910 and 4912 Yonge St: Bake Code and Pita Lite, in red brick.
  665169298:{wall:0x8f4a38,posts:7.4,units:{
    4506946762:{fascia:0x1f2224,sign:[['BAKE CODE',0xf4efe6]],upper:{wall:0x8f4a38,windows:[.3,.7],frame:0xe9e3d6}},
    13374680248:{fascia:0x17181a,sign:[['PITA LITE',0xd8362c]],sub:['SHAWARMA',0xf1ece2],board:.95,umbrella:0xb3262c,upper:{wall:0x8f4a38,windows:[.32,.72],frame:0xe9e3d6},patio:{kind:'rail',depth:2.2}}}},
  // 4914: the white house with the blue sign on a pole (Mr. Greek in the photo; Busan Deck since 2026, by the City's inspections).
  665169297:{wall:0xe4e4df,posts:7.4,billboard:true,units:{
    '-110059':{fascia:0x1d5fa8,sign:[['BUSAN DECK',0xffffff]],board:.8,umbrella:0x23272b,pole:['BUSAN','DECK',0x1d5fa8,0xffffff],upper:{wall:0xe4e4df,windows:[.35,.72],frame:0x2a2d30},patio:{kind:'rail',depth:2.2}}}},
  // 4916: Mapo Gamjatang, white board with its Korean name, timber patio under a corrugated roof; a hair salon upstairs.
  665169296:{wall:0x63656a,posts:7.4,units:{
    9797531817:{fascia:0xe3e3de,sign:[['마포감자탕',0x1b1b1b]],signHeight:.62,seal:0xc22f26,sub:['MAPO GAMJATANG RESTAURANT + BAR',0x3a3a3a],board:1.25,frame:0x5b3a22,
      upper:{wall:0x63656a,windows:[.66],pair:true,frame:0xf0efea,badge:['AP',.24,0xf4f4f0],text:['HAIR SALON',.24,.17,0xf4f4f0,-.98]},patio:{kind:'shed',depth:2.7,banner:true}}}},
  // 4918 and 4920: barBurrito under a cream storey, Pizzaiolo in black.
  661193601:{wall:0x3a3b3e,posts:7.4,units:{
    '-110061':{fascia:0x17181a,sign:[['BAR',0xe23a2e],['BURRITO',0x7cc242]],sub:['FRESH MEXICAN GRILL',0x7cc242],board:1.15,frame:0x2a2a2c,umbrella:0xe9e7e0,closed:true,blade:['WOORIJIP',0x6b1f27,0xf4efe6],
      upper:{wall:0xe9dfc3,windows:[.27,.72],frame:0xffffff,text:['LA VITALITE',.5,.3,0x3f9a96,1.42]},patio:{kind:'fence',depth:2.4,colour:0xc8322b,badge:0xf6f1ea}},
    '-110063':{fascia:0x1f7a3e,edge:0x141516,sign:[['PIZZAIOLO',0xffffff]],signHeight:.56,sub:["THE PIZZA MAKER'S PIZZA",0xffffff],board:1.25,frame:0x141516,umbrella:0x1b1c1e,plants:true,
      upper:{wall:0x26282b,windows:[.24,.76],frame:0xffffff,badge:['S',.5,0xd8d3c4],text:['SEEFU',.5,.34,0xf4f4f0,1.75],sub:['HAIR SALON',.5,.16,0xf4f4f0,1.42]},patio:{kind:'rail',depth:2.4}}}},
  // 4841 Yonge St (Yonge Sheppard Centre): Five Guys, red board and red and white checks. The rest of the complex keeps its own walls (no `wall`).
  111776347:{units:{
    6680640252:{fascia:0xc4161c,sign:[['FIVE GUYS',0xffffff]],signHeight:.68,sub:['BURGERS AND FRIES',0xffffff],board:1.35,frame:0x1d1d1f,check:[0xc4161c,0xf6f3ee],inside:0xc4161c,umbrella:0xc4161c,patio:{kind:'rail',depth:2.2}}}},
  // 39 to 63 Spring Garden Ave: one row of shops at the foot of a parking garage.
  661193593:{wall:0xcfc5b2,upper:'parking',units:{
    13785750401:{fascia:0x2f9a48,sign:[['3RD MOM',0xffffff]],sub:['SPICY HOT POT',0xffffff],board:1.05,frame:0x24452e,awning:0x2f9a48,inside:0x2f8a46},
    '-110013':{fascia:0xdcd5b8,sign:[['無在',0x1b1815],[' MUJAE',0x1b1815]],signHeight:.6,sub:['KOREAN BISTRO + BAR',0x4a4038],board:1.1,frame:0x3a2418,slats:0x6a4327,lanterns:true,plants:true,inside:0x7a5a40},
    2:{fascia:0x8c8474,sign:[],frame:0x3b3d40},
    13785744103:{fascia:0x1f4f8f,sign:[['CONVENIENCE',0xffffff]],sub:['SPRING GARDEN',0xffffff],board:.95,frame:0x3b3d40},
    13785744102:{fascia:0xb8292f,sign:[['PAT',0xffffff],[' SPRING GARDEN MART',0xffffff]],board:1.05,signHeight:.44,frame:0x3b3d40}}},
  // Spec 0127: Yonge St, west side, Breadalbane St to Grosvenor St (Kream's block), from north to south. ESTIMATED by eye from the street. Here the storeys
  // above belong to the building (`facade`, drawn by tools/landmarks/yonge-facades.mjs; `flank`: its wall on the cross street), not to each shop.
  // 524 to 528 Yonge St: The Fry and Kream, in painted brick under a slate mansard.
  156529595:{wall:0x9b9387,facade:{
    courses:[{y:5.0,h:.3,out:.34,colour:0xb3aca0},{y:8.0,h:.34,out:.62,colour:0xd6d1c6,brackets:16},{y:8.35,h:.2,out:.8,colour:0xe3dfd6}],
    rows:[{y:6.35,w:1.0,h:1.75,at:[.13,.36,.6,.86],frame:0xe9e6de,sill:0xd6d1c6,blind:true,border:.13}],piers:[{at:.02,w:.3,y0:5.1,y1:7.7,colour:0xa79f92},{at:.49,w:.22,y0:5.1,y1:7.7,colour:0xa79f92},{at:.98,w:.3,y0:5.1,y1:7.7,brick:true}],
    mansard:{y0:8.4,h:2.7,lean:.95,colour:0x3c3d42,trim:0x8e897f,dormers:{at:[.13,.36,.6,.86],w:.95,h:1.55,frame:0xe3dfd6,roof:0xb8b2a6}}},
   flank:{panels:[{from:0,to:1,y0:4.0,y1:5.0,colour:0xa79f92,out:.05}],courses:[{y:5.0,h:.26,out:.26,colour:0xb3aca0},{y:8.1,h:.3,out:.4,colour:0xc9c3b7}],rows:[{y:6.35,w:.95,h:1.75,every:3.6,frame:0xd6d1c6,sill:0xc9c3b7}],
    badges:[{at:.06,y:3.45,r:.5,colour:0x1a1a1c,ring:0xc4252b}],posters:[{at:.06,y:1.7,w:1.5,h:1.7,colour:0xe7a7a2},{at:.06,y:1.7,w:.9,h:.7,colour:0x2a2426}]},
   units:{
    3778077741:{kind:'bakery',fascia:0x8d7c6b,sign:[['kream',0xfaf7f0]],signHeight:.62,sub:['DESSERT - COFFEE - CREAM',0xf1ebdf],board:1.2,frame:0xdedbd3,plinth:0x17181a,inside:0xd38a45,doorAt:.72,
      posters:[[.1,1.55,.34,.48,0xf6f3ea],[.22,1.62,.3,.4,0xf2b36b],[.3,.95,.95,.32,0xf6f3ea]]},
    9602281429:{fascia:0x161417,sign:[['THE ',0xf6efe4],['FRY',0xe0262d]],signHeight:.6,sub:['NO.1 KOREAN FRIED CHICKEN',0xf8efe2],strip:0xb71f26,board:1.2,frame:0xcfcbc2,plinth:0x17181a,inside:0x5a3a2a,doorAt:.22,
      posters:[[.86,1.9,.42,.95,0xe9772c],[.5,2.55,.62,.3,0x1f3f7a]]}}},
  // 520 and 522: a stucco front with a round gable and an oval moulding: Bone Soup Malatang and a shop for lease.
  156529565:{wall:0x8f877b,facade:{courses:[{y:5.0,h:.26,out:.26,colour:0xa69e91}],
    rows:[{y:6.55,w:2.2,h:1.75,at:[.21,.5,.79],frame:0xe9e6de,panes:2,border:.09,sill:0xa69e91}],
    gable:{y0:8.2,shoulder:.55,rise:1.75,span:.4,colour:0x8f877b,cap:0xb1a99b,oval:{y:9.05,rx:1.6,ry:.52}},
    doors:[{from:7.7,to:9.3,wall:0xb8a88c,frame:0x2a2724,door:0x15161a,arch:true,lamps:true}]},
   units:{
    7685034193:{fascia:0x8c8172,sign:[['BONE SOUP',0x1d1a18]],signHeight:.5,sub:['MALATANG',0xb5322a],board:1.15,frame:0xd9d4c8,plinth:0x1b1b1d,inside:0xa8553a,doorAt:.8,posters:[[.32,1.05,1.7,.75,0xd98a55]]},
    1:{fascia:0x1c2740,sign:[],board:1.15,frame:0xd9cfb8,plinth:0x1b1b1d,inside:0xcbbd9d,posters:[[.72,1.5,1.0,2.2,0xc8b78f]]}}},
  // 516 and 518: Effi Bike, teal, under a wall of glass in a concrete frame.
  156529589:{wall:0xa39d92,facade:{courses:[{y:11.45,h:.34,out:.3,colour:0xb6b0a4}],
    curtain:[{from:.07,to:.93,y0:5.15,y1:7.9,cols:6,rows:1,glass:[0x2f3f45,0x3a4a4f,0x29363c],frame:0x2a2d2f},{from:.07,to:.93,y0:7.9,y1:8.9,cols:3,rows:1,glass:[0x9fb0b0],solid:[0],band:0x8fa3a3,frame:0xb6b0a4},{from:.07,to:.93,y0:8.9,y1:11.2,cols:7,rows:1,glass:[0x7f9995,0x91a8a3,0x6f8a88],frame:0x8a8f8c}],
    boards:[{at:.6,y:7.35,w:4.6,h:.85,colour:0xeef1f4,ink:0x27408f}],
    doors:[{from:7.0,to:8.87,wall:0x474b52,frame:0xd8dadb,door:0x2b3033,sign:0xf2f2ee}]},
   units:{13191728470:{fascia:0x2fae97,sign:[['EFFI BIKE',0xffffff]],signHeight:.58,board:1.1,frame:0x1c1e20,inside:0x4a5254}}},
  // 512 and 514: black brick with a tiled attic: Taning Lemon Tea; the teal board runs on from next door.
  156529592:{wall:0x2c2a2b,facade:{courses:[{y:7.9,h:.22,out:.5,colour:0x1d1c1d}],
    rows:[{y:6.35,w:.7,h:1.6,at:[.12,.22,.32,.62,.74,.86],frame:0x1a1a1b,blind:true,sill:0x1a1a1b}],
    mansard:{y0:8.2,h:2.5,lean:.8,colour:0x3f3a39,trim:0x252324,dormers:{at:[.25,.74],w:1.7,h:1.0,y:.6,frame:0x1d1c1d,roof:0x262425,panes:2,shed:true}}},
   units:{
    3778077744:{fascia:0x18181a,sign:[['TANING',0xf3d44b]],signHeight:.46,sub:['LEMON TEA',0xf4f1e6],board:1.05,frame:0x1c1c1e,inside:0xd9c36a},
    0:{fascia:0x2fae97,sign:[],board:1.05,frame:0x232527,inside:0x3d4447}}},
  // 508 and 510: one storey: Mars Village Eatery in black, Diyijia in red.
  156529587:{wall:0x7c6a5c,facade:{},units:{
    3786150785:{fascia:0x171718,sign:[['MARS VILLAGE',0xd8262c]],signHeight:.36,sub:['EATERY',0xf2ede2],board:1.2,frame:0x55504a,inside:0xc08a84},
    3786150786:{fascia:0xc3262d,sign:[['DIYIJIA',0xffffff]],signHeight:.6,board:1.35,frame:0x8f2026,inside:0x8f3a2f}}},
  // 502 to 506: two dark grey houses with hooded windows, a shop between tenants, Darvish, Milano.
  156529597:{wall:0x5b6067,facade:{courses:[{y:5.0,h:.24,out:.28,colour:0x6a6f76},{y:11.2,h:.4,out:.4,colour:0x686d74}],
    rows:[6.55,9.55].map(y=>({y,w:.95,h:1.6,at:[.14,.38,.62,.86],frame:0x4b5057,hood:0x6d727a,sill:0x6d727a,blind:true}))},
   units:{
    0:{fascia:0x8c867b,sign:[],strip:0x8fc93a,board:1.1,frame:0x4c5057,inside:0xb7a98c,posters:[[.22,1.6,1.1,2.4,0xbfb59b],[.42,2.3,.5,.75,0xd63a4a]]},
    7685069099:{fascia:0x1f3a57,sign:[['DARVISH',0xe9eef2]],signHeight:.46,sub:['PERSIAN CUISINE',0xc9d6e0],board:1.05,frame:0x2c3340,inside:0x7a4a35,doorAt:.2}}},
  156529570:{wall:0x47474b,facade:{courses:[{y:5.0,h:.24,out:.28,colour:0x55555a},{y:11.2,h:.4,out:.4,colour:0x525257}],
    rows:[6.55,9.55].map(y=>({y,w:1.0,h:1.6,at:[.14,.38,.62,.86],frame:0x36363a,hood:0x5b5b61,sill:0x5b5b61,blind:true}))},
   units:{
    1:{fascia:0xc98e63,sign:[],board:1.0,frame:0xb9b3a6,inside:0xc6b893,posters:[[.18,1.65,1.0,2.4,0xcbbd97],[.5,1.65,1.0,2.4,0xc6b78f]]},
    3786150784:{fascia:0x111113,sign:[['MILANO',0xf0d76a]],signHeight:.56,sub:['NAILS + SPA',0xe8cf86],board:1.55,frame:0xd2cec4,inside:0x9fb09a}}},
  // 500: pale metal panels around three storeys of glass: White Cross Drugs and the Love Shop.
  156529582:{wall:0xa3a5ab,facade:{courses:[{y:11.4,h:.3,out:.2,colour:0xb4b6bb}],
    curtain:[{from:.13,to:.95,y0:5.3,y1:8.0,cols:6,rows:1,glass:[0xa9b7b4,0xbac6c2,0x93a5a4],frame:0x363b40},{from:.13,to:.95,y0:8.0,y1:9.0,cols:3,rows:1,glass:[0x5d757c],solid:[0],band:0x58717a,frame:0x363b40},{from:.13,to:.95,y0:9.0,y1:11.1,cols:6,rows:1,glass:[0x9db0ac,0xc0cac6,0x869a9a],frame:0x363b40}],
    boards:[{at:.66,y:8.45,w:4.9,h:1.0,colour:0x15171b,ink:0xf2f2f0}]},
   units:{
    13191728474:{fascia:0x7f2a30,sign:[['WHITE CROSS',0xf6f0e8]],signHeight:.36,sub:['DRUGS',0xf6f0e8],board:1.0,frame:0x25272a,inside:0xc3a678},
    13191728473:{fascia:0x121316,sign:[['LOVE',0xffffff],['♥',0xe2382f],['SHOP',0xffffff]],signHeight:.5,board:1.1,frame:0x202226,inside:0x5c5560}}},
  // 494 to 498, at Grosvenor St: grey brick with round windows and a slate mansard; Thai Mart in blue, Hi Hoi Tod in orange.
  156529579:{wall:0x80786c,facade:{courses:[{y:5.0,h:.3,out:.36,colour:0xb39a68},{y:7.95,h:.4,out:.5,colour:0x9a917f,brackets:14}],
    rows:[{y:6.25,w:.95,h:1.35,at:[.1,.3,.47,.7,.88],frame:0xc3bcae,arch:true,sill:0x9a917f,blind:true}],piers:[{at:.585,w:.25,y0:5.1,y1:7.7,colour:0x978e7f},{at:.02,w:.3,y0:5.1,y1:7.7,colour:0x978e7f},{at:.98,w:.3,y0:5.1,y1:7.7,colour:0x978e7f}],
    mansard:{y0:8.2,h:2.9,lean:.9,colour:0x3a3b40,trim:0x7c7568,dormers:{at:[.13,.36,.78],w:1.5,h:1.35,y:.3,frame:0xa79f8f,roof:0x8d8576,arch:true,panes:2}}},
   flank:{courses:[{y:5.0,h:.26,out:.3,colour:0xb39a68},{y:7.95,h:.34,out:.4,colour:0x9a917f}],rows:[{y:6.25,w:.95,h:1.35,every:4,frame:0xc3bcae,arch:true,sill:0x9a917f}],panels:[{from:0,to:.42,y0:-.6,y1:4.6,colour:0x1470a8,out:.2}]},
   units:{
    13374499846:{fascia:0x1470a8,sign:[['THAI MART',0xffffff]],signHeight:.44,board:1.05,frame:0x1470a8,inside:0xb8c7cc,awning:0xb87a4a},
    13191728475:{fascia:0xd2502c,sign:[['HI HOI TOD',0xf7f1e4]],signHeight:.42,board:1.05,frame:0xd2502c,inside:0x9a4a2c}}},
};
export const shopLook=(osmId,unit,index)=>SHOP_LOOKS[osmId]?.units[unit?.osmId??index]??null;

// The patio's fences, as lines in the front's own frame ([along, out] metres): its two ends and its street side, open in front of the door.
export function patioLines(u,door,patio,gap=.95){
  const o=patio.depth,l=u.t0+.12,r=u.t1-.12,out=[[[l,.35],[l,o]],[[r,.35],[r,o]]];
  if(door-gap-l>.3)out.push([[l,o],[door-gap,o]]);
  if(r-door-gap>.3)out.push([[door+gap,o],[r,o]]);
  return out;
}
