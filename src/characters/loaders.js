// Spec 0065: how each registry entry is downloaded, built and released.
import {loadApprovedAvatar,prepareApprovedAvatar,releaseApprovedAvatar} from '../approved-character/avatar.js';
import {loadManAvatar,prepareManAvatar,releaseManAvatar} from '../man-character/man-avatar.js';
import {getCharacter} from './registry.js';

const loaders={
  woman:{load:loadApprovedAvatar,prepare:prepareApprovedAvatar,release:releaseApprovedAvatar},
  man:{load:loadManAvatar,prepare:prepareManAvatar,release:releaseManAvatar},
};

export function characterLoader(id){
  const character=getCharacter(id),loader=loaders[character.id];
  return {
    load:options=>loader.load(options),
    prepare:(asset,root,options)=>loader.prepare(asset,root,{...options,height:character.height,headScale:character.headScale,groundOffset:character.groundOffset}),
    release:()=>loader.release(),
  };
}
