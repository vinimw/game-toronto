// Spec 0231: the sound of a delivery's pay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createMoneySound,MONEY_NOTES} from '../src/money-sound.js';

const fakeContext=()=>{const log=[];const param=()=>({setValueAtTime:()=>{},linearRampToValueAtTime:()=>{},exponentialRampToValueAtTime:()=>{}});
  const node=()=>({connect:n=>n,start:()=>log.push('start'),stop:()=>{},frequency:param(),gain:param()});
  return {log,context:{currentTime:0,destination:{},createOscillator:node,createGain:node}};};

test('it plays every note once when sound is on and the output is running',()=>{
  const {log,context}=fakeContext(),sound=createMoneySound({output:()=>({running:true,context}),volume:()=>.8,enabled:()=>true});
  assert.equal(sound.play(),true);assert.equal(log.length,MONEY_NOTES.length);
});
test('it stays silent when sounds are off, the volume is zero or the browser has not allowed sound yet',()=>{
  const {log,context}=fakeContext();
  assert.equal(createMoneySound({output:()=>({running:true,context}),enabled:()=>false}).play(),false);
  assert.equal(createMoneySound({output:()=>({running:true,context}),volume:()=>0}).play(),false);
  assert.equal(createMoneySound({output:()=>({running:false,context})}).play(),false);
  assert.equal(createMoneySound({output:()=>null}).play(),false);assert.equal(log.length,0);
});
