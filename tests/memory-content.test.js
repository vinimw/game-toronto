import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {developmentMemoryTexts,mergeMemoryCatalogs} from '../tools/memory-art.mjs';
import {memories,openMemoryTexts} from '../src/memories.js';import {LOCKED_TEXTS,UNAVAILABLE_TEXTS} from '../src/memory-texts.js';

test('partial local catalog receives missing approved entries while preserving personalized existing text',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'memory-catalog-'));try{
 const own={en:{title:'My local version',paragraphs:['Local words']}};await writeFile(join(directory,'memory-texts.json'),JSON.stringify({'home-bed':own}));
 const approved={'home-bed':{en:{title:'Published version'}},'reference-library':{en:{title:'Library',paragraphs:['Fixture']}}};
 const words=await developmentMemoryTexts('.',{directory,fallback:async()=>approved});assert.deepEqual(words['home-bed'],own);assert.deepEqual(words['reference-library'],approved['reference-library']);assert.deepEqual(mergeMemoryCatalogs({'home-bed':own},approved),words);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('a complete local catalog does not reopen fallback files; a missing folder can use approved data',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'memory-catalog-'));try{
 const words=Object.fromEntries(memories.filter(m=>m.texts).map(m=>[m.id,{en:{title:'Fixture',paragraphs:['Fixture']}}]));await writeFile(join(directory,'memory-texts.json'),JSON.stringify(words));
 let calls=0;assert.deepEqual(await developmentMemoryTexts('.',{directory,fallback:async()=>{calls++;throw Error('not needed');}}),words);assert.equal(calls,0);
 assert.deepEqual(await developmentMemoryTexts('.',{directory:join(directory,'absent'),fallback:async()=>words}),words);
 }finally{await rm(directory,{recursive:true,force:true});}
});
test('development missing content is not presented as lost progression; normal locked fallback is preserved',()=>{
 const before=memories.map(m=>({...m}));try{
 const fixture={en:{title:'Collected library',paragraphs:['Fixture']}};
 openMemoryTexts({'reference-library':fixture},{markMissing:true});assert.equal(memories.find(m=>m.id==='reference-library').title,fixture.en.title);assert.equal(memories.find(m=>m.id==='kushi').title,UNAVAILABLE_TEXTS.en.title);assert.equal(LOCKED_TEXTS.en.title,'A locked memory');
 }finally{memories.forEach((m,i)=>Object.assign(m,before[i]));}
});
