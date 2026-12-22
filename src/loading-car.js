// Spec 0108: draws the streetcar of the loading screen on a canvas. Used by loading-car-worker.js.
import {restAt,rideScale,rideSway,stepRide} from './loading-ride.js';

// Pixels of public/assets/loading/street.webp. RAILS is the point where the rails meet, CAR the
// place the cut-out had in the picture and AREA the part of the picture the canvas covers.
const RAILS=[1565,601],CAR=[860,410,480,310];
export const AREA=[640,350,940,410];

export function createCar({context,image,density,from,to}){
  let state={...restAt(0),v:.02},progress=0,previous=null,clock=0;
  function glow(x,y,rx,ry,stops){
    context.save();
    context.translate(x,y);context.scale(rx,ry);
    const gradient=context.createRadialGradient(0,0,0,0,0,1);
    for(const [at,color] of stops)gradient.addColorStop(at,color);
    context.fillStyle=gradient;context.fillRect(-1,-1,2,2);
    context.restore();
  }
  function draw(){
    const {lift,roll}=rideSway(state),scale=rideScale(state.x,from,to),pulse=.82+.18*Math.sin(clock*1.9);
    const [x,y,width,height]=CAR;
    context.setTransform(1,0,0,1,0,0);
    context.clearRect(0,0,AREA[2]*density,AREA[3]*density);
    context.setTransform(density*scale,0,0,density*scale,density*(RAILS[0]-AREA[0]),density*(RAILS[1]-AREA[1]));
    context.translate(x-RAILS[0],y-RAILS[1]);
    context.globalAlpha=pulse;
    for(const at of [.115,.289])glow(width*at,height*1.05,26,54,[[0,'#ffb85ab8'],[.55,'#ff9a4540'],[1,'#ff9a4500']]);
    context.globalAlpha=1;
    context.translate(width*.4,height*(.88+lift/100));context.rotate(roll*Math.PI/180);context.translate(-width*.4,-height*.88);
    context.drawImage(image,0,0,width,height);
    context.globalAlpha=pulse;
    for(const at of [.116,.289])glow(width*at,height*.687,29,29,[[0,'#fff6d8e6'],[.32,'#ffc46b80'],[.7,'#ff9d3d26'],[1,'#ff9d3d00']]);
    context.globalAlpha=1;
  }
  return {
    get state(){return state;},
    aim(value){
      if(value<progress-.02)state=restAt(value); // a new load starts over
      progress=value;
    },
    resize(range){({from,to}=range);},
    pause(){previous=null;},
    // `time` in milliseconds. A long gap counts as one frame, so the streetcar never leaps.
    frame(time){
      const seconds=previous===null?0:(time-previous)/1000;
      previous=time;clock+=Math.min(.05,seconds);
      state=stepRide(state,progress,seconds);
      draw();
    },
  };
}
