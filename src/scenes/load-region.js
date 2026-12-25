// Data and code loaders are lazy; no scene instance is cached here.
export async function loadRegion(definition,onProgress) {
  if(definition.loader==='toronto-demo'||definition.loader==='toronto-city') {
    // The real city (docs/specs/0015) unless the demo map is requested or the data fails.
    if(definition.loader==='toronto-city'&&new URLSearchParams(globalThis.location?.search).get('map')!=='demo'){
      try{
        const {loadTorontoCity}=await import('../map-loader.js');
        return await loadTorontoCity(onProgress);
      }catch(error){console.info('Toronto Live: demo Toronto scene as a fallback.',error.message);}
    }
    const {makeTorontoWorld}=await import('./toronto.js');
    return makeTorontoWorld(definition);
  }
  if(definition.loader==='high-park') {
    const {loadWorld}=await import('../map-loader.js');
    const world=await loadWorld(onProgress);
    // The existing demo has arbitrary local geometry. Anchor its entrance at
    // local zero while retaining every path, memory and building unchanged.
    return world.mode==='demo' ? {...world,origin:{...definition.demoOrigin}} : world;
  }
  if(definition.loader==='woodbine-beach') {
    const {loadWoodbineBeach}=await import('../map-loader.js');
    return loadWoodbineBeach(onProgress);
  }
  throw new Error(`Unknown region loader: ${definition.loader}`);
}
