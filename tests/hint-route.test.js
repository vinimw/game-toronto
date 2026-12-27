import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHints} from '../src/hints/hints.js';
import {createMainObjective} from '../src/tutorial/main-objective.js';
import {HINTS} from '../src/hints/hint-list.js';
import {createEconomy} from '../src/economy.js';
import {createGameState} from '../src/game-state.js';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};

// Spec 0194: a paid hint has a route of its own, so another main objective (the streetcar tip) neither replaces it nor is replaced by it.
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const between=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)));

test('state: a hint and the streetcar main objective live in the same save at the same time, and survive a reload',()=>{
  const gs=createGameState({storage:store()});gs.state.wallet=100;
  const economy=createEconomy(gs),make=()=>({
    main:createMainObjective({progress:()=>gs.state.progress,save:()=>gs.save()}),
    hints:createHints({progress:()=>gs.state.progress,save:()=>gs.save(),isUnlocked:()=>false,balance:()=>economy.balance(),spend:(a,id)=>economy.debit(a,{eventId:id}),exists:()=>true})});
  let {main,hints}=make();
  assert.ok(main.give('st-clair-station'));
  assert.equal(hints.request().kind,'pay');
  assert.equal(hints.pay('e1').ok,true);assert.equal(hints.phase(),'active');
  assert.equal(main.current().name,'St Clair Station','the paid hint did not replace the main objective');
  // a reload: only the saved progress is left
  gs.save();({main,hints}=make());
  assert.equal(hints.phase(),'active');assert.ok(hints.activeHint().go,'the hint still knows where it sends her');
  assert.equal(main.current().name,'St Clair Station');
  main.give('st-clair-station');assert.equal(hints.phase(),'active','a tip giving the objective again does not touch the hint');
  hints.giveUp();assert.equal(main.current().name,'St Clair Station','giving the hint up leaves the main objective alone');
});

test('the hint card has its own route button, whatever the main objective is, and the main card keeps its own',()=>{
  const panel=between('function showObjectives','// The barrier of each gate');
  assert.match(panel,/\(main\?`<div class="objective-section"><h3>Main objective[^]*data-main-route/,'main objective card with its button');
  assert.match(panel,/hintSection\(`<button type="button" class="primary" data-hint-route>\$\{navigation\?\.target\.hint\?'Hide route':'Show route on map'\}/,'hint card button, Show/Hide');
  assert.match(panel,/routed=Boolean\(main&&navigation\?\.target\.id===mainObjective\.target\(\)\?\.id\)/,'the main button says Hide only for the main route, not for the hint route');
  // tapping: show -> the hint route replaces the other one and the map opens; hide -> only the hint route goes
  assert.match(panel,/\[data-hint-route\][^]*toggleHintRoute\(false\)[^]*toggleHintRoute\(true\)[^]*toggleMap\(true\)/);
});

test('the route is the hint\'s: its target comes from the saved hint (not from the main objective) and replaces whatever route is on',()=>{
  const target=between('function hintTarget','function toggleHintRoute');
  assert.match(target,/hints\.activeHint\(\)[^]*hintPlace\(hint\.go\)/,'worked out from the saved hint');
  assert.match(target,/hint:true/);assert.match(target,/arrivalRadius:hint\.go\.radius/);
  const toggle=between('function toggleHintRoute','// The hint\'s route is dropped');
  assert.match(toggle,/stopNavigationWorker\(\);navigation=\{target/,'the other route is replaced');
  assert.match(toggle,/navigationWorld=world/,'a route made before updateNavigation saw the world is not dropped (the reload case)');
  assert.doesNotMatch(toggle,/mainObjective\.(give|complete|clearIf)/,'the main objective is not touched');
  // a hint no longer takes the main objective slot
  const give=between('function giveHintMission','function nearestGiver');
  assert.doesNotMatch(give,/mainObjective/);assert.match(give,/toggleHintRoute\(true\)/);
  // it stays until the memory is found or it is given up; both drop only the hint's route
  assert.match(between('function syncHints','function giveUpHint'),/dropHintRoute\(\)/);
  assert.match(between('function giveUpHint','// Spec 0186'),/dropHintRoute\(\)/);
  assert.match(between('function dropHintRoute','function giveHintMission'),/navigation\?\.target\.hint/,'only a hint route is dropped');
});

test('reload: the saved hint puts its route back once, and an old save with the hint as main objective is cleaned',()=>{
  assert.match(source,/hintRouteRestored!==world&&.*hints\.phase\(\)==='active'.*toggleHintRoute\(true\)/); // spec 0208: once on each world
  assert.match(source,/mainObjective\.clearIf\(HINT_MISSION_PREFIX\);\n/);
  const old={mainObjective:{id:'hint:second-cup',state:'active',place:{name:'x',text:'y',reached:'z',destination:[1,2],arrivalRadius:5}},hints:{phase:'active',memoryId:'second-cup'}};
  const main=createMainObjective({progress:()=>old,save(){}});
  assert.ok(main.clearIf('hint:'));assert.equal(main.current(),null);assert.equal(old.hints.phase,'active','the hint itself stays');
});

test('arrival and the chip: the chip shows the hint while its route is on, and arriving takes the route (not the hint) away',()=>{
  assert.match(between('function renderObjective','const stationLabelPoint'),/hintRoute\)\{[^]*hintRoute\.text/);
  const arrive=between('function updateStationObjective','if(!stationObjective)return;');
  assert.match(arrive,/d<=Math\.max\(10,hr\.arrivalRadius\)[^]*navigation=null[^]*showToast\(hr\.reached/);
  assert.match(source,/const chipRoute=\(\)=>navigation\?\.target\.hint\?toggleHintRoute\(false\):toggleObjectiveRoute\(\)/);
});

test('every hint has a place the route can use, and the hint texts stay in English',()=>{
  for(const hint of HINTS){assert.ok(hint.go&&(hint.go.at||hint.go.anchor||hint.go.arrival),hint.memory);assert.match(hint.text,/^[A-Za-z]/);}
  assert.match(between('function hintTarget','function toggleHintRoute'),/Find the memory: \$\{hint\.place\}/);
});

test('the dev test link ?hint=<memory>&objective=streetcar starts with both at once',()=>{
  assert.match(source,/import\.meta\.env\.DEV\)\{\n  const hintId=flags\.get\('hint'\);[^]*phase:'active',memoryId:hintId[^]*flags\.get\('objective'\)==='streetcar'\)mainObjective\.give\('st-clair-station'\)/);
});
