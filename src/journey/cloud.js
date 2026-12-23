// Spec 0126: one journey is one Firestore document, journeys/{code}, read and written with plain fetch (no SDK to download).
// `revision` grows by one on each write and the security rules refuse any other step, so a device never overwrites a save it has not seen.
export const KEEPALIVE_LIMIT=60_000; // browsers refuse larger bodies on a request that outlives the page

// Firestore's typed values. A number of milliseconds under an `...At` key is a moment.
function encode(value,key=''){
  if(typeof value==='string')return {stringValue:value};
  if(typeof value==='number')return key.endsWith('At')||key==='at'?{timestampValue:new Date(value).toISOString()}:{integerValue:String(value)};
  if(Array.isArray(value))return {arrayValue:{values:value.map(entry=>encode(entry))}};
  if(value&&typeof value==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(value).map(([name,entry])=>[name,encode(entry,name)]))}};
  return {nullValue:null};
}
const decode=fields=>({name:fields.name?.stringValue??'',character:fields.character?.stringValue??'',
  revision:Number(fields.revision?.integerValue??0),save:JSON.parse(fields.save?.stringValue??'null')});

export function createCloud({origin,projectId,apiKey},{fetch=globalThis.fetch.bind(globalThis),timeout=10_000}={}){
  const root=`projects/${projectId}/databases/(default)/documents`,key=apiKey?'?key='+encodeURIComponent(apiKey):'';
  const path=code=>`${root}/journeys/${code}`;
  const request=(url,options)=>fetch(url,{...options,cache:'no-store',signal:AbortSignal.timeout(timeout)});
  // The saved journey, or null when this code has none.
  async function read(code){
    const response=await request(`${origin}/v1/${path(code)}${key}`);
    if(response.status===404)return null;
    if(!response.ok)throw new Error('Journey read failed: '+response.status);
    const journey=decode((await response.json()).fields??{});
    if(!journey.save||typeof journey.save!=='object')throw new Error('Journey read failed: invalid save');
    return journey;
  }
  // True when written; false when refused, which usually means that another device saved first (the caller reads and compares).
  async function write(code,{name,character,save,stats,revision},{keepalive=false}={}){
    const {fields}=encode({name,character,revision,save:JSON.stringify(save),stats}).mapValue;
    const body=JSON.stringify({writes:[{
      update:{name:path(code),fields},updateMask:{fieldPaths:Object.keys(fields)}, // `createdAt` stays as it was
      updateTransforms:(revision>1?['updatedAt']:['createdAt','updatedAt']).map(fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'})),
      currentDocument:{exists:revision>1},
    }]});
    // text/plain, like the Firebase SDK: no preflight, so the last save still leaves when the page closes.
    const response=await request(`${origin}/v1/${root}:commit${key}`,{method:'POST',headers:{'Content-Type':'text/plain'},body,
      keepalive:keepalive&&new TextEncoder().encode(body).length<KEEPALIVE_LIMIT});
    if(response.ok)return true;
    if([400,403,404,409].includes(response.status))return false;
    throw new Error('Journey write failed: '+response.status);
  }
  return {read,write};
}
