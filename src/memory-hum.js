// Spec 0152: the hum that says "a memory is near": a warm, airy pad, not a strike. A few soft sine tones (D, A, E and F sharp) with a breath of
// high air, made live with Web Audio (no file), that swell and fade in time with the dark of the screen. It is fainter far away and fuller close
// up, and it holds a quiet steady level once she arrives. It follows the Sounds switch and the Sound volume of the Config.
import {audioOutput,loudness} from './audio-output.js';

export const HUM={tones:[[146.83,1],[220,.8],[329.63,.5],[369.99,.35]],detune:4,cutoff:900,air:.1,gain:.14,start:.06,settled:.7};
// How loud the hum is, 0 to 1: `strength` is the screen filter (0 far, 1 close), `wave` the screen's dark swing (0 clear, 1 darkest), `settle` 1 once arrived.
export const humLevel=(strength,wave,settle)=>{
  const s=Math.min(1,Math.max(0,strength));
  return s<HUM.start?0:s**1.3*(.25+.75*(wave*(1-settle)+HUM.settled*settle));
};

export function createMemoryHum(){
  const audio=audioOutput();
  if(!audio)return null;
  let volume=0,graph=null,quietFor=0;
  function build(){
    const {context}=audio,master=context.createGain(),filter=context.createBiquadFilter(),air=context.createBiquadFilter(),airGain=context.createGain(),nodes=[];
    master.gain.value=0;filter.type='lowpass';filter.frequency.value=HUM.cutoff;filter.connect(master);master.connect(context.destination);
    for(const [frequency,weight] of HUM.tones)for(const detune of [-HUM.detune,HUM.detune]){
      const oscillator=context.createOscillator(),level=context.createGain();
      oscillator.frequency.value=frequency;oscillator.detune.value=detune;level.gain.value=weight*.5;
      oscillator.connect(level).connect(filter);oscillator.start();nodes.push(oscillator);
    }
    // The air: a few seconds of soft noise, band-passed high and kept very low, that loops.
    const noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate),data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const source=context.createBufferSource();source.buffer=noise;source.loop=true;
    air.type='bandpass';air.frequency.value=3600;air.Q.value=.7;airGain.gain.value=HUM.air;
    source.connect(air).connect(airGain).connect(master);source.start();nodes.push(source);
    return {master,nodes};
  }
  function stop(){
    if(!graph)return;
    const {master,nodes}=graph;graph=null;
    for(const node of nodes)try{node.stop();}catch{}
    master.disconnect();
  }
  return {
    setVolume(value){volume=loudness(value);},
    update(dt,strength,wave,settle){
      const level=audio.running?humLevel(strength,wave,settle)*volume*HUM.gain:0;
      if(!graph){
        if(level<=0)return;
        graph=build();quietFor=0;
      }
      graph.master.gain.setTargetAtTime(level,audio.context.currentTime,.18);
      // Nothing is heard: free the oscillators a little later.
      if(level<=0){if((quietFor+=dt)>3)stop();}else quietFor=0;
    },
  };
}
