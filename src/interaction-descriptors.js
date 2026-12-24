// Spec 0106 (V17): interaction descriptors. They say which free interactions exist for the places the owner will write about
// (The Parker, Broadway, Parkwood, Chinatown) and for the objects at home, and which event each one raises. No dialogue, no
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
  // Spec 0127: the sweet bought at Kream, 526 Yonge St: the owner's memory for it will name this purchase.
  {id:'kream-ddujjonku',label:'Ddujjonku at Kream',kind:'purchase',free:false,event:{type:'purchase',locationId:'kream',productId:'ddujjonku'}},
  {id:'second-cup-iced-coffee',label:'Iced coffee at Second Cup',kind:'purchase',free:false,event:{type:'purchase',locationId:'second-cup',productId:'iced-coffee'}}, // spec 0142
  // Home objects of the apartment (spec 0118): the object id is the contract.
  {id:'home-coffee-machine',label:'Coffee machine at home',kind:'object',free:true,event:{type:'interaction',objectId:'home:coffee-machine'}},
  {id:'home-stove',label:'Stove at home',kind:'object',free:true,event:{type:'interaction',objectId:'home:stove'}},
  {id:'home-uber-eats',label:'Delivery ordered at the table',kind:'object',free:false,event:{type:'interaction',objectId:'home:uber-eats'}},
]);
