// Spec 0065: what the selection screen gives to the game: {id, avatar, renderer}.
let value=null;
export const setHandoff=next=>{value=next;};
export function takeHandoff(){const taken=value;value=null;return taken;}
