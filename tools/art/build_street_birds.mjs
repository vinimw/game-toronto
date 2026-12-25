// Spec 0121: cuts the bird calls out of a CC0 recording (origin in docs/art/asset-licenses.md).
// Usage: node tools/art/build_street_birds.mjs <Freesound #156826>   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {BIRDS} from '../../src/street-sounds.js';

const RATE=22050,OUT='public/assets/audio/',birds=process.argv[2];
if(!birds)throw Error('The recording is needed');
const read=(file,filter)=>{const raw=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ac','1','-af',filter,'-ar',String(RATE),'-f','f32le','-'],{maxBuffer:1<<28});
  return new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));};
const peakOf=data=>data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);

// Birds: one call per slot, without the hum below it and the insects above it, all as loud as each other.
const CALLS=[[3.26,1.6],[6.02,.98],[15,1.54],[26.56,1.0],[37.08,1.66],[51.02,1.16],[63.68,1.12],[87.78,.94],[103.88,1.32],[114.6,1.32]];
if(CALLS.length!==BIRDS.calls)throw Error('street-sounds.js expects '+BIRDS.calls+' calls');
mkdirSync(OUT,{recursive:true});
const wild=read(birds,'highpass=f=1700,highpass=f=1700,equalizer=f=5850:t=h:w=700:g=-30,afftdn=nr=18:nf=-48,lowpass=f=5200,lowpass=f=5200');
const size=Math.round(BIRDS.slot*RATE),out=new Float32Array(size*CALLS.length);
CALLS.forEach(([from,seconds],k)=>{
  const n=Math.round(seconds*RATE),call=wild.subarray(Math.round(from*RATE),Math.round(from*RATE)+n),peak=peakOf(call),lead=Math.round(BIRDS.lead*RATE);
  if(lead+n>size)throw Error('A call is longer than its slot');
  for(let i=0;i<n;i++)out[k*size+lead+i]=call[i]*.7/peak*Math.min(1,i/(.03*RATE),(n-1-i)/(.12*RATE));
});
execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(RATE),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','56k','-map_metadata','-1',OUT+'birds.mp3'],{input:Buffer.from(out.buffer)});
