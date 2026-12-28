// Spec 0199 and 0216: the numbers that decide how the GPS combines walking, subway, bus and streetcar. The route is the one that takes the least
// time in the game, so everything is in seconds (and metres for walking). Change them here; nothing else reads them.
export const ROUTE_TUNING={
  // Her pace on foot, in m/s (the game's walk is 3 and its run 5.5).
  walkSpeed:4.5,
  // A place this close on foot (metres) is walked to, never by transport.
  walkOnlyMetres:400,
  // Transport must take at most this share of the whole walk's time to be used (0.85: at least 15% less).
  transitMustBe:.85,
  // The subway in the game is a short trip between two screens: finding the portal and the loading, then a few seconds a stop.
  metroBoardSeconds:30,
  metroStopSeconds:3,
  metroChangeSeconds:15,
  metroExitSeconds:10,
  // Straight-line reach: stops this far from either end are tried (the nearest few of each kind), and stops this close are one walk apart.
  accessMetres:3000,
  stopChoices:4,
  transferMetres:400,
  // The longest straight step from a point (her, a station door, a place's door) to the walking network.
  maxJoinMetres:64,
};
