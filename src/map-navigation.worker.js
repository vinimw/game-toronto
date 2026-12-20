import {createMapNavigation} from './map-navigation.js';

let planner;
self.onmessage=({data})=>{
  try{
    if(data.type==='initialize'){
      planner=createMapNavigation(data.world,data.stations);
      return;
    }
    self.postMessage({id:data.id,result:planner.plan(data.position,data.target)});
  }catch(error){
    self.postMessage({id:data.id,error:error.message});
  }
};
