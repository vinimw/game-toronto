// Spec 0121: steps, birds and music in the streets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {BIRDS,GAINS,MUSIC,MUSIC_TRACKS,ROTATE,STEP_BANKS,STREET_STEP_SECONDS,createBirds,createStreetSounds,rotationStep,stepSound} from '../src/street-sounds.js';
import {cutClips,loudness} from '../src/audio-output.js';
import {createStreetFooting} from '../src/street-footing.js';
import {CHOICES,FLAGS,LEVELS,SETTINGS_KEY,createSettings} from '../src/settings.js';

const asset=name=>new URL('../public/assets/audio/'+name,import.meta.url);

test('the steps start at once, never clip and end in silence',async()=>{
  const file=await readFile(asset('street-steps.wav')),count=Object.values(STEP_BANKS).reduce((a,b)=>a+b);
  const clips=cutClips(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),count,STREET_STEP_SECONDS);
  assert.equal(clips.length,count);
  for(const {rate,data} of clips){
    const peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);assert.ok(peak>.4&&peak<=.9,String(peak));
    assert.ok(data.findIndex(v=>Math.abs(v)>peak*.3)/rate<.02);assert.ok(Math.abs(data.at(-1))<2e-3);
  }
});

test('a step on the street does not ring like a hollow floor, and grass is a soft rustle with little weight',async()=>{
  const file=await readFile(asset('street-steps.wav')),total=Object.values(STEP_BANKS).reduce((a,b)=>a+b);
  const clips=cutClips(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),total,STREET_STEP_SECONDS);
  // Share of the energy between two pitches (a plain Fourier sum every 20 Hz).
  const share=({rate,data},from,to)=>{let some=0,all=0;for(let f=60;f<8000;f+=20){let re=0,im=0;const w=2*Math.PI*f/rate;for(let i=0;i<data.length;i++){re+=data[i]*Math.cos(w*i);im+=data[i]*Math.sin(w*i);}const e=re*re+im*im;all+=e;if(f>=from&&f<to)some+=e;}return some/all;};
  let at=0;
  for(const [bank,count] of Object.entries(STEP_BANKS))for(const clip of clips.slice(at,at+=count)){
    if(bank==='grass'){assert.ok(share(clip,1200,8000)>.5);assert.ok(share(clip,60,300)<.25);}
    else{assert.ok(share(clip,300,1200)<.4,'the hollow recording had 95% here');assert.ok(share(clip,1200,8000)>.15,'the grit of the ground');}
  }
});

test('running is louder than walking, on its own recording, and both stay quiet',()=>{
  for(const surface of ['pavement','grass']){
    const walk=stepSound(surface,false),run=stepSound(surface,true);
    assert.ok(run.gain>walk.gain&&run.gain<=.25);assert.ok(walk.bank!==run.bank||walk.rate<run.rate);
  }
  assert.equal(stepSound('grass',false).bank,'grass');assert.equal(stepSound('pavement',true).bank,'run');
});

test('birds sing now and then, never the same call twice in a row, and more often in a park',()=>{
  let seed=1;const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const listen=park=>{const next=createBirds(random),heard=[];for(let t=0;t<600;t+=1/30){const bird=next(1/30,park);if(bird)heard.push({t,...bird});}return heard;};
  const street=listen(false),park=listen(true);
  assert.ok(street.length>60&&street.length<120,String(street.length));assert.ok(park.length>street.length*1.3);
  street.forEach((bird,i)=>{
    assert.ok(bird.call>=0&&bird.call<BIRDS.calls&&bird.gain<=1&&Math.abs(bird.pan)<=.8);
    if(i){assert.notEqual(bird.call,street[i-1].call);assert.ok(bird.t-street[i-1].t>=BIRDS.wait[0]-.1);}
  });
});

test('every calm loop plays between two points inside its file, and what is downloaded stays small',async()=>{
  assert.equal(MUSIC,MUSIC_TRACKS.piano);assert.ok(Object.keys(MUSIC_TRACKS).length>=3,'two or three calm options');
  for(const [id,track] of Object.entries(MUSIC_TRACKS)){
    const [from,to]=track.loop;
    assert.ok(Math.abs(to-from-track.seconds)<1e-9,id);assert.ok(from>0&&to<track.seconds+2*track.spare,id);
    // Only the chosen loop is downloaded, with the birds and the steps.
    const total=(await Promise.all([track.file,'birds.mp3','street-steps.wav'].map(async n=>(await stat(asset(n))).size))).reduce((a,b)=>a+b);
    assert.ok(total<1_100_000,id+' '+total);
  }
  assert.ok(GAINS.music<=.35);
});

test('the calm loop is chosen in Config, remembered, and unknown names are refused',()=>{
  assert.deepEqual(CHOICES.musicTrack.options,[ROTATE.id,...Object.keys(MUSIC_TRACKS)],'the choices are rotating and the loops of the player');
  assert.equal(CHOICES.musicTrack.config,true);
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},s=createSettings(storage);
  assert.equal(s.get('musicTrack'),'rotate');assert.equal(s.set('musicTrack','bells'),true);assert.equal(createSettings(storage).get('musicTrack'),'bells');
  assert.equal(s.set('musicTrack','nope'),false);assert.equal(s.get('musicTrack'),'bells');
});

test('music has its own switch and level, apart from the sounds',()=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},s=createSettings(storage);
  assert.equal(s.get('music'),true);assert.ok(s.get('musicVolume')<s.get('soundVolume'));
  s.set('music',false);assert.equal(createSettings(storage).get('music'),false);assert.equal(createSettings(storage).get('sounds'),true);
  for(const level of Object.values(LEVELS))assert.ok(level.flag in FLAGS);
  assert.equal(loudness(0),0);assert.equal(loudness(1),1);assert.equal(createStreetSounds(),null,'no Web Audio, no sound, no error');
});

test('the music starts quiet, and new defaults reach players who never chose a level',()=>{
  const open=saved=>{const data=new Map(saved?[[SETTINGS_KEY,JSON.stringify(saved)]]:[]);return createSettings({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});};
  const levels=s=>[s.get('soundVolume'),s.get('musicVolume')];
  assert.deepEqual(levels(open()),[.55,.4]);
  assert.deepEqual(levels(open({metroAllStations:false,sounds:true,soundVolume:.7})),[.55,.4],'old defaults saved with another choice');
  assert.equal(open({metroAllStations:false,soundVolume:.7}).get('metroAllStations'),undefined);
  assert.deepEqual(levels(open({sounds:true,soundVolume:.3,musicVolume:.2})),[.3,.2],'real choices stay');
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};createSettings(storage).set('soundVolume',.7);
  assert.equal(createSettings(storage).get('soundVolume'),.7,'the old default can be chosen');
  assert.deepEqual(JSON.parse(data.get(SETTINGS_KEY)),{version:2,soundVolume:.7});
});

test('she is on grass only where a mapped lawn is the top layer and no street is drawn over it',()=>{
  const footing=createStreetFooting(),square=(w,n,e,s)=>[[w,n],[e,n],[e,s],[w,s]],box=[0,0,100,100];
  footing.add('a',box,{strips:[{points:[[0,50],[100,50]],half:2,height:.056}]});
  const remove=footing.cover('a',box,[{points:square(10,10,90,90),height:.015,grass:true},{points:square(20,20,40,40),height:.04,grass:false},{points:square(60,20,80,40),height:.008,grass:false}]);
  assert.equal(footing.grass(15,15),true);assert.equal(footing.grass(50,50),false,'the path across the park');
  assert.equal(footing.grass(30,30),false,'a plaza over the lawn');assert.equal(footing.grass(70,30),true,'paving under the lawn');
  assert.equal(footing.grass(5,5),false,'unmapped ground');remove();assert.equal(footing.grass(15,15),false);
});

test('the loops take turns every five minutes, and the music never waits for a download',()=>{
  assert.equal(ROTATE.seconds,300);assert.deepEqual(ROTATE.order,Object.keys(MUSIC_TRACKS));
  let state={index:0,elapsed:0};const loaded=new Set(['piano']),seen=[];
  // Before the last `lead` seconds nothing is asked for; then the next loop is, and the turn waits until it is there.
  state=rotationStep(state,ROTATE.seconds-ROTATE.lead-1,loaded);assert.equal(state.load,null);
  state=rotationStep(state,2,loaded);assert.equal(state.load,'pads');
  state=rotationStep(state,ROTATE.lead,loaded);assert.equal(state.index,0,'pads is not loaded yet: piano goes on');assert.equal(state.load,'pads');
  loaded.add('pads');state=rotationStep(state,1,loaded);assert.deepEqual([state.index,state.elapsed],[1,0]);
  for(let i=0;i<2;i++){loaded.add(ROTATE.order[(state.index+1)%3]);state=rotationStep(state,ROTATE.seconds,loaded);seen.push(state.index);}
  assert.deepEqual(seen,[2,0],'then bells, then back to piano');
});
