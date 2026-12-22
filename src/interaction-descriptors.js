// Spec 0103 (V17): interaction descriptors. They say which free interactions exist for the places the owner will write about
// (The Parker, Broadway, Parkwood, Chinatown) and for future home objects, and which event each one raises. No dialogue, no
// memory text and no restaurant names live here: the owner supplies those later as data (memories and achievements with a
// trigger that names one of these events), without changing the engine.
export const INTERACTION_DESCRIPTORS=Object.freeze([
  {id:'the-parker',label:'The Parker',kind:'place',free:true,event:{type:'arrival',id:'the-parker'}},
  {id:'redpath-parkette',label:'Redpath Avenue Parkette',kind:'place',free:true,event:{type:'arrival',id:'the-parker'},note:'reached from The Parker'},
  {id:'broadway-line-5',label:'Line 5 Condos, Broadway Ave',kind:'place',free:true,event:{type:'arrival',id:'line-5-condos'}},
  {id:'broadway-north-toronto-ci',label:'North Toronto Collegiate Institute',kind:'place',free:true,event:{type:'arrival',id:'north-toronto-collegiate'}},
  {id:'broadway-st-monicas',label:"St. Monica's Church",kind:'place',free:true,event:{type:'arrival',id:'st-monicas-church'}},
  {id:'parkwood-6',label:'6 Parkwood Ave',kind:'place',free:true,event:{type:'arrival',id:'parkwood-6'}},
  {id:'chinatown',label:'Chinatown',kind:'place',free:true,event:{type:'arrival',id:'chinatown'}},
  {id:'street-grill-bar',label:'Street Grill Bar',kind:'place',free:true,event:{type:'arrival',id:'street-grill-bar'}},
  // Future home objects (V20/V21): the object id is the contract; the home itself does not exist yet.
  {id:'home-object',label:'A household object',kind:'object',free:true,status:'planned',event:{type:'interaction',objectId:'<home object id>'}},
]);
