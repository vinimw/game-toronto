// Spec 0129: the words of the farewell ride. This is the one file the owner edits: each line is what the screen shows, in first person,
// between `from` and `to` (seconds of the ride; the ride itself is `RIDE_SECONDS` long). Lines never overlap and need not fill the ride.
//
// Every line here is a DRAFT: it only says what belongs there, and carries `draft:true` so the screen tags it. Delete the flag when
// the owner's own words replace it. Nothing below speaks for the owner.
export const RIDE_SECONDS=84;

// The route is told in street names only, as an illustration (the real map of the ride is not drawn). `at` is the share of the ride.
export const ROUTE=[
  {at:0,place:'Parkwood Ave'},
  {at:.3,place:'Bathurst St'},
  {at:.62,place:'Lake Shore Blvd W'},
  {at:.9,place:'Eireann Quay'},
];

export const FAREWELL_LINES=[
  {id:'driver',from:0,to:6,text:'Your driver is on the way…',system:true},
  {id:'door',from:7,to:16,text:'The car pulls away from Parkwood Ave.',system:true},
  {id:'apartment',from:17,to:28,draft:true,text:'Draft: your words about leaving the apartment go here.'},
  {id:'streets',from:31,to:42,draft:true,text:'Draft: your words about the streets you walked go here.'},
  {id:'people',from:45,to:56,draft:true,text:'Draft: your words about the people you are leaving go here.'},
  {id:'city',from:59,to:70,draft:true,text:'Draft: your words about the city, from the road, go here.'},
  {id:'arrival',from:73,to:82,draft:true,text:'Draft: your last words before the airport go here.'},
];
