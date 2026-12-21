import {assets} from './asset-fetch.js';

self.onmessage=async()=>{
  try{
    const data=JSON.parse(new TextDecoder().decode(await assets.load('data/toronto-map-detail.json')));
    self.postMessage({type:'header',version:data.version,origin:data.origin,attribution:data.attribution});
    // Deliver small batches so structured cloning cannot stall one game frame.
    for(let i=0;i<data.tiles.length;i+=16){
      self.postMessage({type:'tiles',tiles:data.tiles.slice(i,i+16)});
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    self.postMessage({type:'done'});
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
