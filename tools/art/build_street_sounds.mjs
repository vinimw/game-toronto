// Spec 0121: cuts the running steps, the steps on grass and the bird calls out of CC0 recordings (origins in docs/art/asset-licenses.md).
// Usage: node tools/art/build_street_sounds.mjs <Freesound #167685> <Freesound #521587> <Freesound #156826>   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {BIRDS,STEP_BANKS,STREET_STEP_SECONDS} from '../../src/street-sounds.js';

const RATE=22050,OUT='public/assets/audio/',[concrete,grass,birds]=process.argv.slice(2);
if(!birds)throw Error('Three recordings are needed');
const read=(file,filter)=>{const raw=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ac','1','-af',filter,'-ar',String(RATE),'-f','f32le','-'],{maxBuffer:1<<28});
  return new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));};
const peakOf=data=>data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);

// Steps: one after the other, each starting the moment the shoe touches.
const length=Math.round(STREET_STEP_SECONDS*RATE);
const SOURCES={
  // Heavier than the walk of the balcony file: more of the low thud and of the scuff after it.
  run:{sound:read(concrete,'highpass=f=60,bass=g=6:f=150,lowpass=f=2400:p=1'),at:[3.14,7.93,11.42,12.56,14.88],hold:.03,fade:.045},
  // The recording has a hum at 590 Hz under each step.
  grass:{sound:read(grass,'highpass=f=90,equalizer=f=590:t=h:w=160:g=-18,lowpass=f=4200:p=1'),at:[.1,.8,1.48,2.28,3.06,3.8],hold:.05,fade:.055},
};
const banks=Object.keys(STEP_BANKS),pcm=new Int16Array(length*banks.reduce((n,b)=>n+STEP_BANKS[b],0));let slot=0;
for(const bank of banks){
  const {sound,at,hold,fade}=SOURCES[bank];
  if(at.length!==STEP_BANKS[bank])throw Error('street-sounds.js expects '+STEP_BANKS[bank]+' steps in '+bank);
  for(const time of at){
    const near=Math.round((time-.03)*RATE),window=sound.subarray(near,near+Math.round(.1*RATE)),peak=peakOf(window);
    const onset=near+window.findIndex(v=>Math.abs(v)>peak*.15)-Math.round(.002*RATE);
    for(let i=0;i<length;i++){
      const t=i/RATE,shape=Math.min(1,t/.0015)*Math.exp(-Math.max(0,t-hold)/fade)*Math.min(1,(length-1-i)/(.01*RATE));
      pcm[slot*length+i]=Math.round(Math.max(-1,Math.min(1,sound[onset+i]*shape*.8/peak))*32767);
    }
    slot++;
  }
}
const head=Buffer.alloc(44);
head.write('RIFF');head.writeUInt32LE(36+pcm.byteLength,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
head.writeUInt32LE(RATE,24);head.writeUInt32LE(RATE*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(pcm.byteLength,40);
mkdirSync(OUT,{recursive:true});writeFileSync(OUT+'street-steps.wav',Buffer.concat([head,Buffer.from(pcm.buffer)]));

// Birds: one call per slot, without the hum below it and the insects above it, all as loud as each other.
const CALLS=[[3.26,1.6],[6.02,.98],[15,1.54],[26.56,1.0],[37.08,1.66],[51.02,1.16],[63.68,1.12],[87.78,.94],[103.88,1.32],[114.6,1.32]];
if(CALLS.length!==BIRDS.calls)throw Error('street-sounds.js expects '+BIRDS.calls+' calls');
const wild=read(birds,'highpass=f=1700,highpass=f=1700,equalizer=f=5850:t=h:w=700:g=-30,afftdn=nr=18:nf=-48,lowpass=f=5200,lowpass=f=5200');
const size=Math.round(BIRDS.slot*RATE),out=new Float32Array(size*CALLS.length);
CALLS.forEach(([from,seconds],k)=>{
  const n=Math.round(seconds*RATE),call=wild.subarray(Math.round(from*RATE),Math.round(from*RATE)+n),peak=peakOf(call),lead=Math.round(BIRDS.lead*RATE);
  if(lead+n>size)throw Error('A call is longer than its slot');
  for(let i=0;i<n;i++)out[k*size+lead+i]=call[i]*.7/peak*Math.min(1,i/(.03*RATE),(n-1-i)/(.12*RATE));
});
execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(RATE),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','56k','-map_metadata','-1',OUT+'birds.mp3'],{input:Buffer.from(out.buffer)});
