import {createMapNavigation,ISLAND_PLACES} from './map-navigation.js';

let planner;
self.onmessage=({data})=>{
  try{
    if(data.type==='initialize'){
      planner=createMapNavigation(data.world,data.stations,undefined,data.ferry?.terminal?.destination?{...data.ferry,terminal:data.ferry.terminal,islands:ISLAND_PLACES,docks:data.ferry.docks??[]}:null,data.services??[]);
      return;
    }
    self.postMessage({id:data.id,result:planner.plan(data.position,data.target,{money:data.money??Infinity,ferryTicket:data.ferryTicket})});
  }catch(error){
    self.postMessage({id:data.id,error:error.message});
  }
};
