// Spec 0145: AES-256-GCM for the owner's memories. Runs in the browser and in Node. A sealed file is 12 random bytes, then the ciphertext;
// `name` is bound to it, so one file cannot be passed off as another.
const IV_BYTES=12;
const bytes=text=>new TextEncoder().encode(text);

export const toBase64=data=>btoa(Array.from(data,byte=>String.fromCharCode(byte)).join(''));
export const fromBase64=text=>Uint8Array.from(atob(String(text).trim()),char=>char.charCodeAt(0));

const importKey=(raw,use)=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,[use]);

// `iv` is only passed when the same input must give the same output (access-code.js); it must never repeat for other data under one key.
export async function seal(raw,name,data,iv=crypto.getRandomValues(new Uint8Array(IV_BYTES))){
  const sealed=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(name)},await importKey(raw,'encrypt'),data));
  const out=new Uint8Array(IV_BYTES+sealed.length);
  out.set(iv);out.set(sealed,IV_BYTES);
  return out;
}
// Throws when the key or the name is wrong, or a byte changed.
export async function unseal(raw,name,data){
  const all=new Uint8Array(data);
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:all.subarray(0,IV_BYTES),additionalData:bytes(name)},
    await importKey(raw,'decrypt'),all.subarray(IV_BYTES)));
}
