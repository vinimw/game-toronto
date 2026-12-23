// Spec 0121: the music of the streets, written and played here note by note (no samples, no recordings), so the project owns it.
// It is rendered in a circle: every note and echo that passes the end goes on at the start, so the repeat has no seam.
// Usage: node tools/art/build_street_music.mjs [out.mp3]   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {MUSIC} from '../../src/street-sounds.js';

const OUT=process.argv[2]??'public/assets/audio/street-music.mp3';
const RATE=MUSIC.rate,BARS=24,BEATS=BARS*4,LENGTH=Math.round(MUSIC.seconds*RATE),BEAT=MUSIC.seconds/BEATS;
const left=new Float64Array(LENGTH),right=new Float64Array(LENGTH),sendL=new Float64Array(LENGTH),sendR=new Float64Array(LENGTH);
let seed=7;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const hz=note=>440*2**((note-69)/12),TAU=Math.PI*2;
// Adds a voice at `beat`; `sample(t)` is its sound. `room`: how much of it goes to the echo of the room.
function voice(beat,seconds,sample,{gain=1,pan=0,room=.25}={}){
  const start=Math.round(beat*BEAT*RATE),n=Math.round(seconds*RATE),l=gain*Math.cos((pan+1)*Math.PI/4),r=gain*Math.sin((pan+1)*Math.PI/4);
  for(let i=0;i<n;i++){
    const v=sample(i/RATE)*Math.min(1,(n-i)/(.02*RATE)),k=((start+i)%LENGTH+LENGTH)%LENGTH;
    left[k]+=v*l;right[k]+=v*r;sendL[k]+=v*l*room;sendR[k]+=v*r*room;
  }
}
// A soft electric piano: a sine bent by another one, and a short, quiet bell at the strike.
function keys(beat,note,beats,{velocity=.6,pan=0,room=.35}={}){
  const f=hz(note),decay=2.6*2**((60-note)/24),held=beats*BEAT,p=random()*TAU;
  voice(beat,held+.7,t=>{
    const body=Math.exp(-t/decay)*Math.min(1,t/.006)*(t>held?Math.exp(-(t-held)/.16):1);
    const bend=(.35+.9*velocity)*Math.exp(-t/.55),bell=.05*velocity*Math.exp(-t/.09)*Math.sin(TAU*f*7*t);
    return body*(Math.sin(TAU*f*t+bend*Math.sin(TAU*f*t+p*.05))+.35*Math.sin(TAU*f*1.0015*t+p)+bell);
  },{gain:.115*velocity,pan,room});
}
// Slow strings far behind: a few soft harmonics, two of each, a little apart.
function pad(beat,note,beats,pan){
  const f=hz(note),held=beats*BEAT;
  voice(beat,held+1.6,t=>{
    const a=Math.min(1,t/1.4)*(t>held?Math.max(0,1-(t-held)/1.6):1);let v=0;
    for(let h=1;h<=4;h++)v+=(Math.sin(TAU*f*h*.9985*t+h)+Math.sin(TAU*f*h*1.0015*t))/h**2.1;
    return a*a*v;
  },{gain:.013,pan,room:.6});
}
function bass(beat,note,beats,velocity=.8){
  const f=hz(note),held=beats*BEAT;
  voice(beat,held+.2,t=>Math.min(1,t/.012)*Math.exp(-t/1.6)*(t>held?Math.exp(-(t-held)/.06):1)*(Math.sin(TAU*f*t)+.28*Math.sin(TAU*2*f*t)+.08*Math.sin(TAU*3*f*t)),{gain:.17*velocity,room:.03});
}
function kick(beat,velocity=1){voice(beat,.32,t=>Math.sin(TAU*(46*t+3.2*(1-Math.exp(-t/.028))))*Math.exp(-t/.11)*Math.min(1,t/.002),{gain:.24*velocity,room:.03});}
function noise(low,high){ // a hiss kept between two pitches
  let a=0,b=0;const ka=1-Math.exp(-TAU*high/RATE),kb=1-Math.exp(-TAU*low/RATE);
  return ()=>{a+=ka*(random()*2-1-a);b+=kb*(a-b);return a-b;};
}
function rim(beat,velocity=1){const hiss=noise(900,3800);voice(beat,.2,t=>Math.exp(-t/.045)*hiss()*1.1+Math.exp(-t/.022)*.35*Math.sin(TAU*410*t),{gain:.1*velocity,pan:.12,room:.4});}
function shaker(beat,velocity=1){const hiss=noise(4200,8200);voice(beat,.12,t=>Math.min(1,t/.012)*Math.exp(-t/.03)*hiss(),{gain:.075*velocity,pan:-.3,room:.15});}

// Eight bars of chords, played three times: alone, with the band, and with the band and the longer melody.
const CHORDS=[ // bass, and the hands from low to high
  [39,[55,58,62,65]],  // E flat major 9
  [36,[55,58,62,63]],  // C minor 9
  [32,[55,60,63,67]],  // A flat major 9 (no root)
  [34,[56,60,63,67]],  // B flat 13 suspended
  [31,[53,58,62,65]],  // G minor 7
  [36,[55,58,62,63]],  // C minor 9
  [41,[56,60,63,67]],  // F minor 9
  [34,[56,60,63,65]],  // B flat 9 suspended
];
const SWING=.09,late=beat=>beat%1===.5?beat+SWING:beat;
const human=()=>(random()-.5)*.025;
// [bar, beat, note, beats, velocity]
const MELODY=[[[1,2.5,70,1,.4],[1,3.5,67,2.5,.36],[3,2,72,.5,.38],[3,2.5,70,3,.42],[5,2.5,74,1,.36],[5,3.5,70,2.5,.36],[7,1.5,67,.5,.34],[7,2,65,4,.38]],
  [[0,2,74,.5,.42],[0,2.5,75,.5,.4],[0,3,74,1.5,.42],[1,2.5,70,3,.42],[3,1,72,.5,.38],[3,1.5,70,.5,.38],[3,2,67,3.5,.42],[5,2,70,.5,.38],[5,2.5,74,3,.44],[7,2,72,.5,.38],[7,2.5,70,3,.38]],
  [[0,1.5,79,1,.4],[0,2.5,77,.5,.38],[0,3,74,3,.42],[2,1.5,75,1,.38],[2,2.5,74,.5,.38],[2,3,70,3.5,.42],[4,1.5,77,1,.4],[4,2.5,74,.5,.38],[4,3,72,2.5,.4],[6,1.5,72,.5,.36],[6,2,70,.5,.36],[6,2.5,67,2.5,.4],[7,2.5,65,3,.34]]];
for(let round=0;round<3;round++)for(let bar=0;bar<8;bar++){
  const at=(round*8+bar)*4,[root,hand]=CHORDS[bar];
  hand.forEach((note,i)=>{
    const pan=-.35+.7*i/3;
    keys(at+i*.045+human(),note,2.6,{velocity:.52+.06*random(),pan});
    if(bar%2)keys(at+late(2.5)+i*.02+human(),note,1.2,{velocity:.34,pan});
    pad(at,note+(i<2?12:0),4,-pan);
  });
  if(round){
    bass(at+human(),root,1.4);bass(at+late(1.5),root,.4,.45);bass(at+2.5+SWING,bar%2?root+7:root+12,1.1,.55);
    kick(at);kick(at+late(2.5),.7);rim(at+1+human(),.8);rim(at+3+human(),.9);
    for(let i=0;i<8;i++)shaker(at+late(i/2)+human(),i%2?.9:.5);
  }else{bass(at,root,3.4,.6);if(bar>3)for(let i=1;i<8;i+=2)shaker(at+late(i/2)+human(),.55);}
}
MELODY.forEach((line,round)=>line.forEach(([bar,beat,note,beats,velocity])=>keys((round*8+bar)*4+late(beat)+human(),note,beats,{velocity:velocity*1.25,pan:.1,room:.6})));

// The room: four combs and two all-passes per side. Two turns around the piece, so its tail is already there at the start.
function room(input,times){
  const lines=times.slice(0,4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0,low:0})),passes=times.slice(4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0}));
  const out=new Float64Array(LENGTH);
  for(let turn=0;turn<2;turn++)for(let n=0;n<LENGTH;n++){
    let v=0;
    for(const c of lines){const y=c.b[c.i];c.low+=.42*(y-c.low);c.b[c.i]=input[n]+c.low*.8;c.i=(c.i+1)%c.b.length;v+=y;}
    v*=.25;
    for(const p of passes){const y=p.b[p.i],x=v+y*.5;p.b[p.i]=x;p.i=(p.i+1)%p.b.length;v=y-x*.5;}
    out[n]=v;
  }
  return out;
}
const wetL=room(sendL,[.0427,.0533,.0611,.0689,.0071,.0113]),wetR=room(sendR,[.0451,.0509,.0637,.0661,.0083,.0101]);
// Warm it: nothing sharp on top, no rumble below, and soft peaks. The filters also go around twice.
function finish(dry,wet){
  const out=new Float64Array(LENGTH),k=1-Math.exp(-TAU*5200/RATE),h=1-Math.exp(-TAU*32/RATE);let a=0,b=0,low=0;
  for(let turn=0;turn<2;turn++)for(let n=0;n<LENGTH;n++){a+=k*(dry[n]+wet[n]*1.1-a);b+=k*(a-b);low+=h*(b-low);out[n]=Math.tanh((b*.6+a*.4-low)*1.3);}
  return out;
}
const L=finish(left,wetL),R=finish(right,wetR);
let peak=0;for(let i=0;i<LENGTH;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
// The file also holds a little of the end before the start, and of the start after the end: an MP3 begins with a short silence
// whose length depends on the decoder, and the player loops between two points inside the music (MUSIC.loop).
const spare=Math.round(MUSIC.spare*RATE),total=LENGTH+2*spare,pcm=new Float32Array(total*2);
for(let i=0;i<total;i++){const n=(i-spare+LENGTH)%LENGTH;pcm[i*2]=L[n]*.8/peak;pcm[i*2+1]=R[n]*.8/peak;}
mkdirSync(dirname(OUT),{recursive:true});
execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(RATE),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',OUT],{input:Buffer.from(pcm.buffer)});
