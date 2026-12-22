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
};
export const shopLook=(osmId,unit,index)=>SHOP_LOOKS[osmId]?.units[unit?.osmId??index]??null;

// The patio's fences, as lines in the front's own frame ([along, out] metres): its two ends and its street side, open in front of the door.
export function patioLines(u,door,patio,gap=.95){
  const o=patio.depth,l=u.t0+.12,r=u.t1-.12,out=[[[l,.35],[l,o]],[[r,.35],[r,o]]];
  if(door-gap-l>.3)out.push([[l,o],[door-gap,o]]);
  if(r-door-gap>.3)out.push([[door+gap,o],[r,o]]);
  return out;
}
