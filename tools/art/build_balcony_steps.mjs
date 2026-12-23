// Spec 0120: cuts single steps out of a CC0 recording for the balcony (origin in docs/art/asset-licenses.md).
// Usage: node tools/art/build_balcony_steps.mjs <recording of Freesound #167685>   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {STEP_CLIPS,STEP_CLIP_SECONDS} from '../../src/home/home-sounds.js';

const RATE=22050,STEPS=[3.14,5.56,7.93,9.08,10.26],OUT='public/assets/home/balcony-steps.wav';
if(STEPS.length!==STEP_CLIPS)throw Error('home-sounds.js expects '+STEP_CLIPS+' steps');
// The low-pass takes the hard click of the shoe away; the high-pass, the rumble of the corridor.
const raw=execFileSync('ffmpeg',['-loglevel','error','-i',process.argv[2],'-ac','1','-af','highpass=f=70,lowpass=f=2600:p=1','-ar',String(RATE),'-f','f32le','-'],{maxBuffer:1<<28});
const sound=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),length=Math.round(STEP_CLIP_SECONDS*RATE);
const pcm=new Int16Array(length*STEPS.length);
STEPS.forEach((at,n)=>{
  const near=Math.round((at-.03)*RATE),window=sound.subarray(near,near+Math.round(.08*RATE));
  const peak=window.reduce((m,v)=>Math.max(m,Math.abs(v)),0),onset=near+window.findIndex(v=>Math.abs(v)>peak*.15)-Math.round(.002*RATE);
  for(let i=0;i<length;i++){
    const t=i/RATE,fade=Math.min(1,t/.0015)*Math.exp(-Math.max(0,t-.02)/.035)*Math.min(1,(length-1-i)/(.01*RATE)); // the echo of the corridor is faded out
    pcm[n*length+i]=Math.round(Math.max(-1,Math.min(1,sound[onset+i]*fade*.8/peak))*32767);
  }
});
const head=Buffer.alloc(44);
head.write('RIFF');head.writeUInt32LE(36+pcm.byteLength,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
head.writeUInt32LE(RATE,24);head.writeUInt32LE(RATE*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(pcm.byteLength,40);
mkdirSync('public/assets/home',{recursive:true});writeFileSync(OUT,Buffer.concat([head,Buffer.from(pcm.buffer)]));
