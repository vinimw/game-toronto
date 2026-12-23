// Spec 0126: the journey code is the only key to a saved journey, so it has to be impossible to guess and easy to type.
// 12 characters out of 31 (no 0/O, 1/I/L) are about 59 bits. The security rules (firestore.rules) repeat this alphabet.
export const CODE_ALPHABET='23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH=12;
export const NAME_LENGTH=24;

export function createCode(random=size=>crypto.getRandomValues(new Uint8Array(size))){
  let code='';
  const limit=256-256%CODE_ALPHABET.length; // no bias towards the first letters
  while(code.length<CODE_LENGTH)for(const byte of random(CODE_LENGTH))
    if(byte<limit&&code.length<CODE_LENGTH)code+=CODE_ALPHABET[byte%CODE_ALPHABET.length];
  return code;
}
export const formatCode=code=>code.match(/.{1,4}/g).join('-');
// Accepts what people type: lower case, spaces, dashes. Null when it cannot be a code.
export function parseCode(text){
  const code=String(text??'').toUpperCase().replace(/[\s\-–—_.]/g,'');
  return code.length===CODE_LENGTH&&[...code].every(letter=>CODE_ALPHABET.includes(letter))?code:null;
}
export const cleanName=text=>[...String(text??'').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/g,' ').trim()]
  .slice(0,NAME_LENGTH).join('').trim();
