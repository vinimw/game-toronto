import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseAst} from 'vite';
import {DEFAULT_LANGUAGE} from '../src/memory-texts.js';
import {MEMORY_WORDS} from './memory-words.js';

// Spec 0067 and .claude/rules/english-only.md: the game speaks English.
const root=fileURLToPath(new URL('..',import.meta.url));
const accents=/[àáâãçéêíóôõú]/i;
const words=/\b(de|da|das|dos|para|com|sem|não|um|uma|que|você|aqui|ainda|mapa|linha|trechos?|caminh\w+|carregando|baixando|preparando|montando|correr|andar|voltar|entrar|fechar|abrir|ajuda|tentar|sentar|sono|joia|chute|casa|trilha|parque|lago|bosque|estação|metrô)\b/i;
const portuguese=text=>{
  const plain=text.replace(/https?:\/\/\S+/g,'') // an address is not a sentence (".com")
    .replace(/caf[ée]/gi,'') // an English word too
    .replace(/casa[- ]loma/gi,''); // spec 0085: Casa Loma is a proper name (its official spelling)
  return accents.test(plain)||words.test(plain);
};

const sources=folder=>readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
  const path=join(folder,entry.name);
  return entry.isDirectory()?sources(path):path.endsWith('.js')?[path]:[];
});

function strings(node,found=[]) {
  if (Array.isArray(node)) for (const child of node) strings(child,found);
  else if (node && typeof node==='object') {
    if (node.type==='Literal' && typeof node.value==='string') found.push(node.value);
    if (node.type==='TemplateElement') found.push(node.value.raw);
    for (const value of Object.values(node)) if (value && typeof value==='object') strings(value,found);
  }
  return found;
}

test('every string in src is English',()=>{
  // Spec 0123: the owner's memories exist in English, Portuguese and Korean. This file names the languages; the English words are checked below.
  const texts=join(root,'src','memory-texts.js');
  const wrong=sources(join(root,'src')).filter(file=>file!==texts).flatMap(file=>strings(parseAst(readFileSync(file,'utf8')))
    .filter(text=>!/gl_|uniform |vec[234]\(|float /.test(text) && portuguese(text))
    .map(text=>file.slice(root.length)+': '+text.slice(0,80)));
  assert.deepEqual(wrong,[]);
});

test('every memory with translations has English words, and English is the default',()=>{
  assert.equal(DEFAULT_LANGUAGE,'en');
  for(const [id,texts] of Object.entries(MEMORY_WORDS))
    assert.deepEqual([texts.en.label,texts.en.title,texts.en.imageAlt,...texts.en.paragraphs].filter(portuguese),[],id);
});

test('the page is English',()=>{
  const html=readFileSync(join(root,'index.html'),'utf8');
  assert.match(html,/<html lang="en">/);
  assert.deepEqual(html.split('\n').filter(portuguese),[]);
});
