// Spec 0152: the memory chime, the sound that says "a memory is near". A few soft glass bells rising in a D major pentatonic, with a slow
// shimmer swelling under them. Original to the project: synthesised here, no samples. Usage: node tools/art/build_memory_chime.mjs [out file]   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
const OUT=process.argv[2]??'public/assets/audio/memory-chime.mp3',RATE=44100,SECONDS=3.6,TAU=Math.PI*2,hz=note=>440*2**((note-69)/12);
const size=Math.round(SECONDS*RATE),left=new Float64Array(size),right=new Float64Array(size);
const add=(i,v,pan)=>{if(i>=0&&i<size){left[i]+=v*Math.cos((pan+1)*Math.PI/4);right[i]+=v*Math.sin((pan+1)*Math.PI/4);}};
// A glass bell: a pure tone and two inharmonic partials that die faster.
function bell(at,note,gain,pan){
  const f=hz(note),n=Math.round(2.4*RATE),from=Math.round(at*RATE);
  for(let i=0;i<n;i++){
    const t=i/RATE,attack=Math.min(1,t/.006);
    const v=Math.sin(TAU*f*t)*Math.exp(-t*2.1)+.32*Math.sin(TAU*f*2.76*t)*Math.exp(-t*5.5)+.12*Math.sin(TAU*f*5.4*t)*Math.exp(-t*11);
    add(from+i,v*gain*attack,pan);
  }
}
// The shimmer: two soft tones a little out of tune with each other, breathing in and out over the whole clip.
for(let i=0;i<size;i++){
  const t=i/RATE,swell=Math.sin(Math.PI*t/SECONDS)**2*.5;
  const v=(Math.sin(TAU*hz(62)*t)+Math.sin(TAU*hz(62)*1.004*t)+.6*Math.sin(TAU*hz(69)*t))*swell*.05;
  add(i,v,0);
}
[[.0,74,.8,-.3],[.42,81,.7,.2],[.9,86,.65,-.1],[1.55,90,.45,.35]].forEach(([at,note,gain,pan])=>bell(at,note,gain,pan));
// A faint echo, a little to each side.
for(let i=size-1;i>=0;i--){const d=Math.round(.31*RATE);if(i>=d){left[i]+=right[i-d]*.28;right[i]+=left[i-d]*.28;}}
let peak=0;for(let i=0;i<size;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
const pcm=new Float32Array(size*2),fade=Math.round(.4*RATE);
for(let i=0;i<size;i++){const k=Math.min(1,(size-i)/fade)*.5/peak;pcm[2*i]=left[i]*k;pcm[2*i+1]=right[i]*k;}
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(RATE),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','96k',OUT],{input:Buffer.from(pcm.buffer)});
console.log('wrote',OUT);
