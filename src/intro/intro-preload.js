// Spec 0241: keep decoded next-step images alive until the presentation leaves.
export function createIntroImagePreloader({makeImage=()=>new Image()}={}){
 const cache=new Map();
 return {
  preload(urls){return Promise.all(urls.map(url=>{
   if(!cache.has(url)){
    const image=makeImage();image.decoding='async';
    const ready=new Promise(resolve=>{image.onload=()=>resolve(true);image.onerror=()=>resolve(false);image.src=url;})
     .then(async loaded=>{if(loaded&&image.decode)try{await image.decode();}catch{}return loaded;});
    cache.set(url,{image,ready});
   }
   return cache.get(url).ready;
  }));},
  dispose(){cache.clear();},
 };
}

const idle=run=>typeof requestIdleCallback==='function'?requestIdleCallback(run,{timeout:1200}):setTimeout(run,120);
const cancelIdle=id=>typeof cancelIdleCallback==='function'?cancelIdleCallback(id):clearTimeout(id);
// Never awaited by Next. Compile and upload/draw once while the illustrated page covers the canvas.
export function createSelectionWarmup({renderer,scene,camera,active=()=>true,schedule=idle,cancel=cancelIdle}){
 let pending=null,ticket=null,stopped=false,finish=()=>{};
 return {
  prepare(){
   if(pending)return pending;
   pending=new Promise(resolve=>{
    finish=resolve;
    ticket=schedule(async()=>{
     ticket=null;if(stopped||!active()){resolve(false);return;}
     try{
      await renderer.compileAsync?.(scene,camera);
      if(stopped||!active()){resolve(false);return;}
      renderer.render(scene,camera);resolve(true);
     }catch{resolve(false);} // Normal visible rendering remains the fallback.
    });
   });return pending;
  },
  dispose(){stopped=true;if(ticket!==null)cancel(ticket);ticket=null;finish(false);},
 };
}
