// Spec 0065: the single source of truth about the playable characters, for the selection screen
// and for gameplay. Pure data (loaders live in loaders.js), so it can be tested in Node.
import {avatarAsset,backpackAsset} from '../preload-plan.js';
import {PLAYER_RADIUS} from '../movement.js';

// Order is the order on the selection screen: left to right.
export const characters=Object.freeze([
  {
    id:'man',
    name:'Male Character',
    shortName:'Male',
    asset:'assets/characters/man.glb',
    height:1.91,
    // Head size relative to the model's own, so both read with similar proportions (spec 0065).
    headScale:1.14,
    groundOffset:0,
    cameraTargetHeight:1.48,
    collisionRadius:PLAYER_RADIUS,
    // Config → Ações buttons this character has ('gestures' or 'clips').
    actions:'clips',
    // Chosen, he crosses his arms (the fold_arms clip, spec 0064).
    selection:{walkRate:1,gesture:'fold-arms',confirm:'fold-arms',confirmSeconds:.8},
  },
  {
    id:'woman',
    name:'Female Character',
    shortName:'Female',
    asset:avatarAsset,
    height:2,
    headScale:.89,
    groundOffset:0,
    cameraTargetHeight:1.48,
    collisionRadius:PLAYER_RADIUS,
    actions:'gestures',
    selection:{walkRate:1,gesture:'wave',confirm:'thumbs-up',confirmSeconds:1.25},
  },
]);

export const DEFAULT_CHARACTER_ID='woman';

export const isCharacterId=id=>characters.some(character=>character.id===id);

// Missing, invalid or outdated ids fall back to the default.
export const getCharacter=id=>characters.find(character=>character.id===id)
  ??characters.find(character=>character.id===DEFAULT_CHARACTER_ID);

// Include accessories in real download totals, including retries and selection.
export const characterAssets=character=>character.id==='woman'?[character.asset,backpackAsset]:[character.asset];
