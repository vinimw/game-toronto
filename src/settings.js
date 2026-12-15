// Game settings (spec 0019): switches the player turns on and off in the Config panel, kept apart
// from the save (progress, memories) under their own key. Each flag has a default, a label and a
// note; unknown or missing values fall back to the default.
export const SETTINGS_KEY='toronto-live-settings-v1';
export const FLAGS={
  metroAllStations:{default:true,label:'Subway to every station',
    note:'On: the subway goes to any built station, even one you have not walked to. Off: only to stations already discovered on foot.'},
};

export function createSettings(storage=globalThis.localStorage){
  let saved={};
  try{const parsed=JSON.parse(storage?.getItem(SETTINGS_KEY)||'null');if(parsed&&typeof parsed==='object')saved=parsed;}catch{saved={};}
  const values=Object.fromEntries(Object.entries(FLAGS).map(([key,flag])=>[key,typeof saved[key]===typeof flag.default?saved[key]:flag.default]));
  return {
    get:key=>values[key],
    set(key,value){
      if(!(key in FLAGS)||typeof value!==typeof FLAGS[key].default)return false;
      values[key]=value;
      try{storage?.setItem(SETTINGS_KEY,JSON.stringify(values));}catch{/* private mode: kept for this visit */}
      return true;
    },
    all:()=>({...values}),
  };
}
