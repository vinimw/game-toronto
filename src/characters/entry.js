// Spec 0065: which URLs go straight into the world (developer tools and direct links).
import {isCharacterId} from './registry.js';

const DEV_DIRECT=['at','city','movement-debug','movement-scenario','gesture','collision-debug','idle-first','idle-repeat'];

export function directEntry(flags,{dev=false}={}){
  if(isCharacterId(flags.get('character'))||flags.get('select')==='0')return true;
  if(!dev)return false;
  return flags.get('review')==='1'||DEV_DIRECT.some(name=>flags.has(name));
}
