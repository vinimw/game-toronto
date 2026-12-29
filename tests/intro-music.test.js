import test from 'node:test';import assert from 'node:assert/strict';
import {createIntroMusic,INTRO_MUSIC_GAIN} from '../src/intro/intro-music.js';
import {MUSIC,GAINS} from '../src/street-sounds.js';import {loudness} from '../src/audio-output.js';
function fixture(){let running=true,on=true,volume=.4,loads=0,complete;const sources=[],buses=[];
 const context={currentTime:2,destination:{},createBufferSource(){const node={connect:bus=>bus,disconnect(){this.disconnected=true;},start(...args){this.started=args;},stop(at){this.stopped=at;}};sources.push(node);return node;},createGain(){const events=[];const bus={events,gain:{setValueAtTime:(...a)=>events.push(['set',...a]),linearRampToValueAtTime:(...a)=>events.push(['ramp',...a]),cancelScheduledValues:(...a)=>events.push(['cancel',...a]),setTargetAtTime:(...a)=>events.push(['target',...a])},connect(){return this;},disconnect(){this.disconnected=true;}};buses.push(bus);return bus;}};
 const music=createIntroMusic({output:()=>({context,get running(){return running;}}),enabled:()=>on,volume:()=>volume,load:()=>{loads++;return new Promise(r=>{complete=r;});}});
 return {music,sources,buses,get loads(){return loads;},resolve:async()=>{complete({duration:80.5});await Promise.resolve();},running:v=>{running=v;},enabled:v=>{on=v;},volume:v=>{volume=v;}};
}
test('presentation music uses the existing loop once, softly, and does not restart between frames/pages',async()=>{
 const a=fixture();a.music.update();a.music.update();assert.equal(a.loads,1);await a.resolve();a.music.update();a.music.update();assert.equal(a.sources.length,1);const s=a.sources[0];assert.equal(s.loop,true);assert.deepEqual([s.loopStart,s.loopEnd],MUSIC.loop);assert.deepEqual(s.started,[0,MUSIC.loop[0]]);assert.deepEqual(a.buses[0].events[1],['ramp',INTRO_MUSIC_GAIN*loudness(.4),3.5]);assert(INTRO_MUSIC_GAIN<GAINS.music);
});
test('disabled, zero-volume or locked browser audio never starts a download',()=>{
 for(const option of ['enabled','volume','running']){const a=fixture();a[option](option==='volume'?0:false);a.music.update();assert.equal(a.loads,0);assert.equal(a.sources.length,0);}
});
test('confirming before a download ends prevents late playback; disposal is idempotent',async()=>{
 const a=fixture();a.music.update();a.music.dispose();await a.resolve();a.music.update();a.music.dispose();assert.equal(a.sources.length,0);
});
test('departure fades/stops and disconnects the loop; changing volume does not restart it',async()=>{
 const a=fixture();a.music.update();await a.resolve();a.music.update();a.volume(.2);a.music.update();assert.equal(a.sources.length,1);assert.deepEqual(a.buses[0].events.at(-1),['target',INTRO_MUSIC_GAIN*loudness(.2),2,.15]);a.music.dispose();assert.equal(a.sources[0].stopped,2.4);a.sources[0].onended();assert.equal(a.sources[0].disconnected,true);assert.equal(a.buses[0].disconnected,true);a.music.update();assert.equal(a.sources.length,1);
});
test('a failed music download does not block the presentation or trigger repeated requests',async()=>{
 let loads=0;const m=createIntroMusic({output:()=>({running:true}),load:()=>{loads++;return Promise.reject(Error('offline'));}});m.update();await Promise.resolve();m.update();assert.equal(loads,1);m.dispose();
});
