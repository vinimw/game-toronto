// Spec 0129: the words of the farewell ride. This is the one file the owner edits: each line is what the screen shows, in first person,
// between `from` and `to`, as a share of the way from the apartment to the airport (0 to 1). The words follow the car, not a clock: if
// the car waits for the map to load, the words wait with it. Lines never overlap and need not fill the ride.
//
// Every first-person line here is a DRAFT: it only says what belongs there, and carries `draft:true` so the screen tags it. Delete the
// flag when the owner's own words replace it. Nothing below speaks for the owner.
export const FAREWELL_LINES=[
  {id:'driver',from:0,to:.05,text:'Your driver is taking you to Billy Bishop Toronto City Airport.',system:true},
  {id:'apartment',from:.09,to:.21,draft:true,text:'Draft: your words about leaving the apartment go here.'},
  {id:'streets',from:.27,to:.4,draft:true,text:'Draft: your words about the streets you walked go here.'},
  {id:'people',from:.46,to:.59,draft:true,text:'Draft: your words about the people you are leaving go here.'},
  {id:'city',from:.65,to:.78,draft:true,text:'Draft: your words about the city, from the road, go here.'},
  {id:'last',from:.83,to:.94,draft:true,text:'Draft: your last words before the airport go here.'},
  {id:'arrived',from:.965,to:1.01,text:'Billy Bishop Toronto City Airport.',system:true},
];
