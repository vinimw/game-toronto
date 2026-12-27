// Spec 0197: two more calm loops for the streets, written and played here note by note (no samples, no recordings), so the project owns them.
// `pads`: slow strings and a low hum, no drums. `bells`: a quiet music box over a soft pad. Both are rendered in a circle (as street-music.mp3 is):
// every note and echo that passes the end goes on at the start, so the repeat has no seam.
// Usage: node tools/art/build_street_music_options.mjs [pads|bells] [out.mp3]   (needs ffmpeg; without arguments it writes both into public/assets/audio/)
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {MUSIC_TRACKS} from '../../src/street-sounds.js';

const TAU=Math.PI*2,hz=note=>440*2**((note-69)/12);

function render(id,out){
  const track=MUSIC_TRACKS[id],RATE=track.rate,LENGTH=Math.round(track.seconds*RATE),BEAT=track.seconds/64,BEATS=64; // 64 beats: 48 bpm over 80 s for `pads`, 60 bpm over 64 s for `bells`
  const left=new Float64Array(LENGTH),right=new Float64Array(LENGTH),sendL=new Float64Array(LENGTH),sendR=new Float64Array(LENGTH);
  let seed=id==='pads'?11:23;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  // Adds a voice at `beat`; `sample(t)` is its sound; whatever passes the end wraps to the start.
  const voice=(beat,seconds,sample,{gain=1,pan=0,room=.3}={})=>{
    const start=Math.round(beat*BEAT*RATE),n=Math.round(seconds*RATE),l=gain*Math.cos((pan+1)*Math.PI/4),r=gain*Math.sin((pan+1)*Math.PI/4);
    for(let i=0;i<n;i++){
      const v=sample(i/RATE)*Math.min(1,(n-i)/(.02*RATE)),k=((start+i)%LENGTH+LENGTH)%LENGTH;
      left[k]+=v*l;right[k]+=v*r;sendL[k]+=v*l*room;sendR[k]+=v*r*room;
    }
  };
  // Slow strings: a few soft harmonics, two of each a little apart (they beat slowly), a long swell in and out.
  const strings=(beat,note,beats,pan,gain=.02)=>{
    const f=hz(note),held=beats*BEAT,p=random()*TAU,rise=Math.min(5,held*.4);
    voice(beat,held+rise,t=>{
      const a=Math.min(1,t/rise)*(t>held?Math.max(0,1-(t-held)/rise):1);let v=0;
      for(let h=1;h<=5;h++)v+=(Math.sin(TAU*f*h*.9988*t+h+p)+Math.sin(TAU*f*h*1.0012*t+p*h))/h**2.2;
      return a*a*(3-2*a)*v;
    },{gain,pan,room:.55});
  };
  // A low hum an octave and a fifth under the chord, so the loop never feels empty.
  const hum=(beat,note,beats,gain=.05)=>{
    const f=hz(note),held=beats*BEAT,rise=Math.min(6,held*.4);
    voice(beat,held+rise,t=>{const a=Math.min(1,t/rise)*(t>held?Math.max(0,1-(t-held)/rise):1);return a*(Math.sin(TAU*f*t)+.2*Math.sin(TAU*2*f*t));},{gain,room:.2});
  };
  // A music box tooth: a bright sine with a short, inharmonic overtone that dies fast.
  const tooth=(beat,note,velocity=.6,pan=0)=>{
    const f=hz(note),decay=1.9*2**((72-note)/36);
    voice(beat,decay*3.2,t=>Math.exp(-t/decay)*Math.min(1,t/.003)*(Math.sin(TAU*f*t)+.16*Math.exp(-t/.12)*Math.sin(TAU*f*2.76*t)+.05*Math.exp(-t/.05)*Math.sin(TAU*f*5.4*t)),{gain:.11*velocity,pan,room:.55});
  };
  // A very soft wash of air: noise kept between two pitches, slowly swelling.
  const air=(beat,beats,low,high,gain,pan=0)=>{
    let a=0,b=0;const ka=1-Math.exp(-TAU*high/RATE),kb=1-Math.exp(-TAU*low/RATE),held=beats*BEAT;
    voice(beat,held,t=>{a+=ka*(random()*2-1-a);b+=kb*(a-b);const s=Math.sin(Math.PI*Math.min(1,t/held));return (a-b)*s*s;},{gain,pan,room:.4});
  };

  if(id==='pads'){
    // Four chords, each 16 beats (20 s), played over the whole 80 s: D major 9, B minor 9, G major 7, A suspended.
    const CHORDS=[[38,[57,62,66,69,73]],[35,[57,61,66,69,74]],[43,[59,62,66,69,74]],[45,[57,62,64,69,73]]];
    CHORDS.forEach(([root,notes],bar)=>{
      const at=bar*(BEATS/4);
      notes.forEach((note,i)=>strings(at-1+i*.4,note,BEATS/4+2,-.6+1.2*i/(notes.length-1)));
      hum(at-1,root+12,BEATS/4+2,.045);hum(at-1,root+19,BEATS/4+2,.02);
      air(at,BEATS/4,500,2600,.012,bar%2?.4:-.4);
    });
  }else{
    // Four phrases of a pentatonic tune (D, E, F sharp, A, B), one eight-beat bar each repeated with changes, over two slow pad chords.
    const SCALE=[74,76,78,81,83,86,88];
    const PHRASES=[[[0,0],[1.5,2],[3,4],[4.5,3],[6,1]],[[0,3],[1,2],[2.5,0],[4,1],[5.5,4],[7,2]],[[0,4],[1.5,5],[3,3],[4.5,2],[6,0]],[[0,2],[1.5,3],[3,1],[5,0],[6.5,2]]];
    PHRASES.forEach((phrase,round)=>{
      const at=round*(BEATS/4);
      // the phrase twice in a bar of 16 beats: the second a little softer and an octave of the first note higher in places
      for(let again=0;again<2;again++)phrase.forEach(([beat,degree],k)=>tooth(at+again*8+beat+(random()-.5)*.04,SCALE[degree]-(again&&k===0?0:0),(again?.42:.58)+random()*.08,-.35+.7*((k+again)%4)/3));
    });
    [[[50,57,62,66],0],[[47,54,62,66],BEATS/2]].forEach(([notes,at],i)=>notes.forEach((note,k)=>strings(at-1+k*.5,note,BEATS/2+2,-.4+.8*k/3,.012)));
    hum(-1,38,BEATS/2+2,.04);hum(BEATS/2-1,35,BEATS/2+2,.04);
  }

  // The room: four combs and two all-passes per side. Two turns around the piece, so its tail is already there at the start.
  const room=(input,times)=>{
    const lines=times.slice(0,4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0,low:0})),passes=times.slice(4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0}));
    const wet=new Float64Array(LENGTH);
    for(let turn=0;turn<2;turn++)for(let n=0;n<LENGTH;n++){
      let v=0;
      for(const c of lines){const y=c.b[c.i];c.low+=.42*(y-c.low);c.b[c.i]=input[n]+c.low*.84;c.i=(c.i+1)%c.b.length;v+=y;}
      v*=.25;
      for(const p of passes){const y=p.b[p.i],x=v+y*.5;p.b[p.i]=x;p.i=(p.i+1)%p.b.length;v=y-x*.5;}
      wet[n]=v;
    }
    return wet;
  };
  const wetL=room(sendL,[.0427,.0533,.0611,.0689,.0071,.0113]),wetR=room(sendR,[.0451,.0509,.0637,.0661,.0083,.0101]);
  // Warm it: nothing sharp on top, no rumble below, soft peaks. The filters also go around twice.
  const finish=(dry,wet)=>{
    const out=new Float64Array(LENGTH),k=1-Math.exp(-TAU*4200/RATE),h=1-Math.exp(-TAU*30/RATE);let a=0,b=0,low=0;
    for(let turn=0;turn<2;turn++)for(let n=0;n<LENGTH;n++){a+=k*(dry[n]+wet[n]*1.2-a);b+=k*(a-b);low+=h*(b-low);out[n]=Math.tanh((b*.6+a*.4-low)*1.3);}
    return out;
  };
  const L=finish(left,wetL),R=finish(right,wetR);
  let peak=0;for(let i=0;i<LENGTH;i++)peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
  // The file also holds a little of the end before the start, and of the start after the end (an MP3 begins with a silence that depends on the decoder).
  const spare=Math.round(track.spare*RATE),total=LENGTH+2*spare,pcm=new Float32Array(total*2);
  for(let i=0;i<total;i++){const n=(i-spare+LENGTH)%LENGTH;pcm[i*2]=L[n]*.68/peak;pcm[i*2+1]=R[n]*.68/peak;}
  mkdirSync(dirname(out),{recursive:true});
  execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(RATE),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','56k','-map_metadata','-1',out],{input:Buffer.from(pcm.buffer)});
}

const [id,out]=process.argv.slice(2);
for(const name of id?[id]:['pads','bells'])render(name,out??'public/assets/audio/'+MUSIC_TRACKS[name].file);
