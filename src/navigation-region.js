// Spec 0245: a region's path graph only plans its own leg; preserve the mission until the portal is used.
export function highParkExitRoute(target,{regionId,destinationRegion='toronto',portals=[]}={}){
 if(!target||regionId!=='high-park'||destinationRegion==='high-park')return target;
 const exit=portals.find(portal=>portal.target?.region==='toronto');
 if(!exit?.position)return target;
 return {...target,destination:exit.position.slice(),entrance:exit.position.slice(),arrivalRadius:exit.radius,
  walkOnly:true,regionExit:true,portalId:exit.id,routeName:'the High Park exit portal'};
}
export const exitInstruction=target=>`Use the exit portal to return to Toronto, then continue to ${target.name}.`;
export const regionRouteSteps=(target,steps)=>target.regionExit?[...steps,exitInstruction(target)]:steps;
