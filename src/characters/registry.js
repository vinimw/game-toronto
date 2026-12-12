// Spec 0065: the single source of truth about the playable characters, for the selection screen
// and for gameplay. Pure data (loaders live in loaders.js), so it can be tested in Node.
import {avatarAsset} from '../preload-plan.js';
import {PLAYER_RADIUS} from '../movement.js';

// Order is the order on the selection screen: left to right.
export const characters=Object.freeze([
  {
    id:'man',
    name:'Male Character',
    shortName:'Male',
    asset:'assets/characters/man.glb',
    height:1.92,
    groundOffset:0,
    cameraTargetHeight:1.48,
    collisionRadius:PLAYER_RADIUS,
    // Config → Ações buttons this character has ('gestures' or 'clips').
    actions:'clips',
    // Spec 0064: his clips are the only confirmation he has; the start of fold_arms.
    selection:{confirm:'fold-arms',confirmSeconds:1.4},
  },
  {
    id:'woman',
    name:'Female Character',
    shortName:'Female',
    asset:avatarAsset,
    height:1.98,
    groundOffset:0,
    cameraTargetHeight:1.48,
    collisionRadius:PLAYER_RADIUS,
    actions:'gestures',
    selection:{confirm:'thumbs-up',confirmSeconds:1.25},
  },
]);

export const DEFAULT_CHARACTER_ID='woman';

export const isCharacterId=id=>characters.some(character=>character.id===id);

// Missing, invalid or outdated ids fall back to the default.
export const getCharacter=id=>characters.find(character=>character.id===id)
  ??characters.find(character=>character.id===DEFAULT_CHARACTER_ID);
