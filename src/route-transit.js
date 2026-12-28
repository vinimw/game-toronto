// Spec 0216: the buses and streetcars the GPS can use, as plain data the route planner (a worker) can receive: for each service its stops (where
// she waits, in world metres) and the seconds from its first stop to each, plus the average wait. The subway is src/ttc-network.js.
//   {id, mode:'bus'|'streetcar', name, fare, wait, stops:[{id, name, destination:[x,z], t}]}
// A service runs one way along its stops (a streetcar loops: its later stops are the way back), so she rides from a stop to a later one.
import {STOPS,HEADWAY,FARE,createBusTrip,standPoint} from './bus/bus-line.js';

// Rough numbers of the streetcar's own sim (streetcar-line.js `wait`): running at about 12 m/s overall, 13 s at each stop, 14 s of layover.
const TRAM_SPEED=12,TRAM_STOP=13,LAYOVER=14,PLATFORM_SIDE=2.4;
const round=v=>Math.round(v*10)/10;

// The seconds the bus takes from its stop to the other one (the ride's own speeds, with every light green: the player's bus has priority).
function busSeconds(id){
  const trip=createBusTrip(id);let n=0;
  while(!trip.done&&n++<100000)trip.step(.25);
  return Math.round(trip.seconds);
}
export function busServices(){
  return Object.keys(STOPS).map(from=>{
    const to=from==='union'?'coliseum':'union';
    return {id:'bus-'+from,mode:'bus',name:'bus',fare:FARE,wait:HEADWAY/2,
      stops:[{id:`bus-${from}:0`,name:STOPS[from].name+' bus stop',destination:standPoint(from).map(round),t:0},
        {id:`bus-${from}:1`,name:STOPS[to].name+' bus stop',destination:standPoint(to).map(round),t:busSeconds(from)}]};
  });
}
// A streetcar line (createLine of streetcar-line.js) with `count` cars.
export function streetcarService(line,count){
  const stops=line.stops;if(!stops.length)return null;
  const at=stop=>{const p=line.route.at(stop.s,PLATFORM_SIDE);return [round(p.x),round(p.z)];};
  const round_trip=line.route.length/TRAM_SPEED+stops.length*TRAM_STOP+LAYOVER;
  let t=0,previous=null;
  return {id:'streetcar-'+line.number,mode:'streetcar',name:`${line.number} ${line.street} streetcar`,fare:0,wait:Math.round(round_trip/count/2),
    stops:stops.map((stop,i)=>{
      if(previous)t+=(stop.s-previous.s)/TRAM_SPEED+TRAM_STOP;
      previous=stop;
      return {id:`streetcar-${line.number}:${i}`,name:stop.name+(stop.direction==='loop'?' (loop)':''),destination:at(stop),t:Math.round(t)};
    })};
}
export const transitServices=({streetcarLines=[],counts=[8,12]}={})=>[...busServices(),...streetcarLines.map((line,i)=>streetcarService(line,counts[i]??8)).filter(Boolean)];
