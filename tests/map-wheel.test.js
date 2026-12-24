import test from 'node:test';
import assert from 'node:assert/strict';
import {MIN_RADIUS,wheelFactor,zoomView,drawPreview} from '../src/map-wheel.js';

const WHOLE=12774;
const notches=(deltaY,options)=>{
  let radius=WHOLE,count=0;
  while(radius>MIN_RADIUS){radius*=wheelFactor({deltaY},options);count++;}
  return count;
};

test('a wheel reaches the street from the whole map in a few notches',()=>{
  assert.ok(notches(-100)<=15,`${notches(-100)} notches`);
});

test('a slow Mac notch of a few pixels still moves the map, and a trackpad stream stays fine',()=>{
  assert.ok(wheelFactor({deltaY:-4},{gap:300})<.9);
  assert.ok(wheelFactor({deltaY:-4},{gap:16})>.98);
  assert.ok(wheelFactor({deltaY:-1,ctrlKey:true},{gap:300})>.98,'a pinch starts gently');
});

test('zooming in and out are opposites, one event has a limit, and line and page units count',()=>{
  assert.ok(Math.abs(wheelFactor({deltaY:60})*wheelFactor({deltaY:-60})-1)<1e-12);
  assert.ok(wheelFactor({deltaY:-5000})>=.49);
  assert.equal(wheelFactor({deltaY:3,deltaMode:1}),wheelFactor({deltaY:99}));
  assert.equal(wheelFactor({deltaY:1,deltaMode:2},{height:100}),wheelFactor({deltaY:100}));
  for(const deltaY of [0,-0,NaN,undefined])assert.equal(wheelFactor({deltaY},{gap:999}),1);
});

test('the point under the cursor stays put, down to the closest zoom, and past the whole map returns null',()=>{
  let view={center:[1000,-2000],radius:9000,scale:.07};
  const dx=210,dy=-95,under=v=>[v.center[0]+dx/v.scale,v.center[1]+dy/v.scale],start=under(view);
  for(let i=0;i<30;i++){
    view=zoomView(view,.7,dx,dy,WHOLE);
    under(view).forEach((v,axis)=>assert.ok(Math.abs(v-start[axis])<1e-6));
    assert.ok(Math.abs(view.radius*view.scale-9000*.07)<1e-9);
  }
  assert.equal(view.radius,MIN_RADIUS);
  assert.equal(zoomView({center:[0,0],radius:9000,scale:.07},1.5,0,0,WHOLE),null);
});

test('the preview lands where the full drawing will put the same place, at any pixel density',()=>{
  for(const density of [1,2]){
    const canvas={width:800*density,height:600*density,getBoundingClientRect:()=>({width:800,height:600})};
    let image;canvas.getContext=()=>({setTransform(){},fillRect(){},drawImage:(...a)=>{image=a;}});
    const from={center:[100,200],radius:383,scale:1},view=zoomView(from,.5,120,-60,WHOLE);
    drawPreview(canvas,'picture',from,view);
    const [,x,y,w,h]=image,place=[180,150];
    const old=place.map((v,i)=>[400,300][i]+(v-from.center[i])*from.scale);
    const now=place.map((v,i)=>([400,300][i]+(v-view.center[i])*view.scale)*density);
    assert.ok(Math.abs(x+old[0]/800*w-now[0])<1e-9);
    assert.ok(Math.abs(y+old[1]/600*h-now[1])<1e-9);
  }
});
