import {version as appVersion} from '../package.json';
import {highParkExitRoute,exitInstruction,regionRouteSteps} from './navigation-region.js';
import {ensureMapDetail} from './map-detail.js';
import {createCoyoteSounds} from './coyote-sounds.js';
import {createCoyoteEncounter,COYOTE_NOTICES} from './coyote-encounter.js';
import {createMontclairCoyotes} from './montclair-coyotes.js';
import {createCoyoteDemo} from './coyote-demo.js';
import {sectorId} from './toronto-sectors.js';
import {createWalkTest,overlapsPolygon} from './movement.js';
import {torontoArrivals,reachedArrivals} from './toronto-objectives.js';
import {spawnPoint} from './spawn-link.js';
import {hotDogStandAnchors,hotDogStandPlaces} from './hot-dog-stand.js'; // Spec 0211
const ALL_JOB_ROUTES={...JOB_ROUTES,...PARK_JOB_ROUTES};
import {createStreetNamer} from './street-name.js';
import {createDiscoveryMarker} from './discovery-marker.js';
import {createSubwayTravel,preloadSubwayTravel,subwayTrip} from './subway-travel.js';
import {transitServices} from './route-transit.js';
import {islandWalks,ferryNavigationStops} from './route-island.js';
import {metroRegistry,findMetroExit,metroPortalAt,metroMarkup,portalAura,portalSites,tutorialStations,REGION_STATIONS} from './metro.js';
import {bindMetroMap} from './metro-map.js';
import {TTC_LINES,stationLines} from './ttc-network.js';
import {ferryRegistry,ferryTerminalAt,ferryMarkup,ferryTrip,ferryTerminalById,counterMarkup,gateMarkup,interactionLabel,GATE_CLOSED_NO_TICKET,GATE_ROUTE_CLOSED} from './ferry.js';
import {bagMarkup,FERRY_TICKET,PARCEL,slotsOf,itemActions,ITEMS,addItem as bagAddItem,isCafe} from './inventory.js';
import {createEconomy,formatClock,PRICES,PRODUCTS} from './economy.js';
import {createProgression} from './progression.js';
import {createJobs} from './delivery-jobs.js';
import {REWARD_RANGE_TEXT} from './delivery-stories.js';
import {directionToStreet,facingFromStreet,STREET_REACH} from './delivery-stand.js';
import {createMoneySound} from './money-sound.js';
import {createDeliveryOffer} from './delivery-offer.js'; // Spec 0231
import {JOB_POINTS,PARK_JOB_POINTS,ALL_JOB_POINTS,resolvePoint,pointById} from './job-points.js';
import {JOB_ROUTES} from './job-routes.js';
import {PARK_JOB_ROUTES} from './park-job-routes.js';
import {timHortonsShops} from './tim-hortons.js';
import {TIM_STOREFRONTS} from './toronto-buildings.js';
import {SHOPS,resolveShops,nearestShop,shopAction,shopMenuMarkup,SHOP_RADIUS} from './shops.js';
import {spawnAnchors} from './spawn-link.js';
import {createWorldMarkers} from './world-markers.js';
import {homeEntry} from './parkwood.js';
import {HOME_ID,HOME_NAME} from './home/home-layout.js';
import {COFFEE,HOME_MENUS,createHomeActions,homeMenuMarkup} from './home/home-actions.js';
import {collectionOf} from './memory-collections.js';
import {createCityIntro,cityIntroEnrollmentAllowed,CITY_INTRO_PREFIX} from './tutorial/city-intro.js';
import {createCityIntroUi} from './tutorial/city-intro-ui.js';
import {BED_MEMORY} from './tutorial/tips.js';
import {createTutorial,beginJourney,homeMemoryPoints,homeOfferWhileLocked,markerUnlocked,LOCK_TOAST} from './tutorial/tutorial.js';
import {createTutorialUi} from './tutorial/tutorial-ui.js';
import {createNeedMoneyTip} from './tutorial/need-money-tip.js'; // spec 0183
import {createCoffeeHelp,createCoffeeHelpUi} from './tutorial/coffee-help.js'; // spec 0218
import {createKreamMission,isKreamObjectiveId,kreamReturnPlace,pickupPlace,KREAM_OBJECTIVE_PREFIX} from './tutorial/kream-mission.js';
import {createTipCard} from './tutorial/tip-card.js';
import {SEAT,SIT_OBJECT,createRiverdaleSit,goldenHourWeight,sitTip} from './riverdale-memory.js'; // spec 0186
import {createMainObjective} from './tutorial/main-objective.js';
import {createHints,HINT_MISSION_PREFIX,LINES as HINT_LINES} from './hints/hints.js'; // spec 0188
import {createHintDialog} from './hints/hint-dialog.js';
import {demoEnabled,DEMO_MEMORIES,DEMO_ACHIEVEMENTS,grantDemoBag} from './demo-fixtures.js';
import {TICKET_STATUS,ticketStatus,canBuyTicket,canBoard,buyTicket,board as boardTicket,undoBoard,completeReturn,reconcileOnLoad} from './ferry-ticket.js';
import {createFerryTransport,FERRY_STATES} from './ferry-transport.js';
import {waitLabel} from './streetcar-ride.js';
import {createHud} from './hud.js';
import {carPose} from './streetcar-line.js';
import {createStreetcarView,angleDelta,STREETCAR_VIEW} from './streetcar-camera.js';
import {isIslandDock,destinationOfDock,FERRY_TRAVEL_SECONDS} from './ferry.js';
// Spec 0076 (V10): where the boat lies for a terminal: 'mainland', or the destination id of an island dock.
const boatSide=id=>isIslandDock(id)?destinationOfDock(id):'mainland';
import {CHOICES,LEVELS,createSettings,adminEnabled,visibleFlags} from './settings.js';
import {MUSIC_TRACKS,ROTATE,createStreetSounds} from './street-sounds.js';
import {BED_RADIUS,createCitySounds,panOf} from './city-sounds.js'; // spec 0197
import {createStreetcarSounds} from './streetcar-sounds.js';
import {createBusSounds} from './bus/bus-sounds.js'; // Spec 0204
import {createPostcardSounds} from './postcard-sounds.js';
const settings=createSettings();
// Spec 0224: admin mode is listed in Config only after its code is typed, and works only while its switch is on.
const adminOn=()=>adminEnabled(settings);
import {explorationConnections,planParkConnection} from './park-connections.js';
import {ThirdPersonRig} from './third-person-rig.js';
import * as THREE from 'three';
import './styles.css';
import './mobile-hud.css';
import './memory.css';
import './memory-album.css';
import './journey/journey.css';
import './map-hud.css';
import './hud.css';
import './panels.css';
import './tutorial/tutorial.css';
import './loading-screen.css';
import './subway-travel.css';
import './farewell/farewell.css';
import {SceneManager,freeSpot} from './scene-manager.js';
import {regionManifest,GATE_AURA} from './regions.js';
import {DROP_OFF,createTrip,farewellFlag,farewellOpen} from './farewell/farewell-trip.js';
import {createRoute} from './farewell/farewell-route.js';
import {createFarewellCar} from './farewell/farewell-car.js';
import {createFarewellScreen,farewellMenuMarkup} from './farewell/farewell-screen.js';
import {STOPS,FARE,createBusTrip,otherStop,standPoint,rightOf,busRoute,leaveS,LEAVING,busGate,setBusGate} from './bus/bus-line.js'; // Spec 0204
import {signalGate,BUS_PRIORITY} from './bus/bus-signals.js'; // Spec 0214
import {createBusVehicle} from './bus/bus-vehicle.js';
import {BILLY_BISHOP_REGION} from './exhibition-place.js';
// Spec 0133: the airport region is the same city, opened at another entry.
const isCityRegion=id=>id==='toronto'||id===BILLY_BISHOP_REGION;
import {loadRegion} from './scenes/load-region.js';
import {createGameState,readSave} from './game-state.js';
import {memoryAvailableAt,memoryHoursNotice} from './memory-time.js';
import {gameClock,parseHour} from './game-clock.js'; // Spec 0153
import {snowTheme,parseSnowFlag,wantsSnow,SNOW_RULE} from './snow-theme.js'; // Spec 0172
import {createSnowfall,exemptFromSnow} from './snow.js'; // Spec 0172
import {setBareTrees} from './tree-season.js'; // spec 0184
import {pageJourney} from './journey/journey.js';
import {memoryProgress} from './journey/player-stats.js';
import {createAutosave,LOCAL_SECONDS} from './journey/autosave.js';
import {newGameMarkup,newGameUrl,requestNewGame} from './journey/new-game.js';
import {bindJourneyPanel,journeyPanelMarkup,copyCode} from './journey/journey-panel.js';
import {RARITIES,memories,nearbyMemory,rarityOf} from './memories.js';
import {strongestAura} from './memory-aura.js';
import {createMemoryHum} from './memory-hum.js';
import {ENTRANCE_MS,memoryMarkup,showPictures} from './memory-ui.js';
import {mountAlbum} from './memory-album.js';
import {ADMIN_CODE,createCodeWatcher,createConfirm,nearestStreet,standingCandidates} from './admin-mode.js'; // spec 0224
import {cameraSettings,qualityProfiles} from './visual-settings.js';
import {resolveGameplayCamera} from './park-camera.js';
import {buildWorld} from './world.js';
import {createCharacter} from './character.js';
import {finitePoint, resolveCamera, frameTiming, frameMetrics, normalizeMoveInput, projectCameraMovement, movementDelta} from './movement.js';
import {bindGameControls,keyboardMovement,movementInput,wantsToRun} from './controls.js';
import {advanceCameraYaw,CameraRecentering} from './camera-follow.js';
import {PlayerController} from './player-controller.js';
import {bindSpeedPanel} from './speed-panel.js';

import {drawLocalMap,WOODBINE_TARGET} from './local-map.js';
import {MIN_RADIUS,wheelFactor,zoomView,drawPreview} from './map-wheel.js'; // spec 0136
import {renderPlaceKey} from './map-icons.js';
import {paintLoadingScene} from './loading-scene.js';
import {LoadingProgress,connectionHint,formatBytes,formatEta} from './loading-progress.js';
import {AssetLoadError,assets} from './asset-fetch.js';
import {preloadAssets,prefetchAssets} from './preload.js';
import {regionAssets,shouldPrefetch} from './preload-plan.js';
import {parkIsExpanded} from './park-mode.js'; // spec 0210
import {getCharacter,isCharacterId,characterAssets} from './characters/registry.js';
import {savedCharacterChoice} from './characters/selection-store.js';
import {characterLoader} from './characters/loaders.js';
import {takeHandoff} from './characters/handoff.js';
import {createRenderer} from './renderer.js';
import {mark,setProbe,setLoading} from './crash-log.js';
import {manActions} from './man-character/man-animation.js';
import {corridorPolyline,distanceToRoute} from './toronto-city.js';
const $=id=>document.getElementById(id);
const flags=new URLSearchParams(location.search);
const reviewCapture=import.meta.env.DEV&&flags.get('review')==='1';
let previewThumbsUp=reviewCapture&&flags.get('gesture')==='thumbs-up';
const movementDebug=import.meta.env.DEV&&flags.get('movement-debug')==='1';
const debugPanel=movementDebug?document.createElement('pre'):null;
if(debugPanel){
  Object.assign(debugPanel.style,{position:'fixed',right:'8px',top:'22%',zIndex:'10',padding:'8px',
    color:'#fff',background:'#182b22e8',fontSize:'11px',pointerEvents:'none'});
  document.body.append(debugPanel);
}
const mobile=matchMedia('(pointer: coarse)').matches;
const hud=createHud();
const touchHud=matchMedia('(max-width: 600px), (pointer: coarse) and (max-width: 1024px)');
touchHud.addEventListener('change',()=>{
  speedPanel.setCollapsed(true);
});
let world,stats,note;
let streetNamer=null,streetShown=undefined,streetCheckedAt=0; // spec 0094: current street name in the HUD
const camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.1,1600);
// Spec 0065: the selection screen hands over its renderer and the chosen, already built character.
const handoff=takeHandoff();
const renderer=handoff?.renderer??createRenderer(flags);
let quality=mobile?'balanced':'high';
setProbe(()=>({geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs?.length??0,triangles:renderer.info.render.triangles})); // spec 0149
mark('game:start',`quality ${quality} · max texture ${renderer.capabilities.maxTextureSize}`);
renderer.domElement.addEventListener('webglcontextlost',()=>mark('webgl:context-lost'));
function applyQuality(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,qualityProfiles[quality].pixelRatio,mobile?1.25:1.65));
  stats?.setQuality(quality);
}
applyQuality();
renderer.setSize(innerWidth,innerHeight);
$('game').appendChild(renderer.domElement);
// Real, measured loading progress. The avatar is a required download: it is
// counted here and awaited before the first scene so it never swaps in later.
const progress=new LoadingProgress();
// Spec 0065: the character chosen on the selection screen, or ?character=<id> on a direct entry.
// Spec 0072: otherwise the saved choice.
const requested=handoff?.id??flags.get('character');
const chosen=savedCharacterChoice(pageJourney().storage);
const character=getCharacter(isCharacterId(requested)?requested:chosen);
const characterFiles=characterLoader(character.id);
const countBytes=phase=>(bytes,cached)=>progress.advance(phase,bytes,{network:!cached&&bytes>0});
if(!handoff)for(const path of characterAssets(character))progress.addTotal('download',assets.expectedBytes(path));
// Review-only shortcut (?idle-first=1&idle-repeat=3) to shorten the idle action waits in dev.
const greetingTiming={};
if(import.meta.env.DEV){
  const first=Number(flags.get('idle-first')),repeat=Number(flags.get('idle-repeat'));
  if(first>=0&&flags.has('idle-first'))greetingTiming.firstDelay=first;
  if(repeat>=0&&flags.has('idle-repeat'))greetingTiming.repeatDelay=repeat;
}
const avatar=handoff?.avatar??createCharacter(new THREE.Group(),{greeting:greetingTiming,prepare:characterFiles.prepare,load:()=>characterFiles.load({onBytes:countBytes('download'),onDecode:()=>progress.begin('download',{detail:'Preparing the character'})})});
const player=new PlayerController();
// Spec 0126: the journey of this browser (name, code) and its storage; from here on the live state is what it saves.
const journey=pageJourney();
const newCityJourney=journey.fresh||cityIntroEnrollmentAllowed(readSave(journey.storage).saved);
const gameState=createGameState(journey.storage);
const cityIntro=createCityIntro({progress:()=>gameState.state.progress,save:()=>gameState.save(),isUnlocked:id=>gameState.state.unlockedMemories.includes(id)});
const memoryAllowed=memory=>cityIntro.allowed(memory);
let modalMemoryId=null,activeShopId=null;
// Spec 0238: resume the journey clock; only active admin may override it through hour/hold test links.
gameClock.restore(gameState.state.progress.clock);
if(adminOn()&&flags.has('hour')){const hour=parseHour(flags.get('hour'));if(hour!==null)gameClock.setHour(hour,{hold:flags.has('hold')});}
// Specs 0172/0238: manual Snow preference and links require active admin. Automatic story rules remain independent.
const snowLink=parseSnowFlag(flags.get('snow')),snowfall=createSnowfall({count:/iPhone|iPad|Android/i.test(navigator.userAgent)?1800:3600});
const snowWanted=()=>cityIntro.active()||wantsSnow({setting:adminOn()&&settings.get('snow'),link:adminOn()?snowLink:null,rule:SNOW_RULE,state:gameState.state});
snowTheme.set(snowWanted(),{instant:true});
function applyCityIntroHour(){
  const hour=cityIntro.pendingHour();if(hour===null)return;
  gameClock.setHour(hour,{hold:false});gameState.state.progress.clock=gameClock.save();
  if(cityIntro.completed()){snowTheme.set(false);if(adminOn())settings.set('snow',false);}
  cityIntro.acknowledgeHour();
}
applyCityIntroHour();
journey.attach({read:gameState.snapshot,replace(save){gameState.replace(save);showJourneyChanges();}});
const isUnlocked=id=>gameState.state.unlockedMemories.includes(id);
// Specs 0106 (V16 to V18): the wallet and transactions, the memory/achievement engine and the delivery jobs share this one save.
const economy=createEconomy(gameState);
const demoFixtures=demoEnabled(location.search);
const albumMemories=demoFixtures?[...memories,...DEMO_MEMORIES]:memories;
const albumAchievements=demoFixtures?DEMO_ACHIEVEMENTS:[];
const progression=createProgression(gameState,{memories:albumMemories,achievements:albumAchievements,canUnlock:memoryAllowed});
let backpackSynced=false,backpackTried=null,backpackWaits=0,jobs=null,worldMarkers=null,placedShops=[],jobPositions={},worldMarkerList=[],nearWorld=null,lastWorldAction=0,previousNavigation=null;
const money=n=>'$'+n;
const inputs={keys:new Set(),joystickX:0,joystickY:0,runMode:false};
const runModeButtons=[$('btn-run-mode'),$('mobile-run')];
const current={yaw:Math.PI*.55,pitch:cameraSettings.pitch,distance:cameraSettings.distance,lookUp:0};
const view={...current};
const requestedReviewMode=reviewCapture?flags.get('camera-follow'):null;
const followModeDefault=['stable','assisted-auto'].includes(requestedReviewMode)?requestedReviewMode:cameraSettings.cameraFollowMode;
const recentering=new CameraRecentering(followModeDefault);
const coupledRig=new ThirdPersonRig();
const usesCoupledRig=()=>recentering.mode==='third-person-coupled';
let subwayView=null,farewellRide=null,modalOpen=false,mapOpen=false,nearMemory=null,nearPortal=null,nearMetro=null,nearFerry=null,ferryTerminals=[],metroStations=[],metroBusy=false,ferryBusy=false,ferryTransport=null,ferryHome=null,frameCounter=0,accum=0;
let clock=0;
const transition=$('scene-transition');
const retry=$('transition-retry');
let firstLandmarkVisibleMs=null,firstLandmarkDetailedMs=null,lastRenderMs=null;
let transitionStarted=0,firstImageMs=null,movementReadyMs=null,firstRender=0;
const bar=$('transition-bar'),fill=$('transition-fill'),content=document.querySelector('.transition-content');
let paintQueued=false;
function paintProgress(snapshot=progress.snapshot()){
  if('failed' in content.dataset)return; // An error message is showing; keep it.
  const percent=snapshot.percent;
  fill.style.transform='scaleX('+snapshot.fraction.toFixed(4)+')';
  paintLoadingScene(snapshot.fraction);
  bar.setAttribute('aria-valuenow',String(percent));
  bar.setAttribute('aria-valuetext',percent+'% · '+snapshot.label);
  $('transition-percent').textContent=percent+'%';
  $('transition-stage').textContent=snapshot.label+(snapshot.detail?' · '+snapshot.detail:'');
  $('transition-bytes').textContent=snapshot.bytesTotal>0&&snapshot.phaseId==='download'
    ?formatBytes(snapshot.bytesDone)+' of '+formatBytes(snapshot.bytesTotal)+(snapshot.etaSeconds!==null?' · '+formatEta(snapshot.etaSeconds):''):'';
  $('transition-hint').textContent=snapshot.slow&&snapshot.phaseId==='download'
    ?'Slow connection. The first visit downloads more; next time the files will already be saved on this device.':'';
}
progress.subscribe(()=>{
  if(paintQueued)return;
  paintQueued=true;
  requestAnimationFrame(()=>{paintQueued=false;paintProgress();});
});
paintProgress();
// Blocks on the player's choice after a failure. Downloaded files stay cached,
// so "Try again" resumes instead of starting from zero.
function askPlayer(title,message,actions){
  transition.classList.remove('hidden');transition.style.opacity='1';
  content.dataset.failed='';
  $('transition-label').textContent=title;
  $('transition-stage').textContent=message;
  $('transition-bytes').textContent='';$('transition-hint').textContent='';
  const buttons=[retry,$('transition-alt')];
  return new Promise(resolve=>{
    buttons.forEach((button,index)=>{
      const action=actions[index];
      button.hidden=!action;
      if(!action)return;
      button.textContent=action.label;
      button.onclick=()=>{
        for(const item of buttons){item.hidden=true;item.onclick=null;}
        delete content.dataset.failed;
        resolve(action.id);
      };
    });
    buttons.find(button=>!button.hidden)?.focus();
  });
}
const failureText=error=>error instanceof AssetLoadError?error.message:(error?.message??'Unknown error.');
async function ensureAvatar(){
  if(avatarSettled)return;
  for(;;){
    if(await avatar.ready){avatarSettled=true;return;}
    const choice=await askPlayer('Could not download the character.',failureText(avatar.loadError)+' Check your connection.',
      [{id:'retry',label:'Try again'},{id:'simple',label:'Continue with the simple character'}]);
    if(choice==='simple'){avatarSettled=true;return;}
    progress.reset();
    for(const path of characterAssets(character))progress.addTotal('download',assets.expectedBytes(path));
    $('transition-label').textContent='Loading Toronto…';
    avatar.retryApproved();
  }
}
let avatarSettled=Boolean(handoff);
let coyoteDemo=null;
const montclairCoyotes=createMontclairCoyotes();
// ---- Spec 0126: back to the place where she stopped. Links and tools that name a place neither read nor change it ----
const keepsPlace=!['spawn','city','at','review','movement-scenario','coyote','map'].some(flag=>flags.has(flag));
function currentPlace(){
  if(!keepsPlace||!manager.active||manager.loading||metroBusy||ferryBusy||farewellRide||ridingStreetcar())return undefined;
  const {position,rotation}=avatar.root,here={region:manager.active.id,x:Math.round(position.x*10)/10,z:Math.round(position.z*10)/10,yaw:Math.round(rotation.y*100)/100};
  if(world.home)return {...here,region:HOME_ID};
  // On the islands the last mainland place stays: a new visit starts on the mainland and ends the ticket (spec 0075).
  if(world.mode!=='osm'||ticketStatus(gameState)===TICKET_STATUS.outbound)return undefined;
  return here;
}
// Opens the game at the saved place; false when there is none, when it is home (startGame opens it) or when it did not open.
async function resumePlace(){
  const saved=keepsPlace?gameState.state.progress.location:null;
  if(!saved||!Object.hasOwn(regionManifest,saved.region)||![saved.x,saved.z,saved.yaw].every(Number.isFinite))return false;
  try{
    await manager.load(saved.region,Object.keys(regionManifest[saved.region].entries)[0],{keepProgress:true,
      resume:place=>place.mode==='osm'?{position:[saved.x,saved.z],yaw:saved.yaw}:null});
  }catch(error){
    if(saved.region==='toronto'||saved.region===BILLY_BISHOP_REGION)throw error; // the usual start would fail the same way
    console.error('The saved place did not open:',error);return false;
  }
  boundaryToastAt=performance.now();
  showToast(journey.name?`Welcome back, ${journey.name}.`:'Welcome back.',4000);
  afterFirstScene();
  return true;
}
const startsAtHome=!['spawn','city','at','review','movement-scenario','coyote'].some(flag=>flags.has(flag));
async function startGame(){
  retry.hidden=true;
  delete content.dataset.failed;
  try{
    await ensureAvatar();
    const returning=Boolean(journey.name&&gameState.state.progress.location); // false on the first visit
    if(await resumePlace())return;
    // Spec 0131: `?spawn=woodbine-beach` opens the game on the boardwalk of Woodbine Beach (owner test link).
    if(/^woodbine(-beach)?$/.test(flags.get('spawn')??'')&&!flags.has('city')&&!flags.has('at')){
      await manager.load('woodbine-beach','boardwalk',{keepProgress:true});
      boundaryToastAt=performance.now();
      showToast('Test link: you start on the sand at Woodbine Beach.');
      afterFirstScene();
      return;
    }
    // Spec 0211: `?spawn=hot-dog-stand` (or `hot-dog-stand-2` to `-6`) opens High Park with the character in front of that cart (owner test link).
    if(/^hot-dog-stand(-[2-6])?(:counter)?$/.test(flags.get('spawn')??'')&&!flags.has('city')&&!flags.has('at')){
      const spot=hotDogStandAnchors().find(a=>a.id===flags.get('spawn').replace(':counter','')+':counter');
      await manager.load('high-park','toronto-gate',{keepProgress:true});
      const [x,z]=spot.position;
      avatar.root.position.set(x,stats.terrain?.at(x,z)??0,z);
      avatar.root.rotation.y=current.yaw=spot.yaw;avatar.resetMotion();
      Object.assign(view,current);recentering.reset();coupledRig.reset(spot.yaw);cameraClearance=null;
      stats.streaming?.primeArrival?.([x,z]);boundaryToastAt=performance.now();
      showToast('Test link: you start in front of the hot dog stand in High Park.');
      afterFirstScene();
      return;
    }
    // Spec 0213: `?spawn=memory-woodbine` (and `-far`) opens the game on the boardwalk beside memory 23, in Woodbine Beach.
    if(/^memory-woodbine(-far)?$/.test(flags.get('spawn')??'')&&!flags.has('city')&&!flags.has('at')){
      await manager.load('woodbine-beach',flags.get('spawn').slice('memory-woodbine'.length)?'memory-far':'memory',{keepProgress:true});
      boundaryToastAt=performance.now();
      showToast('Test link: you start on the Woodbine Beach boardwalk, near the memory.');
      afterFirstScene();
      return;
    }
    // Spec 0123: the game starts at home. Links and tools that name a place, and the demo map without the building, start outside.
    const homeOf=place=>startsAtHome?homeEntry(place.city?.landmarks?.landmarks):null;
    await manager.load('toronto','start',{keepProgress:true,behind:place=>Boolean(homeOf(place))});
    // Spec 0148: behind the apartment the city is only data (`manager.deferred`); its scene is built on the first walk outside.
    const home=homeOf(manager.deferred?.world??world);
    if(home){
      const {position:[x,z],yaw}=home.exteriorArrival; // where she is if the apartment cannot open
      avatar.root.position.set(x,(manager.deferred?.world??world).terrain?.at(x,z)??0,z);avatar.root.rotation.y=current.yaw=yaw;
      Object.assign(view,current);boundaryToastAt=performance.now();
      void assets.prune();
      const saved=gameState.state.progress.location,inside=keepsPlace&&saved?.region===HOME_ID&&[saved.x,saved.z,saved.yaw].every(Number.isFinite);
      await enterHome(undefined,{keepProgress:true,resume:inside?{position:[saved.x,saved.z],yaw:saved.yaw}:null});
      if(farewellFlagValue==='ride'&&world.home){void startFarewell();return;} // Spec 0129: test link
      if(world.home)startTutorialIfNew();
      if(world.home&&tutorial.started()&&!tutorial.replay&&tutorial.tip)hideToast();
      else if(world.home&&returning)showToast(`Welcome back, ${journey.name}.`,4000);
      else if(world.home)showToast('Home, sweet home. The golden glows are things to do and memories to find. Toronto is behind the door.',6500);
      return;
    }
    showToast(world.city?'Bloor St W, at the High Park gate · the station is across the street; the gate leads into the park.':'Demo Toronto · walk up to the portal to enter High Park.');
    afterFirstScene();
    // Dev-only deep link: ?city=x,z,yaw puts the character at that point of the Toronto scene (spec 0017).
    if(import.meta.env.DEV&&flags.has('city')&&!flags.has('at')){
      const [x,z,yaw=0]=flags.get('city').split(',').map(Number);
      if([x,z,yaw].every(Number.isFinite)){
        avatar.root.position.set(x,stats.terrain?.at(x,z)??0,z);
        avatar.root.rotation.y=current.yaw=yaw;avatar.resetMotion();
        Object.assign(view,current);recentering.reset();coupledRig.reset(yaw);cameraClearance=null;
        // Her sectors are still being built: without this the edge notice shows on arrival.
        stats.streaming?.primeArrival?.([x,z]);boundaryToastAt=performance.now();
      }
    }
    // Spec 0080: ?spawn=<anchor id> starts at a landmark's safe standing point, in every build (owner test links).
    const spawn=flags.has('spawn')&&!flags.has('city')&&!flags.has('at')?spawnPoint(world.city?.landmarks,flags.get('spawn')):null;
    if(spawn){
      const [x,z]=spawn.position,yaw=spawn.yaw;
      avatar.root.position.set(x,stats.terrain?.at(x,z)??0,z);
      avatar.root.rotation.y=current.yaw=yaw;avatar.resetMotion();
      Object.assign(view,current);recentering.reset();coupledRig.reset(yaw);cameraClearance=null;
      stats.streaming?.primeArrival?.([x,z]);boundaryToastAt=performance.now();
      // Spec 0198: a test link never leaves her inside street furniture (a bus shelter, a pole) or a shopfront. The sectors around the spot
      // build a moment later, so for the first seconds, while she has not walked away, she steps to the nearest free spot if the one she stands on is blocked.
      if(!spawn.interior&&stats.canWalk){
        const mine=stats,origin=[x,z],radius=character.collisionRadius;let tries=0;
        const settle=setInterval(()=>{
          const at=avatar.root.position;
          if(stats!==mine||++tries>40||Math.hypot(at.x-origin[0],at.z-origin[1])>6){clearInterval(settle);return;}
          if(mine.canWalk(at.x,at.z,radius))return;
          const free=freeSpot([at.x,at.z],(a,b)=>mine.canWalk(a,b,radius));
          if(free){avatar.root.position.set(free[0],mine.standAt?.(free[0],free[1])??mine.terrain?.at(free[0],free[1])??at.y,free[1]);avatar.resetMotion();}
        },500);
      }
      if(spawn.interior)await enterHome(spawn.interiorSpot);
      if(farewellFlagValue==='ride'&&world.home)void startFarewell(); // Spec 0129: test link
      showToast(`Test link: you start at ${spawn.label}.`);
    }
    // Dev-only deep link: ?at=x,z,yaw opens High Park with the character standing there.
    if(import.meta.env.DEV&&flags.has('at')){
      const [x,z,yaw=0]=flags.get('at').split(',').map(Number);
      if([x,z,yaw].every(Number.isFinite)){
        await manager.load('high-park','toronto-gate',{keepProgress:true});
        avatar.root.position.set(x,stats.terrain?.at(x,z)??0,z);
        avatar.root.rotation.y=current.yaw=yaw;avatar.resetMotion();
        Object.assign(view,current);recentering.reset();coupledRig.reset(yaw);cameraClearance=null;
        stats.streaming?.primeArrival?.([x,z]);
      }
    }
    if(flags.get('coyote')==='1'&&!coyoteDemo){
      coyoteDemo=await createCoyoteDemo(manager.active.scene,avatar.root.position.clone(),
        (x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0);
    }
  }
  catch(error){
    console.error('Initial region failed:',error);
    transition.classList.remove('hidden');transition.style.opacity='1';
    content.dataset.failed='';
    $('transition-label').textContent='Could not open Toronto.';
    $('transition-stage').textContent=failureText(error);
    $('transition-bytes').textContent='';$('transition-hint').textContent='';
    retry.hidden=false;retry.onclick=startGame;retry.focus();
  }
}
// Park files are small next to the avatar; fetch them in the background while
// the player is still in Toronto, unless the connection asks us not to.
function afterFirstScene(){
  const hint=connectionHint();
  void assets.prune();
  if(!shouldPrefetch({saveData:hint.saveData,verySlow:hint.verySlow,demo:flags.get('map')==='demo'}))return;
  void prefetchAssets(parkFiles(),{assets,idle:callback=>('requestIdleCallback' in window?requestIdleCallback(callback,{timeout:4000}):setTimeout(callback,400))});
}
const parkFiles=()=>regionAssets('high-park',{expanded:parkIsExpanded(),quality});
// Lets the loading screen repaint before a blocking step; never waits on a hidden tab.
const nextPaint=()=>new Promise(resolve=>{
  const timer=setTimeout(resolve,120);
  requestAnimationFrame(()=>setTimeout(()=>{clearTimeout(timer);resolve();},0));
});
// Waits for the real downloads of a region. A failure asks the player; a retry
// reuses whatever already reached the cache.
async function downloadRegion(definition){
  if(flags.get('map')==='demo'||definition.id!=='high-park')return;
  const paths=regionAssets(definition.id,{expanded:parkIsExpanded(),quality});
  for(;;){
    try{await preloadAssets(paths,{assets,progress,concurrency:mobile?2:3});return;}
    catch(error){
      console.warn('Region download failed:',error);
      const choice=await askPlayer('Could not download '+definition.name+'.',failureText(error),
        [{id:'retry',label:'Try again'},{id:'cancel',label:'Back'}]);
      if(choice==='cancel')throw error;
      $('transition-label').textContent='Loading '+definition.name+'…';
      progress.reset();
    }
  }
}
// Renders the destination from the arrival point in four directions while the
// loading screen is still opaque: programs compile, the shadow map is
// allocated and geometry/textures reach the GPU before the player sees them.
async function warmUp(destination,phases){
  const warm=camera.clone();
  const [x,z]=[avatar.root.position.x,avatar.root.position.z];
  const y=(destination.stats.terrain?.at(x,z)??0)+2.4;
  const place=index=>{
    warm.position.set(x,y,z);
    warm.rotation.set(-.12,destination.yaw+index*Math.PI/2,0,'YXZ');
    warm.updateMatrixWorld(true);
  };
  const programsBefore=renderer.info.programs?.length??0;
  mark('warmup:compile');
  phases?.begin('compile',{total:1,detail:'Shader programs'});
  try{
    destination.stats.updateCharacterShadow?.(avatar.root.position);
    place(0);
    if(renderer.compileAsync)await renderer.compileAsync(destination.scene,warm);
  }catch(error){console.warn('Shader precompile skipped:',error);}
  phases?.complete('compile');
  phases?.begin('frame',{total:4,detail:'Sending the scene to the GPU'});
  for(let index=0;index<4;index++){
    mark('warmup:frame',String(index));
    try{place(index);renderer.render(destination.scene,warm);}
    catch(error){console.warn('Warm-up render skipped:',error);break;}
    phases?.advance('frame',1);
    await nextPaint();
  }
  phases?.complete('frame');
  warmUpStats={programsBefore,programsAfter:renderer.info.programs?.length??0};
}
let warmUpStats=null;
const manager=new SceneManager({manifest:regionManifest,loadRegion,buildScene:buildWorld,avatar,progress,
  prepareDownloads:downloadRegion,warmup:warmUp,yieldToPaint:nextPaint,
  async preparePresentation(destination,phases){
    destination.stats.setQuality(quality);
    const streaming=destination.stats.streaming;
    if(!streaming?.primeArrival)return;
    // Build everything the streaming queue wants around the arrival point, so
    // nothing pops in after the screen goes away. Progress counts sectors.
    await streaming.primeSurroundings(destination.spawn,{report:({done,total,sector})=>{
      if(!done&&total)phases?.begin('arrival',{total,detail:'0 of '+total+' sections'});
      else if(sector)phases?.advance('arrival',1,{detail:done+' of '+total+' sections'});
    }});
    destination.visualReadiness=await streaming.primeArrival(destination.spawn);
  },
  onBusy(busy){
    controls.reset();
    setLoading(busy,manager.active?.id??'');
    if(busy){montclairCoyotes.detach();coyoteSounds?.stop();}
    if(busy&&ridingStreetcar()){streetcarService().ride.cancel();endStreetcarRide();} // spec 0099
    if(busy){transitionStarted=performance.now();firstImageMs=movementReadyMs=firstLandmarkVisibleMs=firstLandmarkDetailedMs=null;gameState.save();hideToast();closeModal();toggleMap(false);nearPortal=null;nearMemory=null;nearWorld=null;$('action-wrap').classList.add('hidden');}
    if(!busy&&manager.active)movementReadyMs=performance.now()-transitionStarted;
    $('app').setAttribute('aria-busy',String(busy));
  },
  onProgress(){}, // Measured phases come from `progress`; this hook only remains for callers that want raw stages.
  async fade(opaque,name){
    const alreadyOpaque=opaque&&!transition.classList.contains('hidden')&&transition.style.opacity==='1';
    transition.classList.remove('hidden');
    transition.dataset.place=name; // High Park swaps the maple leaves for cherry petals
    $('transition-label').textContent=`Loading ${name}…`;
    if(alreadyOpaque)return; // First load: the page already starts on the loading screen.
    const animation=transition.animate([{opacity:opaque?0:1},{opacity:opaque?1:0}],
      {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:220,fill:'forwards'});
    try{await animation.finished;}finally{transition.style.opacity=opaque?'1':'0';animation.cancel();}
    if(!opaque)transition.classList.add('hidden');
  },
  onActivate(active){
    world=active.world;stats=active.stats;stats.setQuality(quality);exemptFromSnow(avatar.root); // spec 0172
    const placeName=active.name??regionManifest[active.id].name;
    applyVolume();useHomeCamera(Boolean(world.home));player.setIndoors(world.home);economy.holdEffects(world.home);
    streetNamer=world.city?.overview?.roads?.length?createStreetNamer(world.city.overview.roads):null;streetShown=undefined;showStreetName(null);
    // Spec 0019: the corridor's skyline (University Ave, the CN Tower) stays in view.
    // Spec 0043: with a 4.2 km far plane a 10 cm near plane left ~5 cm of depth precision at 300 m
    // and facade details flickered; the camera stays 3.5 m from her, so 0.3 m is safe (3× finer).
    camera.near=world.city?.corridor?.3:.1;camera.far=world.city?.corridor?4200:1600;camera.updateProjectionMatrix();
    firstRender=performance.now();
    renderer.shadowMap.enabled=quality!=='low';
    renderer.shadowMap.type=THREE.PCFShadowMap;
    avatar.root.position.y=stats.standAt?.(avatar.root.position.x,avatar.root.position.z)??stats.terrain?.at(avatar.root.position.x,avatar.root.position.z)??0;
    avatar.resetMotion();
    current.yaw=active.yaw;Object.assign(view,current);recentering.reset();coupledRig.reset(active.yaw);cameraClearance=null;
    note=world.mode==='osm'?'Geometry from OpenStreetMap (© OSM contributors)'+(world.city?.context?' · street trees: Toronto Open Data (Open Government Licence – Toronto) · tree models: "Handpainted Tree Pack", rudolfs (CC BY 4.0)':''):(world.fallbackReason?'Illustrative scene · '+world.fallbackReason:'Illustrative demo scene · does not represent the real geography');
    const source=$('data-status');
    source.dataset.origin=world.mode==='osm'?'osm':'demo';
    source.textContent=world.home?'INTERIOR':world.mode==='osm'?'OSM REAL':'DEMO';
    if(world.home)note='The apartment at 6 Parkwood Ave · original 3D models; sizes are estimated';
    $('osm-attribution').classList.toggle('hidden',world.mode!=='osm');
    if(stats.terrain){if(!world.city)source.textContent='OSM · PREVIEW';note+=' · HRDEM elevation (Natural Resources Canada)';}
    if(world.city?.sidewalks?.inventory)note+=' · sidewalks: Toronto Sidewalk Inventory (Open Government Licence – Toronto)';
    if(world.city?.corridor)note+=' · heights: Toronto 3D Massing; restaurants near Yonge & Sheppard: DineSafe (Open Government Licence – Toronto)';
    source.title=note;$('map-note').textContent=`${placeName} · ${note}`;
    $('place-name').textContent=placeName;
    $('map-title').textContent=placeName;
    $('game').setAttribute('aria-label',`3D scene of ${placeName}`);
    if(world.home)gameState.markArrival('parkwood-6'); // she lives here: not a place to discover
    $('app').dataset.region=active.id;document.title=`Toronto Live · ${placeName}`;
    $('position-text').textContent=world.home?'At home':`${Math.round(avatar.root.position.x)}m E · ${Math.round(-avatar.root.position.z)}m N`;
    showStationObjective(world.city&&isCityRegion(active.id)?world.city:null,active.scene);
    if(mapOpen)drawExpandedMap();
  },
});
for(const resource of snowfall.resources)manager.sharedResources.add(resource); // spec 0172: the flakes outlive each region's scene
updateMemoryProgress();
function updateMemoryProgress(){
  // The button says how much of what can be found is found; the album counts its blocks, empty ones included.
  const {found,total,percent}=memoryProgress(gameState.state,memories);
  $('album-count').textContent=percent+'%';$('album-bar').style.width=percent+'%';
  $('btn-album').setAttribute('aria-label',`Open memories, ${found} of ${total} memories found`);
}
// Walk to High Park Station (docs/specs/0015), then Keele and Dundas West (spec 0018). Separate
// from the memory mission: arrivals are stored in `progress.arrivals`, never in the album.
const STATION_ID='high-park-station';
let stationObjective=null,arrivalList=[],boundaryToastAt=-Infinity;
let discoveryMarkers=[]; // spec 0043: landmark arrivals (the CN Tower)
let cnTowerAt=null; // the tower's centre (local x, z), for the camera's look-up
const hasArrived=id=>gameState.hasArrived(id);
function showStationObjective(city,scene=null){
  arrivalList=city?torontoArrivals(city):manager.active?.id==='high-park'?hotDogStandPlaces():[]; // Spec 0211: in High Park the map lists the hot dog carts
  {const t=city?.landmarks?.landmarks?.find(l=>l.id==='cn-tower'),r=t?.points.slice(0,-1);cnTowerAt=r?r.reduce((m,p)=>[m[0]+p[0]/r.length,m[1]+p[1]/r.length],[0,0]):null;}
  for(const m of discoveryMarkers)m.marker.dispose();
  discoveryMarkers=!scene?[]:arrivalList.filter(a=>a.landmark).map(a=>{const [x,z]=a.destination,marker=createDiscoveryMarker([x,z],stats.terrain?.at(x,z)??0);
    marker.setVisited(hasArrived(a.id));scene.add(marker.root);return {id:a.id,marker};});
  metroStations=metroRegistry(city);
  ferryTerminals=stats.streaming?.ferry?.terminals??ferryRegistry(city); // specs 0073/0074: terminals, anchors and routes (same water as the scene)
  reconcileOnLoad(gameState);setupFerry();syncGateBarriers(true);renderBagCount();setupWorldInteractions(city,scene);
  stationObjective=arrivalList.length?city:null;
  $('station-label').classList.add('hidden');
  renderObjective();
}
// Spec 0181: the main objective (`src/tutorial/main-objective.js`): the chip and Objectives show it, a click draws or hides its route.
const mainObjective=createMainObjective({progress:()=>gameState.state.progress,save:()=>gameState.save()});
function objectiveRouteTarget(){
  const target=mainObjective.target();
  if(target?.cityIntro&&cityIntro.step())target.name=cityIntro.step().name;
  return highParkExitRoute(target,{regionId:manager.active?.id,destinationRegion:target?.regionId,portals:manager.active?.portals});
}
function toggleObjectiveRoute(on=null){
  const target=objectiveRouteTarget();if(!target||world?.home)return false;
  if(target.cityIntro&&on!==false)cityIntro.accept();
  const shown=navigation?.target.id===target.id;
  if(shown&&on!==true)navigation=null;else if(!shown){stopNavigationWorker();navigation={target,points:null,steps:['Calculating route…']};navigationWorld=world;}
  navigationAt=null;minimapFrame=null;
  if(!navigation)stopNavigationWorker();
  renderNavigationSteps();renderObjective();updateNavigation([avatar.root.position.x,avatar.root.position.z]);
  if(mapOpen)drawExpandedMap();
  return Boolean(navigation);
}
const chipRoute=()=>navigation?.target.hint?toggleHintRoute(false):toggleObjectiveRoute();
$('objective').addEventListener('click',chipRoute);
$('objective').addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();chipRoute();}});
function renderObjective(){
  const main=mainObjective.current(),hintRoute=navigation?.target.hint?navigation.target:null;
  // The chip only shows a real objective: a paid hint's route (spec 0194) or the main objective a tip gave (spec 0181).
  // There is no automatic "walk to the next station" objective any more. Clicking the chip draws or hides the route.
  $('objective').classList.toggle('hidden',!stationObjective||!(main||hintRoute));
  $('objective').classList.toggle('routable',Boolean(main||hintRoute));$('objective').tabIndex=main||hintRoute?0:-1;
  $('objective').classList.remove('done');$('objective-icon').textContent='◎';
  if(hintRoute){$('objective-text').textContent=hintRoute.text;$('objective').title='Click to hide the route';return;}
  if(main){$('objective-text').textContent=main.text;$('objective').title=navigation?.target.id===mainObjective.target()?.id?'Click to hide the route':'Click to show the route on the map';return;}
  $('objective-text').textContent='';$('objective-distance').textContent='';$('objective').title='';
}
const stationLabelPoint=new THREE.Vector3();
// Spec 0077: the label names the station's own line(s) (it said Line 2 for every station).
const ttcLineText=id=>{const lines=stationLines(id);return lines.length?'TTC · '+lines.map(l=>TTC_LINES[l].name).join(' · '):'';};
function updateStationObjective(position){
  // Spec 0194: arriving at the place of a hint's route says so and takes the route away (the hint itself stays until the memory is found).
  const hr=navigation?.target.hint?navigation.target:null;
  if(hr&&!manager.loading){
    const d=Math.hypot(hr.destination[0]-position[0],hr.destination[1]-position[1]);
    if(!hr.regionExit&&d<=Math.max(10,hr.arrivalRadius)){stopNavigationWorker();navigation=null;navigationAt=null;minimapFrame=null;renderNavigationSteps();renderObjective();showToast(hr.reached,6500);}
    else if(!mainObjective.current())$('objective-distance').textContent='· '+Math.round(d)+' m';
  }
  // After a reload the hint (saved) puts its route back once, when the city is ready and nothing else is routed.
  // Spec 0210: also once on each new world (arriving in High Park puts the hint's route back, from the gate to the memory).
  if(hintRouteRestored!==world&&!manager.loading&&!world?.home&&(hintAnchors.length||manager.active?.id==='high-park')&&hints.phase()==='active'){hintRouteRestored=world;if(!navigation)toggleHintRoute(true);}
  if(!stationObjective)return;
  const main=mainObjective.current();
  if(main&&!manager.loading){
    if(main.completeOn!=='memory'&&mainObjective.reached(position)&&mainObjective.complete()){showToast(main.reached,6500);renderObjective();}
    else $('objective-distance').textContent='· '+Math.round(Math.hypot(main.destination[0]-position[0],main.destination[1]-position[1]))+' m';
  }
  for(const arrival of manager.loading?[]:reachedArrivals(arrivalList,position,hasArrived)){
    gameState.markArrival(arrival.id);renderObjective();
    const unlocked=progression.handle({type:'arrival',id:arrival.id});if(unlocked.memories.length)updateMemoryProgress();
    showToast(arrival.reached+unlockText(unlocked),arrival.discovery?4200:6500);
    discoveryMarkers.find(m=>m.id===arrival.id)?.marker.setVisited(true);
  }
  for(const m of discoveryMarkers)m.marker.update(performance.now()/1000);
  // Floating name over the nearest entrance while it is near and in front of the camera.
  let nearest=null,best=60;
  for(const arrival of arrivalList){const [ex,ez]=arrival.entrance,d=Math.hypot(ex-position[0],ez-position[1]);if(d<best){best=d;nearest=arrival;}}
  const label=$('station-label');
  if(nearest&&label.dataset.station!==nearest.id){label.dataset.station=nearest.id;label.querySelector('strong').textContent=nearest.full;
    // Spec 0043: a landmark's label names its address, not a TTC line.
    const small=label.querySelector('small');small.dataset.ttc??=small.textContent;small.textContent=nearest.landmark||nearest.place?nearest.address??'':ttcLineText(nearest.id)||small.dataset.ttc;}
  const [ex,ez]=nearest?.entrance??[0,0];
  stationLabelPoint.set(ex,(stats.terrain?.at(ex,ez)??0)+5.9,ez).project(camera);
  const visible=Boolean(nearest)&&stationLabelPoint.z<1&&Math.abs(stationLabelPoint.x)<1.05&&Math.abs(stationLabelPoint.y)<1.05;
  label.classList.toggle('hidden',!visible);
  if(visible)label.style.left=((stationLabelPoint.x+1)/2*innerWidth)+'px',label.style.top=((1-stationLabelPoint.y)/2*innerHeight)+'px';
  // Limit of the playable city: same world edge rule as the park, explained once in a while.
  // The south edge is the park itself, reached through the gate's portal.
  const [w,n,e,south]=world.bbox,[x,z]=position;
  // Spec 0019: with the corridor the edge is wherever the walk stops at the region boundary
  // (an unbuilt or non-playable sector), not the 0018 box; south of that box is still the park.
  const probes=[[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]];
  const edge=()=>world.city?.corridor?probes.some(([dx,dz])=>{const px=x+dx,pz=z+dz;
    if(pz>south&&px>w&&px<e)return false;if(world.city.waterSurfaces?.blocked(px,pz))return false;return stats.canWalk.inspect(px,pz).reason==='region-boundary';}):x<w+1.6||x>e-1.6||z<n+1.6;
  if(performance.now()-boundaryToastAt>9000&&edge()){
    boundaryToastAt=performance.now();
    // Spec 0101: a square of the map that is still being built is not the end of the city.
    const loading=probes.some(([dx,dz])=>stats.streaming?.sectorLoading?.(x+dx,z+dz));
    if(loading)boundaryToastAt-=6000;
    showToast(loading?'This block is still loading. It opens in a moment.':'This part of Toronto is not in the game yet. The map (M) shows the available area.',loading?2600:4200);
  }
}
let modalTrigger=null;
function updateOverlay(){
  const active=mapOpen?'map-panel':modalOpen?'modal-layer':null;
  for(const child of $('app').children)child.inert=Boolean(active&&child.id!==active&&child.id!=='map-backdrop'&&!child.classList.contains('tip-card')&&!child.classList.contains('admin-confirm')); // spec 0180: the tip over the subway map stays clickable
}
function showModal(html,{memoryId=null}={}){
  if(manager.loading||mapOpen)return;
  if(modalMemoryId&&modalMemoryId!==memoryId)leftCityIntroMemory(modalMemoryId);
  modalMemoryId=memoryId;activeShopId=null;
  if(!modalOpen)modalTrigger=document.activeElement;
  modalOpen=true;$('modal-content').innerHTML=html;$('modal-layer').classList.remove('hidden');
  controls.reset();updateOverlay();$('modal-close').focus({preventScroll:true});
}
function closeModal(){
  if(!modalOpen)return;
  const closedMemory=modalMemoryId;modalMemoryId=null;activeShopId=null;
  if(closedMemory)leftCityIntroMemory(closedMemory);
  endEntrance?.();postcardSounds?.stop(.25);
  modalOpen=false;subwayView=null;$('modal-layer').classList.add('hidden');updateOverlay();
  if(ferryTransport?.state===FERRY_STATES.selecting)ferryTransport.close();
  if(!manager.loading)modalTrigger?.focus({preventScroll:true});
  modalTrigger=null;
}
// Spec 0123: `?postcard-preview=1` adds buttons to see the entrance and look of every rarity on the open postcard (owner check).
const postcardPreview=flags.get('postcard-preview')==='1';
let endEntrance=null; // ends the entrance of the open postcard; null when nothing is playing
function playEntrance(box){
  const card=box.querySelector('.postcard-entering');
  if(!card)return;
  const layer=$('modal-layer'),{rarity}=card.dataset,timer=setTimeout(()=>endEntrance?.(true),ENTRANCE_MS[rarity]);
  // The first tap or key only skips to the end, except on Close (or Escape), which closes as always.
  const skip=event=>{
    if(event.target.closest?.('#modal-close')||event.key==='Escape'||event.key==='Tab')return;
    event.preventDefault();event.stopPropagation();
    if(event.type!=='pointerdown')endEntrance?.(); // a pointer ends it with its click, so the click does not reach a button
  };
  const events=['pointerdown','click','keydown'];
  for(const type of events)layer.addEventListener(type,skip,true);
  void postcardSounds?.play(rarity);
  // `whole`: it played to the end, so the last notes may ring out; a skipped entrance goes quiet at once.
  endEntrance=whole=>{if(whole!==true)postcardSounds?.stop();clearTimeout(timer);for(const type of events)layer.removeEventListener(type,skip,true);card.classList.remove('postcard-entering');endEntrance=null;};
}
function showMemory(memory,{firstOpening=false,entrance=false}={}){
  if(!memoryAllowed(memory)){showToast('Complete the current introduction memory first.',3500);return;}
  endEntrance?.();
  showModal(memoryMarkup(memory,firstOpening,{language:settings.get('memoryLanguage'),
    entrance:entrance&&!matchMedia('(prefers-reduced-motion: reduce)').matches,preview:postcardPreview}),{memoryId:memory.id});
  const box=$('modal-content');
  showPictures(box);
  box.closest('.modal-card').scrollTop=0;
  playEntrance(box);
  for(const button of box.querySelectorAll('[data-memory-language]'))button.onclick=()=>{
    const {memoryLanguage}=button.dataset,scroll=box.closest('.modal-card').scrollTop;
    settings.set('memoryLanguage',memoryLanguage);showMemory(memory);
    box.closest('.modal-card').scrollTop=scroll;
    box.querySelector(`[data-memory-language="${memoryLanguage}"]`).focus({preventScroll:true});
  };
  for(const button of box.querySelectorAll('[data-preview-rarity]'))button.onclick=()=>showMemory({...memory,rarity:button.dataset.previewRarity},{entrance:true});
  box.querySelector('[data-memory-album]').onclick=()=>showAlbum(memory.id);
}
// `selected`: the memory shown in the panel, when coming back from its card.
function showAlbum(selected){
  if(manager.loading||mapOpen||(modalOpen&&!selected))return;
  postcardSounds?.stop(.25);
  showModal('');
  mountAlbum($('modal-content'),{memories:albumMemories,achievements:albumAchievements,state:gameState.state,
    language:settings.get('memoryLanguage'),selected,collection:selected?collectionOf(albumMemories.find(memory=>memory.id===selected)):(world?.home?'home':'toronto'),onOpen:memory=>showMemory(memory),
    admin:()=>adminOn()&&!cityIntro.hintsLocked(),onUnlock:async memory=>{
      if(cityIntro.hintsLocked())return false;
      const yes=await adminConfirm.ask({title:'Unlock this memory?',body:'Admin mode: the memory opens in your album as if you had found it.',yes:'Unlock'});
      if(!yes||!gameState.unlockMemory(memory.id))return false;
      updateMemoryProgress();return true;
    },onLock:async memory=>{
      if(cityIntro.hintsLocked())return false;
      const yes=await adminConfirm.ask({title:'Lock this memory again?',body:'Admin mode: the memory goes back to a locked block, as if it had never been found.',yes:'Lock again'});
      if(!yes||!gameState.lockMemory(memory.id))return false;
      updateMemoryProgress();return true;
    }});
}
function showHelp(){
  if(manager.loading)return;
  showModal(`<p class="eyebrow">HOW TO PLAY</p><h2 id="modal-title" class="memory-title">A walk through Toronto</h2><p class="memory-copy">This prototype tests the camera, movement, street import and the memory system.</p><div class="help-rows"><p><strong>W A S D</strong><span>Walk</span></p><p><strong>Mouse / swipe</strong><span>Turn the camera</span></p><p><strong>Shift</strong><span>Run while held</span></p><p><strong>↟ Run</strong><span>Switch between walking and running</span></p><p><strong>E / tap</strong><span>Interact near a memory</span></p><p><strong>M</strong><span>Map</span></p><p><strong>I</strong><span>Inventory</span></p><p><strong>J</strong><span>Memories</span></p><p><strong>O</strong><span>Objectives</span></p><p><strong>C</strong><span>Recenter the camera</span></p>${adminOn()?'<p><strong>+ / −</strong><span>Test speed</span></p>':''}<p><strong>Esc</strong><span>Settings, or close a window</span></p><p><strong>H</strong><span>This help</span></p><p><strong>Scroll</strong><span>Camera zoom</span></p></div><fieldset class="visual-settings"><legend>Camera and graphics</legend>
    <label>Follow mode<select id="camera-follow-mode"><option value="stable">Stable</option><option value="third-person-coupled">Third person with turns</option></select></label>
    <button id="camera-recenter" type="button">Recenter camera</button>
    <label>Camera distance<input id="camera-distance" type="range" min="${cameraSettings.minDistance}" max="${cameraSettings.maxDistance}" step="0.1" value="${current.distance}"></label>
    <label>Camera tilt<input id="camera-pitch" type="range" min="${cameraSettings.minPitch}" max="${cameraSettings.maxPitch}" step="0.01" value="${current.pitch}"></label>
    <label>Graphics quality<select id="visual-quality"><option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option></select></label>
  </fieldset><p class="map-note">${note}.</p>`);
  const followMode=$('camera-follow-mode');
  followMode.value=recentering.mode;
  followMode.onchange=()=>{
    recentering.setMode(followMode.value);
    coupledRig.reset(avatar.root.rotation.y);
    current.yaw=view.yaw;
  };
  $('camera-recenter').onclick=()=>{closeModal();requestRecenter();};
  $('camera-distance').oninput=e=>current.distance=e.target.valueAsNumber;
  $('camera-pitch').oninput=e=>current.pitch=e.target.valueAsNumber;
  const select=$('visual-quality');select.value=quality;
  select.onchange=()=>{quality=select.value;applyQuality();};
}
function hideToast(){clearTimeout(showToast.timer);$('toast').classList.add('hidden');}
// Spec 0152: the screen is the warning. Near a memory that is still closed it fades darker and back, over and over, with a warm gold glow at
// the edges; the closer she is the deeper the dark gets (the speed stays gentle, never a flash). Once she arrives it holds steady, gold and
// clear. The soft hum (memory-hum.js) swells and fades with it.
const auraLayer=$('memory-aura'),auraDark=auraLayer.querySelector('.memory-aura-dark'),auraReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let auraShown=-1,auraDim=-1,auraPhase=0;
function updateMemoryAura(dt,blocked){
  const {screen,settle}=blocked?{screen:0,settle:0}:strongestAura(memoryPointsNow(),[avatar.root.position.x,avatar.root.position.z],id=>isUnlocked(id)||seatHides(id));
  auraPhase+=dt*Math.PI*2*(.2+.45*screen);
  const wave=.5-.5*Math.cos(auraPhase),dim=auraReduced?0:Math.round((.35+.65*screen)*(1-settle)*wave*100)/100;
  memoryHum?.update(dt,screen,wave,settle);
  const value=screen<.01?0:Math.round(screen*100)/100;
  if(value!==auraShown){auraShown=value;auraLayer.classList.toggle('hidden',!value);auraLayer.style.opacity=value;}
  if(dim!==auraDim){auraDim=dim;auraDark.style.opacity=dim;}
}
function showToast(msg,duration=3000){
  hud.notify(msg);hideToast();const el=$('toast');el.textContent=msg;el.classList.remove('hidden');
  showToast.timer=setTimeout(hideToast,duration);
}
$('modal-close').addEventListener('click',closeModal);$('modal-backdrop').addEventListener('click',closeModal);
$('btn-album').addEventListener('click',()=>showAlbum());$('btn-bag').addEventListener('click',()=>showBag());$('btn-objectives').addEventListener('click',()=>showObjectives());renderBagCount();renderWallet();
// Spec 0183: a development test link, `?wallet=30` (or `?wallet=0`), sets the wallet to exactly that many dollars (spec 0188 uses it for the hint).
if(import.meta.env.DEV&&adminOn()&&flags.has('wallet')){const dollars=Number(flags.get('wallet'));if(Number.isInteger(dollars)&&dollars>=0&&dollars<=999){gameState.state.wallet=dollars;gameState.save();}renderWallet();}
// Spec 0183: `?unlock=kream` (development test link) has memory 15 already found, to test the counter after the errand.
if(import.meta.env.DEV&&flags.get('unlock')==='kream'&&!isUnlocked('kream'))gameState.unlockMemory('kream');
// Spec 0019: the Config panel, one switch per setting flag (settings.js), saved apart from progress.
function showNewGame(){
  showModal(newGameMarkup(journey));
  const box=$('modal-content'),cancel=box.querySelector('[data-new-game-cancel]'),confirm=box.querySelector('[data-new-game-confirm]');
  box.querySelector('[data-new-game-copy]')?.addEventListener('click',event=>copyCode(event.currentTarget,journey.code));
  cancel.onclick=showConfig;cancel.focus({preventScroll:true});
  let allowUnsynced=false;
  confirm.onclick=async()=>{
    const message=box.querySelector('[data-new-game-error]');
    if(!journey.isCurrent()){message.textContent='Your journey changed in another tab. Reload this page to continue.';return;}
    confirm.disabled=true;cancel.disabled=true;
    if(journey.online&&journey.code&&!allowUnsynced){
      confirm.textContent='Saving your journey…';
      const result=await autosave.flush();
      if(!confirm.isConnected)return;
      if(!['saved','same','updated'].includes(result)){
        allowUnsynced=true;
        confirm.disabled=false;cancel.disabled=false;
        confirm.textContent='Start without online backup';
        message.textContent='The latest progress could not be saved online. Cancel to keep playing, or confirm again to start over without that backup.';
        return;
      }
    }
    if(!requestNewGame(journey.storage)){
      message.textContent='Could not prepare a new game. Please check browser storage access and try again.';
      confirm.textContent='Yes, start a new game';confirm.disabled=false;cancel.disabled=false;allowUnsynced=false;
      return;
    }
    autosave.pause();location.replace(newGameUrl(location.href));
  };
}
function showConfig(){
  if(manager.loading)return;
  showModal(`<p class="eyebrow">SETTINGS</p><h2 id="modal-title" class="memory-title">Config</h2><div class="config-flags">${
    visibleFlags(settings).map(([key,flag])=>`<label class="config-flag"><input type="checkbox" data-flag="${key}"${settings.get(key)?' checked':''}><span><strong>${flag.label}</strong><small>${flag.note}</small></span></label>`).join('')
  }</div>${
    Object.entries(LEVELS).map(([key,level])=>`<label class="config-level"><span>${level.label}</span><input data-level="${key}" type="range" min="0" max="1" step="0.05" value="${settings.get(key)}"${settings.get(level.flag)?'':' disabled'}></label>`).join('')
  }${
    Object.entries(CHOICES).filter(([,choice])=>choice.config).map(([key,choice])=>`<label class="config-level"><span>${choice.label}</span><select data-choice="${key}">${choice.options.map(option=>`<option value="${option}"${settings.get(key)===option?' selected':''}>${option===ROTATE.id?ROTATE.label:MUSIC_TRACKS[option]?.label??option}</option>`).join('')}</select></label>`).join('')
  }<p class="map-note">Saved in this browser, separately from progress and memories.</p>
  ${journeyPanelMarkup(journey)}
  <div class="config-money"><span>Wallet <b id="config-wallet">${money(economy.balance())}</b></span>${adminOn()?'<button id="config-add-money" type="button">Add $10</button>':''}</div>
  <div class="config-help"><button id="config-help" type="button">How to play and keys</button></div>
  <div class="config-help"><button id="config-tutorial" type="button">Replay tutorial</button></div>
  <div class="config-help"><button id="config-new-game" type="button">New game</button></div>
  ${adminOn()?`<div class="config-time"><label><span>Time of day <b id="config-time-label"></b></span><input id="config-time" type="range" min="0" max="23.75" step="0.25"></label>
    <label class="config-flag"><input id="config-time-hold" type="checkbox"><span><strong>Stop the clock</strong><small>Keep this hour until you turn it off.</small></span></label></div>`:''}
  <details class="config-actions">
    <summary>Actions</summary>
    <div class="config-action-options">${gestureActions.map(({id,label,description})=>
      `<button id="${id}" type="button" aria-label="${description}" disabled>${label}</button>`
    ).join('')}</div>
  </details>
  <p class="map-note" id="config-version">Version ${appVersion}</p>`);
  bindJourneyPanel($('modal-content'),journey);
  $('config-help').onclick=()=>{closeModal();showHelp();};
  $('config-tutorial').onclick=()=>{closeModal();showReplayTutorial();};
  $('config-new-game').onclick=showNewGame;
  // Spec 0238: optional controls and their handlers both require active admin access.
  const timeSlider=$('config-time'),timeLabel=$('config-time-label'),holdBox=$('config-time-hold');
  if(timeSlider&&holdBox){
    const showTime=()=>{const {hours,minutes}=gameClock.read();timeLabel.textContent=`${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}`;};
    timeSlider.value=Math.floor(gameClock.hour*4)/4;holdBox.checked=gameClock.held;showTime();
    timeSlider.oninput=()=>{if(!adminOn())return;gameClock.setHour(timeSlider.valueAsNumber,{hold:holdBox.checked});showTime();};
    holdBox.onchange=()=>{if(adminOn())gameClock.setHour(gameClock.hour,{hold:holdBox.checked});};
  }
  const addMoney=$('config-add-money');
  if(addMoney)addMoney.onclick=()=>{
    if(!adminOn()||!economy.credit(10,{eventId:economy.nextEventId('config:add-money'),reason:'config'}).ok)return;
    renderWallet();$('config-wallet').textContent=money(economy.balance());
  };
  for(const input of $('modal-content').querySelectorAll('[data-flag]'))input.onchange=()=>{
    if(!settings.set(input.dataset.flag,input.checked))return;
    if(input.dataset.flag==='admin'){syncAdminControls();showConfig();$('modal-content').querySelector('[data-flag=admin]')?.focus();return;}
    for(const slider of $('modal-content').querySelectorAll('[data-level]'))slider.disabled=!settings.get(LEVELS[slider.dataset.level].flag);
    applyVolume();
  };
  for(const slider of $('modal-content').querySelectorAll('[data-level]'))slider.oninput=()=>{settings.set(slider.dataset.level,slider.valueAsNumber);applyVolume();};
  for(const select of $('modal-content').querySelectorAll('[data-choice]'))select.onchange=()=>{settings.set(select.dataset.choice,select.value);applyVolume();};
  for(const {id,play} of gestureActions){
    $(id).onclick=()=>{
      if(!manager.loading&&!metroBusy&&play()){
        closeModal();
      }
    };
  }
  updateGestureActions();
}
$('btn-config').addEventListener('click',showConfig);
// Spec 0160: the bell lists the last messages the game showed (toasts), newest first.
$('btn-notifications').addEventListener('click',()=>{
  if(manager.loading)return;
  const list=hud.notifications(),esc=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  showModal(`<p class="eyebrow">NOTIFICATIONS</p><h2 id="modal-title" class="memory-title">Notifications</h2>${list.length?`<ul class="notification-list">${list.map(n=>`<li><time>${n.at.toLocaleTimeString('en-CA',{hour:'2-digit',minute:'2-digit',hour12:false})}</time><span>${esc(n.message)}</span></li>`).join('')}</ul>`:'<p class="memory-copy">Nothing new yet. Messages from the game show up here.</p>'}`);
  hud.markRead();
});
let mapTrigger=null;
function toggleMap(force){
  if((manager.loading||modalOpen)&&force!==false)return;
  const open=typeof force==='boolean'?force:!mapOpen;
  if(open===mapOpen)return;
  if(open&&world?.home){
    // Spec 0180: during the tutorial the map at home is the subway diagram, with no missions yet.
    if(tutorial.tip){showTutorialMap();return;}
    showToast('You are at home. The map opens again outside.');return;
  }
  if(open)mapTrigger=document.activeElement;
  mapOpen=open;
  controls.reset();
  $('map-panel').classList.toggle('hidden',!open);
  $('map-backdrop').classList.toggle('hidden',!open);
  for(const id of ['btn-map','minimap-button'])$(id).setAttribute('aria-expanded',String(open));
  updateOverlay();
  if(open){$('map-nearest-metro').classList.toggle('hidden',Boolean(world?.home)||!metroStations.some(s=>s.ready));mapCenter=null;mapRadius=OPENING_MAP_RADIUS;mapZoom=world?.city?.corridor?'local':'corridor';$('map-search').value='';renderMapPlaces();syncMapZoom();hideToast();drawExpandedMap();$('close-map').focus({preventScroll:true});}
  else if(!manager.loading){
    const trigger=mapTrigger===$('minimap-button')?mapTrigger:$('btn-map');
    trigger.focus({preventScroll:true});
  }
}
$('minimap-button').addEventListener('click',()=>toggleMap());
$('btn-map').addEventListener('click',()=>toggleMap());
$('close-map').addEventListener('click',()=>toggleMap(false));
$('map-backdrop').addEventListener('click',()=>toggleMap(false));
new ResizeObserver(()=>{if(mapOpen)drawExpandedMap();}).observe($('map-canvas'));
// Spec 0131: back from Woodbine Beach she steps out of a station of the main map (Broadview), not at the game's first gate.
const arrivalAtStation=id=>place=>{
  const station=place.city?.corridorStations?.find(s=>s.id===id);
  return station?.destination?{position:station.destination,yaw:station.heading??0}:null;
};
async function interact(){
  if(manager.loading||modalOpen||mapOpen)return;
  if(streetcarAction){streetcarAction.run();return;}
  if(nearMetro&&!nearPortal){showMetro(nearMetro);return;}
  if(nearFerry&&!nearPortal){showFerry(nearFerry);return;}
  if(nearWorld&&!nearPortal){runWorldInteraction(nearWorld);return;}
  if(nearPortal){
    try{await manager.travel(nearPortal.id,nearPortal.arrivesAt?{resume:arrivalAtStation(nearPortal.arrivesAt)}:{});}catch(error){console.error('Scene transition failed:',error);showToast(error instanceof AssetLoadError?error.message+' Check your connection and try again.':'Could not load this place. Try again.',6000);}
  }else{
    const point=nearbyMemory(pressablePoints(),[avatar.root.position.x,avatar.root.position.z]);
    if(!point)return;
    if(!memoryAvailableAt(point.memory,gameClock.hour)){
      showHintCard('memory-hours',memoryHoursNotice(point.memory),{pose:'point'});
      return;
    }
    if(point.memory.timeWindow)hintDialog.hide();
    const opened=gameState.unlockMemory(point.memory.id);
    if(opened)updateMemoryProgress();
    if(point.memory.id==='square'&&coyoteEncounter.arm())void coyoteSounds?.prepare();
    showMemory(point.memory,{firstOpening:opened,entrance:true});
  }
}
$('action-btn').addEventListener('click',interact);
// Spec 0099: the 512 St Clair streetcar. streetcar-ride.js decides when she may step in or out; this moves her with the car, turns the
// camera with it and writes the labels. Riding locks her movement, not the camera.
let streetcarAction=null,streetcarCheck=0,streetcarSaved=null;
// Spec 0202: two lines can be boarded, the 512 on St Clair Ave and the 510 on Spadina Ave. `streetcarService()` is the one she rides now.
const streetcarServices=()=>[stats?.streaming?.streetcar,stats?.streaming?.spadinaCar].filter(Boolean);
const streetcarService=()=>streetcarServices().find(s=>s.ride.active)??null;
const ridingStreetcar=()=>Boolean(streetcarService());
// The streetcar's own view (streetcar-camera.js): `streetcarBlend` goes to 1 as she steps in and back to 0 (her camera) once she is out.
const streetcarView=createStreetcarView();
let streetcarBlend=0,streetcarShot=null;
const riddenCar=service=>{const p=carPose(service.line,service.ride.car.s);return {x:p.x,y:p.y,z:p.z,heading:Math.atan2(p.dx,p.dz)};};
function boardStreetcar(service){
  if(!service.ride.board([avatar.root.position.x,avatar.root.position.z]))return;
  controls.reset();hideToast();avatar.resetMotion();
  const car=riddenCar(service);streetcarView.start(car);
  streetcarSaved={distance:current.distance,max:cameraSettings.maxDistance,pitch:current.pitch};
  cameraSettings.maxDistance=Math.max(cameraSettings.maxDistance,STREETCAR_VIEW.max);
  current.distance=STREETCAR_VIEW.distance;current.pitch=STREETCAR_VIEW.pitch;current.lookUp=0;
  current.yaw=view.yaw+angleDelta(car.heading+Math.PI+STREETCAR_VIEW.side,view.yaw); // behind the car, off to its door side
}
function endStreetcarRide(){
  if(streetcarSaved){current.distance=streetcarSaved.distance;cameraSettings.maxDistance=streetcarSaved.max;current.pitch=streetcarSaved.pitch;streetcarSaved=null;}
  // Her own camera again: straight behind her, along the platform.
  if(streetcarView.heading!==null)current.yaw=view.yaw+angleDelta(streetcarView.heading+Math.PI,view.yaw);
  streetcarView.reset();recentering.reset();coupledRig.reset(view.yaw);
}
function rideStreetcar(dt){
  const service=streetcarService();service.advance(dt);
  const stop=service.ride.next,pose=service.ride.step(dt);
  if(!pose){endStreetcarRide();return;}
  avatar.root.position.set(pose.x,pose.y,pose.z);
  avatar.root.rotation.y=pose.walking?pose.heading:advanceCameraYaw(avatar.root.rotation.y,pose.heading,dt,{rate:6});
  if(service.ride.active){
    const car=riddenCar(service),turn=streetcarView.follow(car,dt);
    current.yaw+=turn;view.yaw+=turn;streetcarShot=streetcarView.place(car,view);
  }
  if(pose.done){
    // Spec 0180: getting off at a subway station's loop is a visit to that station.
    const visited={'St Clair Station':'st-clair-station','St Clair West Station':'st-clair-west-station'}[stop?.name];
    if(visited)gameState.markStationVisited(visited);
  }
  if(pose.done){endStreetcarRide();showToast(`${stop?.name??service.line.street+' Ave'} · ${service.line.street} streetcar`,3500);}
}
// What the action button offers at the streetcar, and the line above it (the wait on a platform, the next stop aboard).
function updateStreetcarHud(dt,blocked){
  const services=streetcarServices(),show=services.length>0&&!manager.loading&&!modalOpen&&!mapOpen&&!metroBusy&&!ferryBusy&&!farewellRide;
  streetcarAction=null;
  let text='',number='512';
  const riding=streetcarService();
  if(show&&riding){
    const service=riding,{ride}=service,stop=ride.next;number=service.line.number;
    if(ride.canAlight)streetcarAction={label:'Get off · '+ride.car.stop.name,run:()=>ride.alight()};
    text=ride.phase!=='riding'||!stop?service.line.street:ride.car.stop?`${stop.name} · ${ride.car.state==='open'?'doors open':ride.car.state==='opening'?'doors opening':'doors closing'}`:`Next stop · ${stop.name}`;
  }else if(show&&!blocked){
    const at=[avatar.root.position.x,avatar.root.position.z];
    for(const service of services){
      const offer=service.offer(at),stop=offer?.stop??service.waitingAt(at);
      if(offer)streetcarAction={label:'Board streetcar · to '+offer.stop.towards,run:()=>boardStreetcar(service)};
      if(stop){text=offer?`${stop.name} · doors open`:stop.last?'Last stop · board on the other platform':`To ${stop.towards} · ${waitLabel(service.sim.wait(stop))}`;number=service.line.number;break;}
    }
  }
  streetcarCheck-=dt;
  const label=$('streetcar-label');
  if(label.textContent!==text&&(streetcarCheck<=0||streetcarAction||!text)){label.textContent=text;streetcarCheck=.5;}
  if(text)$('streetcar-badge').textContent=number;
  $('streetcar-info').classList.toggle('hidden',!text);
}
// Spec 0074 (V8): the ferry. The state machine is ferry-transport.js; this is its player, camera and
// loading side. She is carried on the deck (movement locked, the camera still orbits), the destination
// is built before she steps off, and every failure ends on a validated position at a terminal.
// Camera yaw of a ride: from the boat's side, on the south flank (looking north at the skyline), so it is
// never inside the cabin the way a behind-her camera would be (she stands on the bow deck).
let rideHeading=0,rideSavedDistance=null;
const RIDE_DISTANCE=30,RIDE_MAX_DISTANCE=55;
let rideSavedMax=null,rideSavedPitch=null;
const endRideCamera=()=>{
  if(rideSavedDistance!==null){current.distance=view.distance=rideSavedDistance;rideSavedDistance=null;}
  if(rideSavedMax!==null){cameraSettings.maxDistance=rideSavedMax;rideSavedMax=null;}
  if(rideSavedPitch!==null){current.pitch=view.pitch=rideSavedPitch;rideSavedPitch=null;}
};
const rideYaw=heading=>{const a=heading+Math.PI/2,b=heading-Math.PI/2;return Math.cos(a)>=Math.cos(b)?a:b;};
const _boat=new THREE.Vector3();
// A camera that ended up inside the hull or cabin (she can still orbit it) is lifted over the roof.
function keepCameraOutOfBoat(){
  const root=stats.streaming?.ferry?.vessel?.root;
  if(!ferryBusy||!root||!['travelling','arriving'].includes(ferryTransport?.state))return;
  _boat.copy(camera.position);root.worldToLocal(_boat);
  if(Math.abs(_boat.x)<4.6&&_boat.z>-16.5&&_boat.z<10.6&&_boat.y<10.6){_boat.y=10.6;camera.position.copy(root.localToWorld(_boat));}
}
function rideDeckPoint(){return stats.streaming?.ferry?.rider()??null;}
function rideFerry(dt){
  ferryTransport.tick(dt);
  const deck=['travelling','arriving'].includes(ferryTransport.state)?rideDeckPoint():null;
  if(deck){
    avatar.root.position.set(deck.x,deck.y,deck.z);
    const heading=stats.streaming?.ferry.vessel.root.rotation.y;
    avatar.root.rotation.y=heading;
    // The camera turns with the boat, keeping the side she chose to look from.
    const turn=Math.atan2(Math.sin(heading-rideHeading),Math.cos(heading-rideHeading));
    current.yaw+=turn;view.yaw+=turn;rideHeading=heading;
  }
  const snap=ferryTransport.snapshot();
  $('ferry-ride-fill').style.width=Math.round(snap.progress*100)+'%';
  $('ferry-skip').disabled=snap.state!==FERRY_STATES.travelling||snap.skipping;
}
function ferryTickets(){return gameState.itemCount(FERRY_TICKET);}
function renderBagCount(){const n=slotsOf(gameState.state.inventory).length;$('bag-count').textContent=n;$('btn-bag').classList.toggle('has-items',n>0);}
// Spec 0106 (V16): the 30-slot bag. Selecting a slot shows what it is and what may be done with it; Use and Throw away go through the economy.
function showBag(selected=null,message=''){
  const hint=!message&&selected===null?coffeeHelp.bagHint():'';
  showModal(bagMarkup(gameState.state.inventory,{selected,wallet:economy.balance()})+(message?`<p class="shop-message" role="status">${message}</p>`:'')+(hint?`<p class="map-note" role="status">${hint}</p>`:''));
  const box=$('modal-content');
  for(const button of box.querySelectorAll('[data-bag-slot]'))button.onclick=()=>showBag(Number(button.dataset.bagSlot));
  box.querySelector('.bag-slot.selected')?.focus({preventScroll:true});
  const id=selected!==null?slotsOf(gameState.state.inventory)[selected]?.id:null;
  if(!id)return;
  box.querySelector('[data-bag-use]').onclick=()=>{
    const result=economy.useItem(id);
    renderBagCount();renderWallet();applyEffects(true);
    showBag(null,result.ok?result.message:result.message);
  };
  box.querySelector('[data-bag-discard]').onclick=()=>{
    box.querySelector('.bag-actions').outerHTML=`<div class="confirm-row" role="group" aria-label="Confirm"><span class="bag-reason">Throw away one ${ITEMS[id]?.name??id}?</span><button type="button" class="danger" data-confirm-discard>Yes, throw away</button><button type="button" data-keep>Keep it</button></div>`;
    box.querySelector('[data-confirm-discard]').onclick=()=>{const result=economy.discardItem(id,1);renderBagCount();showBag(null,result.message);};
    box.querySelector('[data-keep]').onclick=()=>showBag(selected);
    box.querySelector('[data-keep]').focus({preventScroll:true});
  };
}
// The ticket counter (spec 0106): approaching shows "Buy Toronto Islands ticket ($2)"; one deliberate activation pays and adds the ticket.
function buyFerryTicket(){
  const result=economy.purchase({eventId:economy.nextEventId('ferry-counter'),locationId:'jack-layton-ferry-terminal:counter',productId:'ferry-ticket'});
  if(result.ok){renderBagCount();renderWallet();syncGateBarriers();}
  showToast(result.message+(result.ok?unlockText(flushUnlocks()):''),result.ok?3200:3500);
}
// ---- Specs 0106 (V16 to V18): wallet, effects, shops, jobs and the Objectives screen -------------------------------------
// Unlocks (memories, achievements) come from the economy's committed events; they are announced in the same toast as the action.
let unlockNotes=[];
const unlockText=result=>[...result.achievements.map(a=>`Achievement unlocked: ${a.name}`),
  ...result.memories.map(m=>`New memory: ${m.title} (open the album, I)`)].map(t=>' · '+t).join('');
const flushUnlocks=()=>{const out=unlockNotes;unlockNotes=[];return {achievements:out.flatMap(r=>r.achievements),memories:out.flatMap(r=>r.memories)};};
economy.subscribe(event=>{
  const results=[];
  if(event.type==='purchase'){
    results.push(progression.handle(event));
    if(event.itemId)results.push(progression.handle({type:'item',action:'possess',itemId:event.itemId}));
    if(event.itemId)coffeeHelp.bought(event.itemId);
  }else if(event.type==='consume'&&event.itemId){
    results.push(progression.handle({type:'item',action:'consume',itemId:event.itemId}));
    if(coffeeHelp.drank(event.itemId))renderBagCount();
  }
  for(const r of results)if(r.memories.length||r.achievements.length){unlockNotes.push(r);if(r.memories.length)updateMemoryProgress();}
});
// One deliberate action at a time: a double tap or a held key never repeats a purchase, an acceptance or a delivery.
function frozenAction(){const t=performance.now();if(t-lastWorldAction<400)return true;lastWorldAction=t;return false;}
function renderWallet(){
  const chip=$('wallet-chip'),text=money(economy.balance());
  if($('wallet-amount').textContent!==text){$('wallet-amount').textContent=text;chip.classList.remove('flash');void chip.offsetWidth;chip.classList.add('flash');}
  chip.setAttribute('aria-label',`Wallet: ${economy.balance()} dollars`);
}
const effectBadge=e=>Number.isInteger(e.multiplier)?e.multiplier+'×':(e.multiplier>1?'+':'−')+Math.round(Math.abs(e.multiplier-1)*100)+'%';
let effectShown='';
function applyEffects(force=false){
  const list=economy.activeEffects();
  player.setBoost(economy.speedFactors());
  const text=list.map(e=>`${e.label} · ${effectBadge(e)} · ${formatClock(e.remaining)}`).join('  |  ')+(list.length&&player.indoors?'  |  starts outside':'');
  if(text!==effectShown||force){effectShown=text;$('effect-hud').classList.toggle('hidden',!text);$('effect-label').textContent=text;}
}
// Navigation: the delivery's destination is pinned on the existing map and route planner; the previous target comes back afterwards.
function setJobNavigation(){
  const target=jobs?.target();if(!target)return;
  dropPin(); // the delivery's route takes the pin's place
  if(navigation&&!navigation.target.job)previousNavigation=navigation.target;
  stopNavigationWorker();
  navigation={target,points:null,steps:['Calculating route…']};navigationAt=null;minimapFrame=null;
  renderNavigationSteps();updateNavigation([avatar.root.position.x,avatar.root.position.z]);
  if(mapOpen)drawExpandedMap();
}
function clearJobNavigation(){
  if(!navigation?.target.job)return;
  stopNavigationWorker();
  navigation=previousNavigation?{target:previousNavigation,points:null,steps:['Calculating route…']}:null;previousNavigation=null;
  navigationAt=null;minimapFrame=null;renderNavigationSteps();
  if(navigation)updateNavigation([avatar.root.position.x,avatar.root.position.z]);
  if(mapOpen)drawExpandedMap();
}
function routeMetres(){
  const pts=navigation?.target.job?navigation.points:null;if(!pts||pts.length<2)return null;
  let total=0;for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  return Math.round(total);
}
let jobHudShown='';
function updateJobHud(){
  const job=jobs?.summary();
  const text=job?`Deliver the parcel to ${job.receiverName}`+(routeMetres()!==null?` · ${routeMetres()} m`:''):'';
  if(text!==jobHudShown){jobHudShown=text;$('job-hud').classList.toggle('hidden',!text);$('job-hud-text').textContent=text;}
  $('objectives-count').hidden=!job;
}
// Rebuilds what depends on the job state: the "?" markers (none but the receiver while a job is active), the waypoint and the HUD.
function refreshWorld(){
  worldMarkerList=jobs?.markers()??[];
  if(jobs?.active())setJobNavigation();else clearJobNavigation();
  minimapFrame=null;updateJobHud();if(mapOpen)drawExpandedMap();
}
function setupWorldInteractions(city,scene){
  worldMarkers?.dispose();worldMarkers=null;placedShops=[];homeDoor=null;jobPositions={};worldMarkerList=[];jobs=null;backpackSynced=false;backpackTried=null;backpackWaits=0;
  renderWallet();applyEffects(true);
  if(!city?.landmarks||!scene){
    updateJobHud();if(avatar?.hasBackpack)avatar.setBackpackWorn(gameState.itemCount(PARCEL)>0);
    // Spec 0211: High Park has no city jobs, but it has six hot dog carts (one product, bought from the action key) and three delivery points of its own.
    if(scene&&manager.active?.id==='high-park'){
      placedShops=resolveShops(hotDogStandAnchors());
      for(const p of PARK_JOB_POINTS)jobPositions[p.id]=[...p.xz];
      jobs=createJobs(gameState,economy,{positions:jobPositions,points:ALL_JOB_POINTS,routes:ALL_JOB_ROUTES});
      const notice=jobs.reconcile();renderBagCount();
      worldMarkers=createWorldMarkers({streetTowards:point=>facingFromStreet(nearestStreet(world?.city?.overview?.roads,point,STREET_REACH),point)??directionToStreet(world?.features,point),isFree:(x,z)=>(stats.canWalk.base??stats.canWalk)(x,z,.1)});installStandCollision();
      for(const {shop,at} of placedShops)worldMarkers.add({id:'shop:'+shop.id,kind:'shop',at});
      for(const p of PARK_JOB_POINTS)worldMarkers.add({id:'giver:'+p.id,kind:'giver',at:jobPositions[p.id],badge:'question'});
      worldMarkers.add({id:'receiver',kind:'receiver',at:[0,0],badge:'check'});
      scene.add(worldMarkers.root);
      refreshWorld();
      if(notice)setTimeout(()=>showToast(notice,5000),1200);
    }
    return;
  } // a region without the city's jobs: the bag still follows the parcel
  const anchors=spawnAnchors(city.landmarks);hintAnchors=anchors;
  placedShops=resolveShops(anchors,[...SHOPS,...timHortonsShops()]); // spec 0198: one shop per Tim Hortons
  const stations=(city.corridorStations??[]).map(s=>({id:s.id,destination:s.destination}));
  for(const p of JOB_POINTS){const at=resolvePoint(p,{anchors,stations});if(at)jobPositions[p.id]=at;}
  jobs=createJobs(gameState,economy,{positions:jobPositions,points:ALL_JOB_POINTS,routes:ALL_JOB_ROUTES}); // spec 0211: a job begun in High Park survives a visit to the city
  const notice=jobs.reconcile();renderBagCount();
  worldMarkers=createWorldMarkers({streetTowards:point=>facingFromStreet(nearestStreet(world?.city?.overview?.roads,point,STREET_REACH),point)??directionToStreet(world?.features,point),isFree:(x,z)=>(stats.canWalk.base??stats.canWalk)(x,z,.1)});installStandCollision();
  for(const {shop,at} of placedShops)worldMarkers.add({id:'shop:'+shop.id,kind:'shop',at});
  homeDoor=homeEntry(city.landmarks.landmarks);
  if(homeDoor?.enabled)worldMarkers.add({id:'home-door',kind:'home',at:homeDoor.exteriorArrival.position});
  const counter=ferryTerminals.find(t=>t.kind==='counter');
  if(counter)worldMarkers.add({id:'ferry-counter',kind:'counter',at:counter.anchor});
  for(const id of Object.keys(STOPS))worldMarkers.add({id:'bus:'+id,kind:'bus',at:standPoint(id)}); // Spec 0204: the gold glow of a place she can use
  for(const p of JOB_POINTS)if(p.giver&&jobPositions[p.id])worldMarkers.add({id:'giver:'+p.id,kind:'giver',at:jobPositions[p.id],badge:'question'});
  worldMarkers.add({id:'receiver',kind:'receiver',at:[0,0],badge:'check'});
  scene.add(worldMarkers.root);
  refreshWorld();
  if(notice)setTimeout(()=>showToast(notice,5000),1200);
}
// Spec 0231: the stands are solid. The scene's walk test gets one more rule (once per scene): not through a stand that is in play.
function installStandCollision(){
  const base=stats?.canWalk;if(!base||base.standsSolid)return;
  const wrapped=(x,z,radius=.35,current=null)=>base(x,z,radius,current)&&!worldMarkers?.blocks(x,z,radius);
  wrapped.inspect=base.inspect;wrapped.base=base;wrapped.standsSolid=true;stats.canWalk=wrapped;
}
function markerWanted(id){
  if(id.startsWith('giver:'))return worldMarkerList.some(m=>m.kind==='giver'&&'giver:'+m.pointId===id);
  if(id==='receiver'){const r=worldMarkerList.find(m=>m.kind==='receiver');if(r)worldMarkers.move('receiver',r.at);return Boolean(r);}
  return true;
}
// What the action key does here, if anything: a shop (one product buys at once, several open a menu), a job-giver or a receiver.
function worldInteraction([x,z]){
  if(stats.home){
    const near=stats.home.near([x,z]);
    // Spec 0182: until the first memory is found only the bed matters; the door says so and everything else offers nothing.
    if(tutorialLocksHome())return homeOfferWhileLocked(near?.id);
    const offer=near&&homeActions.at(near.id);
    return offer?{kind:'home',homeId:near.id,label:offer.label}:null;
  }
  if(!placedShops.length&&!worldMarkerList.length&&!homeDoor)return null;
  const found=[],shop=nearestShop(placedShops,[x,z]);
  if(shop)found.push({d:shop.d,kind:'shop',shop:shop.shop,label:shopAction(shop.shop).label});
  if(homeDoor?.enabled){
    const [hx,hz]=homeDoor.exteriorArrival.position,d=Math.hypot(hx-x,hz-z);
    if(d<=homeDoor.trigger.radius)found.push({d,kind:'enter-home',label:homeDoor.label});
  }
  // Spec 0204: the bus stops: the action is offered only while a bus stands there with its doors open.
  const bus=busService()?.offer([x,z]);
  if(bus?.canBoard)found.push({d:bus.d,kind:'bus',stopId:bus.id,label:`Take the bus · $${FARE} · to ${bus.stop.towards}`});
  for(const m of worldMarkerList){
    const d=Math.hypot(m.at[0]-x,m.at[1]-z);
    if(d<=SHOP_RADIUS)found.push({d,kind:m.kind,pointId:m.pointId,label:m.kind==='giver'?`Ask about work (+${REWARD_RANGE_TEXT.replace(' to ','–')})`:`Deliver package (+${money(jobs?.summary()?.reward??PRICES.delivery)})`});
  }
  return found.sort((a,b)=>a.d-b.d)[0]??null;
}
function runWorldInteraction(action){
  if(frozenAction())return;
  if(action.kind==='shop'){
    const choice=shopAction(action.shop);
    if(choice.mode==='direct')buyProduct(action.shop,choice.productId);else showShopMenu(action.shop);
  }else if(action.kind==='enter-home')void enterHome();
  else if(action.kind==='home')runHomeAction(action.homeId);
  else if(action.kind==='bus')boardBus(action.stopId);
  else if(action.kind==='giver')showJobOffer(action.pointId);
  else if(action.kind==='receiver')deliverParcel(action.pointId);
}
// ---- Spec 0118 (V20): the apartment at 6 Parkwood Ave ---------------------------------------------------------------------------
let homeDoor=null,outdoorCamera=null;
// Spec 0129: the phone offers the farewell ride once the memories are found (or a test link opens it).
const farewellFlagValue=farewellFlag(flags.get('farewell'));
// Spec 0182: the tutorial of a new player. The state lives in the save (`progress.tutorial`); the card is drawn over the game.
const tutorial=createTutorial({progress:()=>gameState.state.progress,save:()=>gameState.save(),isUnlocked,allowLeaveTip:()=>!cityIntro.enrolled()});
const tutorialLocksHome=()=>Boolean(world?.home)&&tutorial.locksHome();
// While the house is locked the bed is the only memory in it.
const memoryPointsNow=()=>homeMemoryPoints((stats?.memoryPoints??[]).filter(point=>memoryAllowed(point.memory)),tutorialLocksHome());
// Memories that open by sitting (Riverdale) glow like the others but have no "open" press.
const pressablePoints=()=>memoryPointsNow().filter(point=>!point.memory.sitOnly);
const tutorialUi=createTutorialUi({root:$('app'),tutorial,touch:mobile,atHome:()=>Boolean(world?.home),
  position:()=>[avatar.root.position.x,avatar.root.position.z],looking:()=>controls.isCameraDragging(),
  modalOpen:()=>modalOpen,mapOpen:()=>mapOpen,loading:()=>manager.loading,subwayView:()=>subwayView,
  volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds'),guidedCity:()=>cityIntro.enrolled(),
  onLeaveTip:tip=>{if(tip.objective&&mainObjective.give(tip.objective)){renderObjective();showToast('New objective: '+mainObjective.current().text,5000);}}});
// Spec 0183: the "you need money" offer, for a purchase she cannot pay. Only Kream calls it for now. With no objective yet it offers to start a delivery and, if she
// accepts, makes the nearest pickup (the gold ? on the map) the main objective, with its route drawn on the map. With an objective or a job already running: no offer.
const moneySound=createMoneySound({volume:()=>settings.get('soundVolume'),enabled:()=>settings.get('sounds')}); // Spec 0231: the sound of a delivery's pay
const deliveryOffer=createDeliveryOffer({root:$('app'),touch:mobile,volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds')}); // Spec 0231
const moneyTip=createNeedMoneyTip({root:$('app'),touch:mobile,volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds')});
// Spec 0240: the guide has its own card, so the disabled paid-hint system never owns the introduction.
function clearCityIntroRoute(){
  if(!navigation?.target.cityIntro)return;
  stopNavigationWorker();navigation=null;navigationAt=null;minimapFrame=null;renderNavigationSteps();
}
function ensureCityIntroObjective(){
  const back=manager.active?.id!=='toronto'?manager.active?.portals.find(portal=>portal.target?.region==='toronto'):null;
  const target=cityIntro.objective(go=>back?.position??hintPlace(go));
  if(back&&target){target.place.name='Back to Toronto';target.place.text='Introduction · return to Toronto for '+cityIntro.step().name;}
  if(!target){mainObjective.clearIf(CITY_INTRO_PREFIX);return;}
  const current=mainObjective.current();
  if(gameState.state.progress.mainObjective?.id===target.id&&current&&current.destination.every((value,index)=>value===target.place.destination[index]))return;
  mainObjective.give(target.id,target.place);renderObjective();
}
function leftCityIntroMemory(id){
  if(!cityIntro.closeMemory(id))return;
  clearCityIntroRoute();mainObjective.clearIf(CITY_INTRO_PREFIX);applyCityIntroHour();ensureCityIntroObjective();
}
function renderHintAccess(){
  const preview=Boolean(world?.home&&tutorial.tip?.hintLesson);
  const locked=cityIntro.hintsLocked()&&!preview,button=$('btn-hints');
  button.disabled=locked;button.title=locked?'Hints unlock after the Toronto introduction':'Ask for a hint';
}
function syncCityIntro(){
  if(cityIntro.hintsLocked()&&navigation?.target.hint)dropHintRoute();
  if(manager.active?.id==='toronto'&&!world?.home&&!manager.loading&&cityIntro.start())snowTheme.set(true,{instant:true});
  applyCityIntroHour();
  if(cityIntro.active())ensureCityIntroObjective();
}
const cityIntroUi=createCityIntroUi({root:$('app'),intro:cityIntro,shopId:()=>activeShopId,position:()=>[avatar.root.position.x,avatar.root.position.z],
  ready:()=>Boolean(manager.active)&&!world?.home&&!manager.loading&&!modalOpen&&!mapOpen&&!metroBusy&&!ferryBusy&&!farewellRide&&
    ![...$('app').querySelectorAll('.tip-card:not(.hidden)')].some(card=>card!==cityIntroUi.card.element),
  hasRoute:()=>Boolean(cityIntro.step()&&navigation?.target.id==='objective:'+CITY_INTRO_PREFIX+cityIntro.step().id),
  route:()=>{ensureCityIntroObjective();toggleObjectiveRoute(true);},
  credit:(amount,eventId)=>economy.credit(amount,{eventId,reason:'city-intro'}),
  onGift:()=>{moneySound.play();renderWallet();const balance=$('modal-content').querySelector('.wallet-pill');if(balance)balance.textContent=money(economy.balance());},
  volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds')});
// Spec 0218: the help for the first café drink: he explains the inventory, guides the first drink, then gives one on the house.
const coffeeHelp=createCoffeeHelp({progress:()=>gameState.state.progress,save:()=>gameState.save(),grant:id=>gameState.addItem(id)});
const coffeeHelpUi=createCoffeeHelpUi({root:$('app'),help:coffeeHelp,touch:mobile,covered:()=>modalOpen||mapOpen||manager.loading,
  volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds')});
const kreamMission=createKreamMission({progress:()=>gameState.state.progress,save:()=>gameState.save(),price:()=>PRODUCTS.ddujjonku.price});
// The Kream mission can use the objective (the GPS) when there is none, or when the current one is its own (a pickup or the way back).
const kreamOwnsObjective=()=>!mainObjective.current()||isKreamObjectiveId(gameState.state.progress.mainObjective?.id);
function giveKreamObjective(id,place,message){
  if(!mainObjective.give(id,place))return;
  renderObjective();toggleObjectiveRoute(true);showToast(message??'New objective: '+place.text,5000);
}
// `kind`: 'first' (cannot pay at the counter), 'again' (a delivery is done, still short), 'return' (enough money, back to the shop). Returns false when it cannot offer.
function kreamOffer(kind){
  if(cityIntro.hintsLocked())return false;
  const product=PRODUCTS.ddujjonku,shop=placedShops.find(p=>p.shop.id==='kream');
  if(!shop||jobs?.active?.()||(kind!=='info'&&!kreamOwnsObjective()))return false;
  const at=[avatar.root.position.x,avatar.root.position.z],common={shopName:'Kream',productName:product.name,kind,stay:kind!=='first',position:at,missing:Math.max(0,product.price-economy.balance())};
  if(kind==='return'){
    const place=kreamReturnPlace({destination:shop.at,productName:product.name});
    return moneyTip.offer({...common,giverName:'Kream',onAccept(){giveKreamObjective(KREAM_OBJECTIVE_PREFIX+'return',place);}});
  }
  const givers=worldMarkerList.filter(marker=>marker.kind==='giver'&&marker.at);
  const near=givers.sort((a,b)=>Math.hypot(a.at[0]-at[0],a.at[1]-at[1])-Math.hypot(b.at[0]-at[0],b.at[1]-at[1]))[0];
  if(!near)return false;
  if(kind==='info')return moneyTip.offer({...common,giverName:near.name,memoryLocked:false,onAccept(){pinPickup(near);}}); // no mission, no objective, no GPS: only a hint about work
  return moneyTip.offer({...common,giverName:near.name,onAccept(){giveKreamObjective(KREAM_OBJECTIVE_PREFIX+'pickup:'+near.pointId,pickupPlace(near));}});
}
// A save that has the memory but still carries the errand (older builds) is cleaned on load.
if(isUnlocked('kream')){kreamMission.finish();if(isKreamObjectiveId(gameState.state.progress.mainObjective?.id)){mainObjective.clearIf(KREAM_OBJECTIVE_PREFIX);}}
// A purchase at Kream failed for lack of money: step 1 again, wherever the mission was (it also covers money spent on the way back).
function moneyTipFor(shop,productId){
  if(cityIntro.active())return;
  if(shop.id!=='kream'||!PRODUCTS[productId]?.price)return;
  // Once the memory is found the errand is over: a failed purchase only says where work is (no mission, no objective).
  if(kreamMission.done()||isUnlocked('kream')){kreamOffer('info');return;}
  kreamMission.start(); // the first failed purchase creates the mission, so declining the offer leaves it pending in Objectives
  kreamOffer('first');
}
// A delivery was just done: if the mission is on, the next step.
function kreamAfterDelivery(){
  if(!kreamMission.active()||hints.phase()==='work')return; // while a hint's delivery work is on, the hint owns the deliveries
  kreamOffer(kreamMission.next(economy.balance())==='return'?'return':'again');
}
// Objectives -> Continue: the tip for where the mission is now.
function kreamResume(){
  if(!kreamMission.active())return false;
  if(jobs?.active?.()){showToast('Finish your delivery first.',3200);return false;}
  if(!kreamOffer(kreamMission.next(economy.balance())==='return'?'return':'first')){showToast('Finish your current objective first.',3200);return false;}
  return true;
}
// Spec 0188: paid hints. The button next to the bell asks his card; paying (or earning the money by delivering, as a mission) gives the hint of the first memory
// she has not found, with its place as the main objective. All the rules are in src/hints/hints.js; this is only the glue to the card, the wallet and the map.
let hintAnchors=[],hintRouteRestored=null; // spec 0210: `hintRouteRestored` is the world whose route was last put back
const hintDialog=createHintDialog({root:$('app'),touch:mobile,volume:()=>settings.get('soundVolume'),soundsOn:()=>settings.get('sounds')});
const coyoteEncounter=createCoyoteEncounter({progress:()=>gameState.state.progress,save:()=>gameState.save(),
  notice:kind=>showHintCard('coyotes-'+kind,COYOTE_NOTICES[kind],{pose:kind==='warning'?'point':'playful'})});
const hints=createHints({progress:()=>gameState.state.progress,save:()=>gameState.save(),isUnlocked,balance:()=>economy.balance(),
  spend:(amount,eventId)=>economy.debit(amount,{eventId,reason:'hint'}),exists:id=>memories.some(m=>m.id===id),enabled:()=>!cityIntro.hintsLocked()});
// Spec 0194: older saves kept the hint as the main objective; it now has its own route, so that entry is dropped (the hint itself stays).
mainObjective.clearIf(HINT_MISSION_PREFIX);
// Dev-only test link: `?hint=second-cup&objective=streetcar` starts with that paid hint active and the streetcar main objective at the same time (spec 0194).
if(import.meta.env.DEV){
  const hintId=flags.get('hint');
  if(hintId&&memories.some(m=>m.id===hintId)&&!isUnlocked(hintId)){gameState.state.progress.hints={phase:'active',memoryId:hintId};gameState.save();}
  if(flags.get('objective')==='streetcar')mainObjective.give('st-clair-station');
}
const avatarAt=()=>[avatar.root.position.x,avatar.root.position.z];
// Spec 0213: a hint can point into another region (`go.region`, Woodbine Beach). From the city the way there is the subway, so the route leads to the nearest station
// (the card says where to ride); inside that region it is the plain spot; in any other region there is nothing to route to.
const hintByMetro=go=>go.region==='woodbine-beach'&&manager.active?.id!==go.region;
function hintPlace(go){
  if(hintByMetro(go))return manager.active?.id==='toronto'?nearestMetroTarget(avatarAt())?.destination?.slice()??null:null;
  if(go.at)return go.at;
  if(go.anchor)return hintAnchors.find(a=>a.id===go.anchor)?.position?.slice()??null;
  if(go.arrival)return arrivalList.find(a=>a.id===go.arrival)?.destination?.slice()??null;
  return null;
}
// One objective at a time: a hint never replaces the Kream errand's objective (and the Kream errand never replaces a hint's: `kreamOwnsObjective`).
const kreamBusy=()=>Boolean(mainObjective.current())&&isKreamObjectiveId(gameState.state.progress.mainObjective?.id);
// Spec 0194: a paid hint (and its "earn the money" work) is not the main objective: it has a route of its own, worked out from the saved hint, so another main
// objective (the streetcar tip, for one) is never replaced by it and never replaces it. Both stay in Objectives, each with its own route button.
function hintTarget(){
  const phase=hints.phase();
  if(phase==='active'){
    const hint=hints.activeHint();if(!hint)return null;
    const exit=highParkExitRoute({id:'hint:'+hint.memory,name:hint.place,text:`Find the memory: ${hint.place}`,objective:true,hint:true},
      {regionId:manager.active?.id,destinationRegion:hint.go.region??'toronto',portals:manager.active?.portals});
    if(exit.regionExit)return exit;
    const at=hintPlace(hint.go);
    const subway=hint&&hintByMetro(hint.go);
    if(subway)return {id:'hint:'+hint.memory,name:'Subway station',text:`Find the memory: ${hint.place}. Ride the subway, Line 2 to Woodbine Station`,destination:at,entrance:at,arrivalRadius:hint.go.radius??10,objective:true,hint:true,walkOnly:true,metro:true,
      reached:'You are at the station. Take the subway and choose Woodbine Station on Line 2.'};
    // Spec 0210: a place inside High Park: until she is in the park the route leads to its gate (the arch of the "Enter High Park" portal).
    if(at&&hint.go.region&&manager.active?.id!==hint.go.region)return {id:'hint:'+hint.memory+':gate',name:'the High Park gate',text:`Find the memory: ${hint.place}. First, go to the High Park gate`,
      destination:GATE_AURA.center.slice(),entrance:GATE_AURA.center.slice(),arrivalRadius:6,objective:true,hint:true,
      reached:'This is the High Park gate. Step into the arch to go in: the route to the memory starts inside.'};
    return at?{id:'hint:'+hint.memory,name:hint.place,text:`Find the memory: ${hint.place}`,destination:at,entrance:at,arrivalRadius:hint.go.radius??10,objective:true,hint:true,
      reached:'You are close. Look around: the memory is waiting right here.'}:null;
  }
  if(phase==='work'){
    const giver=nearestGiver();
    return giver?{id:'hint:work',name:giver.name,text:`Earn $${hints.price} for a hint: start a delivery at ${giver.name}`,destination:giver.at,entrance:giver.at,arrivalRadius:12,objective:true,hint:true,
      reached:`You are at ${giver.name}. Walk up to the Special Deliveries stand to take a parcel.`}:null;
  }
  return null;
}
function toggleHintRoute(on=null){
  const target=hintTarget();if(!target||world?.home)return false;
  const shown=navigation?.target.id===target.id;
  if(shown&&on!==true)navigation=null;else if(!shown){stopNavigationWorker();navigation={target,points:null,steps:['Calculating route…']};navigationWorld=world;} // `navigationWorld`: updateNavigation drops a route made before it saw this world
  navigationAt=null;minimapFrame=null;
  if(!navigation)stopNavigationWorker();
  renderNavigationSteps();renderObjective();updateNavigation([avatar.root.position.x,avatar.root.position.z]);
  if(mapOpen)drawExpandedMap();
  return Boolean(navigation);
}
// The hint's route is dropped when the hint is over (found, given up or its work cancelled).
function dropHintRoute(){
  if(!navigation?.target.hint)return;
  stopNavigationWorker();navigation=null;navigationAt=null;minimapFrame=null;renderNavigationSteps();renderObjective();if(mapOpen)drawExpandedMap();
}
function giveHintMission(mission){
  if(!mission||kreamBusy())return false;
  toggleHintRoute(true);
  showToast('New objective: '+mission.place.text,5000);return true;
}
function nearestGiver(){
  const at=avatarAt();
  return worldMarkerList.filter(m=>m.kind==='giver'&&m.at).sort((a,b)=>Math.hypot(a.at[0]-at[0],a.at[1]-at[1])-Math.hypot(b.at[0]-at[0],b.at[1]-at[1]))[0]??null;
}
function startHintWork(){
  if(cityIntro.hintsLocked())return;
  if(!hints.startWork())return;
  const giver=nearestGiver();
  if(giver)giveHintMission(hints.workMission({name:giver.name,at:giver.at}));
  else if(jobs?.active?.())showToast('Finish your delivery first. It pays $'+(jobs.summary()?.reward??PRICES.delivery)+', and you are closer to a hint.',5000);
  else showToast('No delivery work around here. Look for a Special Deliveries stand on the map.',4500);
}
function showHintCard(id,text,{primary,secondary=null,who='him',pose='explain'}={}){
  hintDialog.show({id:'hint-'+id+'-'+Date.now(),text,primary:primary??{label:'Got it',run:()=>{}},secondary,who,pose,position:avatarAt()});
}
function payForHint(){
  if(cityIntro.hintsLocked())return;
  const result=hints.pay(economy.nextEventId('hint'));
  if(!result.ok){
    if(result.code==='blocked')showHintCard('blocked',HINT_LINES.blocked({place:result.hint?.place??'your last hint'}),{pose:'playful'});
    else showToast(result.code==='funds'?'Not enough money for a hint.':'That did not work.',3000);
    return;
  }
  renderWallet();
  showHintCard('given',HINT_LINES.given({text:result.hint.text}),{pose:'point'});
  giveHintMission(hints.missionFor(result.hint,hintPlace));
}
function askHint(){
  if(manager.loading||modalOpen||mapOpen||farewellRide)return;
  if(tutorialUi.hintButton())return; // Spec 0239: guided preview, no payment or work mission
  if(cityIntro.hintsLocked())return;
  if(tutorial.tip){showToast('Finish the tips first. Then you can ask me for a hint.',3500);return;}
  // The Kream errand has the objective (the GPS): a hint waits until she is done with it.
  if(kreamBusy()){showHintCard('kream-busy',['You are in the middle of the Kream errand. Finish it, then ask me for a hint.'],{pose:'playful'});return;}
  const answer=hints.request();
  if(answer.kind==='disabled')return;
  if(answer.kind==='none')return showHintCard('none',HINT_LINES.none());
  if(answer.kind==='blocked')return showHintCard('blocked',HINT_LINES.blocked({place:answer.hint?.place??'your last hint'}),{pose:'playful'});
  if(answer.kind==='pay')return showHintCard('pay',HINT_LINES.pay(),{primary:{label:`Pay $${hints.price}`,run:payForHint},secondary:{label:'Never mind',run:()=>{}}});
  const lines=answer.kind==='work'?HINT_LINES.work(answer):HINT_LINES.stillWorking(answer);
  showHintCard('work',lines,{pose:'point',primary:{label:'Show me the way',run:startHintWork},secondary:{label:'Not now',run:()=>{}}});
}
$('btn-hints').addEventListener('click',askHint);
// The money for the hint arrived (a delivery paid): while the mission is active she is told, and can spend it right away.
economy.subscribe(event=>{
  if(event.type==='credit'&&!cityIntro.hintsLocked()&&hints.readyToPay()&&!hintDialog.visible)
    setTimeout(()=>{if(hints.readyToPay())showHintCard('enough',HINT_LINES.enough(),{pose:'thumb',primary:{label:`Pay $${hints.price}`,run:payForHint},secondary:{label:'Not yet',run:()=>{}}});},1800);
});
// The memory of a paid hint was found: the mission is over.
function syncHints(){
  if(!hints.finished())return;
  mainObjective.clearIf(HINT_MISSION_PREFIX);dropHintRoute();renderObjective();
  showToast('Hint complete. You found it!',4500);
}
function giveUpHint(){
  if(hints.phase()==='work')hints.cancelWork();else hints.giveUp();
  mainObjective.clearIf(HINT_MISSION_PREFIX);dropHintRoute();
  renderObjective();showObjectives(false,HINT_LINES.gaveUp()[0]);
}
// Spec 0186: memory 16 opens when she sits down at the Riverdale Park viewpoint. A tip (the card of the tutorial) offers it as she arrives.
const riverdaleSit=createRiverdaleSit();
let seatCamera=null;
// While she walks to the seat or sits, the memory's postcard and glow are gone (the postcard hangs right in front of the camera).
// He does not sit: he walks to the spot and crosses his arms (his own "Fold arms" clip, whose arms are crossed from 2.6 s on), which counts as "seated" for the memory.
const manFold={since:null};
const MAN_FOLD_SECONDS=2.6;
const seatPhase=()=>character.id!=='man'?avatar.sitPhase:(manFold.since===null?'standing':clock-manFold.since>=MAN_FOLD_SECONDS?'seated':'sitting');
const seatHides=id=>id==='riverdale'&&riverdaleSit.locked;
const sitCard=createTipCard($('app'));
let sitCardOn=false;
function updateSitTip(blocked){
  if(isUnlocked('riverdale'))riverdaleSit.finish();
  const offer=riverdaleSit.offering({position:[avatar.root.position.x,avatar.root.position.z],unlocked:isUnlocked('riverdale'),
    blocked:blocked||Boolean(world?.home)||tutorialLocksHome(),sitPhase:seatPhase()});
  if(offer&&!sitCardOn){
    sitCard.show(sitTip(character.id),{touch:mobile,showSkip:false,handlers:{next:()=>riverdaleSit.press()}});
    sitCard.element.classList.remove('hidden');sitCardOn=true;
  }else if(!offer&&sitCardOn){sitCard.hide();sitCardOn=false;}
}
function startTutorialIfNew(){
  // Spec 0181: test link, the bed memory is found and she walks out of the door, where the tip about the streetcar waits.
  if(flags.get('tutorial')==='leave'){tutorial.start();gameState.unlockMemory(BED_MEMORY);updateMemoryProgress();void leaveHome();return;}
  if(newCityJourney&&tutorial.isNewPlayer(gameState.state))cityIntro.enroll();
  // A new player starts with an empty wallet; `?tutorial=1` (test link) starts it again for anyone.
  if(beginJourney(tutorial,gameState.state,{force:flags.get('tutorial')==='1'}))renderWallet();
  if(cityIntro.enrolled())journey.markStarted();
}
// Settings → Replay tutorial: it takes her back home, so it asks first.
function showReplayTutorial(){
  showModal(`<p class="eyebrow">TUTORIAL</p><h2 id="modal-title" class="memory-title">Replay the tutorial?</h2><p class="memory-copy">You'll go back home and do the tutorial again.</p><div class="config-help"><button id="tutorial-replay" type="button">Replay tutorial</button> <button id="tutorial-cancel" type="button">Cancel</button></div>`);
  $('tutorial-cancel').onclick=closeModal;
  $('tutorial-replay').onclick=async()=>{
    closeModal();tutorial.start({replay:true});
    if(!world?.home)await enterHome();
  };
}
const homeActions=createHomeActions(economy,gameState,{farewellOpen:()=>farewellOpen(gameState.state.unlockedMemories,memories,{override:Boolean(farewellFlagValue)})});
const HOME_CAMERA={distance:3.3,pitch:.3,minDistance:1.6,maxDistance:5,maxPitch:1.15,minimumBodyDistance:1.25};
// On the balcony the camera comes closer and levels out, so that the sky is not cut by the top of the window. Dragging still works.
const BALCONY_CAMERA={distance:2.5,pitch:.06};
let onBalcony=false;
function updateHomeCamera(){
  const out=Boolean(world?.home)&&avatar.root.position.z<0;
  if(out===onBalcony)return;
  onBalcony=out;
  if(world?.home)Object.assign(current,out?BALCONY_CAMERA:{distance:HOME_CAMERA.distance,pitch:HOME_CAMERA.pitch},{lookUp:0});
}
// Rooms need a closer camera than streets. The player's own framing comes back outside.
function useHomeCamera(on){
  if(on===Boolean(outdoorCamera))return;
  if(on){
    outdoorCamera={distance:current.distance,pitch:current.pitch,settings:Object.fromEntries(['minDistance','maxDistance','maxPitch','minimumBodyDistance'].map(k=>[k,cameraSettings[k]]))};
    const {distance,pitch,...limits}=HOME_CAMERA;Object.assign(cameraSettings,limits);Object.assign(current,{distance,pitch,lookUp:0});
  }else{
    Object.assign(cameraSettings,outdoorCamera.settings);Object.assign(current,{distance:outdoorCamera.distance,pitch:outdoorCamera.pitch,lookUp:0});outdoorCamera=null;
  }
}
const rotateTest=Number(flags.get('music-rotate')); // spec 0217: development test link, `?music-rotate=15` changes the loop every 15 s
const streetSounds=createStreetSounds(import.meta.env.DEV&&rotateTest>=5?{rotate:rotateTest}:{}); // spec 0121
const streetcarSounds=createStreetcarSounds(); // spec 0173
const busSounds=createBusSounds(); // spec 0204
const citySounds=createCitySounds(); // spec 0197
const coyoteSounds=createCoyoteSounds(); // spec 0234
const postcardSounds=createPostcardSounds(); // spec 0123
const memoryHum=createMemoryHum(); // spec 0152
const volumeOf=key=>settings.get(LEVELS[key].flag)?settings.get(key):0;
function applyVolume(){
  stats?.home?.sounds?.setVolume(volumeOf('soundVolume'));
  streetSounds?.setTrack(settings.get('musicTrack'));
  streetSounds?.setVolume(volumeOf('soundVolume'),volumeOf('musicVolume'));
  streetcarSounds?.setVolume(volumeOf('soundVolume'));
  busSounds?.setVolume(volumeOf('soundVolume'));
  citySounds?.setVolume(volumeOf('soundVolume'));
  coyoteSounds?.setVolume(volumeOf('soundVolume'));
  postcardSounds?.setVolume(volumeOf('soundVolume'));
  memoryHum?.setVolume(volumeOf('soundVolume'));
}
async function enterHome(spot,options){
  if(manager.loading||world?.home)return;
  try{await manager.enterInterior(HOME_ID,HOME_NAME,async()=>(await import('./home/home-scene.js')).openHome(spot),options);}
  catch(error){console.error('The apartment did not open:',error);showToast('Could not open the apartment. Check your connection and try again.',5000);}
}
async function leaveHome(){
  if(manager.loading||!world?.home)return;
  const cancelled=homeActions.cancel(),{position,yaw}=homeEntry(manager.outside.world.city.landmarks.landmarks).exteriorExit;
  try{
    await manager.leaveInterior(position,yaw,(outside,phases)=>outside.stats.streaming?.primeSurroundings?.(position,{report:({done,total,sector})=>{
      if(!done&&total){mark('sectors:planned',String(total));phases?.begin('arrival',{total,detail:'0 of '+total+' sections'});}
      else if(sector)phases?.advance('arrival',1,{detail:done+' of '+total+' sections'});
    }}));
  }catch(error){console.error('The city did not come back:',error);showToast('Could not open the door. Check your connection and try again.',5000);return;}
  boundaryToastAt=performance.now();
  if(cityIntro.start()){snowTheme.set(true,{instant:true});ensureCityIntroObjective();}
  if(cancelled)showToast('You left before it was ready. Nothing was charged.',3500);
}
function runHomeAction(id){
  if(tutorialLocksHome()){showToast(LOCK_TOAST,3500);return;}
  const offer=homeActions.at(id);
  if(!offer)return;
  if(offer.use){
    const result=homeActions.use(id);
    if(result.consumed){applyEffects(true);stats.home?.sounds?.done(id==='coffee'?'drink':'eat');}
    if(result.objectId){announceHome(result.message,result.objectId);return;}
    showToast(result.message+(result.ok?unlockText(flushUnlocks()):''),result.ok?4500:2500);
    return;
  }
  if(id==='door'){void leaveHome();return;}
  if(id==='coffee'){startHomeTask('coffee',COFFEE);return;}
  if(id==='phone'){showFarewellMenu();return;}
  const no=homeActions.refusal(HOME_MENUS[id].options[0]);
  if(no){showToast(no,3500);return;}
  showHomeMenu(id);
}
// Spec 0129: the farewell ride. A real car drives the road from 6 Parkwood Ave to the airport's drop-off (farewell-route.js) through the
// streets of the map, with her as the passenger: she is hidden, the camera follows the car, and farewell-screen.js puts the street, the
// words and the pause over it. Pausing sets the frame's time to zero, so the car, the traffic, the people and the sounds all stand still.
// The ride saves no place (`currentPlace()`), so closing the game halfway brings her back at home, with nothing lost and nothing counted.
const farewellScreen=createFarewellScreen($('app'));
const busScreen=createFarewellScreen($('app'),{id:'bus-ride',label:'Bus ride',kicker:'On the bus'}); // Spec 0204: the same layer, for the bus
function showFarewellMenu(){
  showModal(farewellMenuMarkup());
  const go=$('modal-content').querySelector('[data-farewell-go]');
  go.onclick=()=>{if(!frozenAction())void startFarewell();};
  go.focus({preventScroll:true});
}
async function startFarewell(){
  if(metroBusy||farewellRide||manager.loading||!world?.home)return;
  metroBusy=true;closeModal();controls.reset();hideToast();$('action-wrap').classList.add('hidden'); // busy until the street is ready: no place is saved
  try{
    await leaveHome();
    if(world?.home)return;
    beginFarewellDrive();
  }catch(error){
    console.error('The ride did not start:',error);endFarewellDrive();showToast('The ride is not available right now. Try again.',5000);
  }finally{metroBusy=false;}
}
function beginFarewellDrive(){
  const route=createRoute(),trip=createTrip(route),car=createFarewellCar(),pose=trip.pose;
  manager.active.scene.add(car.root);
  farewellRide={trip,car,route,ease:1,hold:0,blocked:0,skip:0,camera:{distance:current.distance,pitch:current.pitch}};
  const y=stats.standAt?.(pose.x,pose.z)??stats.terrain?.at(pose.x,pose.z)??0;
  car.place(pose,y);
  avatar.root.position.set(pose.x,y,pose.z);avatar.root.rotation.y=pose.yaw;avatar.root.visible=false;avatar.resetMotion();
  current.yaw=view.yaw=pose.yaw;current.distance=Math.max(current.distance,9);current.pitch=.3;
  Object.assign(view,{distance:4,pitch:current.pitch}); // the camera starts close and drawn back, so it is never behind a wall of the street
  recentering.reset();coupledRig.reset(pose.yaw);cameraClearance=null;
  $('app').classList.add('farewell-ride');
  farewellScreen.show(trip,{onPause:paused=>stats.streaming?.setFrozen?.(paused)});
}
// Puts everything back as it was: the ride may end at the airport or on any failure.
function endFarewellDrive(){
  const ride=farewellRide;farewellRide=null;busService()?.setRide(null);
  farewellScreen.hide();busScreen.hide();stats.streaming?.setFrozen?.(false);stats.streaming?.setClearLane?.(null);$('app').classList.remove('farewell-ride');avatar.root.visible=true;
  if(ride){current.distance=ride.camera.distance;current.pitch=ride.camera.pitch;Object.assign(view,{distance:current.distance,pitch:current.pitch});}
  return ride;
}
if(import.meta.env.DEV)window.busReview={service:()=>busService(),board:boardBus,get leaving(){return busLeaving;}};
if(import.meta.env.DEV)window.farewellReview=Object.assign(()=>farewellRide&&{share:farewellRide.trip.share,distance:farewellRide.trip.distance,ease:farewellRide.ease,speed:farewellRide.trip.speed,paused:farewellRide.trip.paused},{seek:d=>farewellRide?.trip.seek(d)});
function rideFarewell(dt){
  const ride=farewellRide,{trip,car,route}=ride,art=stats.streaming;
  // The car does not outrun the map: while the streets ahead are still being built it creeps, and the words wait with it. A square that
  // does not exist (the edge of the data) is not waited for.
  const ahead=route.pose(Math.min(route.length,trip.distance+Math.max(160,trip.speed*6))),square=sectorId(ahead.x,ahead.z);
  const built=!art?.sectorExists?.(square)||(art?.sectorReady?.(square)??true);
  // The lane ahead is kept free of cars, so the ride flows (cars in a 3 m strip along the route, from just behind to 150 m ahead, are taken off).
  if(ride.zoneAt===undefined||Math.abs(trip.distance-ride.zoneAt)>8){
    ride.zoneAt=trip.distance;const zone=[];
    for(let d=Math.max(0,trip.distance-20);d<=Math.min(route.length,trip.distance+150);d+=4){const p=route.pose(d);zone.push(p.x,p.z);}
    art?.setClearLane?.((x,z)=>{for(let i=0;i<zone.length;i+=2)if((x-zone[i])**2+(z-zone[i+1])**2<11)return true;return false;});
  }
  // Nor does it drive through another car that still gets in the way: it slows behind one in its lane, and passes after waiting a few seconds (a parked or stopped one).
  let follow=1;
  if(ride.skip>0)ride.skip-=dt;
  else for(const gap of [6,10,15,21]){
    const p=route.pose(Math.min(route.length,trip.distance+gap));
    if(art?.carAt?.(p.x,p.z,1.3)!=null){follow=Math.max(0,Math.min(1,(gap-6)/12));break;}
  }
  // Waiting a long time with nothing but a car beyond a crossing in the way (a parked one): it goes on after a while, like the cars do.
  ride.idle=trip.speed<.4&&!trip.paused?(ride.idle??0)+dt:0;if(ride.exitSkip>0)ride.exitSkip-=dt;if(ride.idle>30){ride.exitSkip=20;ride.idle=0;}
  ride.blocked=follow<.5?ride.blocked+dt:0;
  if(ride.blocked>4){ride.skip=7;ride.blocked=0;}
  // A bus also keeps to the traffic lights (Spec 0214): `busGate` says how much speed the road ahead allows (it brakes for a red light and never stops inside a crossing).
  // It also queues behind a bus that stands in its lane at the stop it is rolling into, instead of driving through it.
  const signal=ride.kind==='bus'?Math.min(busGate(ride.stop,trip.distance,route.pose(Math.min(route.length,trip.distance+12)),{route,speed:trip.speed,blocked:ride.exitSkip>0?null:(x,z)=>art?.carAt?.(x,z,1.6)!=null}),busService()?.queue(trip.pose)??1):1;
  ride.ease+=((built?Math.min(follow,signal):Math.min(follow,signal,.1))-ride.ease)*Math.min(1,dt*3);
  trip.step(dt,ride.ease);
  const pose=trip.pose,height=(x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0;
  // The car stands on the ground exactly. The camera's target (the hidden passenger) follows it a little behind, so the drop at the end of
  // a bridge moves the car, not the view.
  const y=height(pose.x,pose.z),moved=Math.abs(trip.distance-(ride.lastDistance??trip.distance));ride.lastDistance=trip.distance;
  ride.eye=ride.eye===undefined?y:Math.max(y,ride.eye+(y-ride.eye)*(1-Math.exp(-moved/6))); // never below the road: only a drop is eased
  const front=route.pose(Math.min(route.length,trip.distance+2.5)),back=route.pose(Math.max(0,trip.distance-2.5));
  car.place(pose,y,Math.atan2(height(front.x,front.z)-height(back.x,back.z),5));
  avatar.root.position.set(pose.x,ride.eye,pose.z);avatar.root.rotation.y=pose.yaw;
  current.yaw=advanceCameraYaw(current.yaw,pose.yaw,dt,{rate:2.2});
  (ride.kind==='bus'?busScreen:farewellScreen).update();
  if(trip.done&&(ride.hold+=dt)>(ride.kind==='bus'?1.4:2.6)){if(ride.kind==='bus')finishBusRide();else finishFarewell();}
}
// She gets out at the drop-off, on the road's paving beside or behind the car (never on the verge), facing the terminal. The airport's own
// arrival (its text and its progress, spec 0133) happens by itself when she stands there.
function finishFarewell(){
  const ride=endFarewellDrive();if(!ride)return;
  const {pose}=ride.trip,forward=[Math.sin(pose.heading),Math.cos(pose.heading)],right=[-Math.cos(pose.heading),Math.sin(pose.heading)];
  const candidates=[[-5.5,0],[-7.5,0],[0,2.8],[0,-2.8],[-3.5,2.4],[-3.5,-2.4]].map(([f,r])=>[pose.x+forward[0]*f+right[0]*r,pose.z+forward[1]*f+right[1]*r]);
  const stand=at=>freeSpot(at,stats.canWalk),paved=at=>{const surface=stats.surfaceAt?.(at[0],at[1]);return !surface||surface==='pavement';};
  const spot=candidates.map(stand).filter(Boolean).find(paved)??candidates.map(stand).find(Boolean)??[pose.x,pose.z];
  avatar.root.position.set(spot[0],stats.standAt?.(...spot)??stats.terrain?.at(...spot)??0,spot[1]);
  avatar.root.rotation.y=current.yaw=view.yaw=DROP_OFF.yaw;avatar.resetMotion();
  recentering.reset();coupledRig.reset(DROP_OFF.yaw);cameraClearance=null;
  gameState.save();
  setTimeout(()=>ride.car.dispose(),60000); // the car waits where she left it
}
// Spec 0204: the bus between Union Station and the Coca-Cola Coliseum. The stops and their buses live in the scene (src/bus/); the ride is the
// farewell ride's: she is hidden, the camera follows the bus along the road (bus-route.json) and she steps out on the other stop's kerb.
const busService=()=>stats?.streaming?.bus??null;
setBusGate(({route,distance,speed,blocked})=>signalGate(route,distance,{speed,blocked,priority:BUS_PRIORITY}));
function boardBus(stopId){
  const service=busService();if(!service||manager.loading||modalOpen||mapOpen||metroBusy||ferryBusy||farewellRide||ridingStreetcar())return;
  const offer=service.offer([avatar.root.position.x,avatar.root.position.z]);
  if(!offer||offer.id!==stopId||!offer.canBoard)return;
  // The fare is charged only as she steps in; with too little money nothing is charged and nothing starts.
  const paid=economy.debit(FARE,{eventId:economy.nextEventId('bus'),reason:'bus'});
  if(!paid.ok){busMoneyTip();return;}
  renderWallet();startBusRide(stopId);
}
// Not enough money: her tip card (the one of the shops) says how much is missing and offers to mark the nearest delivery pickup on the map.
function busMoneyTip(){
  const at=[avatar.root.position.x,avatar.root.position.z],missing=Math.max(1,FARE-economy.balance());
  const near=worldMarkerList.filter(marker=>marker.kind==='giver'&&marker.at).sort((a,b)=>Math.hypot(a.at[0]-at[0],a.at[1]-at[1])-Math.hypot(b.at[0]-at[0],b.at[1]-at[1]))[0];
  if(jobs?.active?.()||!near){showToast(`The bus costs $${FARE}. You need $${missing} more.`,4500);return;}
  moneyTip.offer({shopName:'the bus',missing,giverName:near.name,memoryLocked:false,position:at,onAccept(){pinPickup(near);}});
}
function startBusRide(stopId){
  const service=busService();service.take(stopId);service.setRide(otherStop(stopId));
  controls.reset();hideToast();moneyTip.hide();deliveryOffer.hide();$('action-wrap').classList.add('hidden');
  const trip=createBusTrip(stopId),route=trip.route,car=createBusVehicle({destination:STOPS[stopId].towards}),pose=trip.pose;
  manager.active.scene.add(car.root);
  farewellRide={kind:'bus',stop:stopId,trip,car,route,ease:1,hold:0,blocked:0,skip:0,camera:{distance:current.distance,pitch:current.pitch}};
  const y=stats.standAt?.(pose.x,pose.z)??stats.terrain?.at(pose.x,pose.z)??0;
  car.place(pose,y);
  avatar.root.position.set(pose.x,y,pose.z);avatar.root.rotation.y=pose.yaw;avatar.root.visible=false;avatar.resetMotion();
  current.yaw=view.yaw=pose.yaw;current.distance=Math.max(current.distance,11);current.pitch=.3;
  Object.assign(view,{distance:5,pitch:current.pitch});
  recentering.reset();coupledRig.reset(pose.yaw);cameraClearance=null;
  $('app').classList.add('farewell-ride');
  busScreen.show(trip,{onPause:paused=>stats.streaming?.setFrozen?.(paused),title:'Bus to '+STOPS[stopId].towards});
}
// She steps out at the kerb of the stop it arrived at, facing the pavement; the bus pulls away along its own way.
const busLeaving=[];
function finishBusRide(){
  const ride=endFarewellDrive();if(!ride)return;
  const dest=otherStop(ride.stop),pose=ride.trip.pose,right=rightOf(pose),forward=[Math.sin(pose.heading),Math.cos(pose.heading)];
  const candidates=[standPoint(dest),...[[0,3.3],[-2.5,3.3],[2.5,3.3],[0,4.4],[-5,3.3],[5,3.3],[0,5.6]].map(([f,r])=>[pose.x+forward[0]*f+right[0]*r,pose.z+forward[1]*f+right[1]*r])];
  const stand=at=>freeSpot(at,stats.canWalk),paved=at=>{const surface=stats.surfaceAt?.(at[0],at[1]);return !surface||surface==='pavement';};
  const spot=candidates.map(stand).filter(Boolean).find(paved)??candidates.map(stand).find(Boolean)??[pose.x,pose.z];
  const yaw=Math.atan2(right[0],right[1]);
  avatar.root.position.set(spot[0],stats.standAt?.(...spot)??stats.terrain?.at(...spot)??0,spot[1]);
  avatar.root.rotation.y=current.yaw=view.yaw=yaw;avatar.resetMotion();
  recentering.reset();coupledRig.reset(yaw);cameraClearance=null;
  busService()?.setRide(null);busService()?.take(dest);busLeaving.push({car:ride.car,dest,t:0});
  showToast(`${STOPS[dest].name} · bus stop`,3500);
  gameState.save();
}
// Spec 0204: the engine of the bus she rides (loud, from inside), the buses at the stops near her, and the air of their brakes and doors.
function updateBusSounds(dt){
  const service=busService(),position=[avatar.root.position.x,avatar.root.position.z],ride=farewellRide?.kind==='bus'?farewellRide:null;
  const buses=service&&!ride?service.audible(position):[];
  if(ride)buses.push({distance:0,aboard:true,v:ride.trip.paused?0:ride.trip.speed});
  busSounds?.update(dt,{buses,cues:service?service.drainCues():[],active:!manager.loading&&!stats.home});
}
function updateBusLeaving(dt){
  for(let i=busLeaving.length-1;i>=0;i--){
    const item=busLeaving[i];item.t+=dt;
    const u=Math.min(1,item.t/LEAVING),route=busRoute(STOPS[item.dest].ride),s=leaveS(u),p=route.pose(s);
    const height=(x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0;
    const a=route.pose(Math.max(0,s-2.5)),b=route.pose(s+2.5);
    item.car.place(p,height(p.x,p.z),Math.atan2(height(b.x,b.z)-height(a.x,a.z),5));
    if(u>=1){item.car.dispose();busLeaving.splice(i,1);}
  }
}
// The line above the action button near a stop: when the next bus comes (or that it is there).
let busHudText='';
function updateBusHud(blocked){
  const service=busService(),show=Boolean(service)&&!blocked&&!manager.loading&&!modalOpen&&!mapOpen&&!metroBusy&&!ferryBusy&&!farewellRide;
  const offer=show?service.offer([avatar.root.position.x,avatar.root.position.z]):null;
  const text=offer?`${offer.stop.name} · ${offer.text}`:'';
  if(text===busHudText)return;
  busHudText=text;$('bus-label').textContent=text;$('bus-info').classList.toggle('hidden',!text);
}
function showHomeMenu(id,message=null){
  const menu=HOME_MENUS[id];
  showModal(homeMenuMarkup(menu,{wallet:economy.balance(),message,effects:economy.effects}));
  for(const button of $('modal-content').querySelectorAll('[data-home-option]'))button.onclick=()=>{
    if(!frozenAction())startHomeTask(id,menu.options.find(o=>o.id===button.dataset.homeOption));
  };
  $('modal-content').querySelector('[data-home-option]')?.focus({preventScroll:true});
}
function startHomeTask(kind,option){
  const started=homeActions.start(option);
  if(!started.ok){if(HOME_MENUS[kind]&&modalOpen)showHomeMenu(kind,started.message);else showToast(started.message);return;}
  closeModal();showToast(started.message,option.seconds*1000+600);
  if(option.productId)stats.home?.sounds?.done('order'); // spec 0195: the order is typed and sent
  postcardSounds?.prepare('normal');
}
// Spec 0128: a postcard unlocked by what she cooked, brewed, took at the door or bought (spec 0142). It waits for any open panel to close, and the note about it waits for the card.
let servedMemory=null,servedNote='';
function presentServed(){
  if(!servedNote||modalOpen||mapOpen)return;
  if(servedMemory){const memory=servedMemory;servedMemory=null;showMemory(memory,{firstOpening:true,entrance:true});return;}
  showToast(servedNote,6500);servedNote='';
}
// Tells her what happened and what it unlocked; a postcard opens first, so the note does not announce it.
function announceUnlocks(message,duration){
  const {achievements,memories:found}=flushUnlocks(),card=found.find(memory=>memory.style==='postcard');
  const note=message+unlockText({achievements,memories:found.filter(memory=>memory!==card)});
  if(card){servedMemory=card;servedNote=note;hideToast();}
  else showToast(note,duration);
}
function announceHome(message,objectId){
  const unlocked=progression.handle({type:'interaction',objectId});
  if(unlocked.memories.length||unlocked.achievements.length){unlockNotes.push(unlocked);updateMemoryProgress();}
  announceUnlocks(message,6500);
}
const homeWork=option=>option===COFFEE?'coffee':HOME_MENUS.stove.options.includes(option)?'stove':null;
function updateHome(dt){
  if(!stats.home||manager.loading)return;
  const finished=homeActions.tick(dt);
  if(stats.home.revision!==homeActions.revision){
    const task=homeWork(homeActions.task?.option);
    stats.home.sounds?.setWork(task);
    stats.home.sync({revision:homeActions.revision,task,waiting:homeActions.waiting,offers:id=>Boolean(homeActions.at(id))});
  }
  if(!finished)return;
  const {option,result}=finished;
  if(!result.ok){showToast(result.message,3200);return;}
  stats.home.sounds?.done(homeWork(option)??'delivery');
  renderWallet();
  announceHome(result.message,option.objectId);
}
// The Ddujjonku was bought: the mission is done and its objective (the way back) is cleared.
function finishKreamMission(){
  kreamMission.finish();clearKreamErrand();
}
// Spec 0183: after the memory is found, a failed purchase may pin the nearest pickup on the map: the route display with a non-objective target.
// It is not in Objectives, never replaces a main objective, a hint or a delivery's route (then only a toast says where it is), and it goes away on
// arrival (updateNavigation), when she takes a delivery (the job's route takes its place) or with the route's clear button.
function pinPickup(near){
  if(navigation?.target.job||navigation?.target.pin){showToast(`The pickup is the Special Deliveries stand at ${near.name}.`,4500);return false;}
  // An objective's route that is on the map (it usually is) steps aside for the pin and comes back afterwards; the objective itself is untouched.
  if(navigation)previousNavigation=navigation.target;
  const target={id:'pin:'+near.pointId,name:near.name,destination:near.at,arrivalRadius:12,pin:true};
  stopNavigationWorker();navigation={target,points:null,steps:['Calculating route…']};navigationAt=null;minimapFrame=null;
  renderNavigationSteps();updateNavigation([avatar.root.position.x,avatar.root.position.z]);if(mapOpen)drawExpandedMap();
  showToast(`Marked on the map: ${near.name}.`,4000);return true;
}
function dropPin(){
  if(!navigation?.target.pin)return;
  stopNavigationWorker();
  navigation=previousNavigation?{target:previousNavigation,points:null,steps:['Calculating route…']}:null;previousNavigation=null;
  navigationAt=null;minimapFrame=null;renderNavigationSteps();
  if(navigation)updateNavigation([avatar.root.position.x,avatar.root.position.z]);
}
// Leave the errand (optional, any step): its GPS, route, chip and flag go; a delivery job she already took stays a normal job, so no parcel is lost.
function leaveKream(){
  if(!kreamMission.leave())return false;
  clearKreamErrand();renderObjective();return true;
}
// Kream is over once its memory is found: no objective, route, chip or stored place of the errand stays.
function clearKreamErrand(){
  if(!isKreamObjectiveId(gameState.state.progress.mainObjective?.id))return;
  if(navigation?.target.objective)toggleObjectiveRoute(false);
  mainObjective.clearIf(KREAM_OBJECTIVE_PREFIX);renderObjective();
}
function buyProduct(shop,productId,{fromMenu=false}={}){
  const result=economy.purchase({eventId:economy.nextEventId(`${shop.id}:${productId}`),locationId:shop.id,productId});
  if(result.ok){renderWallet();renderBagCount();applyEffects(true);if(shop.id==='kream')finishKreamMission();}
  if(fromMenu&&!result.ok){showShopMenu(shop,result.message);return;}
  if(fromMenu)closeModal();
  if(result.ok)announceUnlocks(result.message,3600);else{showToast(result.message,3200);if(result.code==='insufficient-funds')moneyTipFor(shop,productId);}
}
function showShopMenu(shop,message=null){
  const reward=memories.find(memory=>memory.trigger?.type==='purchase'&&memory.trigger.locationId===shop.id&&!isUnlocked(memory.id)&&memoryAllowed(memory));
  if(reward)postcardSounds?.prepare(rarityOf(reward));
  showModal(shopMenuMarkup(shop,{wallet:economy.balance(),message,effects:economy.effects}));
  activeShopId=shop.id;
  for(const button of $('modal-content').querySelectorAll('[data-buy]'))button.onclick=()=>{if(!frozenAction())buyProduct(shop,button.dataset.buy,{fromMenu:true});};
  $('modal-content').querySelector('[data-buy]')?.focus({preventScroll:true});
  cityIntroUi.shopOpened(shop.id);
}
// Spec 0231: the courier at the stand speaks in a tip card (Accept or Decline), not in a window.
function showJobOffer(pointId){
  const offer=jobs?.offerFor(pointId);
  if(!offer){showToast('There is no work here right now.',2500);return;}
  moneyTip.hide();
  deliveryOffer.offer(offer,{position:jobPositions[pointId]??avatarAt(),onAccept(){
    const result=jobs.accept(pointId);
    if(!result.ok){showToast(result.message,3600);return;}
    renderBagCount();refreshWorld();showToast(`${result.message} · the parcel is in your bag. Follow the route to ${offer.receiverName}.`,5200);
  }});
}
function deliverParcel(pointId){
  const result=jobs.deliver(pointId);
  if(!result.ok){showToast(result.message,3200);return;}
  moneySound.play();renderWallet();renderBagCount();refreshWorld();
  // Spec 0231: the receiver answers in the card, like the courier did at the start; what Kream offers next waits until it is closed.
  if(result.response)deliveryOffer.reply({response:result.response,reward:result.job.reward},{onClose:kreamAfterDelivery});
  else{showToast(result.message,3600);kreamAfterDelivery();}
}
// Spec 0188: the hint mission in Objectives: what it is waiting for, and a way out (a paid hint is not refunded).
// `route`: the hint's own objective is the main objective, so the one entry carries the route button (never two entries with the same end).
function hintSection(route=''){
  const phase=hints.phase();if(phase==='idle')return '';
  const hint=hints.activeHint();
  const body=phase==='work'?`Earn $${hints.price} with deliveries to get a hint. You have ${money(economy.balance())}.`:`${hint?.text??'Find the memory.'} (${hint?.place??''})`;
  return `<div class="objective-section" data-hint-section><h3>Hint mission</h3><p class="memory-copy">${body}</p><div class="job-actions">${route}<button type="button" data-hint-giveup>${phase==='work'?'Leave mission':'Give up hint (no refund)'}</button></div></div>`;
}
function showObjectives(confirming=false,message=''){
  if(manager.loading||mapOpen)return;
  const job=jobs?.summary();
  const delivery=job?`<div class="job-card"><b>${job.title}</b><p class="memory-copy">${job.request}</p><dl><dt>Cargo</dt><dd>${job.itemName} (1)</dd><dt>Destination</dt><dd>${job.receiverName}</dd>`+
    `<dt>Reward</dt><dd>${money(job.reward)}</dd><dt>Route</dt><dd>${routeMetres()!==null?routeMetres()+' m from here':'about '+Math.round(job.metres/10)*10+' m'}</dd></dl>`+
    (confirming?`<div class="confirm-row" role="group" aria-label="Confirm"><span class="bag-reason">Cancel this job? The parcel goes back and you get no payment.</span><button type="button" class="danger" data-job-cancel-yes>Yes, cancel job</button><button type="button" data-job-keep>Keep job</button></div>`
      :`<div class="job-actions"><button type="button" class="primary" data-job-track>View on map</button><button type="button" data-job-cancel>Cancel job</button></div>`)+`</div>`
    :`<p class="memory-copy">No delivery job right now. Look for a <b>Special Deliveries</b> stand on the map or in the streets: that is where parcels are handed out.</p>`;
  const main=mainObjective.current(),routed=Boolean(main&&navigation?.target.id===mainObjective.target()?.id);
  showModal(`<p class="eyebrow">OBJECTIVES</p><h2 id="modal-title" class="memory-title">Objectives</h2>`+
    (main?`<div class="objective-section"><h3>Main objective</h3><p class="memory-copy">${main.text} ${$('objective-distance').textContent}</p><div class="job-actions"><button type="button" class="primary" data-main-route>${routed?'Hide route':'Show route on map'}</button>${kreamBusy()?' <button type="button" data-kream-leave>Leave mission</button>':''}</div></div>`:'')+
    (!cityIntro.hintsLocked()&&kreamMission.active()&&!kreamBusy()?`<div class="objective-section"><h3>Secondary mission</h3><p class="memory-copy">Buy a ${PRODUCTS.ddujjonku.name} at Kream. ${economy.balance()>=PRODUCTS.ddujjonku.price?'You have the money: go back to the shop.':'You need '+money(PRODUCTS.ddujjonku.price-economy.balance())+' more: work a delivery.'}</p><div class="job-actions"><button type="button" data-kream-continue>Continue</button> <button type="button" data-kream-leave>Leave mission</button></div></div>`:'')+
    `<div class="objective-section"><h3>Delivery job</h3>${delivery}</div>`+hintSection(`<button type="button" class="primary" data-hint-route>${navigation?.target.hint?'Hide route':'Show route on map'}</button> `)+
    (message?`<p class="shop-message" role="status">${message}</p>`:''));
  const box=$('modal-content');
  box.querySelector('[data-main-route]')?.addEventListener('click',()=>{if(routed){toggleObjectiveRoute(false);showObjectives();}else{toggleObjectiveRoute(true);closeModal();toggleMap(true);}});
  box.querySelector('[data-hint-route]')?.addEventListener('click',()=>{
    if(navigation?.target.hint){toggleHintRoute(false);showObjectives();return;}
    if(!toggleHintRoute(true)){showObjectives(false,world?.home?'Leave home first: the route is drawn on the city map.':'That place is not on the map yet.');return;}
    closeModal();toggleMap(true);
  });
  box.querySelector('[data-kream-continue]')?.addEventListener('click',()=>{closeModal();kreamResume();});
  box.querySelector('[data-kream-leave]')?.addEventListener('click',()=>{leaveKream();showObjectives(false,'You left the Kream errand. Any parcel you carry is still yours to deliver.');});
  box.querySelector('[data-hint-giveup]')?.addEventListener('click',giveUpHint);
  box.querySelector('[data-job-track]')?.addEventListener('click',()=>{setJobNavigation();closeModal();toggleMap(true);});
  box.querySelector('[data-job-cancel]')?.addEventListener('click',()=>showObjectives(true));
  box.querySelector('[data-job-keep]')?.addEventListener('click',()=>showObjectives(false));
  box.querySelector('[data-job-cancel-yes]')?.addEventListener('click',()=>{
    const result=jobs.cancel();renderBagCount();refreshWorld();showObjectives(false,result.message);
  });
  box.querySelector('[data-job-keep],[data-job-track]')?.focus({preventScroll:true});
}
// The barrier of each gate is solid unless she holds a ticket not yet used outbound (and the route runs).
let barriersOpen=null;
function syncGateBarriers(force=false){
  const service=stats.streaming?.ferry;if(!service?.barriers)return;
  const open=canBoard(gameState);
  if(!force&&open===barriersOpen)return;
  barriersOpen=open;service.setGatesOpen(open);
  for(const b of service.barriers){if(open&&b.available)stats.physicalObstacles.remove(b.obstacle.id);else stats.physicalObstacles.add(b.obstacle);}
}
function showFerry(from){
  if(manager.loading||modalOpen||mapOpen||metroBusy||ferryBusy||farewellRide)return;
  if(from.kind==='counter'){if(frozenAction())return;buyFerryTicket();return;}
  // A gate lets her through only with a valid ticket, and only to an island that is running.
  if(from.kind==='gate'){
    if(!from.available){showToast(GATE_ROUTE_CLOSED(from.name),4000);return;}
    if(!canBoard(gameState)){showToast(ticketStatus(gameState)==='none'?GATE_CLOSED_NO_TICKET:'Your ticket is already in use: it brings you back from the island.',4500);return;}
  }
  const carrier=from.kind==='gate'?ferryTerminalById(ferryTerminals,from.carrier):from;
  if(!carrier||!ferryTransport?.open(carrier))return;
  showModal(from.kind==='gate'?gateMarkup(from):ferryMarkup(from));
  for(const button of $('modal-content').querySelectorAll('[data-ferry-go]'))button.onclick=()=>travelFerry(carrier.id,button.dataset.ferryGo);
}
// Land candidates of a route's arrival, tested like the subway exits: walkable, loaded, with a ground height.
function ferryLanding(route){
  const a=route.arrival,ok=([x,z])=>stats.canWalk(x,z,character.collisionRadius)&&streaming().sectorReady(sectorId(x,z))&&Number.isFinite(stats.standAt?.(x,z)??stats.terrain?.at(x,z));
  // The camera must have room too (not against a wall, not under a roof): she is never put where she is hidden.
  const roomy=([x,z])=>{const y=stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0;
    return !resolveGameplayCamera([x,y+character.cameraTargetHeight,z],{...current,yaw:a.yaw},stats,null,0,cameraSettings).diagnostics.excessiveProximity;};
  const list=[a.spawn,...a.candidates].filter(ok);
  const point=list.find(roomy)??list[0];
  if(!point){console.warn('Ferry landing rejected',[a.spawn,...a.candidates.slice(0,6)].map(([x,z])=>({x:+x.toFixed(1),z:+z.toFixed(1),walk:stats.canWalk(x,z,character.collisionRadius),ready:streaming().sectorReady(sectorId(x,z)),h:stats.standAt?.(x,z)??stats.terrain?.at(x,z)})));return null;}
  const [x,z]=point;return {x,z,y:stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0,yaw:a.yaw};
}
const streaming=()=>stats.streaming;
function setupFerry(){
  const service=stats.streaming?.ferry;
  if(!service?.terminals?.length){ferryTransport=null;return;}
  let target=null,origin=null;
  const fadeText=t=>{$('transition-stage').textContent=t;};
  ferryTransport=createFerryTransport({seconds:FERRY_TRAVEL_SECONDS,effects:{
    async board(route){
      await manager.fade(true,'Ferry · '+route.name);
      fadeText('Boarding');
      origin=ferryTerminalById(ferryTerminals,route.from);
      // The boat lies at the origin berth (the service moves her there if she was left at the other end).
      service.dock(boatSide(route.from));
      avatar.resetMotion();
      const deck=rideDeckPoint();
      if(!deck)throw new Error('No boat at this dock.');
      avatar.root.position.set(deck.x,deck.y,deck.z);
      const heading=stats.streaming?.ferry.vessel.root.rotation.y;
      avatar.root.rotation.y=heading;rideHeading=heading;current.yaw=view.yaw=rideYaw(heading);coupledRig.reset(current.yaw);
      // A wider view of the boat while she is carried; her own camera distance comes back when she steps off.
      rideSavedDistance??=current.distance;current.distance=Math.max(current.distance,RIDE_DISTANCE);
      rideSavedMax??=cameraSettings.maxDistance;cameraSettings.maxDistance=RIDE_MAX_DISTANCE;
      rideSavedPitch??=current.pitch;current.pitch=Math.max(current.pitch,.3);
      Object.assign(view,current);cameraClearance=null;
      ferryBusy=true;
      $('ferry-ride-label').textContent=route.name;$('ferry-ride').classList.remove('hidden');
      await manager.fade(false,'Ferry');
    },
    pose({x,z,yaw}){service.pose({x,z,yaw});},
    async preload(route){
      target=route.arrival;
      await streaming().primeSurroundings?.(target.spawn,{report:()=>{}});
    },
    async dock(route){
      await manager.fade(true,'Arriving · '+route.name);
      fadeText('Docking');
      service.dock(boatSide(route.to));
      $('ferry-ride').classList.add('hidden');
    },
    async disembark(route){
      await streaming().primeSurroundings?.(route.arrival.spawn,{report:({done,total})=>{if(total)fadeText(`Preparing the dock · ${done} of ${total} sections`);}});
      const spot=ferryLanding(route);
      if(!spot)throw new Error('No safe landing at '+route.id);
      avatar.root.position.set(spot.x,spot.y,spot.z);
      avatar.root.rotation.y=current.yaw=view.yaw=spot.yaw;avatar.resetMotion();
      Object.assign(view,current);recentering.reset();coupledRig.reset(spot.yaw);cameraClearance=null;
      endRideCamera();Object.assign(view,current);
      streaming().update?.([spot.x,spot.z],[0,0]);
      ferryBusy=false;
      // Back on the mainland: the ticket and its return entitlement expire together.
      if(isIslandDock(route.from)&&completeReturn(gameState)){renderBagCount();syncGateBarriers();}
      gameState.save();
      await manager.fade(false,'Ferry');
    },
    done(route){showToast('Arrived at '+route.name+'.',4000);ferryTransport.acknowledge();},
    async recover({terminal}){
      // Back to the terminal's own landing, validated; the fade always ends.
      try{
        const t=terminal??origin??ferryTerminals[0];
        const fall=[...(t.routes[0]?.arrival?.candidates??[]),t.anchor].find(([x,z])=>stats.canWalk(x,z,character.collisionRadius));
        if(fall){avatar.root.position.set(fall[0],stats.standAt?.(...fall)??stats.terrain?.at(...fall)??0,fall[1]);avatar.resetMotion();}
        service.dock(t.side==='island'?(t.destination??'centre-island'):'mainland');
      }catch(e){console.error('Ferry landing fallback failed:',e);}
      endRideCamera();ferryBusy=false;$('ferry-ride').classList.add('hidden');
      try{await manager.fade(false,'Ferry');}catch{}
      showToast('The ferry trip is not available right now. Try again.',4000);
    },
    visibility(hidden){previous=performance.now();void hidden;},
  }});
  $('ferry-skip').onclick=()=>ferryTransport.skip();
  document.addEventListener('visibilitychange',()=>ferryTransport?.setHidden(document.hidden));
}
async function travelFerry(terminalId,destinationId){
  const terminal=ferryTerminalById(ferryTerminals,terminalId);
  const trip=ferryTrip(terminal,destinationId,{loaded:()=>true});
  if(!trip.ok){showToast(trip.reason,3000);return;}
  if(ferryTransport.isBusy())return;
  // Outbound: the ticket is kept as the way back (spec 0075); it only expires once she is back on the mainland.
  const outbound=Boolean(trip.route.needsTicket);
  if(outbound&&!boardTicket(gameState)){showToast(GATE_CLOSED_NO_TICKET,4500);return;}
  renderBagCount();syncGateBarriers();
  closeModal();controls.reset();hideToast();$('action-wrap').classList.add('hidden');nearFerry=null;
  ferryBusy=true;
  const result=await ferryTransport.start(trip.route);
  if(!result.ok&&ferryTransport.state==='idle')ferryBusy=false;
  // A trip that did not happen leaves the ticket as it was.
  if(!result.ok&&outbound){undoBoard(gameState);renderBagCount();syncGateBarriers();}
}
// Spec 0238: the subway always offers every built, connected station, regardless of earlier visits.
function showMetro(from){
  if(manager.loading||modalOpen||mapOpen||metroBusy)return;
  void preloadSubwayTravel(); // spec 0112
  gameState.markStationVisited(from.id); // spec 0180: standing at its portal counts as a visit
  showModal(metroMarkup([...metroStations,...REGION_STATIONS],from.id,gameState.hasVisitedStation,{requireDiscovery:false}));
  subwayView='travel';
  bindMetroMap($('modal-content'),{onTravel:to=>travelMetro(from.id,to)});
}
// Spec 0180: the map of the tutorial, opened at home before the city exists: the subway diagram only, nothing to choose, no missions.
function showTutorialMap(){
  if(manager.loading||modalOpen||mapOpen)return;
  showModal(metroMarkup(tutorialStations(),null,gameState.hasVisitedStation,{viewOnly:true}));
  subwayView='map';
  bindMetroMap($('modal-content'),{onTravel:()=>{}});
}
// Spec 0112: the trip has its own screen, written for the two stations.
const subwayTravel=createSubwayTravel($('app'));
async function travelMetro(fromId,toId){
  const to=[...metroStations,...REGION_STATIONS].find(s=>s.id===toId);
  const trip=to&&subwayTrip(fromId,toId,Object.fromEntries([...metroStations,...REGION_STATIONS].map(s=>[s.id,s.name])));
  if(!trip||metroBusy||manager.loading)return;
  metroBusy=true;closeModal();controls.reset();hideToast();
  $('action-wrap').classList.add('hidden');nearMetro=null;
  let message;
  const streaming=stats.streaming;
  try{
    await subwayTravel.open(trip);
    // Spec 0131: Woodbine opens another region, Woodbine Beach; the trip screen stays over its loading.
    if(to.region){
      gameState.markStationVisited(to.id);
      subwayTravel.report({done:1,total:4});
      await manager.load(to.region.id,to.region.entry,{keepProgress:true});
      subwayTravel.report({done:3,total:4});
      boundaryToastAt=performance.now();
      await subwayTravel.arrive();
      message='Arrived at Woodbine Beach. The lake is just ahead.';
      return;
    }
    // The sectors around the exit are built before she stands there (no pop-in, no void).
    await streaming?.primeSurroundings?.(to.destination,{report:subwayTravel.report});
    const bloorExit=to.source==='0018';
    const arrivalYaw=bloorExit?to.heading+Math.PI/2:to.heading;
    const canopy=to.id==='high-park-station'&&world.features.find(f=>f.stationPart==='canopy');
    const arrival=findMetroExit(to,{
      canWalk:(x,z,r)=>stats.canWalk(x,z,r)&&(!canopy||!overlapsPolygon([x,z],canopy.points,2)),
      height:(x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z),
      visible:(x,y,z)=>{
        const camera=resolveGameplayCamera([x,y+character.cameraTargetHeight,z],
          {...current,yaw:arrivalYaw},stats,null,0,cameraSettings);
        return !camera.diagnostics.excessiveProximity&&(!bloorExit||
          (camera.pitch<=current.pitch+.05&&camera.distance>=current.distance*.9));
      },
      sectorReady:(x,z)=>streaming.sectorReady(sectorId(x,z)),
    });
    if(!arrival)throw new Error('No safe subway exit at '+to.id);
    const [x,y,z]=arrival;
    avatar.root.position.set(x,y,z);
    avatar.root.rotation.y=current.yaw=arrivalYaw;avatar.resetMotion();
    Object.assign(view,current);recentering.reset();coupledRig.reset(arrivalYaw);cameraClearance=null;
    streaming?.update?.([x,z],[0,0]);
    gameState.markStationVisited(to.id); // spec 0180: it lights up on the diagram
    gameState.save();
    await subwayTravel.arrive();
    message=`Arrived at ${to.name}.`;
  }catch(error){console.error('Metro travel failed:',error);message='The subway trip is not available right now. Try again.';}
  finally{
    try{await subwayTravel.close();}finally{metroBusy=false;}
    showToast(message,4000);
  }
}
// Spec 0064: "Correr sozinho" holds forward + run so the run can be inspected and photographed
// hands-free. Any key or pointer press hands control back.
let autoRun=false;
function setAutoRun(on){
  if(on===autoRun)return;
  autoRun=on;
  for(const key of ['w','shift'])on?inputs.keys.add(key):inputs.keys.delete(key);
}
window.addEventListener('pointerdown',()=>setAutoRun(false),true);
window.addEventListener('keydown',e=>{
  setAutoRun(false);
  const key=e.key.toLowerCase();
  if(key==='escape'){const wasOpen=modalOpen||mapOpen;closeModal();toggleMap(false);if(!wasOpen&&!e.repeat&&!manager.loading)showConfig();return;}
  const editing=e.target.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]');
  if(editing||e.ctrlKey||e.metaKey||e.altKey||key===' '&&runModeButtons.includes(e.target))return;
  adminCode(e.key);
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();
  if(manager.loading||modalOpen)return;
  if(mapOpen){
    if(key==='m'&&!e.repeat)toggleMap(false);
    const direction=mapPanKeys[key];
    if(direction)panExpandedMap(...direction);
    return;
  }
  if(speedPanel.shortcut(e))return;
  if(key==='j'){showAlbum();return;}if(key==='i'){showBag();return;}if(key==='h'){showHelp();return;}if(key==='o'){showObjectives();return;}if(key==='m'){if(!e.repeat)toggleMap();return;}
  if(key==='c'){if(!e.repeat)requestRecenter();return;}
  if(key==='e'){if(!e.repeat)void interact();return;}
  inputs.keys.add(key);
});
window.addEventListener('keyup',e=>inputs.keys.delete(e.key.toLowerCase()));
// Any input at all counts as activity for the idle cycle; the frame
// loop consumes the flag. Hovering the mouse does not.
let playerActive=false;
const markActive=()=>{playerActive=true;};
for(const type of ['keydown','pointerdown','wheel','touchstart'])addEventListener(type,markActive,{capture:true,passive:true});
addEventListener('pointermove',e=>{if(e.buttons)playerActive=true;},{capture:true,passive:true});
const controls=bindGameControls({canvas:renderer.domElement,joystick:$('joystick'),stick:$('stick'),
  inputs,camera:current,settings:cameraSettings,enabled:()=>!manager.loading&&!modalOpen&&!mapOpen,
  onCameraInput:yawDelta=>usesCoupledRig()?coupledRig.orbitManually(yawDelta):recentering.manualInput()});
$('btn-recenter').addEventListener('click',requestRecenter);
for(const button of runModeButtons)button.addEventListener('click',()=>{
  if(!manager.active||manager.loading||modalOpen||mapOpen)return;
  inputs.runMode=!inputs.runMode;
  for(const control of runModeButtons)control.setAttribute('aria-pressed',String(inputs.runMode));
  renderMoveMode();
});
// Spec 0160: the bottom right control says how she moves; the run icon is also the run switch.
let moveModeShown='';
function renderMoveMode(){
  const held=inputs.keys.has('shift')||inputs.runTouch,running=inputs.runMode||held;
  const key=running?(inputs.runMode?'run-toggle':'run-held'):'walk';
  if(key===moveModeShown)return;moveModeShown=key;
  $('move-mode-label').textContent=running?'Running':'Walking';
  $('move-mode-hint').textContent=running?(inputs.runMode?(touchHud.matches?'Tap ↟ to Walk':'Click to Walk'):'Release Shift to Walk'):(touchHud.matches?'Tap ↟ to Run':'Shift to Run');
  $('btn-run-mode').classList.toggle('running',running);
}
const speedPanel=bindSpeedPanel($('speed-panel'),player,{minimized:true,enabled:adminOn});
function syncAdminControls(){
  speedPanel.syncAccess();
  if(!adminOn()&&gameClock.held)gameClock.setHour(gameClock.hour,{hold:false});
  snowTheme.set(snowWanted());
}
syncAdminControls();
function resetTiming(){controls.reset();coupledRig.endKeyboardGesture();avatar.resetMotion();previous=performance.now();accum=frameCounter=0;}
window.addEventListener('blur',resetTiming);
document.addEventListener('visibilitychange',resetTiming);
// Spec 0019: the map frames 1.6 km around her, or the whole corridor (Keele to Union).
let mapRadius=800,navigation=null,navigationGraph=null,navigationWorld=null,navigationAt=null;
let navigationPending=false,navigationRequest=0,navigationTicketStatus=null;
function stopNavigationWorker(){
  navigationGraph?.terminate();
  navigationGraph=null;
  navigationPending=false;
  navigationRequest++;
}
function showStreetName(name){
  if(name===streetShown)return;
  streetShown=name;
  const label=$('street-name');label.textContent=name??'';label.hidden=!name;
}
function updateStreetName(position,now){
  if(!streetNamer||now-streetCheckedAt<180)return; // a few checks a second are plenty at walking speed
  streetCheckedAt=now;showStreetName(streetNamer.at(position));
}
function updateNavigation(position){
  if(world?.home)return; // the route outside waits for her
  if(navigationWorld!==world){
    stopNavigationWorker();
    const previousTarget=navigation?.target,wasHint=Boolean(previousTarget?.hint);
    navigation=null;navigationWorld=world;navigationAt=null;
    // Spec 0210: a hint's route follows her through the High Park gate (and back): it is worked out again for the new world.
    if(previousTarget?.cityIntro&&cityIntro.active())ensureCityIntroObjective();
    const objective=mainObjective.target();
    const next=wasHint&&hints.phase()==='active'?hintTarget():
      previousTarget?.objective&&objective?.id===previousTarget.id?objectiveRouteTarget():null;
    if(next)navigation={target:next,points:null,steps:['Calculating route…']};
  }
  // Spec 0246: purchasing/discarding a ticket changes the next leg even while standing still.
  const currentTicket=ticketStatus(gameState);
  if(navigationTicketStatus!==currentTicket){navigationTicketStatus=currentTicket;stopNavigationWorker();navigationAt=null;}
  // Spec 0130: arriving at the chosen place takes the route, the minimap ring and the instruction card away.
  if(navigation&&!navigation.target.job&&!navigation.target.cityIntro&&!navigation.target.regionExit&&navigation.target.destination&&
    Math.hypot(position[0]-navigation.target.destination[0],position[1]-navigation.target.destination[1])<=Math.max(10,navigation.target.arrivalRadius??0)){
    const wasPin=navigation.target.pin;
    stopNavigationWorker();navigation=null;navigationAt=null;minimapFrame=null;
    if(wasPin&&previousNavigation){navigation={target:previousNavigation,points:null,steps:['Calculating route…']};previousNavigation=null;}
  }
  if(!navigation){
    if(navigationGraph)stopNavigationWorker();
    if(!$('navigation-hud').hidden)renderNavigationSteps();
    return;
  }
  // Spec 0183: close to the destination the steps are refreshed sooner (a 14 m step used to stay on the panel while she stood on the spot).
  const toTarget=navigation.target.destination?Math.hypot(position[0]-navigation.target.destination[0],position[1]-navigation.target.destination[1]):Infinity;
  if(toTarget<=2.5){
    const here=navigation.target.regionExit?exitInstruction(navigation.target):`You have arrived at ${navigation.target.name}.`;
    if(navigation.steps?.[0]!==here){navigation.steps=[here];renderNavigationSteps();}
    return;
  }
  if(navigationPending)return;
  if(navigationAt&&Math.hypot(position[0]-navigationAt[0],position[1]-navigationAt[1])<(toTarget<30?1.5:8))return;
  if(!navigationGraph){
    navigationGraph=new Worker(new URL('./map-navigation.worker.js',import.meta.url),{type:'module'});
    navigationGraph.postMessage({
      type:'initialize',
      world:{bbox:world.bbox,features:[...world.features.filter(f=>f.kind==='path'),...islandWalks(world.city?.waterfront)], // spec 0230: the islands' own walks
        
        city:{sectors:world.city?.sectors,overview:world.city?.overview}},
      stations:metroStations,
      services:transitServices({streetcarLines:world.city?.streetcarLines??[]}), // spec 0216: the buses and streetcars the route may use
      ferry:{...ferryNavigationStops(ferryTerminals),terminal:{name:'Jack Layton Ferry Terminal',destination:arrivalList.find(a=>a.id==='jack-layton-ferry-terminal')?.destination??null},
        docks:['centre-island-dock','hanlans-point-dock','wards-island-dock'].map(id=>arrivalList.find(a=>a.id===id)).filter(Boolean).map(a=>({name:a.full,destination:a.destination}))}, // spec 0199 and 0230
    });
    navigationGraph.onmessage=({data})=>{
      if(data.id!==navigationRequest)return;
      navigationPending=false;
      if(!navigation)return;
      if(data.error){
        navigation.steps=['Route calculation could not finish. Select the destination to try again.'];
      }else {Object.assign(navigation,data.result);navigation.steps=regionRouteSteps(navigation.target,navigation.steps);}
      minimapFrame=null;
      renderNavigationSteps();
      if(mapOpen)drawExpandedMap();
    };
    navigationGraph.onerror=()=>{
      stopNavigationWorker();
      if(navigation){
        navigation.steps=['Route calculation could not finish. Select the destination to try again.'];
        renderNavigationSteps();
      }
    };
  }
  navigationAt=[...position];
  navigationPending=true;
  navigationGraph.postMessage({type:'plan',id:++navigationRequest,position:[...position],
    target:{id:navigation.target.id,name:navigation.target.routeName??navigation.target.name,destination:navigation.target.destination,walkOnly:Boolean(navigation.target.walkOnly)},money:economy.balance(),ferryTicket:currentTicket});
}

$('navigation-clear').addEventListener('click',()=>{
  stopNavigationWorker();navigation=null;navigationAt=null;minimapFrame=null;
  renderNavigationSteps();if(mapOpen)drawExpandedMap();
});
function renderNavigationSteps(){
  $('navigation-clear').hidden=!navigation;
  for(const id of ['navigation-hud','navigation-map']){
    const element=$(id);
    element.hidden=!navigation;
    if(!navigation){element.replaceChildren();continue;}
    const title=document.createElement('strong');title.textContent=navigation.target.name;
    const list=document.createElement('ol');
    for(const step of navigation.steps??[]){
      const item=document.createElement('li');item.textContent=step;list.append(item);
    }
    element.replaceChildren(title,list);
  }
}

// Spec 0221: the big Toronto map opens about 7 km from the middle to the edge (Hanlan's Beach to Dundas on a laptop), centred on the character.
const OPENING_MAP_RADIUS=7250;
let mapZoom='corridor',mapCenter=null,mapView=null,mapDrag=null,mapDrawQueued=false;
const expandedCanvas=$('map-canvas');
let mapDragged=false;
const mapPanKeys={arrowleft:[64,0],arrowright:[-64,0],arrowup:[0,64],arrowdown:[0,-64]};
function panExpandedMap(dx,dy){
  settleMapWheel();
  if(!mapOpen||mapZoom!=='local'||!mapView?.center)return;
  const [x,z]=mapCenter??mapView.center;
  mapCenter=[x-dx/mapView.scale,z-dy/mapView.scale];
  if(mapDrawQueued)return;
  mapDrawQueued=true;
  requestAnimationFrame(()=>{
    mapDrawQueued=false;
    if(mapOpen)drawExpandedMap();
  });
}
expandedCanvas.addEventListener('pointerdown',event=>{
  settleMapWheel();
  if(!expandedCanvas.classList.contains('pannable')||mapDrag||event.button!==0)return;
  mapDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  mapDragged=false;
  expandedCanvas.setPointerCapture(event.pointerId);
  expandedCanvas.classList.add('dragging');
});
expandedCanvas.addEventListener('pointermove',event=>{
  if(mapDrag?.id!==event.pointerId)return;
  if(Math.hypot(event.clientX-mapDrag.x,event.clientY-mapDrag.y)>2)mapDragged=true;
  panExpandedMap(event.clientX-mapDrag.x,event.clientY-mapDrag.y);
  mapDrag.x=event.clientX;
  mapDrag.y=event.clientY;
});
expandedCanvas.addEventListener('lostpointercapture',event=>{
  if(mapDrag?.id!==event.pointerId)return;
  mapDrag=null;
  expandedCanvas.classList.remove('dragging');
});
$('map-recenter').addEventListener('click',()=>{
  mapCenter=null;
  drawExpandedMap();
  $('close-map').focus({preventScroll:true});
});
function syncMapZoomButton(){
  $('map-zoom').textContent=mapZoom==='local'?'Whole map':'Near you';
  $('map-zoom').setAttribute('aria-pressed',String(mapZoom==='corridor'));
}
function syncMapZoom(){syncMapZoomButton();drawExpandedMap();}
function setMapZoom(zoom){mapZoom=zoom;syncMapZoom();}
$('map-zoom').addEventListener('click',()=>setMapZoom(mapZoom==='local'?'corridor':'local'));
expandedCanvas.addEventListener('click',event=>{
  if(mapDragged){mapDragged=false;return;}
  if(!mapOpen||!mapView)return;
  const rect=expandedCanvas.getBoundingClientRect();
  if(adminOn()){askAdminTravel(mapView.pointAt(event.clientX-rect.left,event.clientY-rect.top));return;}
  const target=mapView.targetAt(event.clientX-rect.left,event.clientY-rect.top);
  if(!target)return;
  selectMapTarget(target,{toggle:true});
});
// Spec 0224: admin mode. A tap on the open map asks to travel to the nearest street; she is put on a free spot of that street.
const adminConfirm=createConfirm($('app'));
const adminCode=createCodeWatcher(ADMIN_CODE,()=>{
  if(settings.get('adminUnlocked'))return;
  settings.set('adminUnlocked',true);showToast('Admin mode is now listed in Config.',4000);
});
let adminTraveling=false;
async function askAdminTravel(point){
  if(!point||adminTraveling||manager.loading||metroBusy||ferryBusy||farewellRide)return;
  const built=(x,z)=>world.bbox[0]<=x&&x<=world.bbox[2]&&world.bbox[1]<=z&&z<=world.bbox[3]||(world.city?.sectors??[]).some(r=>r.status==='playable'&&x>=r.bounds[0]&&x<=r.bounds[2]&&z>=r.bounds[1]&&z<=r.bounds[3]);
  const street=nearestStreet(world.city?.overview?.roads,point,3000,built);
  if(!street){showToast('No street is near that spot.',3000);return;}
  const where=street.name||'the nearest street',gap=Math.round(street.distance);
  const yes=await adminConfirm.ask({title:`Travel to ${where}?`,body:gap>5?`Admin mode: you will be placed on the street about ${gap} m from the spot you picked.`:'Admin mode: you will be placed on that street.',yes:'Travel'});
  if(yes)await adminTravel(street);
}
async function adminTravel(street){
  if(adminTraveling)return;adminTraveling=true;
  metroBusy=true; // the frame loop leaves the streaming alone while she is carried, as on a subway trip
  let spot=null;
  try{
    toggleMap(false);controls.reset();hideToast();
    await manager.fade(true,'Travelling');
    await streaming()?.primeSurroundings?.(street.point,{report:()=>{}});
    const ready=([x,z])=>stats.canWalk(x,z,character.collisionRadius)&&(streaming()?.sectorReady?.(sectorId(x,z))??true)&&Number.isFinite(stats.standAt?.(x,z)??stats.terrain?.at(x,z));
    const found=standingCandidates(street.point).find(ready);
    if(!found)console.warn('Admin travel: no free spot',street.point.map(v=>+v.toFixed(1)),{walk:stats.canWalk(street.point[0],street.point[1],character.collisionRadius),ready:streaming()?.sectorReady?.(sectorId(street.point[0],street.point[1])),prime:typeof streaming()?.primeSurroundings,h:stats.standAt?.(street.point[0],street.point[1])??stats.terrain?.at(street.point[0],street.point[1])});
    if(found){
      const [x,z]=found,yaw=Math.atan2(-street.direction[0],-street.direction[1]);
      avatar.root.position.set(x,stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0,z);
      avatar.root.rotation.y=current.yaw=view.yaw=yaw;avatar.resetMotion();
      Object.assign(view,current);recentering.reset();coupledRig.reset(yaw);cameraClearance=null;
      streaming()?.update?.([x,z],[0,0]);spot=found;
    }
  }catch(error){console.error('Admin travel failed:',error);}
  finally{
    try{await manager.fade(false,'Travelling');}catch{}
    adminTraveling=false;metroBusy=false;
  }
  showToast(spot?`You are on ${street.name||'the street'}.`:'Could not stand there. Try another spot.',3500);
}
function selectMapTarget(target,{toggle=false}={}){
  if(target.remote){showBeachRoute();return;}
  stopNavigationWorker();
  navigation=toggle&&navigation?.target.id===target.id?null:{target,points:null,steps:['Calculating route…']};
  navigationAt=null;minimapFrame=null;
  renderNavigationSteps();
  updateNavigation([avatar.root.position.x,avatar.root.position.z]);
  drawExpandedMap();
}
// Spec 0199: "Nearest subway" on the open map: the station closest to her (the ones she can enter) gets the walking route, and the map centres on it.
function nearestMetroTarget([x,z]){
  const open=metroStations.filter(s=>s.ready&&s.destination);
  const station=open.sort((a,b)=>Math.hypot(a.destination[0]-x,a.destination[1]-z)-Math.hypot(b.destination[0]-x,b.destination[1]-z))[0];
  return station?{id:'metro:'+station.id,name:station.name+' station',full:station.name+' station',destination:station.destination,entrance:station.destination,
    arrivalRadius:4,walkOnly:true,metro:true}:null;
}
$('map-nearest-metro').addEventListener('click',()=>{
  const target=nearestMetroTarget([avatar.root.position.x,avatar.root.position.z]);
  if(!target){showToast('No subway station is open near here yet.',4000);return;}
  mapCenter=[...target.entrance];mapRadius=450;
  selectMapTarget(target);
  setMapZoom('local');
});
// Spec 0131: the beach is a separate scene; the map shows the way there instead of a walking route.
function showBeachRoute(){
  navigation=null;stopNavigationWorker();renderNavigationSteps();
  const title=document.createElement('strong');title.textContent='Woodbine Beach';
  const list=document.createElement('ol');
  for(const step of ['Walk into any subway entrance (a glowing portal at a station).','On the subway map, pick Woodbine Station on Line 2.','The ride ends on the sand at Woodbine Beach, a few steps from the lake.']){
    const item=document.createElement('li');item.textContent=step;list.append(item);
  }
  const panel=$('navigation-map');panel.replaceChildren(title,list);panel.hidden=false;drawExpandedMap();
}
// Spec 0108: a searchable list of places (nearest first), so the map never needs a lucky click on a tiny marker.
function renderMapPlaces(){
  const query=$('map-search').value.trim().toLowerCase(),[px,pz]=[avatar.root.position.x,avatar.root.position.z];
  const rows=[...arrivalList,WOODBINE_TARGET].filter(a=>!query||(a.full+' '+(a.address??'')).toLowerCase().includes(query))
    .map(a=>({a,d:Math.hypot(a.entrance[0]-px,a.entrance[1]-pz)})).sort((x,y)=>x.d-y.d).slice(0,query?40:10);
  const items=rows.map(({a,d})=>{
    const item=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.dataset.id=a.id;
    const name=document.createElement('span');name.textContent=(hasArrived(a.id)?'✓ ':'')+a.full;
    const far=document.createElement('small');far.textContent=d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1)+' km';
    button.append(name,far);item.append(button);return item;
  });
  if(!items.length){const empty=document.createElement('li');empty.className='empty';empty.textContent='No place matches.';items.push(empty);}
  $('map-places').replaceChildren(...items);
}
$('map-search').addEventListener('input',renderMapPlaces);
renderPlaceKey($('map-place-key')); // spec 0130: the key shows the same badges as the map
$('map-places').addEventListener('click',event=>{
  const id=event.target.closest('button')?.dataset.id;
  if(id==='woodbine-beach'){showBeachRoute();return;}
  const target=arrivalList.find(a=>a.id===id);
  if(!target)return;
  mapCenter=[...target.entrance];mapRadius=450;
  selectMapTarget(target);
  setMapZoom('local');
});
function zoomMap(factor){
  settleMapWheel();
  if(!mapView||!world.city?.corridor)return;
  const rect=expandedCanvas.getBoundingClientRect();
  if(mapZoom==='corridor'){
    if(factor>=1)return;
    // Spec 0108: the first + on the whole map zooms in on the character, not on the middle of the city.
    mapCenter=[avatar.root.position.x,avatar.root.position.z];mapRadius=Math.max(MIN_RADIUS,Math.min(3000,mapView.radius*factor));setMapZoom('local');return; // spec 0109: 3 km, the step it had before the map reached Sheppard
  }
  applyMapView(zoomView(mapView,factor,0,0,wholeMapRadius(rect)));
  syncMapZoom();
}
function applyMapView(view){
  mapZoom=view?'local':'corridor';
  mapCenter=view?.center??null;
  if(view)mapRadius=view.radius;
}
// Zooming out past the whole map returns to it.
function wholeMapRadius({width,height}){
  return mapWhole?.width===width&&mapWhole.height===height?mapWhole.radius:18000;
}
$('map-zoom-in').addEventListener('click',()=>zoomMap(.65));
$('map-zoom-out').addEventListener('click',()=>zoomMap(1/.65));
// Spec 0136: a full drawing of the map takes far longer than a frame, so while the wheel moves the last drawing
// is stretched once per frame, and the map is drawn again when the wheel rests (or now and then in a long zoom).
const mapPicture=document.createElement('canvas');
let mapWheel=null,mapWheelAt=-Infinity,mapDrawnAt=0,mapDrawCost=0,mapWhole=null;
expandedCanvas.addEventListener('wheel',event=>{
  if(!mapOpen||!mapView||!world.city?.corridor)return;
  event.preventDefault();
  const now=performance.now(),rect=expandedCanvas.getBoundingClientRect();
  const factor=wheelFactor(event,{gap:now-mapWheelAt,height:rect.height});
  mapWheelAt=now;
  if(factor===1)return;
  if(!mapWheel&&mapZoom==='corridor'&&(factor>1||!mapView.pointAt(event.clientX-rect.left,event.clientY-rect.top)))return;
  if(!mapWheel){
    const from={center:mapView.center??mapView.middle,radius:mapView.radius,scale:mapView.scale};
    mapPicture.width=expandedCanvas.width;mapPicture.height=expandedCanvas.height;
    mapPicture.getContext('2d').drawImage(expandedCanvas,0,0);
    mapWheel={from,view:from,frame:0,timer:0};
  }
  const dx=event.clientX-rect.left-rect.width/2,dy=event.clientY-rect.top-rect.height/2;
  const view=zoomView(mapWheel.view,factor,dx,dy,wholeMapRadius(rect));
  applyMapView(view);syncMapZoomButton();
  if(!view){drawExpandedMap();return;}
  mapWheel.view=view;
  clearTimeout(mapWheel.timer);
  mapWheel.timer=setTimeout(settleMapWheel,140);
  mapWheel.frame||=requestAnimationFrame(()=>{
    if(!mapWheel)return;
    mapWheel.frame=0;
    if(!mapOpen)return;
    if(performance.now()-mapDrawnAt>Math.max(400,mapDrawCost*5))settleMapWheel();
    else drawPreview(expandedCanvas,mapPicture,mapWheel.from,mapWheel.view);
  });
},{passive:false});
function settleMapWheel(){if(mapWheel&&mapOpen)drawExpandedMap();}
function refreshMapDetail(){minimapFrame=null;if(mapOpen)drawExpandedMap();}
function drawExpandedMap(){
  if(mapWheel){clearTimeout(mapWheel.timer);cancelAnimationFrame(mapWheel.frame);mapWheel=null;}
  const drawStart=performance.now();
  ensureMapDetail(world,refreshMapDetail);
  $('map-zoom').classList.toggle('hidden',!world.city?.corridor);
  const known=stats.memoryPoints.filter(({memory})=>memoryAllowed(memory)&&gameState.state.discoveredMemories.includes(memory.id));
  const position=[avatar.root.position.x,avatar.root.position.z];
  updateNavigation(position);
  mapView=drawLocalMap(expandedCanvas,world,manager.active.portals,position,
    known.map(point=>point.position),arrivalList.map(a=>({...a,reached:hasArrived(a.id),next:false})),avatar.root.rotation.y,{zoom:mapZoom,center:mapCenter??position,radius:mapRadius,navigation,jobMarkers:worldMarkerList,travelMarkers:travelMarkers()});
  mapDrawnAt=performance.now();mapDrawCost=mapDrawnAt-drawStart;
  if(mapView&&mapZoom==='corridor'){const {width,height}=expandedCanvas.getBoundingClientRect();mapWhole={width,height,radius:mapView.radius};}
  expandedCanvas.classList.toggle('pannable',Boolean(mapView?.center));

  if(mapCenter&&mapView?.center)mapCenter=mapView.center;
  $('map-recenter').classList.toggle('hidden',!mapCenter||!mapView?.center);
}
// Spec 0116: where the travel portals stand, for the map: ready subway entrances, the ferry gates and docks, and the park gate.
let travelMarkerCache=null;
function travelMarkers(){
  if(travelMarkerCache?.world===world&&travelMarkerCache.ferry===ferryTerminals.length)return travelMarkerCache.list;
  const list=[];
  if(world.city){
    for(const s of metroStations)if(s.ready)for(const site of portalSites(s))list.push({at:portalAura(site).center,kind:'subway'});
    for(const t of ferryTerminals)if(t.aura&&t.ready&&(t.kind==='gate'||t.kind==='dock'))list.push({at:t.anchor,kind:'ferry'});
    for(const id of Object.keys(STOPS))list.push({at:standPoint(id),kind:'bus',name:STOPS[id].name+' · bus'}); // Spec 0204
  }
  travelMarkerCache={world,ferry:ferryTerminals.length,list};return list;
}
const minimapButton=$('minimap-button'),minimapCanvas=$('minimap-canvas');
const minimapLayout=matchMedia('(min-width: 901px) and (min-height: 480px) and (pointer: fine)');
let minimapFrame=null,minimapNextUpdate=0,minimapReadyAt=null;
minimapLayout.addEventListener('change',()=>{minimapFrame=null;});
new ResizeObserver(()=>{minimapFrame=null;}).observe(minimapCanvas);
function updateMinimap(time){
  const visible=minimapLayout.matches&&!manager.loading&&!world?.home;
  minimapButton.classList.toggle('hidden',!visible);
  if(!visible||modalOpen||mapOpen||time<minimapNextUpdate)return;
  // Spec 0108: the 11 MB map layer waits until the scene has been running a few seconds (the overview streets draw meanwhile).
  minimapReadyAt??=time+5000;
  if(time>=minimapReadyAt)ensureMapDetail(world,refreshMapDetail);
  minimapNextUpdate=time+30; // spec 0137: the map turns with the view, so it follows at up to 30 times a second
  const {x,z}=avatar.root.position,yaw=avatar.root.rotation.y,up=view.yaw;
  updateNavigation([x,z]);
  if(minimapFrame?.world===world&&Math.hypot(x-minimapFrame.x,z-minimapFrame.z)<.5&&
    Math.abs(angleDelta(yaw,minimapFrame.yaw))<.02&&Math.abs(angleDelta(up,minimapFrame.up))<.005)return;
  const nearbyPlaces=arrivalList.filter(a=>a.entrance&&Math.abs(a.entrance[0]-x)<260&&Math.abs(a.entrance[1]-z)<260).map(a=>({...a,reached:hasArrived(a.id)}));
  drawLocalMap(minimapCanvas,world,manager.active.portals.filter(p=>p.id==='woodbine-beach:toronto'),[x,z],[],nearbyPlaces,yaw,{zoom:'minimap',up,navigation,jobMarkers:worldMarkerList,travelMarkers:travelMarkers()});
  minimapFrame={world,x,z,yaw,up};
}
function requestRecenter(){
  if(manager.loading||modalOpen||mapOpen)return;
  if(usesCoupledRig()){
    const [right,forward]=keyboardMovement(inputs.keys);
    if(!right)coupledRig.align({keepKeyboard:forward!==0});
  }else recentering.request(movementInput(inputs)[0],avatar.root.rotation.y);
}
let cameraClearance=null,reviewCameraOverride=null;
let thumbsUpReviewCamera=null;
const backpackActions=[
  {id:'btn-backpack-remove',label:'Take off backpack',description:'Take the backpack off gently',available:()=>avatar.canRemoveBackpack,play:()=>avatar.removeBackpack()},
  {id:'btn-backpack-wear',label:'Put on backpack',description:'Put the backpack on your shoulders',available:()=>avatar.canWearBackpack,play:()=>avatar.wearBackpack()},
];
const approvedActions=[
  ...backpackActions,
  {id:'btn-wave',label:'Wave',description:'Wave goodbye',available:()=>avatar.canPlayIdleAction,play:()=>avatar.playWave()},
  {id:'btn-sit',label:'Sit',description:'Sit down',available:()=>avatar.canPlayIdleAction,play:()=>avatar.playSit()},
  {id:'btn-thumbs-up',label:'Thumbs up',description:'Give a thumbs up',available:()=>avatar.canPlayThumbsUp,play:()=>avatar.playThumbsUp()},
  {id:'btn-sleepy',label:'Sleepy',description:'Make a sleepy gesture',available:()=>avatar.canPlaySleepy,play:()=>avatar.playSleepy()},
];
// Spec 0064: the man's clips replace the approved gestures, one button per clip.
const manButtons=[...backpackActions,...manActions.map(({id,label,description})=>({id:'btn-man-'+id,label,description,available:()=>avatar.canPlayAction(id),play:()=>avatar.playAction(id)}))];
manButtons.push({id:'btn-man-autorun',label:'Auto run',description:'Run forward on its own',available:()=>true,
  play:()=>{setAutoRun(true);showToast('Auto running · tap or press a key to stop',4000);return true;}});
manButtons.push({id:'btn-man-runstill',label:'Run in place',description:'Running animation without moving. Tap again to stop',available:()=>true,
  play:()=>{const on=avatar.toggleHoldRun();showToast(on?'Running in place · open Actions and tap again to stop':'Running stopped',3500);return true;}});
const gestureActions=character.actions==='clips'?manButtons:approvedActions;
const gestureBlocked=()=>manager.loading||modalOpen||mapOpen||metroBusy||ferryBusy||farewellRide||ridingStreetcar();
function updateGestureActions(){
  if(!modalOpen)return;
  for(const {id,available} of gestureActions){
    const button=$(id);
    if(!button)continue;
    const disabled=manager.loading||metroBusy||ferryBusy||farewellRide||ridingStreetcar()||!available();
    if(button.disabled!==disabled)button.disabled=disabled;
  }
}
function playThumbsUpReview(frameCamera=false){
  if(gestureBlocked()||!avatar.playThumbsUp())return false;
  if(frameCamera){
    const {x,y,z}=avatar.root.position;
    const yaw=avatar.root.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
    const view={eye:[x+c*.62-s*2.22,y+1.66,z-s*.62-c*2.22],look:[x,y+1.23,z]};
    thumbsUpReviewCamera={view,previous:reviewCameraOverride};
    reviewCameraOverride=view;
  }
  return true;
}
// Review-only free camera for aerial evidence (docs/specs/0015); stripped from production.
if(reviewCapture)window.setReviewQuality=profile=>{if(!qualityProfiles[profile])throw new Error('Invalid profile.');quality=profile;applyQuality();return quality;};
if(reviewCapture)window.setReviewCamera=(eye,look)=>{reviewCameraOverride=eye&&look?{eye,look}:null;};
const target=new THREE.Vector3();
// Stage reproducible camera routes without changing the saved game or
// bypassing the scene transition. This hook is stripped from production.
if(reviewCapture)window.stageCameraReview=([x,z],yaw)=>{
  if(manager.loading||!(manager.active?.id==='high-park'||manager.active?.id==='woodbine-beach'||world.city)||world.mode!=='osm'||
    !stats.canWalk(x,z)||!Number.isFinite(yaw))throw new Error('Invalid High Park review pose.');
  avatar.root.position.set(x,stats.terrain?.at(x,z)??0,z);
  avatar.root.rotation.y=current.yaw=yaw;
  avatar.resetMotion();
  current.pitch=cameraSettings.pitch;current.distance=cameraSettings.distance;current.lookUp=0;
  Object.assign(view,current);
  recentering.reset();coupledRig.reset(yaw);
  cameraClearance=null;
};
if(reviewCapture){
  window.inspectCharacterRig=()=>avatar.rig?{joints:avatar.rig.joints,controls:avatar.rig.controls}:null;
  window.setCharacterRigPose=pose=>avatar.rig?.setPose(pose);
  window.reviewBackpack=putOn=>putOn?avatar.wearBackpack():avatar.removeBackpack();
  window.inspectBackpack=()=>avatar.diagnostics().backpack;
  window.reviewCharacterBlink=amount=>avatar.reviewBlink(amount);
  window.reviewManRun=time=>avatar.reviewRunAt(time);
  window.reviewManLayers=layers=>avatar.reviewLayers(layers);
  window.reviewManAction=(id,time)=>avatar.reviewActionAt(id,time);
  // Spec 0064: render now and count flat debug colours (red = caps/lining, green = inside of the shell).
  window.reviewLeak=({isolate=false,at=[]}={})=>{
    const scene=manager.active.scene,hidden=[],background=scene.background;
    // isolate: only the avatar, on a magenta background; magenta enclosed by the body = see-through holes.
    if (isolate) {
      for (const child of scene.children) if (child!==avatar.root && child.visible && !child.isLight) {child.visible=false;hidden.push(child);}
      scene.background=new THREE.Color(1,0,1);
    }
    renderer.render(scene,camera);
    for (const child of hidden) child.visible=true;
    scene.background=background;
    const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    let red=0,green=0,blue=0,rx=0,ry=0,gx=0,gy=0;
    for (let i=0;i<w*h;i++) {
      const r=px[i*4],g=px[i*4+1],b=px[i*4+2],x=i%w,y=h-1-Math.floor(i/w);
      if (r>200&&g<50&&b<50) {red++;rx+=x;ry+=y;}
      else if (g>200&&r<50&&b<50) {green++;gx+=x;gy+=y;}
      else if (b>200&&r<50&&g<50) blue++;
    }
    let holes=0,holeX=0,holeY=0;const regions=[];
    if (isolate) {
      const magenta=i=>px[i*4]>200&&px[i*4+1]<60&&px[i*4+2]>200,seen=new Uint8Array(w*h),queue=[];
      for (let x=0;x<w;x++) for (const y of [0,h-1]) {const i=y*w+x;if (magenta(i)&&!seen[i]) {seen[i]=1;queue.push(i);}}
      for (let y=0;y<h;y++) for (const x of [0,w-1]) {const i=y*w+x;if (magenta(i)&&!seen[i]) {seen[i]=1;queue.push(i);}}
      while (queue.length) {
        const i=queue.pop(),x=i%w,y=Math.floor(i/w);
        for (const j of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]) if (j>=0&&!seen[j]&&magenta(j)) {seen[j]=1;queue.push(j);}
      }
      for (let i=0;i<w*h;i++) if (magenta(i)&&!seen[i]) {holes++;holeX+=i%w;holeY+=h-1-Math.floor(i/w);}
      // Each enclosed region: size and box in % of the screen (y from the top).
      for (let i=0;i<w*h;i++) if (magenta(i)&&!seen[i]) {
        let n=0,x0=w,x1=0,y0=h,y1=0;seen[i]=1;queue.push(i);
        while (queue.length) {
          const k=queue.pop(),x=k%w,y=Math.floor(k/w);n++;
          x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
          for (const j of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]) if (j>=0&&!seen[j]&&magenta(j)) {seen[j]=1;queue.push(j);}
        }
        regions.push({n,box:[Math.round(x0/w*100),Math.round((h-1-y1)/h*100),Math.round(x1/w*100),Math.round((h-1-y0)/h*100)]});
      }
      regions.sort((a,b)=>b.n-a.n);
    }
    const colors=at.map(([x,y])=>{const i=((h-1-y)*w+x)*4;return [px[i],px[i+1],px[i+2]];});
    return {w,h,red,green,blue,holes,colors,regions:regions.slice(0,6),holeAt:holes?[Math.round(holeX/holes/w*100),Math.round(holeY/holes/h*100)]:null,redAt:red?[Math.round(rx/red/w*100),Math.round(ry/red/h*100)]:null,greenAt:green?[Math.round(gx/green/w*100),Math.round(gy/green/h*100)]:null};
  };
  window.playCharacterThumbsUp=playThumbsUpReview;
  window.inspectCollisionReview=(x,z,details=true)=>details?({probe:stats.canWalk.inspect(x,z),rejections:stats.collisionTrace,
    terrain:stats.terrain?.at(x,z),water:world.features.filter(f=>f.kind==='water').map(f=>({osmId:f.osmId,level:stats.terrain?.waterLevel(f.points)}))}):{probe:stats.canWalk.inspect(x,z)};
  window.inspectWorldObstacles=()=>stats.physicalObstacles.list();
  window.inspectTimHortonsStorefronts=()=>[...TIM_STOREFRONTS]; // spec 0198: the Tim Hortons whose own building draws their storefront
  // Spec 0019: meshes whose positions hold NaN (a broken builder input), by name and parent.
  window.inspectBrokenGeometry=()=>{const out=[];manager.active.scene.traverse(o=>{const p=o.geometry?.attributes?.position;
    if(p&&Array.prototype.some.call(p.array,v=>Number.isNaN(v)))out.push({name:o.name,parent:o.parent?.name,grand:o.parent?.parent?.name,count:p.count});});return out;};
  window.inspectSceneObject=(x=.5,y=.5)=>{
    const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);
    return ray.intersectObjects(manager.active.scene.children,true).slice(0,10).map(hit=>{
      const data=hit.object.userData,bounds=new THREE.Box3().setFromObject(hit.object);
      const feature=data.features?.find(f=>hit.faceIndex>=f.firstTriangle&&hit.faceIndex<f.firstTriangle+f.triangles);
      return {name:hit.object.name,metadata:feature??data,faceIndex:hit.faceIndex,
        material:[].concat(hit.object.material??[]).map(m=>({type:m.type,name:m.name,color:m.color?.getHexString()})),
        bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},sector:data.sector??hit.object.parent?.name};
    });
  };
  window.hideCollisionReview=()=>{const root=manager.active.scene.getObjectByName('debug-collisions');if(root)root.visible=false;document.querySelector('#collision-review-legend')?.remove();};
  window.showCollisionReview=()=>{
    const root=new THREE.Group();root.name='debug-collisions';
    for(const f of world.features.filter(f=>['water','building'].includes(f.kind))){
      const points=[...f.points,f.points[0]].map(([x,z])=>new THREE.Vector3(x,(stats.terrain?.at(x,z)??0)+.08,z));
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:f.kind==='water'?0x00ffff:0xff4455,depthTest:false}));line.userData.osmId=f.osmId;line.renderOrder=100;root.add(line);
    }
    for(const obstacle of stats.physicalObstacles.list()){
      const {x,z,radius,id}=obstacle;
      if(!radius||Math.hypot(x-avatar.root.position.x,z-avatar.root.position.z)>30)continue;
      const points=Array.from({length:25},(_,i)=>{
        const angle=i*Math.PI/12,px=x+Math.cos(angle)*radius,pz=z+Math.sin(angle)*radius;
        return new THREE.Vector3(px,(stats.terrain?.at(px,pz)??0)+.1,pz);
      });
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xffb634,depthTest:false}));
      line.name=id;line.userData={...obstacle};line.renderOrder=100;root.add(line);
    }
    manager.active.scene.add(root);
    const label=document.createElement('div');label.id='collision-review-legend';
    label.style='position:fixed;top:38%;left:10px;max-width:310px;background:#142b35ed;color:white;padding:10px;z-index:99;font:12px monospace;pointer-events:none';
    label.textContent='CYAN: WATER / OSM 174225267 · RED: BUILDING · GOLD: SOLID OBJECT · player radius 0.35 m';document.body.append(label);
    return {waterId:174225267};
  };
  window.groundingReviewHeight=(x,z)=>stats.terrain?.at(x,z)??0;
  window.inspectAvatarPosition=()=>avatar.root.position.toArray(); // spec 0072: where she stands, height included
  window.planExplorationReview=id=>{
    const connection=explorationConnections.find(route=>route.id===id);
    if(!connection||world?.dataset!=='high-park-expanded')throw new Error('Invalid review route.');
    return planParkConnection(world,connection.anchors,stats.canWalk,connection.exterior);
  };
  window.aimExplorationReview=yaw=>{
    if(!Number.isFinite(yaw))throw new Error('Invalid review yaw.');
    current.yaw=view.yaw=yaw;
    coupledRig.reset(yaw);
    recentering.reset();
  };
}
// Dev-only test handle for the browser checks of spec 0106 (stripped from production builds).
// Spec 0118: used by tools/review/parkwood-home.mjs.
if(import.meta.env.DEV){window.streetSoundReview=()=>streetSounds?.state;window.streetcarSoundReview=()=>streetcarSounds?.state;window.citySoundReview=()=>citySounds?.state;window.busSoundReview=()=>busSounds?.state;}
if(import.meta.env.DEV)window.postcardSoundReview=()=>postcardSounds?.state;
if(import.meta.env.DEV)window.coyoteSoundReview=()=>coyoteSounds?.state;
if(import.meta.env.DEV)window.homeReview={enter:enterHome,sounds:()=>stats?.home?.sounds,leave:leaveHome,actions:homeActions,info:()=>renderer.info,
  place([x,z],yaw){avatar.root.position.set(x,0,z);avatar.root.rotation.y=current.yaw=yaw;Object.assign(view,current);coupledRig.reset(yaw);cameraClearance=null;}};
if(import.meta.env.DEV)window.torontoGame={avatar,gameState,economy,progression,get jobs(){return jobs;},get shops(){return placedShops;},get positions(){return jobPositions;},
  get nearWorld(){return nearWorld;},player,refreshWorld,applyEffects,showBag,showObjectives,albumMemories,albumAchievements};
if(demoFixtures)grantDemoBag(gameState,id=>bagAddItem(gameState.state.inventory,id));
if(import.meta.env.DEV||reviewCapture)window.inspectLoading=()=>({...progress.snapshot(),error:progress.error?.message??null,
  timings:progress.timings(),fetch:{...assets.stats},avatar:avatar.diagnostics().state??'approved',avatarError:avatar.loadError?.message??null,warmUp:warmUpStats,programs:renderer.info.programs?.length??0,programNames:(renderer.info.programs??[]).map(program=>program.name+':'+program.cacheKey.length)});
if(reviewCapture)window.prepareReviewPresentation=()=>stats.streaming?.primeArrival([avatar.root.position.x,avatar.root.position.z]);
// Spec 0018 review: a walk between two arrival points along the OSM pedestrian graph, shifted
// around the scene's real solid things (same canWalk as the PlayerController).
// Review: the heaviest visible meshes (instanced counts multiplied), to find where triangles go.
if(reviewCapture)window.inspectSceneCost=(limit=25)=>{
  const rows=[],scene=manager.active.scene;
  scene.traverseVisible(o=>{if(!o.isMesh||!o.geometry)return;const g=o.geometry,t=(g.index?g.index.count:g.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1);
    let path=o.name||o.type;for(let p=o.parent;p&&p!==scene;p=p.parent)if(p.name){path=p.name+'/'+path;break;}
    rows.push({path,triangles:Math.round(t),shadow:o.castShadow});});
  const byPath=new Map();for(const r of rows){const e=byPath.get(r.path)??{path:r.path,triangles:0,meshes:0,shadow:0};e.triangles+=r.triangles;e.meshes++;if(r.shadow)e.shadow+=r.triangles;byPath.set(r.path,e);}
  return {total:rows.reduce((t,r)=>t+r.triangles,0),shadowCasters:rows.filter(r=>r.shadow).reduce((t,r)=>t+r.triangles,0),top:[...byPath.values()].sort((a,b)=>b.triangles-a.triangles).slice(0,limit)};
};
if(reviewCapture)window.planBloorWalk=async(from,to)=>{
  const {walkGraph,clearRoute}=await import('./toronto-walk-graph.js');
  const walk=(x,z)=>stats.canWalk(x,z),solid=createWalkTest(world.features,world.bbox);
  const clear=test=>(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.ceil(l/.25));for(let i=0;i<=n;i++)if(!test(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n))return false;return true;};
  const point=id=>id==='start'?[avatar.root.position.x,avatar.root.position.z]:arrivalList.find(a=>a.id===id)?.destination;
  const route=walkGraph(world,{avoid:(a,b)=>!clear(solid)(a,b)}).route(point(from),point(to),{canJoin:clear(walk)});
  // Prefer 1 m of room around solid things where the walk allows it (the steering loop is loose).
  const line=route&&clearRoute(route.points,walk,{roomy:(x,z)=>stats.canWalk(x,z,1)});
  // Waypoints for the steering loop: the line simplified to 10 cm, so every detour bend stays.
  const simplify=(pts,from,to,out)=>{
    const [a,b]=[pts[from],pts[to]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let worst=0,at=-1;
    for(let i=from+1;i<to;i++){const d=Math.abs((b[0]-a[0])*(a[1]-pts[i][1])-(a[0]-pts[i][0])*(b[1]-a[1]))/l;if(d>worst){worst=d;at=i;}}
    if(worst>.1){simplify(pts,from,at,out);simplify(pts,at,to,out);}else out.push(b);
  };
  const waypoints=[];
  if(line?.length>1){simplify(line,0,line.length-1,waypoints);}
  return {from,to,length:route?.length??null,ways:route?.ways??[],waypoints};
};
// Spec 0019 review: a walk between two stations of the corridor (or 'start'), along the 0018 walks
// and the corridor's OSM walks from the overview file, stitched where clipping split them. Only
// the 0018 box is checked for free room at plan time (the corridor's sectors stream in as she walks).
if(reviewCapture)window.planCorridorWalk=async(from,to,{horizon=Infinity,clearance=.35}={})=>{
  const {walkGraph,clearRoute,stitchWalks}=await import('./toronto-walk-graph.js');
  const walks=(world.city.overview?.roads??[]).filter(r=>r.walk).map(r=>({kind:'path',osmId:'overview',tags:{highway:r.highway,layer:r.layer},points:r.points}));
  // Spec 0072: the mapped waterfront walkways and public piers' paths.
  const shore=(world.city.waterfront?.paths??[]).filter(p=>!p.area).map(p=>({kind:'path',osmId:p.osmId??'waterfront',tags:{highway:p.highway},points:p.points}));
  const features=[...world.features.filter(f=>f.kind==='path'),...walks,...shore];
  // A walk node inside something solid that is built now (a subway entrance node at the top of
  // its stair, under the enclosure) is left out, with its edges.
  const solid=(x,z)=>['building','railway'].includes(stats.physicalObstacles.query(x,z,0)?.obstacle.kind);
  const graph=walkGraph({features:[...features,...stitchWalks(features)]},{avoid:(a,b)=>solid(...a)||solid(...b)});
  const point=id=>id==='start'?[avatar.root.position.x,avatar.root.position.z]:id.startsWith?.('xy:')?id.slice(3).split(',').map(Number):arrivalList.find(a=>a.id===id)?.destination;
  const [w,n,e,s]=world.bbox,inBox=(x,z)=>x>w&&x<e&&z>n&&z<s;
  // Free room is checked where the ground is known: the 0018 box and the corridor sectors built now.
  const known=(x,z)=>inBox(x,z)||stats.streaming?.walkable?.(x,z);
  const free=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.ceil(l/.25));for(let i=0;i<=k;i++){const x=p[0]+(q[0]-p[0])*i/k,z=p[1]+(q[1]-p[1])*i/k;if(known(x,z)&&!stats.canWalk(x,z))return false;}return true;};
  const route=graph.route(point(from),point(to),{canJoin:free});
  // `horizon`: only the first metres of the route (inside the sectors built around her), so a
  // walk is planned in stretches as the sectors ahead stream in.
  let points=route?.points,complete=true;
  if(points&&Number.isFinite(horizon)){
    let run=0;const cut=[points[0]];
    for(let i=1;i<points.length;i++){const l=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
      if(run+l>horizon||!known(...points[i])){complete=false;if(run+l>horizon&&known(...points[i-1])){const t=(horizon-run)/l;const q=[points[i-1][0]+(points[i][0]-points[i-1][0])*t,points[i-1][1]+(points[i][1]-points[i-1][1])*t];if(known(...q))cut.push(q);}break;}
      run+=l;cut.push(points[i]);}
    points=cut;
  }
  const line=points&&clearRoute(points,(x,z)=>!known(x,z)||stats.canWalk(x,z,clearance),{reach:clearance>.35?3:2,roomy:(x,z)=>!known(x,z)||stats.canWalk(x,z,clearance+.65)});
  const simplify=(pts,i,j,out)=>{const [a,b]=[pts[i],pts[j]],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let worst=0,at=-1;
    for(let k=i+1;k<j;k++){const d=Math.abs((b[0]-a[0])*(a[1]-pts[k][1])-(a[0]-pts[k][0])*(b[1]-a[1]))/l;if(d>worst){worst=d;at=k;}}
    if(worst>.1){simplify(pts,i,at,out);simplify(pts,at,j,out);}else out.push(b);};
  // String-pull: from each kept point, go straight to the farthest one within 40 m whose straight
  // line stays free (with her clearance where the ground is known), so a short dead-end spur or a
  // zigzag around a bin does not become a turn back.
  const roomy=(p,q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.ceil(l/.25));for(let i=0;i<=k;i++){const x=p[0]+(q[0]-p[0])*i/k,z=p[1]+(q[1]-p[1])*i/k;if(known(x,z)&&!stats.canWalk(x,z,clearance))return false;}return true;};
  const pull=pts=>{if(!pts||pts.length<3)return pts;const out=[pts[0]];let i=0,run;
    while(i<pts.length-1){let j=i+1;run=0;
      for(let k=i+1;k<pts.length;k++){run+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);if(run>40)break;if(roomy(pts[i],pts[k]))j=k;}
      out.push(pts[j]);i=j;}
    return out;};
  const waypoints=[];const pts=pull(line??points);
  if(pts?.length>1)simplify(pts,0,pts.length-1,waypoints);
  return {from,to,length:route?.length??null,ways:[],waypoints,joins:route?.joins??null,complete,cleared:Boolean(line)};
};
// Spec 0019 review: where a station's metro portal is (its aura's centre).
// Exercise the production station menu from its arrival sidewalk in browser reviews.
if(reviewCapture)window.openMetroArrivalReview=id=>{
  const station=metroStations.find(s=>s.id===id);
  if(!station||Math.hypot(avatar.root.position.x-station.destination[0],avatar.root.position.z-station.destination[1])>12)
    throw new Error('Review is outside the station arrival area');
  showMetro(station);
};
if(reviewCapture)window.ferryReview=()=>({terminals:ferryTerminals,near:nearFerry?.id??null,state:ferryTransport?.snapshot()??null,busy:ferryBusy,docked:stats?.streaming?.ferry?.docked??null,barriers:(stats?.streaming?.ferry?.barriers??[]).map(b=>({id:b.id,visible:b.arm.visible,solid:Boolean(stats.physicalObstacles.list().find(o=>o.id===b.obstacle.id))})),boat:(v=>v?{x:v.root.position.x,y:v.root.position.y,z:v.root.position.z,yaw:v.root.rotation.y}:null)(stats?.streaming?.ferry?.vessel)});
if(reviewCapture)window.streetcarReview=(which='')=>{const s=streetcarService()??(which==='spadina'?stats?.streaming?.spadinaCar:stats?.streaming?.streetcar)??null;return s&&{...s.stats,service:s,info:$('streetcar-label').textContent,action:streetcarAction?.label??null};};
if(reviewCapture)window.spadinaReview=place=>{ // spec 0138: the 510, and one of them put on the track nearest to `place`
  const service=stats?.streaming?.spadinaCar;if(!service)return null;
  if(place){const s=service.line.route.project(place).s,next=service.line.stops.findIndex(t=>t.s>s);Object.assign(service.sim.cars[0],{s,next:next<0?service.line.stops.length:next,v:6,state:'running',hidden:false,door:0,stop:null});}
  return service.stats;
};
if(reviewCapture)window.mapDetailReview=()=>({loaded:Boolean(world.city?.mapDetail),sectors:world.city?.mapDetail?.tiles.length??0});
if(reviewCapture)window.coyotesReview=()=>montclairCoyotes.snapshot();
if(reviewCapture)window.cameraProbe=(x,z,yaw)=>{const y=stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0;const c=resolveGameplayCamera([x,y+character.cameraTargetHeight,z],{...current,yaw},stats,null,0,cameraSettings);return {y,distance:c.distance,pitch:c.pitch,pos:c.position,prox:c.diagnostics.excessiveProximity,obstacle:c.diagnostics.obstacle,walk:stats.canWalk(x,z,character.collisionRadius)};};
if(reviewCapture)window.inspectCameraObstacles=ids=>stats.cameraObstacles.filter(f=>ids.includes(String(f.id)||'')||ids.includes(f.id)).map(f=>({id:f.id,kind:f.kind,min:f.minHeight,h:f.height,pts:f.points}));
if(reviewCapture)window.bagReview=()=>({items:[...gameState.state.inventory],tickets:ferryTickets(),near:nearFerry?{id:nearFerry.id,kind:nearFerry.kind}:null,gates:ferryTerminals.filter(t=>t.kind==='gate').map(t=>({id:t.id,anchor:t.anchor})),counter:ferryTerminals.find(t=>t.kind==='counter')?.anchor});
if(reviewCapture)window.reviewGoto=async(x,z,yaw=0)=>{ // review only: stand at a point (streams its sectors first)
  await stats.streaming?.primeSurroundings?.([x,z],{report:()=>{}});
  const y=stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0;
  avatar.root.position.set(x,y,z);avatar.root.rotation.y=current.yaw=view.yaw=yaw;avatar.resetMotion();
  Object.assign(view,current);recentering.reset();coupledRig.reset(yaw);cameraClearance=null;stats.streaming?.update?.([x,z],[0,0]);
  await new Promise(r=>setTimeout(r,1500));return [x,y,z];
};
if(reviewCapture)window.bagGive=(id,n=1)=>{const ok=gameState.addItem(id,n);renderBagCount();syncGateBarriers();return ok;};
if(reviewCapture)window.ferryTravel=async(terminalId,destinationId)=>travelFerry(terminalId,destinationId);
if(reviewCapture)window.ferryOpen=id=>{const t=ferryTerminalById(ferryTerminals,id);if(t)showFerry(t);};
if(reviewCapture)window.metroReview=()=>({stations:metroStations.map(s=>({id:s.id,ready:s.ready,destination:s.destination,portal:portalAura(s).center})),near:nearMetro?.id??null,busy:metroBusy});
if(reviewCapture)window.inspectStationCorridor=()=>{
  const line=world?.city?corridorPolyline(world):null,position=[avatar.root.position.x,avatar.root.position.z];
  return {available:Boolean(world?.city),city:world?.city?{bbox:world.city.bbox,area:world.city.area,station:world.city.station,dataset:world.city.dataset,
    sourceSha256:world.city.sourceSha256}:null,route:line,distanceToRoute:line?distanceToRoute(position,line):null,
    arrived:gameState.hasArrived(STATION_ID),arrivals:Object.fromEntries(arrivalList.map(a=>[a.id,gameState.hasArrived(a.id)])),progress:gameState.state.progress,memories:{discovered:gameState.state.discoveredMemories,unlocked:gameState.state.unlockedMemories},
    position,terrain:stats?.terrain?.at(...position),streaming:stats?.streaming?.city?.()??null,canWalk:stats?.canWalk.inspect(...position)};
};
if(reviewCapture)window.inspectWorldStreaming=()=>({
  arrival:manager.active?.visualReadiness??null,
  ...stats?.streaming?.stats(),
  firstImageMs,movementReadyMs,firstLandmarkVisibleMs,firstLandmarkDetailedMs,lastRenderMs,sceneActivationMs:firstRender-transitionStarted,
  renderer:{...renderer.info.memory,...renderer.info.render},
});
const reviewPoint=new THREE.Vector3();
const bodySampleHeights=[.15,1.15,2.08];
function inspectCameraBody(){
  camera.updateMatrixWorld();
  const destination=camera.position.toArray();
  let inFrame=true,lineOfSight=true;
  for(const height of bodySampleHeights){
    const point=[target.x,avatar.root.position.y+height,target.z];
    reviewPoint.fromArray(point).project(camera);
    inFrame&&=Math.abs(reviewPoint.x)<1&&Math.abs(reviewPoint.y)<1&&Math.abs(reviewPoint.z)<1;
    const clear=resolveCamera(point,destination,stats.cameraObstacles,0,null,stats.terrain);
    lineOfSight&&=clear.every((value,i)=>Math.abs(value-destination[i])<1e-6);
  }
  return {inFrame,lineOfSight};
}
const viewDirection=new THREE.Vector3(),streetcarPoint=new THREE.Vector3(),NO_TREES=new Set();
const landmarkFrustum=new THREE.Frustum(),landmarkProjection=new THREE.Matrix4();
let previous=performance.now(),reviewFrame=0,hudCheckedAt=0;
// Specs 0106/0107: either character carries the backpack only while the delivery parcel is in her bag. The first sync of a scene is instant (reload
// with a job in progress keeps the bag on); later changes play the put-on and take-off animations, which keep going while she walks.
function syncBackpack(){
  if(!jobs||!avatar.hasBackpack)return;
  const want=gameState.itemCount(PARCEL)>0; // the bag follows the parcel: on with it in the bag, off when it is gone
  if(!backpackSynced){backpackSynced=true;backpackTried=null;backpackWaits=0;avatar.setBackpackWorn(want);return;}
  if(avatar.backpackBusy)return;
  if(avatar.backpackWorn===want){backpackTried=null;backpackWaits=0;return;}
  // A reset/teleport can interrupt a gesture: restore the parcel state once the action is no longer busy.
  if(backpackTried===want||++backpackWaits>45){avatar.setBackpackWorn(want);backpackTried=null;backpackWaits=0;return;}
  if(want?avatar.wearBackpack({whileMoving:true}):avatar.removeBackpack({whileMoving:true}))backpackTried=want;
}
function animate(now){
  const timing=frameTiming(now,previous);const dt=farewellRide?.trip.paused?0:timing.simulation;previous=now;clock+=dt; // a paused ride stops the whole world (spec 0129)
  if(!manager.active)return;
  if(!manager.loading){
        snowTheme.set(snowWanted());snowTheme.advance(dt);
    setBareTrees(snowTheme.amount>.5); // spec 0184: broadleaf trees are bare while it snows (a no-op unless it changed)
    snowfall.update({scene:manager.active.scene,camera,time:clock,amount:snowTheme.amount,outdoors:!world.home});
    gameClock.advance(dt);
    {const dayNight=manager.active.scene?.userData?.dayNight; // spec 0186: the light stays golden at Riverdale until the memory is hers
      dayNight?.setLock?.(world.mode==='osm'&&!world.home?goldenHourWeight([avatar.root.position.x,avatar.root.position.z],isUnlocked('riverdale')):0);dayNight?.update();}
  } // Spec 0153: time passes, then the light follows it
  syncBackpack();
  if(!manager.loading){
    coyoteDemo?.update(dt);
    montclairCoyotes.update(dt,isCityRegion(manager.active.id)?manager.active.scene:null,avatar.root.position,
      (x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0,
      stats.streaming?.sectorReady?.(sectorId(4168,-3927))??true,
      {encounter:coyoteEncounter,blocked:modalOpen||mapOpen||metroBusy||ferryBusy||Boolean(farewellRide)||ridingStreetcar(),
        canWalk:(x,z,radius)=>stats.canWalk(x,z,radius)});
  }
  const blocked=manager.loading||modalOpen||mapOpen||metroBusy||ferryBusy||farewellRide||ridingStreetcar();
  {const at=coyoteEncounter.soundPosition,listener=[avatar.root.position.x,avatar.root.position.z];
    coyoteSounds?.update({active:coyoteEncounter.phase==='warning'||coyoteEncounter.phase==='approach',paused:Boolean(blocked),
      distance:at?Math.hypot(at[0]-listener[0],at[1]-listener[1]):90,pan:at?panOf(at,listener,view.yaw):0});}
  const [keyRight,keyForward]=keyboardMovement(inputs.keys);
  const keyboard=Boolean(keyRight||keyForward);
  const seatLocked=riverdaleSit.locked; // spec 0186: walking to the seat and sitting: no steering, no camera, until the memory opens
  const [inputRight,inputForward]=blocked||seatLocked?[0,0]:keyboard?[keyRight,keyForward]:movementInput(inputs);
  const sitting=avatar.advanceSit(dt,Math.hypot(inputRight,inputForward)>.08);
  const right=sitting?0:inputRight,forward=sitting?0:inputForward;
  const coupled=usesCoupledRig();
  if(blocked)coupledRig.endKeyboardGesture();
  const turn=coupled&&!blocked&&!seatLocked?coupledRig.step({right,forward,dt,yaw:view.yaw,
    manualYaw:current.yaw,dragging:controls.isCameraDragging(),keyboard:keyboard&&!sitting}):null;
  const blend=-Math.expm1(-dt*cameraSettings.orbit);
  if(turn){
    view.yaw=turn.cameraYaw;
    if(!turn.manual&&(!turn.planar||turn.following))current.yaw=view.yaw;
  }else if(!coupled||blocked)view.yaw=advanceCameraYaw(view.yaw,current.yaw,dt,{rate:cameraSettings.orbit}); // blocked (a ride, a modal): the drag still turns the view
  updateHomeCamera();
  view.pitch+=(current.pitch-view.pitch)*blend;
  // Spec 0043: look up at the CN Tower. The drag's tilt (current.lookUp) plus a gentle automatic
  // lift (at most .22 rad) while the tower is within 900 m and ahead of the camera, so its shaft
  // and pod enter the frame instead of only the legs' feet.
  let autoLift=0;
  if(cnTowerAt&&world.city){const dx=cnTowerAt[0]-avatar.root.position.x,dz=cnTowerAt[1]-avatar.root.position.z,d=Math.hypot(dx,dz);
    const ahead=(-Math.sin(view.yaw)*dx-Math.cos(view.yaw)*dz)/(d||1);
    if(d<900&&ahead>.7)autoLift=.22*Math.min(1,(ahead-.7)/.2)*Math.min(1,(900-d)/300);}
  view.lookUp=(view.lookUp??0)+((Math.max(current.lookUp,autoLift))-(view.lookUp??0))*blend;
  view.distance+=(current.distance-view.distance)*blend;
  const command=turn?.move??{right,forward,yaw:recentering.movementYaw({right,forward,yaw:view.yaw})};
  const commandYaw=command.yaw;
  const running=wantsToRun(inputs)&&!player.indoors;
  const previousPosition=[avatar.root.position.x,avatar.root.position.z];
  // Spec 0186: after "Sit down" she walks to the viewpoint by herself; any key or the stick takes it back.
  if(blocked)riverdaleSit.cancel();
  const toSeat=riverdaleSit.approach({position:previousPosition,yaw:avatar.root.rotation.y,dt});
  const motion=toSeat?{position:toSeat.position,speed:toSeat.speed,animationSpeed:toSeat.speed,heading:null}
    :player.move(previousPosition,{...command,running,dt,canWalk:stats.canWalk,radius:stats.playerRadius??character.collisionRadius,
      pace:stats.streaming?.pace?.(previousPosition,movementDelta(command.right,command.forward,commandYaw,1,.05))??1}); // Spec 0208: ease off before a block that is not built
  if(finitePoint(motion.position)){
    const [x,z]=motion.position;
    avatar.root.position.set(x,stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0,z);
  }
  if(!manager.loading)presentServed();
  updateHome(dt);
  updateBusLeaving(dt);
  if(ferryBusy)rideFerry(dt);
  else if(ridingStreetcar())rideStreetcar(dt);
  else if(farewellRide)rideFarewell(dt);
  if(turn?.planar){
    avatar.root.rotation.y=turn.locomotionHeading=coupledRig.faceKeyboardMotion(motion.heading,dt,turn.diagonal);
  }else if(turn)avatar.root.rotation.y=turn.locomotionHeading;
  if(!coupled){
    const recenteredYaw=blocked?null:recentering.update({
      right,forward,heading:avatar.root.rotation.y,movementHeading:motion.heading,yaw:view.yaw,dt,elapsed:timing.real,
    });
    if(recenteredYaw!==null)current.yaw=view.yaw=recenteredYaw;
    if(motion.heading!==null)
      avatar.root.rotation.y=advanceCameraYaw(avatar.root.rotation.y,motion.heading,dt,{rate:9});
  }
  if(toSeat)avatar.root.rotation.y=toSeat.yaw;
  else if(riverdaleSit.locked)avatar.root.rotation.y=SEAT.yaw; // sitting: the body stays square to the sun whatever the mouse does
  if(riverdaleSit.locked){ // the camera stays behind her, looking at the sun she sits facing; a drag, a pinch or a wheel does nothing
    view.yaw=current.yaw=riverdaleSit.phase==='sitting'?SEAT.yaw:advanceCameraYaw(view.yaw,SEAT.yaw,dt,{rate:2.2});
    seatCamera??={pitch:current.pitch,distance:current.distance,lookUp:current.lookUp};
    current.pitch=seatCamera.pitch;current.distance=seatCamera.distance;current.lookUp=seatCamera.lookUp;
  }else seatCamera=null;
  const cameraYaw=view.yaw;
  const still=!blocked&&!coyoteEncounter.active&&!playerActive&&!keyboard&&inputs.keys.size===0&&!controls.isPressing()
    &&!right&&!forward&&motion.speed<.05;
  if(previewThumbsUp&&still&&playThumbsUpReview(true))previewThumbsUp=false;
  playerActive=false;
  avatar.update(dt,motion.animationSpeed,{sprinting:running,multiplier:player.multiplier,quality,
    discontinuity:timing.real>.16,terrain:stats.footing??stats.terrain, // spec 0109: each foot on the surface drawn under it
    castShadow:quality!=='low',still,
    faceYaw:Math.atan2(-(camera.position.x-avatar.root.position.x),-(camera.position.z-avatar.root.position.z))});
  const seatStep=riverdaleSit.sitting({sitPhase:seatPhase(),dt,blocked});
  if(seatStep.sit){if(character.id==='man'){if(avatar.playAction('fold-arms'))manFold.since=clock;}else avatar.playSit();}
  if(riverdaleSit.phase==='idle')manFold.since=null;
  if(seatStep.open)announceHome('You sat down and watched the sunset over the city.',SIT_OBJECT); // the note waits for the card (presentServed)
  updateSitTip(blocked);
  const stride=motion.speed>.3?avatar.stride:null;
  stats.home?.sounds?.update(dt,avatar.root,{yaw:view.yaw,stride});
  streetSounds?.update(dt,{ready:!manager.loading,stride,running,home:Boolean(stats.home),birds:!manager.loading&&!metroBusy,park:manager.active.id==='high-park',
    surfaceAt:()=>stats.surfaceAt?.(avatar.root.position.x,avatar.root.position.z)??'pavement'});
  streetcarSounds?.update(dt,{services:[stats.streaming?.streetcar,stats.streaming?.spadinaCar],position:[avatar.root.position.x,avatar.root.position.z],aboard:streetcarService()?.ride.car??null,active:!manager.loading&&!stats.home});
  updateBusSounds(dt);
  {
    const [px,pz]=[avatar.root.position.x,avatar.root.position.z],city=stats.streaming?.carsNear;
    citySounds?.update(dt,{cars:city?stats.streaming.carsNear(px,pz,BED_RADIUS):[],position:[px,pz],yaw:view.yaw,park:manager.active.id==='high-park',
      active:Boolean(city)&&!manager.loading&&!stats.home&&!metroBusy});
  }
  updateGestureActions();
  if(thumbsUpReviewCamera&&avatar.thumbsUpTime===null){
    if(reviewCameraOverride===thumbsUpReviewCamera.view)reviewCameraOverride=thumbsUpReviewCamera.previous;
    thumbsUpReviewCamera=null;
  }
  speedPanel.update(motion.speed);
  stats.animateMemoryMarkers(clock,[avatar.root.position.x,avatar.root.position.z],markerUnlocked(id=>isUnlocked(id)||seatHides(id)||!memoryAllowed(memories.find(memory=>memory.id===id)??{id}),tutorialLocksHome()),camera,memory=>memoryAllowed(memory)&&(!tutorialLocksHome()||memory.id===BED_MEMORY));
  updateMemoryAura(dt,blocked);
  syncCityIntro();tutorialUi.update();renderHintAccess();cityIntroUi.update();coffeeHelpUi.update();moneyTip.update([avatar.root.position.x,avatar.root.position.z]);deliveryOffer.update([avatar.root.position.x,avatar.root.position.z]);hintDialog.update(avatarAt());
  stats.updatePortals?.(dt,[avatar.root.position.x,avatar.root.position.z]);
  worldMarkers?.update(clock,[avatar.root.position.x,avatar.root.position.z],{wanted:markerWanted,heightAt:(x,z)=>stats.standAt?.(x,z)??stats.terrain?.at(x,z)??0});
  if(now-hudCheckedAt>250){hudCheckedAt=now;applyEffects();updateJobHud();syncHints();}

  // Translate the whole orbit with the avatar. Smoothing its world position
  // would temporarily rotate the view after sideways motion.
  target.set(avatar.root.position.x,avatar.root.position.y+character.cameraTargetHeight,avatar.root.position.z);
  // On the crossing the camera frames the whole boat, from afar (she is aboard, in the frame).
  if(ferryBusy&&['travelling','arriving'].includes(ferryTransport?.state)){const boat=stats.streaming?.ferry?.vessel?.root;if(boat)target.set(boat.position.x,boat.position.y+3.4,boat.position.z);}
  const riding=ridingStreetcar();
  streetcarBlend=!streetcarShot||manager.loading?0:Math.max(0,Math.min(1,streetcarBlend+(riding?dt:-dt)/.9));
  if(!riding&&!streetcarBlend)streetcarShot=null;
  // Fully in the streetcar's view the on-foot camera rests, and hides no trees.
  if(streetcarBlend<1)cameraClearance=resolveGameplayCamera(target.toArray(),view,stats,cameraClearance,dt,cameraSettings);
  else stats.setCameraOccluders?.(NO_TREES);
  camera.position.fromArray(cameraClearance.position);
  if(streetcarBlend){
    const k=streetcarBlend*streetcarBlend*(3-2*streetcarBlend);
    camera.position.lerp(streetcarPoint.fromArray(streetcarShot.position),k);target.lerp(streetcarPoint.fromArray(streetcarShot.target),k);
  }
  keepCameraOutOfBoat();
  camera.lookAt(target);
  if(view.lookUp>.001)camera.rotateX(view.lookUp);
  if(reviewCameraOverride){camera.position.fromArray(reviewCameraOverride.eye);camera.lookAt(...reviewCameraOverride.look);}

  let diagnostics;
  if(reviewCapture||movementDebug){
    const displacement=motion.position.map((value,index)=>value-previousPosition[index]);
    camera.getWorldDirection(viewDirection);
    const renderedYaw=Math.atan2(-viewDirection.x,-viewDirection.z);
    const projected=projectCameraMovement(displacement,commandYaw).map(value=>dt?value/dt:0);
    const screenVelocity=projectCameraMovement(displacement,renderedYaw).map(value=>dt?value/dt:0);
    diagnostics={input:normalizeMoveInput(right,forward),cameraYaw:renderedYaw,characterHeading:avatar.root.rotation.y,
      projected,screenVelocity,commandYaw,movementHeading:motion.heading,
      obstruction:cameraClearance.diagnostics,commandSpeed:player.configuredSpeed(running),
      angularFollow:recentering.target!==null&&recentering.rotation?.kind!=='shortcut',
      recentering:recentering.target!==null&&recentering.rotation?.kind!=='lateral',
      cameraFollowMode:recentering.mode,followState:recentering.phase,followTimeSeconds:recentering.clock,rotation:recentering.rotation};
    if(turn)Object.assign(diagnostics,{frame:++reviewFrame,dt,speed:motion.speed,
      locomotionHeading:turn.locomotionHeading,cameraTargetYaw:turn.targetYaw,steeringYaw:turn.steeringYaw,manual:turn.manual,
      angularFollow:!turn.manual&&(!turn.planar||turn.following),followState:turn.manual?'manual':turn.planar?'keyboard':'follow'});
    if(reviewCapture)diagnostics.obstruction.body=inspectCameraBody();
    if(debugPanel){
      const format=vector=>vector.map(value=>value.toFixed(2)).join(' / ');
      const targetLine=turn?`Locomotion    ${turn.locomotionHeading.toFixed(2)} rad
Camera goal  ${turn.targetYaw.toFixed(2)} rad`:`Yaw command  ${commandYaw.toFixed(2)} rad`;
      debugPanel.textContent=`${document.documentElement.dataset.movementStage??flags.get('movement-scenario')??'Movement diagnostics'}
Input X/Y    ${format(diagnostics.input)}
Camera yaw   ${cameraYaw.toFixed(2)} rad
Body         ${diagnostics.characterHeading.toFixed(2)} rad
Camera dist. ${cameraClearance.distance.toFixed(2)} m
Obstruction  ${cameraClearance.diagnostics.state}
${targetLine}
Direita/frente ${format(projected)} m/s
Modo: ${recentering.mode} · ${diagnostics.followState}`;
    }
  }
  if(!blocked)updateStationObjective([avatar.root.position.x,avatar.root.position.z]);
  nearMemory=blocked?null:nearbyMemory(pressablePoints(),[avatar.root.position.x,avatar.root.position.z]);
  if(nearMemory?.memory.style==='postcard')for(const rarity of postcardPreview?Object.keys(RARITIES):[rarityOf(nearMemory.memory)])postcardSounds?.prepare(rarity);
  if(nearMemory&&!gameState.state.discoveredMemories.includes(nearMemory.memory.id))
    gameState.discoverMemory(nearMemory.memory.id);
  nearPortal=manager.nearbyPortal([avatar.root.position.x,avatar.root.position.z]);
  nearMetro=!blocked&&!nearPortal&&!metroBusy&&!ferryBusy&&!farewellRide&&world.city?metroPortalAt(metroStations,[avatar.root.position.x,avatar.root.position.z]):null;
  nearFerry=!blocked&&!nearPortal&&!nearMetro&&ferryTerminals.length?ferryTerminalAt(ferryTerminals,[avatar.root.position.x,avatar.root.position.z]):null;
  nearWorld=!blocked&&!nearPortal&&!nearMetro&&!nearFerry?worldInteraction([avatar.root.position.x,avatar.root.position.z]):null;
  $('action-wrap').classList.toggle('hidden',(!nearMemory&&!nearPortal&&!nearMetro&&!nearFerry&&!nearWorld)||manager.loading||modalOpen||mapOpen||metroBusy||ferryBusy||farewellRide);
  updateStreetcarHud(dt,blocked);
  updateBusHud(blocked);
  if(streetcarAction){$('action-wrap').classList.remove('hidden');$('action-label').textContent=streetcarAction.label;}
  else if(nearPortal||nearMetro||nearFerry||nearWorld||nearMemory)$('action-label').textContent=nearPortal?.label??(nearMetro?'Subway · '+nearMetro.name:nearFerry?(nearFerry.kind==='counter'?`Buy Toronto Islands ticket ($${PRICES.ferry})`:interactionLabel(nearFerry)):nearWorld?nearWorld.label:nearMemory.memory.shortTitle);
  hud.setHeading(cameraYaw);hud.setClock(gameClock.read());renderMoveMode();
  accum+=timing.real;frameCounter++;
  if(accum>.45){const metrics=frameMetrics(frameCounter,accum);frameCounter=0;accum=0;
    $('performance').textContent=`${Math.round(metrics.fps)} FPS · ${metrics.milliseconds.toFixed(1)} ms`;
    $('position-text').textContent=world.home?'At home':`${Math.round(avatar.root.position.x)}m E · ${Math.round(-avatar.root.position.z)}m N`;
  }
  if(!manager.loading){updateNavigation([avatar.root.position.x,avatar.root.position.z]);updateStreetName([avatar.root.position.x,avatar.root.position.z],now);}
  updateMinimap(performance.now());
  stats.setDetailFocus?.(camera.position.x,camera.position.z);
  camera.getWorldDirection(viewDirection);
  if(!metroBusy&&!world.streamingEager)stats.streaming?.update([avatar.root.position.x,avatar.root.position.z],
    dt>0?[(avatar.root.position.x-previousPosition[0])/dt,(avatar.root.position.z-previousPosition[1])/dt]:[0,0],
    [viewDirection.x,viewDirection.z],{renderer,camera,position:[camera.position.x,camera.position.z],
      cosHalfFov:1/Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*camera.aspect)});
  const shadowMode=stats.updateCharacterShadow(avatar.root.position);
  renderer.shadowMap.enabled=shadowMode!=='contact';
  const renderStart=performance.now();
  renderer.render(manager.active.scene,camera);
  lastRenderMs=performance.now()-renderStart;
  const landmark=stats.streaming?.landmarkState();
  if(reviewCapture&&firstLandmarkVisibleMs===null&&landmark&&landmark!=='pending'){
    const bounds=stats.streaming.landmarkBounds();
    landmarkProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(bounds&&landmarkFrustum.setFromProjectionMatrix(landmarkProjection).intersectsBox(bounds))
      firstLandmarkVisibleMs=performance.now()-transitionStarted;
  }
  if(landmark==='detailed')firstLandmarkDetailedMs??=performance.now()-transitionStarted;
  if(firstImageMs===null&&firstRender>=transitionStarted)firstImageMs=performance.now()-transitionStarted;
  // Development-only DOM diagnostics for repeated-transition GPU resource checks.
  if(import.meta.env.DEV)renderer.domElement.dataset.resources=JSON.stringify({...renderer.info.memory,
    region:manager.active.id,objects:manager.active.scene.children.length,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,avatars:manager.active.scene.children.filter(o=>o===avatar.root).length});
  if(reviewCapture)renderer.domElement.dataset.reviewPose=JSON.stringify({
    sceneId:manager.active.scene.name,dataset:world.dataset??null,entranceArt:stats.entranceArt??null,origin:world.mode==='osm'?'OSM REAL':'DEMO',
    sourceSha256:world.sourceSha256??null,bboxWgs84:world.bboxWgs84??null,geographicOrigin:world.origin??null,
    position:{local:avatar.root.position.toArray(),headingRadians:avatar.root.rotation.y},
    orbit:{yaw:cameraYaw,pitch:view.pitch,renderedYaw:diagnostics.cameraYaw},
    movement:diagnostics,
    avatar:{...avatar.diagnostics(),shadowMode,thumbsUpTime:avatar.thumbsUpTime,sleepyTime:avatar.sleepyTime,blink:avatar.rig?.blink??null},
    portals:manager.active.portals.map(({id,position})=>({id,position})),
    memoryPoints:stats.memoryPoints.map(({memory,position})=>({
      id:memory.id,position,radius:memory.radius,anchor:memory.anchor,
      marker:manager.active.scene.getObjectByName('memory:'+memory.id)?.position.toArray()??null,
      discovered:gameState.state.discoveredMemories.includes(memory.id),unlocked:isUnlocked(memory.id),
    })),
    camera:{projection:camera.type,position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),
      fovDegrees:camera.fov},
    graphics:{profile:quality,...qualityProfiles[quality],pixelRatio:renderer.getPixelRatio(),antialias:renderer.getContextAttributes().antialias},
    resolution:{width:renderer.domElement.width,height:renderer.domElement.height},
  });
}
// ---- Spec 0126: automatic saving -------------------------------------------------------------------------------------------------
const SAVE_NOTICE={stale:'Journey changed in another tab. Reload this page to continue saving.',unsaved:'Progress could not be saved. Check storage or connection.',saved:'✓ Saved',updated:'✓ Updated from your other device',offline:'Saved on this device. No connection to your online save.'};
function showSaveNotice(kind){
  const note=$('save-note');
  note.textContent=SAVE_NOTICE[kind];note.classList.add('visible');
  clearTimeout(showSaveNotice.timer);showSaveNotice.timer=setTimeout(()=>note.classList.remove('visible'),kind==='saved'?1800:4500);
}
// What came from another device, shown without moving her.
function showJourneyChanges(){
  if(!manager.active)return; // still loading: the first scene draws all of it
  cityIntro.reconcile();applyCityIntroHour();ensureCityIntroObjective();
  updateMemoryProgress();renderBagCount();renderWallet();applyEffects(true);
  if(stationObjective)renderObjective();
  if(jobs){jobs.reconcile();renderBagCount();refreshWorld();}
}
const autosave=createAutosave({gameState,journey,place:currentPlace,notice:showSaveNotice,stamp:()=>{gameState.state.progress.clock=gameClock.save();}});
setInterval(()=>{if(!document.hidden)void autosave.tick();},LOCAL_SECONDS*1000);
document.addEventListener('visibilitychange',()=>{void(document.hidden?autosave.leave():autosave.comeBack());});
addEventListener('blur',()=>{void autosave.lookAway();});
addEventListener('pagehide',()=>{void autosave.leave();});
addEventListener('online',()=>{void autosave.reconnect();});
renderer.setAnimationLoop(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
// Spec 0040: no top-level await. Map loading imports modules that the build may bundle into this
// same entry chunk; an entry still waiting on its own top-level await never finishes evaluating,
// so that import() would never resolve (Pages stuck at 46%, "Lendo o mapa"). startGame() handles its
// own errors (retry button).
startGame();
