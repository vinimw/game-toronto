import test from 'node:test';
import assert from 'node:assert/strict';
import {introParts,introSteps} from '../src/intro/intro-parts.js';

test('the intro steps are numbered across parts and end on the character choice',()=>{
  const steps=introSteps();
  assert.equal(steps.length,3);
  assert.deepEqual(steps.map(step=>step.number),['01','02','03']);
  assert.ok(steps.every(step=>step.total==='03'));
  assert.deepEqual(steps.map(step=>step.last),[false,false,true]);
  assert.deepEqual(steps.map(step=>step.speakers),[['man','woman'],['man'],['woman']]);
});

test('a second part continues the numbering',()=>{
  const extra={intro:{steps:[{id:1,character:'female',title:'More',description:'Text',nextButton:'Next'}]}};
  const steps=introSteps([...introParts,extra]);
  assert.equal(steps.length,4);
  assert.equal(steps[3].number,'04');
  assert.equal(steps[3].last,true);
  assert.equal(steps[2].last,false);
});

test('every step has the texts the card needs, in English',()=>{
  for(const step of introSteps()){
    assert.ok(step.title&&step.description&&step.nextButton,'step '+step.id);
    assert.doesNotMatch(JSON.stringify(step),/[ãõçáéíóúâêô]/i,'English only');
  }
});
