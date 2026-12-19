// Spec 0074 (V8): the bag. Things she collects in the world (the ferry ticket first). The save keeps
// one id per piece in `gameState.state.inventory` (already part of the save file), so counts are
// the number of times an id appears. Pure functions: no DOM, no storage.
export const ITEMS=Object.freeze({
  'ferry-ticket':{id:'ferry-ticket',name:'Island ferry ticket',icon:'🎫',max:1,
    description:'One round trip to the Toronto Islands. It stays with you while you are away: you spend it when you are back on the mainland.'},
});
export const FERRY_TICKET='ferry-ticket';

export const countOf=(list,id)=>list.filter(v=>v===id).length;
export const canAdd=(list,id,n=1)=>Boolean(ITEMS[id])&&countOf(list,id)+n<=ITEMS[id].max;
export function addItem(list,id,n=1){
  if(!canAdd(list,id,n))return false;
  for(let i=0;i<n;i++)list.push(id);
  return true;
}
export function removeItem(list,id,n=1){
  if(countOf(list,id)<n)return false;
  for(let i=0;i<n;i++)list.splice(list.indexOf(id),1);
  return true;
}
// Rows for the bag screen: known items only, in catalogue order.
export const bagRows=list=>Object.values(ITEMS).map(item=>({item,count:countOf(list,item.id)})).filter(r=>r.count>0);

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function bagMarkup(list){
  const rows=bagRows(list).map(({item,count})=>`<li><div class="album-entry" data-bag-item="${esc(item.id)}"><span class="album-entry-icon" aria-hidden="true">${item.icon}</span>`+
    `<span><b>${esc(item.name)}${count>1?` × ${count}`:''}</b><small>${esc(item.description)}</small></span></div></li>`).join('');
  return `<p class="eyebrow">BAG</p><h2 id="modal-title" class="memory-title">Your bag</h2>`+
    (rows?`<ul class="memory-album">${rows}</ul>`:`<p class="memory-copy">Nothing here yet. Things you collect on your walks show up here. The ferry ticket counter is by the Jack Layton Ferry Terminal.</p>`);
}
