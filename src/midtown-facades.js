// Spec 0082. Building IDs and edges follow the imported OSM footprints.
// Construction dimensions are estimates from the street-level references.
export const CANADA_SQUARE=1395034222;
export const ART_SHOPPE=813275078;
export const ST_LOUIS=104060264;
export const ART_PODIUM=8.2;

function glazing(length,low,high,panel,{span=1.45,depth=.22,blue=false}={}){
  const bays=Math.max(1,Math.round(length/span));
  const columns=blue?[0x466979,0x577e88,0x3c586e,0x75969a]:[0x4c6264,0x607b7b,0x3c5359,0x506b73];
  panel(0,length,low,high,depth-.09,.14,0x242f33);
  for(let i=0;i<bays;i++){
    const a=i*length/bays,b=(i+1)*length/bays;
    panel(a+.037,b-.037,low+.037,high-.037,depth,.06,columns[i%4]);
  }
  for(let y=low+2.05;y<high-.2;y+=2.05)panel(0,length,y,y+.055,depth+.06,.055,0x3a5058);
}

export function canadaSquareWall(edge,height,panel){
  const l=edge.length;
  // The low stone plinth and deep mineral crown frame the continuous glass.
  glazing(l,.48,height-.78,panel,{blue:true});
  panel(0,l,0,.5,.22,.4,0x5d5b51);
  panel(0,l,height-.82,height,.47,.98,0x9f9786);
  if(edge.index===2)panel(l*.48,l*.62,.48,height-.82,.28,.08,0x245694);
}

export function artShoppeWall(edge,panel,sign){
  const l=edge.length;
  glazing(l,.45,ART_PODIUM-.3,panel,{span:1.8});
  panel(0,l,0,.45,.19,.32,0x77746c);
  panel(0,l,4.05,4.27,.22,.35,0xa8a6a0);
  panel(0,l,ART_PODIUM-.28,ART_PODIUM,.42,.79,0xc3c1b8);
  for(const [name,fraction,y,width,ink,back] of ({
    2:[['Oretta',.12,3.02,4.8,'#f8eadf','#333336'],['Sansotei Ramen',.25,3.02,5.6,'#f1e1bd','#493530'],
      ['west elm',.48,5.75,5.9,'#e2eee3','#333d3e'],['Staples',.58,3.03,8.4,'#cb202d','#e8e5df'],
      ['Wine Rack',.73,3.02,4.3,'#f3e4cc','#783139'],['Farm Boy',.82,5.75,6.4,'#ecd7ab','#27312b'],
      ['Hale Coffee',.91,3.02,4.65,'#f7eadd','#3f3d37']],
    3:[['Farm Boy',.26,5.75,6.4,'#ecd7ab','#27312b'],['Scotiabank',.72,3.04,7.4,'#ffffff','#9d1930']],
  }[edge.index]??[])){
    const w=Math.min(width,l*.88),centre=Math.min(l-w/2,Math.max(w/2,fraction*l));
    sign({name,centre,width:w,y,height:name==='Farm Boy'?1.35:.86,ink,color:back,depth:.33,preserveCase:true});
  }
}

export function artShoppeBalconies(length,low,high,panel){
  if(length<6)return;
  const bays=Math.round(length/4.4),pitch=length/bays;
  for(let level=3;level<13;level++){
    const y=level*2.85;
    if(y<low||y+2.64>high)continue;
    for(let bay=0;bay<bays;bay++){
      const a=bay*pitch+.06,b=(bay+1)*pitch-.06;
      const depth=(bay+Math.floor(level/2))%3===0?1.42:.88;
      panel(a,b,y,y+.22,depth/2,depth,0xd6d5cb);
      panel(a,a+.22,y,y+2.64,depth/2,depth,0xd4d2c6);
      panel(a+.22,b,y+.23,y+1.05,depth,.08,0x566c74);
      if((bay+level)%3===0)panel(a,b,y+2.47,y+2.64,depth/2,depth,0xc2c2b8);
    }
  }
}

export function manorTimber(length,panel,brace){
  const c=length*.155,wood=0x4e382d;
  panel(c-1.65,c+1.65,.05,4.15,.24,.27,0x786555);
  panel(c-.82,c+.82,.12,2.64,.4,.12,0x382e29);
  panel(c-.66,c+.65,1.04,2.43,.49,.06,0x625d54);
  panel(c-.045,c+.045,.16,2.6,.54,.08,wood);
  for(const u of [c-1.6,c,c+1.6])panel(u-.11,u+.11,4.1,8.7,.19,.19,wood);
  for(const y of [4.38,6.5,8.63])panel(c-1.68,c+1.68,y,y+.19,.23,.23,wood);
  brace(c-1.83,2.75,c,4.56,.64,.27,1.1,wood);
  brace(c,4.56,c+1.83,2.75,.64,.27,1.1,wood);
  brace(c-1.6,4.6,c,6.46,.29,.16,.19,wood);
  brace(c,6.46,c+1.6,4.6,.29,.16,.19,wood);
  for(let i=0;i<32;i++){
    const y=.75+i*.23,u=c+1.62+Math.sin(i*.73)*.24;
    const greens=[0x58653a,0x4f6039,0x6c7443];
    panel(u-.18,u+.19,y,y+.21,.34,.096,greens[i%3]);
  }
}
