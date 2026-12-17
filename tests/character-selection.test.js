import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import * as THREE from 'three';
import {DEFAULT_CHARACTER_ID,characters,getCharacter,isCharacterId} from '../src/characters/registry.js';
import {CHARACTER_KEY,loadCharacterChoice,saveCharacterChoice,savedCharacterChoice} from '../src/characters/selection-store.js';
import {directEntry} from '../src/characters/entry.js';
import {CAMERA_HEIGHT,CHARACTER_TOP,FOV,frameSelection,BACK_Z,FRONT_SCALE,FRONT_Z} from '../src/characters/framing.js';
import {selectionConfig} from '../src/characters/selection-config.js';
import {setHandoff,takeHandoff} from '../src/characters/handoff.js';
import {idleClip} from '../src/man-character/man-animation.js';
import {PLAYER_RADIUS,movePlayer} from '../src/movement.js';
import {PlayerController} from '../src/player-controller.js';

const storage=(initial={})=>{const map=new Map(Object.entries(initial));return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};

test('every registry entry is complete and points at a shipped model',()=>{
  assert.deepEqual(characters.map(c=>c.id),['man','woman'],'left to right on the screen');
  for(const c of characters){
    assert.ok(c.name&&c.height>1.5&&c.height<2.2,c.id);
    assert.ok(existsSync(new URL('../public/'+c.asset,import.meta.url)),c.asset);
    assert.ok(['gestures','clips'].includes(c.actions));
    assert.ok(c.selection.confirmSeconds>0&&c.selection.confirmSeconds<3);
    for(const key of ['groundOffset','cameraTargetHeight','collisionRadius'])assert.ok(Number.isFinite(c[key]),key);
  }
});

test('neither character has a gameplay advantage',()=>{
  const [a,b]=characters;
  assert.equal(a.collisionRadius,b.collisionRadius);
  assert.equal(a.cameraTargetHeight,b.cameraTargetHeight);
  assert.equal(a.collisionRadius,PLAYER_RADIUS);
});

test('unknown ids fall back to the default character',()=>{
  for(const id of [undefined,null,'','robot',42])assert.equal(getCharacter(id).id,DEFAULT_CHARACTER_ID);
  assert.ok(isCharacterId('man'));
});

test('the last confirmed character is remembered; invalid or blocked storage is harmless',()=>{
  const store=storage();
  assert.equal(loadCharacterChoice(store),DEFAULT_CHARACTER_ID);
  assert.equal(saveCharacterChoice(store,'man'),true);
  assert.equal(loadCharacterChoice(store),'man');
  assert.equal(saveCharacterChoice(store,'robot'),false);
  assert.equal(loadCharacterChoice(store),'man');
  assert.equal(loadCharacterChoice(storage({[CHARACTER_KEY]:'old-hero'})),DEFAULT_CHARACTER_ID);
  const blocked={getItem(){throw new Error('denied');},setItem(){throw new Error('quota');}};
  assert.equal(loadCharacterChoice(blocked),DEFAULT_CHARACTER_ID);
  assert.equal(saveCharacterChoice(blocked,'man'),false);
  assert.equal(loadCharacterChoice(undefined),DEFAULT_CHARACTER_ID);
});

test('the selection screen shows by default and developer links skip it',()=>{
  const direct=(query,dev)=>directEntry(new URLSearchParams(query),{dev});
  assert.equal(direct('',false),false);
  assert.equal(direct('?map=demo&park=expanded',true),false);
  assert.equal(direct('?character=man',false),true);
  assert.equal(direct('?character=robot',false),false);
  assert.equal(direct('?select=0',false),true);
  for(const query of ['?review=1','?at=1,2,3','?city=1,2,3','?movement-debug=1']){
    assert.equal(direct(query,true),true,query);
    assert.equal(direct(query,false),false,'development only: '+query);
  }
});

test('a saved choice is what skips the screen, and only a valid one',()=>{
  assert.equal(savedCharacterChoice(storage()),null);
  assert.equal(savedCharacterChoice(storage({[CHARACTER_KEY]:'robot'})),null);
  assert.equal(savedCharacterChoice(storage({[CHARACTER_KEY]:'man'})),'man');
  assert.equal(savedCharacterChoice({getItem(){throw new Error('blocked');}}),null);
});

test('the handoff to the game is used once',()=>{
  setHandoff({id:'man'});
  assert.equal(takeHandoff().id,'man');
  assert.equal(takeHandoff(),null);
});

test('both characters fit on screen, head to toe, standing on the pavement',()=>{
  for(const [width,height,top,bottom] of [[1440,900,255,200],[390,844,230,210],[844,390,55,130]]){
    const f=frameSelection({width,height,top,bottom});
    const camera=new THREE.PerspectiveCamera(FOV,width/height,.1,80);
    camera.setViewOffset(width,height,0,(.5-f.horizon)*height,width,height);
    camera.position.set(0,CAMERA_HEIGHT,f.distance);camera.lookAt(0,CAMERA_HEIGHT,0);camera.updateMatrixWorld();
    const screen=(x,y,z)=>{const p=new THREE.Vector3(x,y,z).project(camera);return [(p.x+1)/2*width,(1-p.y)/2*height];};
    const inside=([px,py],what)=>{
      assert.ok(px>=0&&px<=width,`${width}x${height} ${what} x ${px}`);
      assert.ok(py>=top-1&&py<=height-bottom+1,`${width}x${height} ${what} y ${py}`);
    };
    for(const side of [-1,1]){
      const x=side*(f.spacing/2+.5);
      for(const y of [0,CHARACTER_TOP*FRONT_SCALE])inside(screen(x,y,FRONT_Z),'front');
      for(const y of [0,CHARACTER_TOP])inside(screen(x,y,BACK_Z),'back');
      // The background's pavement fills the lower third of both images.
      for(const z of [FRONT_Z,BACK_Z])assert.ok(screen(x,0,z)[1]/height>.6,`feet ${screen(x,0,z)[1]/height}`);
    }
    // The chosen one reads clearly bigger.
    const tall=(z,s)=>screen(0,0,z)[1]-screen(0,CHARACTER_TOP*s,z)[1];
    assert.ok(tall(FRONT_Z,FRONT_SCALE)/tall(BACK_Z,1)>1.15);
  }
});

test('the background images of the selection screen are shipped',()=>{
  for(const key of ['landscape','portrait'])
    assert.ok(existsSync(new URL('../public/'+selectionConfig[key].image,import.meta.url)),key);
});

test('the man idle is the opening of fold_arms, taken from the shipped clip',()=>{
  const bytes=readFileSync(new URL('../public/assets/characters/man.glb',import.meta.url));
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.ok(gltf.animations.some(clip=>clip.name==='fold_arms.001'));
  const times=Array.from({length:121},(_,i)=>i/30);
  const source=new THREE.AnimationClip('fold_arms.001',4,[new THREE.NumberKeyframeTrack('a.scale[x]',times,times)]);
  const idle=idleClip(source);
  assert.ok(idle.duration>.5&&idle.duration<1,String(idle.duration));
  assert.equal(source.duration,4,'the source clip is untouched');
});

test('the collision radius of the character reaches the movement probes',()=>{
  const radii=[];
  const canWalk=(x,z,radius)=>{radii.push(radius);return true;};
  movePlayer([0,0],[.1,0],canWalk,.05,.5);
  new PlayerController().move([0,0],{right:1,forward:0,yaw:0,running:false,dt:.016,canWalk,radius:.4});
  assert.ok(radii.includes(.5)&&radii.includes(.4));
});
