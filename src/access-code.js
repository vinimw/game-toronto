// Spec 0135: the code that opens the published game. The build turns the secret GAME_ACCESS_CODE into a verifier
// (vite.config.js) and only that goes into the files, never the code. Runs in the browser and in Node.
const SALT='toronto-live/access/v1';
const ITERATIONS=600000;

// Phones like to capitalize the first letter and add a space at the end, so neither counts.
export const normalizeAccessCode=text=>String(text??'').normalize('NFKC').trim().toLowerCase();

// Slow on purpose: the verifier is public, and this makes guessing codes against it expensive.
export async function accessVerifier(text){
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(normalizeAccessCode(text)),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(SALT),iterations:ITERATIONS},key,256);
  return Array.from(new Uint8Array(bits),byte=>byte.toString(16).padStart(2,'0')).join('');
}

// What the build embeds. Empty means no gate; the deploy sets ACCESS_CODE_REQUIRED so it can never publish an open game by accident.
export async function buildAccessVerifier(env){
  if(normalizeAccessCode(env.GAME_ACCESS_CODE))return accessVerifier(env.GAME_ACCESS_CODE);
  if(env.ACCESS_CODE_REQUIRED==='1')
    throw new Error('GAME_ACCESS_CODE is empty. Create it in GitHub: Settings → Secrets and variables → Actions → New repository secret.');
  return '';
}

// This browser remembers the verifier it matched, so a new code asks again everywhere. Without storage, it asks on every visit.
const STORAGE_KEY='toronto-live-access';
export function accessRemembered(verifier,storage){
  try{return (storage??localStorage).getItem(STORAGE_KEY)===verifier;}catch{return false;}
}
export function rememberAccess(verifier,storage){
  try{(storage??localStorage).setItem(STORAGE_KEY,verifier);}catch{/* private mode: asked again next time */}
}
