import {insideAura} from './regions.js';
import * as THREE from 'three';
import {latLonToLocal} from './geo.js';
import {createWalkTest, finitePoint} from './movement.js';
import {collectResources, disposeScene} from './scene-resources.js';
import {mark} from './crash-log.js';

function localPoint(geo, origin) {
  if(!geo || !origin || ![geo.lat,geo.lon,origin.lat,origin.lon].every(Number.isFinite) ||
    Math.abs(geo.lat)>90 || Math.abs(geo.lon)>180 || Math.abs(origin.lat)>90 || Math.abs(origin.lon)>180) {
    throw new Error('Invalid geographic anchor');
  }
  return latLonToLocal(geo.lat,geo.lon,origin);
}

// The point itself, or the closest one up to 6 m away where she can stand and take a step.
export function freeSpot([x,z],canWalk) {
  const free=(a,b)=>canWalk(a,b)&&[[.5,0],[-.5,0],[0,.5],[0,-.5]].some(([dx,dz])=>canWalk(a+dx,b+dz));
  if(free(x,z))return [x,z];
  for(let reach=.5;reach<=6;reach+=.5)for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,a=x+Math.sin(angle)*reach,b=z+Math.cos(angle)*reach;
    if(free(a,b))return [a,b];
  }
  return null;
}

export class SceneManager {
  constructor({manifest,loadRegion,buildScene,avatar,sharedResources=[],onBusy=()=>{},onProgress=()=>{},fade=async()=>{},onActivate=()=>{},preparePresentation=async()=>{},
    progress=null,prepareDownloads=async()=>{},warmup=async()=>{},yieldToPaint=async()=>{}}) {
    // `progress` (LoadingProgress) receives measured phases; the other hooks
    // download region files, warm up the GPU and let the screen repaint between
    // blocking steps. All are optional so the manager stays usable headless.
    Object.assign(this,{manifest,loadRegion,buildScene,avatar,onBusy,onProgress,fade,onActivate,preparePresentation,progress,prepareDownloads,warmup,yieldToPaint});
    this.sharedResources=new Set([...collectResources(avatar.root),...sharedResources]);
    this.active=null;this.outside=null;this.deferred=null;this.loading=false;
    const ids=new Set();
    for(const [id,region] of Object.entries(manifest)){
      if(region.id!==id)throw new Error(`Region ID mismatch: ${id}`);
      for(const portal of region.portals){
        if(!portal.id || ids.has(portal.id))throw new Error(`Duplicate or missing portal ID: ${portal.id}`);
        ids.add(portal.id);
      }
    }
  }

  prepare(id,entryId,world) {
    const definition=this.manifest[id],entry=definition?.entries[entryId];
    if(!definition || !entry)throw new Error(`Unknown region entry: ${id}/${entryId}`);
    if(!Number.isFinite(entry.yaw??0))throw new Error('Invalid entry heading');
    const spawn=localPoint(entry.geo,world.origin);
    if(!finitePoint(world.bbox) || world.bbox.length!==4 || world.bbox[0]>=world.bbox[2] || world.bbox[1]>=world.bbox[3] || !Array.isArray(world.features))throw new Error('Invalid region data');
    const canWalk=createWalkTest(world.features,world.bbox);
    if(!canWalk(...spawn))throw new Error(`Obstructed region entry: ${id}/${entryId}`);
    const portals=definition.portals.map(portal=>{
      if(!this.manifest[portal.target.region]?.entries[portal.target.entry])throw new Error(`Invalid portal target: ${portal.id}`);
      const {aura,...plain}=portal,real=aura&&world.mode==='osm';
      const position=localPoint(real?aura.geo:portal.geo,world.origin);
      if(!canWalk(...position) || !Number.isFinite(portal.radius) || !(portal.radius>0))throw new Error(`Invalid portal: ${portal.id}`);
      return real?{...plain,position,radius:aura.halfAlong,aura}:{...plain,position};
    });
    return {id,entryId,world,portals,spawn,yaw:entry.yaw??0};
  }

  create(prepared) {
    const scene=new THREE.Scene();
    scene.name=`region:${prepared.id}`;
    try {
      const stats=this.buildScene(scene,prepared.world,prepared.portals);
      return {...prepared,scene,stats};
    } catch(error) {
      disposeScene(scene,this.sharedResources);
      throw error;
    }
  }

  activate(instance,position=instance.spawn,yaw=instance.yaw) {
    instance.scene.add(this.avatar.root);
    this.avatar.root.position.set(position[0],0,position[1]);
    this.avatar.root.rotation.set(0,yaw,0);
    this.active=instance;
    this.onActivate(instance);
  }

  unload() {
    if(!this.active)return;
    this.avatar.root.removeFromParent();
    this.active.stats.streaming?.dispose();
    disposeScene(this.active.scene,this.sharedResources);
    this.active=null;
  }

  // `behind(world)`: when true the region is built but not shown, because an interior opens right after it (spec 0123): the loading
  // screen stays, and the surroundings and shaders are prepared later, when she walks out.
  async load(id,entryId,{keepProgress=false,behind=()=>false,resume=null}={}) {
    if(this.loading)return false; // No overlapping transitions or double taps.
    const definition=this.manifest[id];
    if(!definition?.entries[entryId])throw new Error(`Unknown region entry: ${id}/${entryId}`);
    this.loading=true;
    let previous=null,hidden=false;
    const {progress}=this;
    try {
      this.onBusy(true);
      if(!keepProgress)progress?.reset();
      await this.fade(true,definition.name);
      // Region files first, with measured bytes, so a network failure leaves
      // the current scene untouched and tells the player what failed.
      mark('load:download',id);
      progress?.begin('download');
      await this.prepareDownloads(definition);
      progress?.complete('download');
      // Keep the old scene for recoverable data/validation errors. Only data,
      // never a second GPU scene, is prepared while it remains alive.
      this.onProgress('Geographic data');
      progress?.begin('build',{total:3,detail:'Reading the map'});
      const prepared=this.prepare(id,entryId,await this.loadRegion(definition,this.onProgress));
      hidden=behind(prepared.world);
      progress?.advance('build',1,{detail:'Building terrain, buildings and plants'});
      if(this.active)previous={prepared:this.active,position:[this.avatar.root.position.x,this.avatar.root.position.z],yaw:this.avatar.root.rotation.y};
      this.onProgress('Terrain and navigation');
      this.unload();
      if(hidden){
        // Spec 0148: the apartment opens first, so the city scene is not built yet. Only its data waits; the scene is built the first
        // time she walks out (`leaveInterior`), which keeps the first load small on phones.
        this.deferred={...prepared,lazy:true};
        mark('load:city-deferred',id);
        progress?.complete('build');progress?.complete('arrival');
        return true;
      }
      let destination;
      try {
        await this.yieldToPaint(); // Show the phase before the blocking build.
        mark('load:build-scene',id);
        destination=this.create(prepared);
        mark('load:scene-built',id);
        progress?.complete('build');
        progress?.begin('arrival',{total:1,detail:'Arrival surroundings'});
        if(prepared.world.streamingEager)await destination.stats.streaming?.prime();
        // Spec 0126: `resume(world)` gives the saved {position,yaw}. Its surroundings are built first, because only then the scene can
        // tell whether she still fits there; if the map changed and she does not, she starts at the region's own entry.
        const back=resume?.(prepared.world);
        if(back){
          const entry={spawn:destination.spawn,yaw:destination.yaw};
          Object.assign(destination,{spawn:back.position,yaw:back.yaw});
          await this.preparePresentation(destination,progress);
          const spot=freeSpot(back.position,destination.stats.canWalk);
          if(spot)destination.spawn=spot;
          else{Object.assign(destination,entry);await this.preparePresentation(destination,progress);}
        }else if(!hidden)await this.preparePresentation(destination,progress);
        progress?.complete('arrival');
        this.activate(destination);
        destination.cold=hidden;
        if(!hidden){await this.warmup(destination,progress);progress?.finish();}
      } catch(error) {
        if(destination&&this.active!==destination){
          destination.stats.streaming?.dispose();
          disposeScene(destination.scene,this.sharedResources);
        }
        this.unload();
        // Rebuild the old scene only after partial destination disposal.
        if(previous)this.activate(this.create(previous.prepared),previous.position,previous.yaw);
        progress?.fail(error);
        throw error;
      }
      return true;
    } catch(error) {
      hidden=false;
      progress?.fail(error);
      throw error;
    } finally {
      try {if(!hidden)await this.fade(false,definition.name);}
      finally {this.loading=false;this.onBusy(false);}
    }
  }

  // Spec 0148: builds the scene of a deferred region (data only until now). Nothing is shown; the caller activates it.
  async materialize(lazy,prepare=async()=>{}) {
    await this.yieldToPaint();
    mark('city:build-scene',lazy.id);
    const instance=this.create(lazy);
    mark('city:scene-built',lazy.id);
    delete instance.lazy;
    mark('city:surroundings');
    try{await prepare(instance,this.progress);}
    catch(error){
      instance.stats.streaming?.dispose();
      disposeScene(instance.scene,this.sharedResources);
      throw error;
    }
    mark('city:surroundings-ready');
    instance.cold=true;
    return instance;
  }

  // Spec 0118 (V20): a small interior opened from the active region. The region stays built, unrendered and unstreamed, so the
  // way back is immediate; only the interior is created and disposed. `open()` resolves to {world,buildScene,spawn,yaw,name}.
  // `resume` ({position,yaw}, spec 0126) puts her back where she stopped inside, if she still fits there.
  async enterInterior(id,name,open,{keepProgress=false,resume=null}={}) {
    if(this.loading||(!this.active&&!this.deferred)||this.outside)return false;
    this.loading=true;
    const {progress}=this,outside=this.active??this.deferred,{root}=this.avatar;
    const position=[root.position.x,root.position.z],heading=root.rotation.y;
    let scene=null;
    try {
      this.onBusy(true);if(!keepProgress)progress?.reset();
      await this.fade(true,name);
      progress?.begin('download');
      mark('interior:open',id);
      const {world,buildScene,spawn,yaw}=await open();
      progress?.complete('download');progress?.begin('build',{total:1,detail:'Opening the door'});
      await this.yieldToPaint();
      scene=new THREE.Scene();scene.name=`region:${id}`;
      const instance={id,name,world,portals:[],spawn,yaw,scene,stats:buildScene(scene)};
      const back=resume&&freeSpot(resume.position,instance.stats.canWalk);
      if(back)Object.assign(instance,{spawn:back,yaw:resume.yaw});
      progress?.complete('build');progress?.complete('arrival');
      this.avatar.root.removeFromParent();
      this.outside=outside;
      this.deferred=null;
      this.activate(instance);
      await this.warmup(instance,progress);
      progress?.finish();
      return true;
    } catch(error) {
      this.avatar.root.removeFromParent();
      if(scene)disposeScene(scene,this.sharedResources);
      this.outside=null;
      if(outside.lazy){
        // The apartment did not open and the city was never built: build it now, so she is not left with nothing.
        try{this.activate(await this.materialize(outside),position,heading);}
        catch(second){console.error('The city did not open either:',second);this.deferred=outside;}
      }else this.activate(outside,position,heading);
      progress?.fail(error);
      throw error;
    } finally {
      try {await this.fade(false,name);}
      finally {this.loading=false;this.onBusy(false);}
    }
  }

  async leaveInterior(position,yaw,prepare=async()=>{}) {
    if(this.loading||!this.outside)return false;
    this.loading=true;
    const {outside,active,progress}=this;
    try {
      this.onBusy(true);progress?.reset();
      await this.fade(true,this.manifest[outside.id].name);
      let city=outside;
      if(outside.lazy){
        // Spec 0148: the second loading screen, the real one: the city is built now.
        progress?.begin('build',{total:1,detail:'Building terrain, buildings and plants'});
        city=await this.materialize(outside,prepare);
        progress?.complete('build');
      }else await prepare(outside,progress);
      this.avatar.root.removeFromParent();
      active.stats.dispose?.();
      disposeScene(active.scene,this.sharedResources);
      this.outside=null;
      mark('city:activate');
      this.activate(city,position,yaw);
      if(city.cold){city.cold=false;await this.warmup(city,progress);}
      progress?.finish();
      return true;
    } finally {
      try {await this.fade(false,this.manifest[outside.id].name);}
      finally {this.loading=false;this.onBusy(false);}
    }
  }

  nearbyPortal(position) {
    if(this.loading || !finitePoint(position))return null;
    // A portal with an aura is entered by touching the aura; the others by their radius.
    return this.active?.portals.find(p=>p.aura?insideAura(position,p.aura,p.position):
      Math.hypot(position[0]-p.position[0],position[1]-p.position[1])<p.radius)??null;
  }

  travel(portalId,options={}) {
    const portal=this.nearbyPortal([this.avatar.root.position.x,this.avatar.root.position.z]);
    if(!portal || portal.id!==portalId)return Promise.resolve(false);
    return this.load(portal.target.region,portal.target.entry,options);
  }
}
