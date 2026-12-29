// Spec 0065: the last confirmed character, kept apart from progress and settings.
import {DEFAULT_CHARACTER_ID,isCharacterId} from './registry.js';

export const CHARACTER_KEY='toronto-live-character-v1';

// The confirmed choice, or null on a first visit (spec 0072: with one, the screen is skipped).
export function savedCharacterChoice(storage){
  try{
    const id=storage?.getItem(CHARACTER_KEY);
    return isCharacterId(id)?id:null;
  }catch{return null;}
}

export const loadCharacterChoice=storage=>savedCharacterChoice(storage)??DEFAULT_CHARACTER_ID;

export function saveCharacterChoice(storage,id){
  if(!isCharacterId(id))return false;
  try{storage?.setItem(CHARACTER_KEY,id);return true;}catch{return false;/* private mode */}
}

// Spec 0243: a genuinely new journey chooses again; preferences remain separate.
export function clearCharacterChoice(storage){try{storage?.removeItem(CHARACTER_KEY);}catch{}}
