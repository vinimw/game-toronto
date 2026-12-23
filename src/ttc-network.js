// TTC network of the Toronto scene (docs/specs/0019): the stations the game knows, the two lines
// they belong to and the routes between them. Station order follows the TTC lines (Line 2
// Bloor–Danforth westward from St George, Line 1 Yonge–University southward from St George to
// Union). St George is the interchange used here; Spadina and Bloor–Yonge are interchanges too
// in the real network, and are listed so a later expansion can add their other line without
// changing this file's shape. Travel is a schematic transition inside the one Toronto world: no
// station interiors, no invented track.

export const TTC_LINES={
  2:{id:2,name:'Line 2 Bloor–Danforth',short:'Line 2',color:'#00923f',
    stations:['high-park-station','keele-station','dundas-west-station','lansdowne-station','dufferin-station','ossington-station',
      'christie-station','bathurst-station','spadina-station','st-george-station','bay-station','bloor-yonge-station',
      // Spec 0114: on east to Riverdale. Sherbourne and Castle Frank have no playable area yet.
      'sherbourne-station','castle-frank-station','broadview-station',
      // Spec 0131: on east to Woodbine, where the bus goes down to the lake. Only Woodbine has somewhere to arrive (Woodbine Beach).
      'chester-station','pape-station','donlands-station','greenwood-station','coxwell-station','woodbine-station']},
  // Spec 0077 (V11): Line 1 is the real "U": up the Spadina branch to St Clair West, down University to Union and
  // up Yonge to North York Centre (spec 0109; OSM route relations). Only stations with a playable arrival area are destinations.
  1:{id:1,name:'Line 1 Yonge–University',short:'Line 1',color:'#ffc41e',
    stations:['st-clair-west-station','dupont-station','spadina-station','st-george-station','museum-station','queens-park-station',
      'st-patrick-station','osgoode-station','st-andrew-station','union-station','king-station','queen-station','dundas-station',
      'college-station','wellesley-station','bloor-yonge-station','rosedale-station','summerhill-station','st-clair-station',
      'davisville-station','eglinton-station',
      // Spec 0109: on north to North York Centre. Lawrence and York Mills have no playable area yet (a disabled row, like Rosedale).
      'lawrence-station','york-mills-station','sheppard-yonge-station','north-york-centre-station']},
};

// Interchanges of the real network inside or at the edge of the implemented world.
export const TTC_INTERCHANGES={
  'st-george-station':{lines:[1,2],active:true},
  // Spadina is a real interchange too, but it stays off: St George is the one transfer used west of Yonge (St Clair
  // West is on Line 1 past St George, so it needs no other), and routes keep the approved St George transfer.
  'spadina-station':{lines:[1,2],active:false},
  // Spec 0077: Bloor–Yonge, the transfer to Line 1 north on Yonge (Eglinton).
  'bloor-yonge-station':{lines:[1,2],active:true},
};

export const TTC_NAMES={
  'high-park-station':'High Park','keele-station':'Keele','dundas-west-station':'Dundas West','lansdowne-station':'Lansdowne',
  'dufferin-station':'Dufferin','ossington-station':'Ossington','christie-station':'Christie','bathurst-station':'Bathurst',
  'spadina-station':'Spadina','st-george-station':'St George','museum-station':'Museum','queens-park-station':"Queen's Park",
  'st-patrick-station':'St Patrick','osgoode-station':'Osgoode','st-andrew-station':'St Andrew','union-station':'Union',
  'bay-station':'Bay','bloor-yonge-station':'Bloor–Yonge','dupont-station':'Dupont','st-clair-west-station':'St Clair West',
  'king-station':'King','queen-station':'Queen','dundas-station':'Dundas','college-station':'College','wellesley-station':'Wellesley',
  'rosedale-station':'Rosedale','summerhill-station':'Summerhill','st-clair-station':'St Clair','davisville-station':'Davisville',
  'eglinton-station':'Eglinton','lawrence-station':'Lawrence','york-mills-station':'York Mills','sheppard-yonge-station':'Sheppard–Yonge',
  'north-york-centre-station':'North York Centre','sherbourne-station':'Sherbourne','castle-frank-station':'Castle Frank','broadview-station':'Broadview',
  'chester-station':'Chester','pape-station':'Pape','donlands-station':'Donlands','greenwood-station':'Greenwood','coxwell-station':'Coxwell','woodbine-station':'Woodbine',
};

export const stationLines=id=>Object.values(TTC_LINES).filter(line=>line.stations.includes(id)).map(line=>line.id);

// Shortest route by number of stops, changing lines only at an active interchange.
// Returns [{line, from, to, stops:[ids]}] legs, or null when there is none.
export function ttcRoute(from,to){
  if(from===to)return [];
  const key=(station,line)=>station+'@'+line;
  const start=stationLines(from).map(line=>({station:from,line}));
  const seen=new Map(start.map(node=>[key(node.station,node.line),null]));
  const queue=[...start];
  while(queue.length){
    const node=queue.shift();
    if(node.station===to)return legs(node,seen,key);
    const stations=TTC_LINES[node.line].stations,index=stations.indexOf(node.station);
    const next=[stations[index-1],stations[index+1]].filter(Boolean).map(station=>({station,line:node.line}));
    if(TTC_INTERCHANGES[node.station]?.active)
      for(const line of TTC_INTERCHANGES[node.station].lines)if(line!==node.line)next.push({station:node.station,line});
    for(const item of next){
      const k=key(item.station,item.line);
      if(seen.has(k))continue;
      seen.set(k,node);queue.push(item);
    }
  }
  return null;
}

function legs(end,seen,key){
  const path=[];
  for(let node=end;node;node=seen.get(key(node.station,node.line)))path.unshift(node);
  const out=[];
  for(const node of path){
    const leg=out.at(-1);
    if(leg&&leg.line===node.line){leg.stops.push(node.station);leg.to=node.station;}
    else out.push({line:node.line,from:node.station,to:node.station,stops:[node.station]});
  }
  return out.filter(leg=>leg.stops.length>1);
}
