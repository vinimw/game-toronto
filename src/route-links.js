// Spec 0199: short walks the map data lacks, which the GPS may use. A place whose door is not joined to any mapped walk (or whose only nearby
// walk lies on the far side of a building) gets one here: a straight way from the door to the nearest walk it can reach without crossing a
// building. `tests/route-audit.test.js` checks that every one is free of buildings and that the place has a route.
export const ROUTE_LINKS=Object.freeze([
  // BMO Field: the entrance stands on the south side of the stadium; the closest mapped walk (47 m) is on its north side.
  {id:'bmo-field',points:[[3700,2032],[3648,2064]]},
]);
