// Spec 0145: the steps on the street and on grass, each made of two dry CC0 recordings (origins in docs/art/asset-licenses.md): the weight of the
// foot, and what the sole does on the ground, the grit of asphalt or the blades of grass. Neither was recorded in a room, so nothing rings.
// Usage: node tools/art/build_street_steps.mjs <folder with footstep_concrete_*.mp3, footstep_grass_*.mp3, default_sand_footstep.*.ogg and
// default_dig_snappy.ogg>   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {STEP_BANKS,STREET_STEP_SECONDS} from '../../src/street-sounds.js';

const RATE=22050,folder=process.argv[2],length=Math.round(STREET_STEP_SECONDS*RATE);
if(!folder)throw Error('The folder of the recordings is needed');
const energy=(data,n=data.length)=>{let sum=0;for(let i=0;i<n;i++)sum+=data[i]**2;return Math.sqrt(sum/n);};
// A recording through `filter`, from the moment its sound starts (or from `from` seconds), always equally loud.
const cache=new Map();
function layer(name,filter,from=null){
  const key=[name,filter,from].join();
  if(!cache.has(key)){
    const raw=execFileSync('ffmpeg',['-loglevel','error','-i',join(folder,name),'-ac','1','-af',filter,'-ar',String(RATE),'-f','f32le','-'],{maxBuffer:1<<28});
    const all=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),peak=all.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
    const start=from===null?Math.max(0,all.findIndex(v=>Math.abs(v)>peak*.12)-Math.round(.002*RATE)):Math.round(from*RATE);
    const data=new Float32Array(length);data.set(all.subarray(start,start+length));
    const level=energy(data,Math.round(.12*RATE));cache.set(key,data.map(v=>v/level));
  }
  return cache.get(key);
}
// Lays a layer into the step: it begins `at` seconds in, swells for `rise`, holds, and fades.
function add(step,data,{gain,at=0,rise=.001,hold=.02,fade=.04}){
  const from=Math.round(at*RATE);
  for(let i=from;i<length;i++){const t=(i-from)/RATE;step[i]+=data[i-from]*gain*Math.min(1,t/rise)*Math.exp(-Math.max(0,t-hold)/fade);}
}
// The knock of a hard sole sits at 300 to 900 Hz: that is what sounded hollow, so it is held down.
const WEIGHT='highpass=f=70,equalizer=f=480:t=h:w=500:g=-9,lowpass=f=1800:p=1',GRIT='highpass=f=1100,lowpass=f=6500:p=1';
const SOFT='highpass=f=70,lowpass=f=220',BLADES='highpass=f=700,highpass=f=500:p=1,lowpass=f=3200:p=1,lowpass=f=5000:p=1';
const MAKE={
  walk(step,n){
    add(step,layer(`footstep_concrete_00${n%5}.mp3`,WEIGHT),{gain:.42,hold:.015,fade:.03});
    add(step,layer(`default_sand_footstep.${n%3+1}.ogg`,GRIT),{gain:.6,rise:.003,hold:.02,fade:.03});
    add(step,layer(`default_sand_footstep.${(n+1)%3+1}.ogg`,GRIT),{gain:.28,at:.06+.008*(n%4),rise:.012,hold:.015,fade:.03}); // the toe follows the heel
  },
  run(step,n){
    add(step,layer(`footstep_concrete_00${(n+2)%5}.mp3`,WEIGHT),{gain:.62,hold:.02,fade:.035});
    add(step,layer(`default_sand_footstep.${(n+1)%3+1}.ogg`,GRIT),{gain:.85,rise:.002,hold:.025,fade:.045});
  },
  grass(step,n){
    add(step,layer(`footstep_grass_00${n%5}.mp3`,SOFT),{gain:.45,at:.008,rise:.012,hold:.02,fade:.03});
    add(step,layer(`footstep_grass_00${n%5}.mp3`,BLADES),{gain:.55,rise:.012,hold:.04,fade:.05});
    add(step,layer('default_dig_snappy.ogg',BLADES,GRASS_AT[n]),{gain:.6,rise:.03,hold:.05,fade:.05});
  },
};
const GRASS_AT=[0,.03,.06,.09,.12,.15];
const banks=Object.keys(STEP_BANKS),pcm=new Int16Array(length*banks.reduce((n,b)=>n+STEP_BANKS[b],0));let slot=0;
for(const bank of banks){
  const steps=Array.from({length:STEP_BANKS[bank]},(_,n)=>{const step=new Float32Array(length);MAKE[bank](step,n);const level=energy(step);return step.map(v=>v/level);});
  const peak=Math.max(...steps.map(s=>s.reduce((m,v)=>Math.max(m,Math.abs(v)),0))); // one scale for the bank: its steps stay equally loud
  for(const step of steps){for(let i=0;i<length;i++)pcm[slot*length+i]=Math.round(step[i]*.85/peak*Math.min(1,(length-1-i)/(.03*RATE))*32767);slot++;}
}
const head=Buffer.alloc(44);
head.write('RIFF');head.writeUInt32LE(36+pcm.byteLength,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
head.writeUInt32LE(RATE,24);head.writeUInt32LE(RATE*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(pcm.byteLength,40);
writeFileSync('public/assets/audio/street-steps.wav',Buffer.concat([head,Buffer.from(pcm.buffer)]));
