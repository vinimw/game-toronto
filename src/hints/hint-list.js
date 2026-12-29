import {TORONTO_ORDER} from '../memory-collections.js';
import {SQUARE_MEMORY} from '../square-memory.js';
// Spec 0188: one hint for each memory, in the order of the owner's cards. Her next hint is always the first memory of this list that is not found yet
// (found 15 but not 1: the hint is for 1). `place` is how the memory is named in the "finish the last one" warning; `text` is his hint, in his voice.
// Where the hint sends her (`go`), at most one of: `anchor` (a landmark interaction anchor of spawn-link.js), `arrival` (a toronto-objectives arrival)
// or `at` ([x, z] in world metres); `region` (optional, spec 0210) says the place is inside another region than Toronto's (High Park): the route first leads to the gate. `radius`: how close counts as arrived. Home hints point at the door of 6 Parkwood Ave.
// A memory that is not in the game yet (memory-list.js says which exist) is skipped, so a card can be added here before its memory lands.
import {PARK_BENCH_MEMORY} from '../park-bench.js';
import {LOBLAWS_MEMORY} from '../loblaws-memory.js';
import {CASA_LOMA_MEMORY} from '../casa-loma-memory.js';
import {WYCHWOOD_MEMORY} from '../library-memory.js';
import {MUJAE_MEMORY} from '../mujae-memory.js';
import {COLISEUM_MEMORY} from '../coliseum-memory.js';
import {OFFER_AT as RIVERDALE_MEMORY} from '../riverdale-memory.js';
import {EC_ENGLISH_MEMORY} from '../ec-english-memory.js';
import {HAY_SUSHI_MEMORY} from '../hay-sushi-memory.js';
import {THE_PARKER_MEMORY} from '../the-parker-memory.js';
import {NO_FRILLS_MEMORY} from '../no-frills-memory.js';
import {ROGERS_CENTRE_MEMORY} from '../rogers-centre-memory.js';
import {CHERRY_BLOSSOMS_MEMORY} from '../cherry-blossoms-memory.js';
import {REFERENCE_LIBRARY_MEMORY} from '../reference-library-memory.js';
import {CNE_MEMORY} from '../cne-memory.js';
import {WOODBINE_MEMORY} from '../woodbine-memory.js';
import {ISLAND_MEMORY} from '../island-memory.js';
import {BEAVERTAILS_MEMORY} from '../beavertails-spot.js';

const HOME={anchor:'parkwood-6:entrance',radius:10};

export const HINTS=Object.freeze([
  {memory:'home-bed',place:'your bed',go:HOME,
    text:'Every day starts and ends in the same place. Take a good look at your bed.'},
  {memory:'home-balcony',place:'your balcony',go:HOME,
    text:'Sometimes the best view is right outside your own door. Step out onto your balcony.'},
  {memory:'home-kitchen',place:'your kitchen',go:HOME,
    text:'Hungry? Cook something at the stove. Some memories taste better warm.'},
  {memory:'home-coffee',place:'your coffee machine',go:HOME,
    text:'Make yourself a coffee at home. That machine knows more than it lets on.'},
  {memory:'home-delivery',place:'your front door',go:HOME,
    text:'Order something to eat and be at the door when it arrives.'},
  {memory:'home-bathtub',place:'your bathtub',go:HOME,
    text:'Had a long day? Go and relax by the bathtub.'},
  {memory:'second-cup',place:'Second Cup, 415 Spadina Rd',go:{anchor:'second-cup:entrance',radius:8},
    text:'Have you heard that the iced coffee at the Second Cup on Spadina Rd is the best there is? Why not give it a try?'},
  {memory:'park-bench',place:'Sir Winston Churchill Park',go:{at:PARK_BENCH_MEMORY,radius:12},
    text:'There is a bench on the lawn of Sir Winston Churchill Park that faces Spadina Rd. Go and sit with the view for a while.'},
  {memory:'loblaws-market',place:'the sidewalk by Loblaws, St Clair Ave W',go:{at:LOBLAWS_MEMORY,radius:12},
    text:'Groceries can wait. The sidewalk between Loblaws and St Clair West Station has something for you.'},
  {memory:'casa-loma',place:'Casa Loma',go:{at:CASA_LOMA_MEMORY,radius:12},
    text:'A castle in the middle of the city? Go and stand in front of the main doors of Casa Loma.'},
  {memory:'wychwood-library',place:'Wychwood Library',go:{at:WYCHWOOD_MEMORY,radius:12},
    text:'Books are quiet, but the sidewalk in front of the Wychwood Library on Bathurst Street has a story to tell.'},
  {memory:'mujae',place:'Mujae Korean Bistro',go:{at:MUJAE_MEMORY,radius:12},
    text:'In the mood for Korean food? Take a walk to the door of Mujae on Spring Garden Avenue.'},
  {memory:'street-grill',place:'Street Grill Bar, 20 Baldwin Street',go:{anchor:'street-grill-bar:entrance',radius:8},text:'Head to Street Grill Bar on Baldwin Street and open the menu. A Matcha Beer will reveal our legendary memory.'},
  {memory:'coliseum',place:'the Coca-Cola Coliseum',go:{at:COLISEUM_MEMORY,radius:14},
    text:'Ever been to Exhibition Place? Stand in front of the main doors of the Coca-Cola Coliseum, on Manitoba Drive.'},
  {memory:'kream',place:'Kream, 526 Yonge Street',go:{arrival:'kream',radius:8},
    text:'Ever tried a Ddujjonku? Kream, on Yonge Street, sells them. Go and treat yourself.'},
  // Spec 0186 has no hint text: this one is written here, in his voice (to be confirmed by the owner).
  {memory:'riverdale',place:'the viewpoint of Riverdale Park East',go:{at:RIVERDALE_MEMORY,radius:12},
    text:'Want to watch the sun go down over the skyline? Climb the hill at Riverdale Park East and stay for a while.'},
  // Spec 0189: the three hints written there, for memories 17 to 19.
  {memory:'ec-english',place:'EC English, 124 Eglinton Ave W',go:{at:EC_ENGLISH_MEMORY,radius:12},
    text:'Remember where it all began? Walk west along Eglinton Ave W, past Yonge, and stop in front of EC English.'},
  {memory:'hay-sushi',place:'Hay Sushi, 530 Eglinton Ave W',go:{at:HAY_SUSHI_MEMORY,radius:12},
    text:'Dinner B or Dinner C? It depends on how hungry you are. Walk a little further along Eglinton Ave W to Hay Sushi.'},
  {memory:'the-parker',place:'The Parker, 200 Redpath Ave',go:{at:THE_PARKER_MEMORY,radius:12},
    text:'Every story has a first home. Walk down Redpath Avenue to The Parker and stand a few steps from its front door.'},
  // Spec 0192: written here, in his voice (to be confirmed by the owner).
  {memory:'no-frills',place:'No Frills, 755 Mount Pleasant Rd',go:{at:NO_FRILLS_MEMORY,radius:12},
    text:'Remember the day the snow-clearing machine made us wait? Walk to the No Frills on Mount Pleasant Rd and stop in front of the doors.'},
  // Spec 0193: written here, in his voice (to be confirmed by the owner).
  {memory:'rogers-centre',place:'Gate 14 of the Rogers Centre',go:{at:ROGERS_CENTRE_MEMORY,radius:12},
    text:'Do you remember our first ball game? Go to the Rogers Centre, to the entrance on Blue Jays Way with the big blue banner, and wait for me in front of it.'},
  // Spec 0212: written here, in his voice (to be confirmed by the owner).
  {memory:'cne',place:'CNE Midway, Exhibition Place',go:{at:CNE_MEMORY,radius:12},
    text:'A hot day, a chair in the sky and a soccer game I should have skipped. Walk down the CNE Midway to the middle of the lane, just short of the FOOD & TREATS arch.'},
  // Spec 0213: written here, in his voice (to be confirmed by the owner). `region`: the beach is its own scene, so away from it the route is the way to the subway.
  {memory:'woodbine',place:'Woodbine Beach',go:{at:WOODBINE_MEMORY,radius:12,region:'woodbine-beach'},
    text:'Remember the long walk, the coffee and that wide sunny beach? Take the subway to Woodbine Station and follow the boardwalk until the sunflowers.'},
  // Spec 0210: written here, in his voice (to be confirmed by the owner). `region`: the spot is inside High Park, so the route first leads to its gate.
  {memory:'cherry-blossoms',place:'Cherry Hill, High Park',go:{at:CHERRY_BLOSSOMS_MEMORY,region:'high-park',radius:12},
    text:'Remember when we went looking for cherry blossoms? Walk into High Park and follow the trail up Cherry Hill, until the trees are all around you.'},
  // Spec 0208: written here, in his voice (to be confirmed by the owner).
  {memory:'reference-library',place:'Toronto Reference Library, 789 Yonge St',go:{at:REFERENCE_LIBRARY_MEMORY,radius:12},
    text:'Our first date was among the shelves. Walk up Yonge St to the Toronto Reference Library and stop in front of its glass entrance.'},
  // Spec 0226: written here, in his voice (to be confirmed by the owner). `island`: the walk network does not reach Toronto Island yet, so the route audit skips it (tools/audit-routes.mjs).
  {memory:'island',place:'Centre Island, Toronto Island',go:{at:ISLAND_MEMORY,radius:12,island:true},
    text:'Remember our bike ride, the photos and how grumpy you got with me? Take the ferry to Centre Island and look for the lawn with the orange bikes, right in front of the spinning gondolas.'},
  // Spec 0223: written here, in his voice (to be confirmed by the owner). `island`: the spot is on Centre Island, which the route planner does not trace yet (tools/audit-routes.mjs skips it).
  {memory:'beavertails',place:'BeaverTails, Centre Island',go:{at:BEAVERTAILS_MEMORY,radius:12,island:true},
    text:'Remember that long day walking all over the island, and the sweet treat we ran to try? Take the ferry to Centre Island and find the BeaverTails stand on the lawn, then sit at the picnic table beside it.'},
  // Spec 0234: a navigation hint based only on the owner's approved memory and screenshot.
  {memory:'square',place:'the little garden by Spadina Road',go:{at:SQUARE_MEMORY,radius:8},
    text:'Find the path between the flower beds beside Spadina Road, near the bench. Our little spot is waiting there.'},
  {memory:'kushi',place:'Sake Bar Kushi, 257 Eglinton Avenue West',go:{anchor:'sake-bar-kushi:entrance',radius:8},
    text:'Find Sake Bar Kushi on Eglinton Avenue West and open the beer menu. Choose a Sapporo to uncover our memory.'},
  {memory:'second-home',place:'Line 5 Condos, 117 Broadway Avenue',go:{anchor:'line-5-condos:entrance',radius:4},text:'Our second home has a story waiting for you. Find the lobby entrance of Line 5 Condos on Broadway Avenue and open our memory there.'},
].sort((a,b)=>(a.memory.startsWith('home-')?-1:TORONTO_ORDER.indexOf(a.memory))-(b.memory.startsWith('home-')?-1:TORONTO_ORDER.indexOf(b.memory))));
