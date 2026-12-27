// Spec 0199: the numbers that decide when the GPS sends the player down into the subway instead of along the whole walk.
// All in metres of walking, so they are easy to read and to change in one place.
export const ROUTE_TUNING={
  // A place this close on foot is walked to, never by subway.
  walkOnlyMetres:600,
  // The subway must be at least this much cheaper than the whole walk (0.9: a tenth less) to be used when the walk is longer than the limit above.
  metroMustBe:0.9,
  // What a subway trip costs in metres of walking: waiting for the train, each stop on the way and each change of line.
  metroBoardMetres:300,
  metroStopMetres:170,
  metroChangeMetres:350,
  // The longest straight step from a point (her, a station door, a place's door) to the walking network.
  maxJoinMetres:64,
  // How many stations nearest (in a straight line) to each end of the route are tried.
  stationChoices:6,
};
