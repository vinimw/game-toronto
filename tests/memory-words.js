// Spec 0145: the words of the owner's memories for the tests: the real ones where the key is (the owner's computer and the deploy), and
// elsewhere made-up ones of the same shape, so every test still runs. Never write a word of the real ones in a test.
import {memoryTexts} from '../tools/memory-art.mjs';
import {LANGUAGES} from '../src/memory-texts.js';
import {memories,openMemoryTexts} from '../src/memories.js';

const real=await memoryTexts();
export const HAS_KEY=Boolean(real);
export const MEMORY_WORDS=real??Object.fromEntries(memories.filter(memory=>memory.texts).map(({id,number})=>[id,
  Object.fromEntries(Object.keys(LANGUAGES).map(code=>[code,{label:`TEST ${code} 0${number}`,title:`Title ${number} ${code}`,
    paragraphs:['One','Two','Three','Four'].map(part=>`${part} of ${id} in ${code}.`),imageAlt:`Picture of ${id} in ${code}.`}]))]));
openMemoryTexts(MEMORY_WORDS);
