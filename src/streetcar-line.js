// Spec 0099: the 512 St Clair streetcar as a line one can ride: where it runs, where it stops and how each car moves. Pure (no Three.js), tested in
// Node. World metres (x east, z south). The geometry comes from public/data/toronto-streetcar.json (OSM tracks and platforms laid on St Clair's
// straightened cross-section by tools/toronto_corridor.py `finish_right_of_way`): `axis` the avenue's centre line, `route` the track from the St Clair
// West tunnel out to St Clair Station's loop and back. ESTIMATED: the ramp's grade and length, speeds, headway and the 5 s stops (the owner's).
export const TORONTO_STREETCAR_DATA='data/toronto-streetcar.json',TORONTO_SPADINA_DATA='data/toronto-spadina.json'; // the second: spec 0138, tools/build_spadina.mjs

export const CAR_LENGTH=30.2,CAR_HALF=1.27;       // Flexity Outlook: 30.2 m long, 2.54 m wide
export const DOORS=[11.1,5.35,-5.35,-11.1];       // door centres along the car, from its middle (right-hand side only)
export const DOOR_OPEN_SECONDS=5;                 // fully open, so there is time to step in
const DOOR_MOVE_SECONDS=.9;
export const PLATFORM={inner:3.05,outer:5.3,height:.2,ramp:2.2}; // from the axis; its ends slope down to the crosswalk
export const MEDIAN={inner:3.3,outer:5.25,height:.14};
// Spec 0202: the same platform for a street OSM maps as it is (Spadina Ave): measured from the track's own centre line, on the side of the doors
// (its tracks are 1.64 m from the axis, so these are PLATFORM's numbers less 1.75 m), with the stop's own length.
export const ROUTE_PLATFORM={inner:1.3,outer:3.55,height:.2,ramp:2.2,half:21};
const ALIGN=.4; // how far (m) a track may stray from the axis' usual offset before the planted median and the poles give way
// The ramp down to St Clair West's underground station: `length` metres of ramp before the portal, `depth` at the portal, `inside` the piece of tunnel drawn.
export const TUNNEL={length:78,depth:5,half:3.6,inside:64,clear:4.2};
// St Clair Station's own platform is inside the station building, which the game does not open: the cars stop this many metres further along the
// loop, beside open ground.
const LOOP_SHIFT=84;

export function polyline(points){
  const cum=[0];for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const length=cum.at(-1);
  const at=(s,r=0)=>{
    let lo=1,hi=points.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(cum[mid]<s)lo=mid+1;else hi=mid;}
    const a=points[lo-1],b=points[lo],l=cum[lo]-cum[lo-1]||1,t=(s-cum[lo-1])/l,dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
    return {x:a[0]+(b[0]-a[0])*t-dz*r,z:a[1]+(b[1]-a[1])*t+dx*r,dx,dz};
  };
  // Nearest point between s0 and s1: {s, r (right of travel positive), d}.
  const project=([x,z],s0=0,s1=length)=>{
    let best={d:Infinity,s:s0,r:0};
    for(let i=1;i<points.length;i++){
      if(cum[i]<s0||cum[i-1]>s1)continue;
      const a=points[i-1],b=points[i],l=cum[i]-cum[i-1]||1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
      const t=Math.max(0,Math.min(l,(x-a[0])*ux+(z-a[1])*uz)),qx=a[0]+ux*t,qz=a[1]+uz*t,d=Math.hypot(x-qx,z-qz);
      if(d<best.d)best={d,s:cum[i-1]+t,r:Math.sign(-(x-qx)*uz+(z-qz)*ux)*d};
    }
    return best;
  };
  return {points,cum,length,at,project};
}

export function createLine(data,ground=()=>0){
  if(data?.version!==1||data.dataset!=='toronto-streetcar'||!(data.route?.length>2)||!(data.axis?.length>2))return null;
  const axis=polyline(data.axis),route=polyline(data.route);
  // Spec 0138: the 510 on Spadina Ave is a second line. Its street is as OSM maps it, not laid on a finished `section` like St Clair Ave's, so it
  // has no platforms to stand on, medians or trees of its own.
  const finished=Boolean(data.section),names=data.terminals??{tunnel:'St Clair West Station',loop:'St Clair Station'};
  // The ramps: s of the portal, `dir` the way out of the tunnel along the axis (+1 east).
  const tunnels=data.tunnels.map(t=>{
    const dir=-t.into,portal=t.s,top=portal+dir*TUNNEL.length,p=axis.at(portal),q=axis.at(top);
    const yPortal=ground(p.x,p.z),yTop=ground(q.x,q.z);
    // Height of the track `d` metres down from the top: an eased grade to the portal, then level.
    const floor=d=>{
      if(d<=0)return null;
      const t=Math.min(1,d/TUNNEL.length),e=8/TUNNEL.length,drop=t<e?t*t/(2*e):t>1-e?1-e-(1-t)**2/(2*e):t-e/2;
      return yTop+(yPortal-yTop)*t-TUNNEL.depth*drop/(1-e);
    };
    return {name:t.name,dir,portal,top,yPortal,yTop,floor,down:s=>(top-s)*dir};
  });
  // Track height at a point on (or beside) the tracks: the ramp's floor inside its walls, else null.
  const rampHeight=(x,z)=>{
    const q=axis.project([x,z]);if(Math.abs(q.r)>TUNNEL.half||q.d>TUNNEL.half+.01)return null;
    for(const t of tunnels){const d=t.down(q.s);if(d>0&&d<TUNNEL.length+TUNNEL.inside)return t.floor(d);}
    return null;
  };
  const middle=route.length/2;
  const platforms=data.platforms.map(p=>{
    if(p.direction==='loop'){
      const c=p.ring.slice(0,-1).reduce((t,q)=>[t[0]+q[0]/(p.ring.length-1),t[1]+q[1]/(p.ring.length-1)],[0,0]),q=route.project(c,middle-250,middle+250);
      return {...p,routeS:q.s+LOOP_SHIFT,half:15};
    }
    const mid=(p.s[0]+p.s[1])/2,side=p.direction==='east'?1:-1,c=axis.at(mid,1.75*side);
    const q=side>0?route.project([c.x,c.z],0,middle):route.project([c.x,c.z],middle,route.length);
    return {...p,side,routeS:q.s,half:(p.s[1]-p.s[0])/2,shelter:p.shelter??!finished};
  });
  const stops=platforms.map(p=>({s:p.routeS,name:p.name==='Tweedsmuir Ave'?names.tunnel:p.name,cross:p.name,direction:p.direction,platform:p})).sort((a,b)=>a.s-b.s);
  stops.forEach((stop,i)=>{stop.index=i;stop.last=i===stops.length-1;});
  const terminal=stops.find(s=>s.direction==='loop');
  for(const stop of stops)stop.towards=stop.s<(terminal?.s??middle)?names.loop:names.tunnel;
  // The height the wheels run at, sampled once every 2 m (the ground under a street does not move).
  const profile=[];for(let s=0;s<=route.length+2;s+=2){const p=route.at(Math.min(s,route.length));profile.push(rampHeight(p.x,p.z)??ground(p.x,p.z)+.05);}
  const height=s=>{const k=Math.max(0,Math.min(profile.length-1.001,s/2)),i=Math.floor(k);return profile[i]+(profile[i+1]-profile[i])*(k-i);};
  // How far inside a tunnel a route point is (0 outside), for the light on the cars.
  const inside=s=>{if(s>200&&s<route.length-200)return 0;const p=route.at(s),q=axis.project([p.x,p.z]);return Math.max(0,Math.min(...tunnels.map(t=>t.down(q.s)-TUNNEL.length)));};
  // Platform floors for her feet: [height above the ground] or 0.
  const platformAt=(x,z)=>{
    if(!finished){ // spec 0202: the platform runs along the track on the doors' side, from where the stop is
      for(const stop of stops){
        const c=route.at(stop.s),half=Math.min(ROUTE_PLATFORM.half,Math.max(16,stop.platform.half));
        if(Math.abs(c.x-x)>half+8||Math.abs(c.z-z)>half+8)continue;
        const q=route.project([x,z],stop.s-half,stop.s+half);
        if(q.r<ROUTE_PLATFORM.inner||q.r>ROUTE_PLATFORM.outer)continue;
        const e=Math.min(q.s-(stop.s-half),stop.s+half-q.s);if(e<=0)continue;
        return ROUTE_PLATFORM.height*Math.min(1,e/ROUTE_PLATFORM.ramp);
      }
      return 0;
    }
    const q=axis.project([x,z]);
    for(const p of platforms){
      if(!p.s||Math.sign(q.r)!==p.side)continue;
      const r=Math.abs(q.r);if(r<PLATFORM.inner||r>PLATFORM.outer)continue;
      const e=Math.min(q.s-p.s[0],p.s[1]-q.s);if(e<=0)continue;
      return PLATFORM.height*Math.min(1,e/PLATFORM.ramp);
    }
    return 0;
  };
  // Planted medians beside the tracks (3.3–5.25 m from the axis): the right of way less the crossings (`gaps`), the platforms and the ramps.
  const from=data.gaps.east[0][0]-45,to=Math.min(axis.length,data.gaps.east.at(-1)[1]);
  const free=side=>{
    const holes=[...data.gaps[side>0?'east':'west'].map(([a,b])=>[a-.6,b+.6]),
      ...platforms.filter(p=>p.side===side).map(p=>[p.s[0]-1.2,p.s[1]+1.2]),
      ...tunnels.map(t=>[Math.min(t.portal,t.top)-1.5,Math.max(t.portal,t.top)+1.5])].sort((a,b)=>a[0]-b[0]);
    const out=[];let s=from;
    for(const [a,b] of holes){if(a-s>4)out.push([s,a]);s=Math.max(s,b);}
    if(to-s>4)out.push([s,to]);
    return out;
  };
  // Spec 0202: on a street OSM maps as it is, the median and the poles only stand where both tracks keep their usual 1.64 m from the axis.
  const aligned=(s,side)=>{const p=axis.at(s,side*1.64);return route.project([p.x,p.z]).d<ALIGN;};
  const alignedRuns=(a,b,side)=>{
    const out=[];let start=null;
    for(let s=a;s<=b+.01;s+=3){const ok=aligned(Math.min(s,b),side);if(ok&&start===null)start=s;if(!ok&&start!==null){if(s-3-start>4)out.push([start,s-3]);start=null;}}
    if(start!==null&&b-start>4)out.push([start,b]);
    return out;
  };
  const medians=[1,-1].flatMap(side=>free(side).flatMap(([a,b])=>finished?[[a,b]]:alignedRuns(a,b,side)).map(([a,b])=>({side,s:[a,b]})));
  const medianAt=(s,side)=>medians.some(m=>m.side===side&&s>m.s[0]&&s<m.s[1]);
  // Is the way across the tracks open here (a crossing or a crosswalk on either side)?
  const open=s=>['east','west'].some(k=>data.gaps[k].some(([a,b])=>s>a-1.5&&s<b+1.5));
  // Overhead line poles between the tracks, about every 36 m, never in a crossing or on a ramp.
  const onRamp=s=>tunnels.some(t=>s>Math.min(t.portal,t.top)-3&&s<Math.max(t.portal,t.top)+3)||tunnels.length>1&&s>tunnels[1].portal&&s<tunnels[0].portal;
  const poles=[];for(let s=from+12;s<to;){if(open(s)||onRamp(s)||!finished&&!(aligned(s,1)&&aligned(s,-1))){s+=3;continue;}poles.push(s);s+=36;}
  // Street trees (slender species, so the shopfronts stay in view) in the sidewalk's edge band, about every 13 m, clear of the crossings.
  const trees=[];
  if(finished)for(const side of [1,-1])for(let s=from+6,i=0;s<to;s+=13,i++){
    const jitter=Math.abs(Math.sin((s+side*37)*12.9898)*43758.5453)%1;
    if(open(s)||open(s+3)||open(s-3)||jitter<.1)continue;
    const p=axis.at(s,side*11.55);
    trees.push({id:`st-clair-tree:${side>0?'s':'n'}:${i}`,s,x:p.x,z:p.z,species:['honey locust','ginkgo','honey locust','serviceberry'][Math.floor(jitter*50)%4],leaf:'broadleaved',dbh:Math.round(13+jitter*12),source:'street'});
  }
  const all=[...data.axis,...data.route],box=[0,1].map(k=>Math.min(...all.map(p=>p[k]))-60).concat([0,1].map(k=>Math.max(...all.map(p=>p[k]))+60));
  const near=([x,z],range)=>x>box[0]-range&&x<box[2]+range&&z>box[1]-range&&z<box[3]+range&&Math.min(axis.project([x,z]).d,route.project([x,z],middle-250,middle+250).d)<range;
  // A mature tree of the City inventory keeps its place, not a trunk that fills the sidewalk: the models thicken with height.
  const slim=t=>finished&&(t.dbh??0)>38&&near([t.x,t.z],19)?{...t,dbh:38}:t;
  const raised=(x,z)=>{
    const on=platformAt(x,z);if(on)return on;
    const q=axis.project([x,z]),r=Math.abs(q.r);
    return r>MEDIAN.inner&&r<MEDIAN.outer&&medianAt(q.s,Math.sign(q.r))?MEDIAN.height:0;
  };
  // Where she stands: a platform, a median or the ground. Never the tracks' own height under the street (`rampHeight`): the ramp is walled
  // off, and past its mouth the tunnel runs under a street she walks on (spec 0105).
  const stand=(x,z,y)=>x<box[0]||x>box[2]||z<box[1]||z>box[3]?y:y+raised(x,z);
  const sign=data.sign??'512 ST CLAIR',street=sign.replace(/^\d+\s*/,'').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()); // 'St Clair', 'Spadina'
  return {data,finished,names,sign,street,number:data.number??'512',ground,axis,route,tunnels,stops,platforms,height,inside,rampHeight,platformAt,medians,medianAt,poles,trees,slim,from,to,stand,near,box};
}

// ---------- The cars ----------
const SPEED=28,ACCELERATION=3.5,BRAKE=3.5,HARD_BRAKE=6,LAYOVER=14,GAP=10;
export const carPose=(line,s)=>({...line.route.at(s),y:line.height(s)});

// count cars share the line, evenly apart. `step(dt, avatar)`: avatar [x,z] on foot, or null (aboard: she is not in the way).
export function createStreetcars(line,{count=8}={}){
  const {route,stops}=line,end=route.length;
  const first=CAR_LENGTH/2+1,lastS=end-CAR_LENGTH/2-1; // the whole car is inside the tunnel at both ends
  const cars=Array.from({length:count},(_,i)=>{
    const s=first+(lastS-first)*(i+.35)/count,next=stops.findIndex(stop=>stop.s>s+1);
    return {id:i,s,v:SPEED*.7,state:'running',next:next<0?stops.length:next,door:0,timer:0,hidden:false,stop:null};
  });
  const curve=s=>{const a=route.at(Math.max(0,s-6)),b=route.at(Math.min(end,s+6));const c=a.dx*b.dx+a.dz*b.dz;return c<.995?5:SPEED;};
  // Metres from the car's nose to the nearest thing in its way.
  const roomAhead=(car,avatar,blocked)=>{
    let room=Infinity;
    for(const o of cars)if(o!==car&&!o.hidden&&o.s>car.s)room=Math.min(room,o.s-car.s-CAR_LENGTH-2);
    if(avatar){
      const p=route.at(car.s);
      if(Math.hypot(p.x-avatar[0],p.z-avatar[1])<70){
        const q=route.project(avatar,car.s+CAR_LENGTH/2-.6,Math.min(end,car.s+CAR_LENGTH/2+45));
        if(q.d<CAR_HALF+.45)room=Math.min(room,q.s-car.s-CAR_LENGTH/2-1.4);
      }
    }
    // Spec 0138: a car of the street still on the track where the two cross (`blocked(x,z)`).
    if(blocked)for(let d=.5;d<26;d+=1){const p=route.at(Math.min(end,car.s+CAR_LENGTH/2+d));if(blocked(p.x,p.z)){room=Math.min(room,d-2);break;}}
    return room;
  };
  const step=(dt,avatar=null,blocked=null)=>{
    for(const car of cars){
      if(car.state==='turning'){ // underground, from the westbound to the eastbound track
        car.timer-=dt;
        const clear=!cars.some(o=>o!==car&&!o.hidden&&o.s<first+CAR_LENGTH+GAP+60);
        if(car.timer<=0&&clear)Object.assign(car,{s:first,v:0,state:'running',next:0,hidden:false,stop:null});
        continue;
      }
      if(car.state==='opening'){car.door=Math.min(1,car.door+dt/DOOR_MOVE_SECONDS);if(car.door===1){car.state='open';car.timer=DOOR_OPEN_SECONDS;}continue;}
      if(car.state==='open'){car.timer-=dt;if(car.timer<=0)car.state='closing';continue;}
      if(car.state==='closing'){car.door=Math.max(0,car.door-dt/DOOR_MOVE_SECONDS);if(car.door===0){car.state='running';car.next++;car.stop=null;}continue;}
      const stop=stops[car.next],toStop=stop?stop.s-car.s:Infinity,room=roomAhead(car,avatar,blocked);
      let target=Math.min(SPEED,curve(car.s),curve(Math.min(end,car.s+12)));
      target=Math.min(target,Math.sqrt(Math.max(0,2*BRAKE*toStop)),Math.sqrt(Math.max(0,2*HARD_BRAKE*room)));
      if(stop&&toStop>.05&&room>.5)target=Math.max(target,.35); // the last centimetres
      car.v=target>car.v?Math.min(target,car.v+ACCELERATION*dt):Math.max(target,car.v-HARD_BRAKE*2*dt);
      const move=Math.min(car.v*dt,Math.max(0,room),toStop);
      car.s+=move;
      if(stop&&stop.s-car.s<.02){car.s=stop.s;car.v=0;car.state='opening';car.stop=stop;continue;}
      if(car.s>=lastS){car.state='turning';car.hidden=true;car.v=0;car.timer=LAYOVER;}
    }
  };
  // Seconds until a car can open its doors at a stop (a rough count: running time plus the stops on the way).
  const wait=stop=>{
    const total=lastS-first,times=cars.map(car=>{
      if(car.stop===stop&&(car.state==='open'||car.state==='opening'))return 0;
      const s=car.hidden?first:car.s;let distance=stop.s-s;
      if(distance<1)distance+=total;
      const between=stops.filter(o=>{let d=o.s-s;if(d<1)d+=total;return d<distance-1;}).length;
      return distance/12+between*13+(stop.s-s<1||car.hidden?LAYOVER:0);
    });
    return Math.min(...times);
  };
  return {cars,step,wait};
}

// Her side of the doors: the car at a platform with its doors fully open, within reach. Never a moving car, never one whose doors are closing.
export function boardable(line,cars,[x,z],{reach=2.5}={}){
  for(const car of cars){
    if(car.hidden||car.state!=='open'||car.v!==0||!car.stop||car.stop.last)continue;
    const q=line.route.project([x,z],car.s-CAR_LENGTH/2+1,car.s+CAR_LENGTH/2-1);
    if(q.r>0&&q.r<CAR_HALF+reach&&q.d<CAR_HALF+reach)return {car,stop:car.stop};
  }
  return null;
}
// The point on the platform in front of a door, and the car's own points for a rider.
export function doorPoint(line,car,door,out=2.3){const p=line.route.at(car.s+DOORS[door],out);return [p.x,p.z];}
export const nearestDoor=(line,car,[x,z])=>DOORS.reduce((best,_,i)=>{const [a,b]=doorPoint(line,car,i,1.3),d=Math.hypot(a-x,b-z);return d<best.d?{i,d}:best;},{i:0,d:Infinity}).i;

// The car's five sections, each on the chord between its ends (so the car bends in a curve): {x, y, z, heading, pitch, inside}.
export const SECTIONS=[{kind:'front',at:11.65,half:3.45},{kind:'door',at:5.35,half:2.45},{kind:'middle',at:0,half:2.5},{kind:'door',at:-5.35,half:2.45},{kind:'rear',at:-11.65,half:3.45}];
export function sectionPoses(line,car){
  return SECTIONS.map(section=>{
    const s=car.s+section.at,h=section.half*.8,a=carPose(line,Math.max(0,s-h)),b=carPose(line,Math.min(line.route.length,s+h));
    const run=Math.hypot(b.x-a.x,b.z-a.z)||1;
    return {kind:section.kind,x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,heading:Math.atan2(b.x-a.x,b.z-a.z),pitch:-Math.atan2(b.y-a.y,run),inside:line.inside(s)};
  });
}
