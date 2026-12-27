import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';

// A merge once dropped a closing brace in memory.css and the game stopped opening with no test failing: every stylesheet must be balanced and
// parse as nested rules (comments and strings removed first).
const folder=new URL('../src/',import.meta.url);
function check(css){
  const clean=css.replace(/\/\*[^]*?\*\//g,'').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,'""');
  let depth=0,line=1;
  for(const ch of clean){
    if(ch==='\n')line++;
    if(ch==='{')depth++;
    if(ch==='}'){depth--;if(depth<0)return `extra "}" near line ${line}`;}
  }
  return depth===0?null:`${depth} unclosed "{"`;
}
for(const file of [...readdirSync(folder),...readdirSync(new URL('../',import.meta.url)).filter(f=>f.endsWith('.css'))].filter(f=>f.endsWith('.css')))
  test(`${file} has balanced braces`,()=>{
    const path=readdirSync(folder).includes(file)?new URL(file,folder):new URL('../'+file,import.meta.url);
    assert.equal(check(readFileSync(path,'utf8')),null);
  });
test('the checker catches a missing brace',()=>{assert.match(check('a{b{c:1}'),/unclosed/);assert.match(check('a{}}'),/extra/);assert.equal(check('/* { */ a{content:"}"}'),null);});
