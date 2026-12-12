// Spec 0065: the last confirmed character, kept apart from progress and settings.
import {DEFAULT_CHARACTER_ID,isCharacterId} from './registry.js';

export const CHARACTER_KEY='toronto-live-character-v1';

export function loadCharacterChoice(storage){
  try{
    const id=storage?.getItem(CHARACTER_KEY);
    return isCharacterId(id)?id:DEFAULT_CHARACTER_ID;
  }catch{return DEFAULT_CHARACTER_ID;}
}

export function saveCharacterChoice(storage,id){
  if(!isCharacterId(id))return false;
  try{storage?.setItem(CHARACTER_KEY,id);return true;}catch{return false;/* private mode */}
}
