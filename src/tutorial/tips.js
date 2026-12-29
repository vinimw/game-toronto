import {PRICES} from '../economy.js';

// Spec 0182: the tutorial's tips, as data. One tip is one card: who speaks (`her` or `him`), the pose of the drawing, the side of the
// screen it sits on, the words, the HUD button to highlight (`target`) and what the player has to do before the tip lets go (`waitFor`).
// The words are the owner's, approved in the thread; `touch` is the same tip for a phone. `**word**` is bold.
export const SIDES=['left','right','top'];
export const POSES=['wave','explain','point','thumb','postcard','playful'];

export const TIPS=[
  {id:'welcome',who:'her',pose:'wave',side:'left',
    text:['Hi! Before you start, let me show you a few things. It only takes a minute.']},
  {id:'move',who:'him',pose:'explain',side:'right',waitFor:'move-and-look',
    text:['To walk, use **W A S D** or the arrow keys. Hold **Shift** to run.','Want to look around? Click and drag with the mouse to turn the camera.'],
    touch:['To walk, use the stick at the bottom left. Drag anywhere else to turn the camera. Tap the run button to run.']},
  {id:'memories',who:'her',pose:'postcard',side:'top',picture:'example-postcard',
    text:['The whole game is about finding memories hidden around Toronto. Every memory you find becomes a postcard in your collection.']},
  {id:'album',who:'him',pose:'point',side:'left',target:'btn-album',waitFor:'album',
    text:['You can open your collection anytime. Press **J**, or click **Memories** here.'],
    touch:['You can open your collection anytime. Tap **Memories** here.']},
  {id:'map',completeOnOpen:true,who:'her',pose:'point',side:'left',target:'btn-map',
    text:['This is your **Map** (**M**). Pick any place and I will draw the way there.'],
    touch:['This is your **Map**. Pick any place and I will draw the way there.']},
  {id:'inventory',completeOnOpen:true,who:'him',pose:'point',side:'left',target:'btn-bag',
    text:['Things you buy or collect go in your **Inventory** (**I**). Coffee gives you a speed boost!'],
    touch:['Things you buy or collect go in your **Inventory**. Coffee gives you a speed boost!']},
  {id:'objectives',completeOnOpen:true,who:'her',pose:'point',side:'left',target:'btn-objectives',
    text:['**Objectives** (**O**) shows what to do next. Click one and I will show you the route.'],
    touch:['**Objectives** shows what to do next. Tap one and I will show you the route.']},
  {id:'settings',completeOnOpen:true,who:'him',pose:'point',side:'left',target:'btn-config',
    text:['**Esc** opens Settings: sound, graphics, your save code. Press **H** anytime to see all the keys.'],
    touch:['Settings has sound, graphics and your save code. Tap the gear to open it.']},
  // Spec 0239: a safe first look through the real HUD button, without buying a hint or starting delivery work.
  {id:'hints-button',hintLesson:true,who:'her',pose:'point',side:'left',target:'btn-hints',waitFor:'hint-button',
    text:['Need a little nudge to find a memory? We have a button just for that.',
      'Click the glowing **light bulb** beside your wallet at the top. This first look is just practice!'],
    touch:['Need a little nudge to find a memory? We have a button just for that.',
      'Tap the glowing **light bulb** beside your wallet at the top. This first look is just practice!']},
  {id:'hints-how',hintLesson:true,who:'him',pose:'playful',side:'left',target:'btn-hints',button:'Got it',
    text:[`Of course I can help... but hints cost **$${PRICES.hint}** in game money! You always confirm before paying.`,
      'Short on cash? I can point you to a delivery job. Once you buy a hint, its place is marked on your **map**.',
      'You can have **one active hint at a time**. For now, keep your money: this was just a preview. Let us find your first memory!']},
  // The last tip stays until the first memory is found; it is the one a skipped tutorial lands on.
  {id:'bed',who:'her',pose:'thumb',side:'right',last:true,button:'Got it',
    text:['I will help you find your first memory. After that, you will have to explore and follow the clues yourself. Go to your bed and look for it!']},
];
// A replay never ends with the bed (the first memory is already in the album).
export const tipsFor=replay=>replay?TIPS.filter(tip=>!tip.last):TIPS;
export const BED_MEMORY='home-bed';
export const OBJECTIVE_TEXT='Find the memory at your bed';

// Spec 0180: tips that are not in the line above. Each shows once, in its own place, and is remembered in the save (`progress.tutorial.seen`).
// The first two open with the subway map the tutorial shows at home (the map has no missions yet); `METRO_TIP` is the first trip diagram;
// `AFTER_BED_TIP` comes when the bed memory is closed.
export const MAP_TIPS=[
  {id:'map-subway',who:'her',pose:'explain',side:'top',button:'Next',
    text:['This is Toronto. The subway stations are marked here. Stations you have not visited yet look gray, and the ones you have been to keep their color.']},
  {id:'map-missions',who:'her',pose:'thumb',side:'top',button:'Got it',
    text:['No missions are open yet. They show up after your first memory. Close the map and let us get started!']},
];
export const METRO_TIP={id:'metro-travel',who:'her',pose:'explain',side:'right',button:'Got it',
  text:['All the stations are open for you to travel to. The ones you have actually visited light up in color. Visit them all!']};
export const AFTER_BED_TIP={id:'after-bed',who:'her',pose:'thumb',side:'left',button:'Got it',
  text:[`You found your first memory! From now on, every memory in Toronto is waiting to be found. Need help? Use the **light bulb** beside your wallet at the top. A hint costs **$${PRICES.hint}** in game money, and you always confirm before paying.`]};
// Spec 0181: the tip when she leaves home for the first time after the bed memory. It is not in the list above (it is not a step of the
// walkthrough at home) and it gives the main objective `objective`. The playful pose is the owner's drawing.
export const LEAVE_HOME_TIP={id:'leave-home',who:'him',pose:'playful',side:'top',button:'Got it',objective:'st-clair-station',
  text:['Hey, I’ll pop up now and then with a tip, but don’t get used to it. I won’t always be this nice! Hahaha.',
    'Here’s one for free: did you know you can ride the streetcar from here? It takes you to St Clair Station, where the subway can carry you to other areas.',
    'And while you’re out, keep your eyes open. There may be more memories on the way.']};
