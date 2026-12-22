// Spec 0108: the streetcar runs on its own thread. The main thread stops for seconds while the world
// is built; a canvas handed to a worker keeps being drawn meanwhile.
import {createCar} from './loading-car.js';

let car=null,visible=true,request=0,latest=0;
function tick(time){
  request=requestAnimationFrame(tick);
  car.frame(time);
}
function run(){
  cancelAnimationFrame(request);request=0;
  if(!car)return;
  car.pause();
  if(visible)request=requestAnimationFrame(tick);
}
addEventListener('message',async({data})=>{
  if(data.progress!==undefined){latest=data.progress;car?.aim(latest);}
  if(data.range)car?.resize(data.range);
  if(data.visible!==undefined&&data.visible!==visible){visible=data.visible;run();}
  if(!data.canvas)return;
  try{
    const response=await fetch(data.image);
    if(!response.ok)throw new Error('HTTP '+response.status);
    const image=await createImageBitmap(await response.blob());
    car=createCar({context:data.canvas.getContext('2d'),image,density:data.density,...data.range});
    car.aim(latest);car.frame(performance.now());
    postMessage('ready');
    run();
  }catch{postMessage('failed');}
});
