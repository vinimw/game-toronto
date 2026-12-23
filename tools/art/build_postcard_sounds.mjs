// Spec 0123: builds the sound of the postcard entrance, one file per rarity, in time with the animation of memory.css.
// Paper, pencil and the body of the stamp are CC0 recordings (origins in docs/art/asset-licenses.md); the prize melodies are written and played here.
// Usage: node tools/art/build_postcard_sounds.mjs <page turns> <single page turn> <pencil> <soft impact> [out folder]   (needs ffmpeg)
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {ARRIVE,STAMP_AFTER,soundPath} from '../../src/postcard-sounds.js';
import {seeded} from '../../src/geo.js';

const [turnsFile,pageFile,pencilFile,impactFile,OUT='public/']=process.argv.slice(2);
if(!impactFile)throw Error('Four recordings are needed');
const RATE=44100,TAU=Math.PI*2,hz=note=>440*2**((note-69)/12);
const read=(file,filter)=>{const raw=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-ac','1','-af',filter,'-ar',String(RATE),'-f','f32le','-'],{maxBuffer:1<<28});
  return new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));};
const turns=read(turnsFile,'highpass=f=110'),page=read(pageFile,'highpass=f=160'),pencil=read(pencilFile,'highpass=f=500'),impact=read(impactFile,'highpass=f=45');

// A piece of a recording, as loud as the others. `hit`: the loudest moment, in seconds from its start.
function cut(sound,from,seconds){
  const clip=sound.slice(Math.round(from*RATE),Math.round((from+seconds)*RATE));let top=0,at=0;
  clip.forEach((v,i)=>{if(Math.abs(v)>top){top=Math.abs(v);at=i;}});
  return {data:clip.map(v=>v/top),hit:at/RATE};
}
// Each fast page turn: the sheet rustles, then slaps down.
const FLIPS=[1.62,2.95,4.28,5.78].map(from=>cut(turns,from,.75));
const SLIDE=cut(page,.12,.62),PENCIL=cut(pencil,2.5,.85),THUD=cut(impact,0,.5);

function render(rarity){
  const arrive=ARRIVE[rarity],stamp=arrive+STAMP_AFTER,size=Math.round((stamp+{normal:2.6,rare:3.1,legendary:4.3}[rarity])*RATE);
  const left=new Float64Array(size),right=new Float64Array(size),sendL=new Float64Array(size),sendR=new Float64Array(size),random=seeded(rarity.length*31);
  const add=(i,v,pan,room)=>{if(i<0||i>=size)return;const l=v*Math.cos((pan+1)*Math.PI/4),r=v*Math.sin((pan+1)*Math.PI/4);left[i]+=l;right[i]+=r;sendL[i]+=l*room;sendR[i]+=r*room;};
  // A recording whose loudest moment falls at `at`, or that starts there.
  function clip({data,hit},at,{gain=1,pan=0,to=pan,rate=1,room=.12,start=false,attack=.02,release=.12}={}){
    const n=Math.floor((data.length-1)/rate),from=Math.round((at-(start?0:hit/rate))*RATE);
    for(let i=0;i<n;i++){
      const p=i*rate,k=Math.floor(p),v=data[k]+(data[k+1]-data[k])*(p-k);
      add(from+i,v*gain*Math.min(1,i/(attack*RATE),(n-i)/(release*RATE)),pan+(to-pan)*i/n,room);
    }
  }
  function voice(at,seconds,sample,{gain=1,pan=0,room=.3}={}){
    const from=Math.round(at*RATE),n=Math.round(seconds*RATE);
    for(let i=0;i<n;i++)add(from+i,sample(i/RATE)*gain*Math.min(1,(n-i)/(.03*RATE)),pan,room);
  }
  // Glockenspiel: a bar struck by a soft mallet, with the overtones of a free bar.
  function bell(at,note,velocity=1,pan=0,long=1){
    const f=hz(note),d=.95*2**((84-note)/20)*long;
    voice(at,Math.min(3.6,d*5),t=>Math.min(1,t/.0012)*(Math.exp(-t/d)*Math.sin(TAU*f*t)+.3*Math.exp(-t/(d*.6))*Math.sin(TAU*f*1.003*t)
      +.2*velocity*Math.exp(-t/(d*.22))*Math.sin(TAU*f*2.756*t)+.07*velocity*Math.exp(-t/(d*.09))*Math.sin(TAU*f*5.404*t)),{gain:.17*velocity,pan,room:.42});
  }
  // A plucked string under the bells.
  function harp(at,note,velocity=1,pan=0){
    const f=hz(note),d=.75*2**((60-note)/24);
    voice(at,d*4,t=>{let v=0;for(let h=1;h<6;h++)v+=Math.sin(TAU*f*h*t)*Math.exp(-t*h**.8/d)/h**1.5;return v*Math.min(1,t/.003);},{gain:.13*velocity,pan,room:.35});
  }
  // Warm sustained chord: strings that open and fade.
  function strings(at,notes,seconds,velocity=1,attack=.09){
    notes.forEach((note,k)=>{const f=hz(note),pan=-.5+k/Math.max(1,notes.length-1);
      voice(at,seconds+.9,t=>{const a=Math.min(1,t/attack)*(t>seconds?Math.max(0,1-(t-seconds)/.9)**2:1)*(.45+.55*Math.exp(-t/.8));let v=0;
        for(let h=1;h<8;h++)v+=(Math.sin(TAU*f*h*.998*t+h)+Math.sin(TAU*f*h*1.002*t+k))/h**1.6*Math.exp(-h*.18);return a*v;},{gain:.042*velocity,pan,room:.5});});
  }
  // Soft brass for the legendary fanfare: the tone brightens as it is blown.
  function brass(at,notes,seconds,velocity=1){
    notes.forEach((note,k)=>{const f=hz(note);
      voice(at,seconds+.35,t=>{const a=Math.min(1,t/.035)*(t>seconds?Math.exp(-(t-seconds)/.09):1)*(.7+.3*Math.exp(-t/.25)),bright=1.1+1.7*Math.min(1,t/.06)*Math.exp(-t/.9),
        p=TAU*f*t+.012*f/440*Math.min(1,t/.5)*Math.sin(TAU*5.2*t)*6;let v=0;
        for(let h=1;h<9;h++)v+=Math.sin(p*h)*Math.exp(-(h-1)/bright)/h**.4;return a*v;},{gain:.05*velocity,pan:-.3+.6*k/Math.max(1,notes.length-1),room:.4});});
  }
  // A glitter of tiny, high bells between two moments.
  function sparkle(from,to,count,velocity,notes=[96,98,100,103,105,108]){
    for(let i=0;i<count;i++){const at=from+(to-from)*(i+random()*.8)/count;bell(at,notes[Math.floor(random()*notes.length)],velocity*(.4+.6*random()),random()*1.4-.7,.5);}
  }
  const deep=(at,level)=>voice(at,.9,t=>Math.sin(TAU*(48*t+2.4*(1-Math.exp(-t/.04))))*Math.exp(-t/.22)*Math.min(1,t/.003),{gain:.4*level,room:.1});

  // Paper. The times are those of the keyframes: see memory.css.
  const flip=(k,at,options)=>clip(FLIPS[k],at,options);
  if(rarity==='normal'){
    clip(SLIDE,.02,{start:true,gain:1.5,pan:-.6,to:0});
    flip(0,arrive*.65,{gain:1});
  }else if(rarity==='rare'){
    clip(SLIDE,.02,{start:true,gain:1.6,pan:0});
    [.438,.614,.791].forEach((k,i)=>{flip(i,arrive*k,{gain:.85+.08*i,pan:[-.3,.3,0][i],rate:1+.07*i,attack:.12,release:.3});harp(arrive*k,[67,72,76][i],.8,[-.3,.3,0][i]);bell(arrive*k,[79,84,88][i],.45,[-.3,.3,0][i],.6);});
  }else{
    // The point of light grows: strings open slowly, and glitter gathers.
    strings(.05,[55,62,67,74],arrive*.62,.75,arrive*.5);sparkle(.25,arrive*.6,13,.32);
    clip(SLIDE,arrive*.3,{start:true,gain:1.1});
    flip(3,arrive*.74,{gain:1.3,attack:.1});
  }
  flip(3,arrive,{gain:.4,rate:1.15,attack:.3,room:.05}); // it settles on the table
  // The stamp: a soft, heavy body and the slap of the paper under it.
  clip(THUD,stamp,{gain:.8,rate:1.15,attack:.001,room:.06});flip(1,stamp,{gain:.8,rate:.86,attack:.37,room:.06});
  clip(PENCIL,arrive+.42,{start:true,gain:{normal:.22,rare:.2,legendary:.16}[rarity],pan:.15,room:.05}); // the title writes itself

  // The prize: a quick run up that lands with the stamp, a bright chord, and an answer above it.
  if(rarity==='normal'){
    [79,84,88].forEach((n,i)=>{const at=stamp-.33+i*.11;bell(at,n,.6+.08*i,-.3+.3*i,.6);harp(at,n-12,.7,-.3+.3*i);});
    [60,67,72,76].forEach((n,i)=>harp(stamp+i*.012,n,.9,-.4+.27*i));bell(stamp,91,1);bell(stamp,84,.6,.3);
    bell(stamp+.33,88,.55,.25);bell(stamp+.495,96,.8,-.2);sparkle(stamp+.75,stamp+1.05,3,.22);
  }else if(rarity==='rare'){
    [72,76,79,84,86,88].forEach((n,i)=>{const at=stamp-.42+i*.07;bell(at,n+7*(i>4),.5+.07*i,-.5+.2*i,.6);harp(at,n-12,.75,-.5+.2*i);});
    [53,60,65,69,72,76].forEach((n,i)=>harp(stamp+i*.014,n,.95,-.5+.2*i));strings(stamp,[53,60,65,69,76],.42,.95);bell(stamp,93,1);bell(stamp,88,.6,.3);
    const home=stamp+.5; // F to C: the chord opens
    [48,60,67,72,76,79].forEach((n,i)=>harp(home+i*.014,n,.95,-.5+.2*i));strings(home,[48,60,64,67,74,79],1.35,1);bell(home,91,1);bell(home,84,.7,-.3);
    [88,91,96].forEach((n,i)=>bell(home+.25+i*.125,n,.65+.1*i,[.35,-.35,0][i]));sparkle(home+.3,home+1.35,12,.34);
  }else{
    // A long glissando while the card turns, and drums under the landing.
    [48,52,55,60,62,64,67,69,72,74,76,79,81,84,86,88].forEach((n,i)=>{const at=arrive*.7+(stamp-arrive*.7)*i/16;harp(at,n,.5+.03*i,-.7+1.4*i/15);if(i>7)bell(at,n+12,.28+.03*i,.7-1.4*i/15,.5);});
    deep(arrive,.55);deep(stamp,1);
    // Ta, ta-da, daa: F, G and C, with everyone playing.
    const beat=.17,chords=[[stamp,[53,60,65,69],[53,65,69,72,77],93,beat*2.4],[stamp+beat*3,[55,62,67,71],[55,67,71,74,79],95,beat*.8],[stamp+beat*4,[55,62,67,71],[55,67,71,74,79],95,beat*1.6],[stamp+beat*6,[48,60,67,72,76],[48,64,67,72,76,84],96,1.9]];
    chords.forEach(([at,low,high,top,seconds],k)=>{const last=k===3;
      brass(at,high.slice(1),seconds*(last?.75:.9),last?1.05:.9);strings(at,low,seconds,last?1.25:.9,.03);low.forEach((n,i)=>harp(at+i*.01,n,1,-.4+.2*i));bell(at,top,1);bell(at,top-5,.6,.35);
    });
    const end=stamp+beat*6;deep(end,.95);
    [84,88,91,96,100,103].forEach((n,i)=>bell(end+.12+i*.085,n,.55+.05*i,-.6+.24*i));sparkle(end+.3,end+2,24,.36);
  }

  // The room: four combs and two all-passes per side.
  const room=(input,times)=>{
    const lines=times.slice(0,4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0,low:0})),passes=times.slice(4).map(s=>({b:new Float64Array(Math.round(s*RATE)),i:0}));
    return input.map(x0=>{
      let v=0;
      for(const c of lines){const y=c.b[c.i];c.low+=.5*(y-c.low);c.b[c.i]=x0+c.low*.8;c.i=(c.i+1)%c.b.length;v+=y;}
      v*=.25;
      for(const p of passes){const y=p.b[p.i],x=v+y*.5;p.b[p.i]=x;p.i=(p.i+1)%p.b.length;v=y-x*.5;}
      return v;
    });
  };
  const wetL=room(sendL,[.0427,.0533,.0611,.0689,.0071,.0113]),wetR=room(sendR,[.0451,.0509,.0637,.0661,.0083,.0101]);
  const pcm=new Float32Array(size*2),level={normal:1,rare:1.05,legendary:1.1}[rarity],tail=.5*RATE;let peak=0;
  for(let i=0;i<size;i++){const end=Math.min(1,(size-i)/tail);
    pcm[i*2]=Math.tanh((left[i]+wetL[i]*.9)*level)*end;pcm[i*2+1]=Math.tanh((right[i]+wetR[i]*.9)*level)*end;peak=Math.max(peak,Math.abs(pcm[i*2]),Math.abs(pcm[i*2+1]));}
  const top={normal:.72,rare:.82,legendary:.92}[rarity]/peak;
  return pcm.map(v=>v*top);
}
mkdirSync(OUT+'assets/audio',{recursive:true});
for(const rarity of Object.keys(ARRIVE))execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar',String(RATE),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',OUT+soundPath(rarity)],{input:Buffer.from(render(rarity).buffer)});
