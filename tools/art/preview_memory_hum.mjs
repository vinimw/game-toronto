// Spec 0152: a preview of the memory hum as a WAV/MP3 to listen to, rendered from the same recipe as src/memory-hum.js: 12 s, walking up to a memory
// (the screen fading dark and clear, faster and deeper as she nears) and arriving at the end. Not shipped. Usage: node tools/art/preview_memory_hum.mjs <out.mp3>   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {HUM,humLevel} from '../../src/memory-hum.js';
const OUT=process.argv[2]??'memory-hum-preview.mp3',RATE=44100,SECONDS=12,TAU=Math.PI*2,size=RATE*SECONDS;
const pcm=new Float32Array(size*2);const VOLUME=.55**1.5;let phase=0,filter=0,air1=0,air2=0,level=0,seed=7;
const rand=()=>(seed=(seed*1664525+1013904223)>>>0)/2147483648-1;
const alpha=1-Math.exp(-TAU*HUM.cutoff/RATE),smooth=1-Math.exp(-1/(.18*RATE));
let peak=0;const mono=new Float32Array(size);
for(let i=0;i<size;i++){
  const t=i/RATE,screen=Math.min(1,Math.max(0,(t-.5)/9)),settle=Math.min(1,Math.max(0,(t-9.5)/1.5));
  phase+=TAU/RATE*(.2+.45*screen);
  const wave=.5-.5*Math.cos(phase),target=humLevel(screen,wave,settle)*HUM.gain;
  level+=(target-level)*smooth;
  let tones=0;for(const [f,w] of HUM.tones)for(const d of [-HUM.detune,HUM.detune])tones+=Math.sin(TAU*f*2**(d/1200)*t)*w*.5;
  filter+=(tones-filter)*alpha;
  // Noise, high-passed by differencing twice and kept low (the browser uses a band-pass near 3.6 kHz).
  const n=rand();const hp=n-air1;air1=n;const air=hp-air2;air2=hp;
  mono[i]=(filter+air*HUM.air*.5)*level;peak=Math.max(peak,Math.abs(mono[i]));
}
for(let i=0;i<size;i++){pcm[2*i]=pcm[2*i+1]=mono[i]*VOLUME;} // as loud as in the game at the default Sound volume
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(RATE),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','128k',OUT],{input:Buffer.from(pcm.buffer)});
console.log('wrote',OUT,'at the default Sound volume, peak',(peak*VOLUME).toFixed(3));
