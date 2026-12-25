// Specs 0135 and 0145: the code that opens the published game and the owner's memories in it. The build turns the secrets GAME_ACCESS_CODE and
// MEMORY_KEY into {verifier, lock} (vite.config.js); neither secret goes into the files. Runs in the browser and in Node.
import {fromBase64,seal,toBase64,unseal} from './memory-cipher.js';

const SALT='toronto-live/access/v1';
const LOCK_NAME='toronto-live/memory-key';
const ITERATIONS=600000;

// Phones like to capitalize the first letter and add a space at the end, so neither counts.
export const normalizeAccessCode=text=>String(text??'').normalize('NFKC').trim().toLowerCase();

// Slow on purpose: the verifier is public, and this makes guessing codes against it expensive. The first half says whether a code is
// right; the second, which is never published, opens the lock.
export async function accessKeys(text){
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(normalizeAccessCode(text)),'PBKDF2',false,['deriveBits']);
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(SALT),iterations:ITERATIONS},key,512));
  return {verifier:Array.from(bits.subarray(0,32),byte=>byte.toString(16).padStart(2,'0')).join(''),opener:bits.slice(32)};
}

// `lock` is the key of the memories, sealed with the code. The memories themselves never have to be sealed again when the code changes.
async function lockKey(opener,memoryKey){
  // The same code and key give the same lock, and another key under the same code gets another iv.
  const iv=new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([...new TextEncoder().encode(LOCK_NAME),...memoryKey]))).slice(0,12);
  return toBase64(await seal(opener,LOCK_NAME,memoryKey,iv));
}

// What the build embeds. Null means no gate; the deploy sets ACCESS_CODE_REQUIRED so it can never publish an open game, or one whose
// memories no code opens, by accident.
export async function buildAccess(env){
  const required=env.ACCESS_CODE_REQUIRED==='1',secret=name=>
    new Error(name+' is empty. Create it in GitHub: Settings → Secrets and variables → Actions → New repository secret.');
  if(required&&!normalizeAccessCode(env.GAME_ACCESS_CODE))throw secret('GAME_ACCESS_CODE');
  if(required&&!env.MEMORY_KEY?.trim())throw secret('MEMORY_KEY');
  if(!normalizeAccessCode(env.GAME_ACCESS_CODE))return null;
  const {verifier,opener}=await accessKeys(env.GAME_ACCESS_CODE);
  return {verifier,lock:env.MEMORY_KEY?.trim()?await lockKey(opener,fromBase64(env.MEMORY_KEY)):''};
}

// Null when the code is wrong; otherwise the key of the memories in base64, empty in a build without one.
export async function tryAccessCode(text,{verifier,lock}){
  const keys=await accessKeys(text);
  if(keys.verifier!==verifier)return null;
  return {memoryKey:lock?toBase64(await unseal(keys.opener,LOCK_NAME,fromBase64(lock))):''};
}

// This browser remembers what it matched, so a new code (or a new key) asks again everywhere. Without storage, it asks on every visit.
const STORAGE_KEY='toronto-live-access';
export function rememberedAccess({verifier,lock},storage){
  try{
    const saved=JSON.parse((storage??localStorage).getItem(STORAGE_KEY));
    return saved?.verifier===verifier&&saved.lock===lock&&typeof saved.memoryKey==='string'?{memoryKey:saved.memoryKey}:null;
  }catch{return null;}
}
export function rememberAccess({verifier,lock},{memoryKey},storage){
  try{(storage??localStorage).setItem(STORAGE_KEY,JSON.stringify({verifier,lock,memoryKey}));}catch{/* private mode: asked again next time */}
}
