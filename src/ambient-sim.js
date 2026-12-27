// Spec 0185: the simulation of the ambient cars: a light flow on almost every street, and only on the streets around her. Pure (no three.js), tested in Node.
// Cars are born on a street 70 to 190 m from her and out of her view, follow their street through the junctions (choosing at random, bigger streets
// a little more often), stop at dead ends and vanish out of view (never a U-turn), brake for the car ahead, give way to the one coming from the right and stop for her. They are
// taken off the road when they are far, or a little less far and out of view, so none appears or vanishes in front of her.
import {seeded} from './geo.js';
import {at} from './toronto-street-art.js';
import {carDistance} from './toronto-traffic.js';
import {AMBIENT_CLASSES,AMBIENT_ORDER,edgesNear,nextLeg,legFor,endNode,startNode} from './ambient-roads.js';

export const LENGTH=4.6,AVATAR=.35;
export const SPAWN_MIN=70,SPAWN_MAX=190,HIDE_FAR=260,HIDE_UNSEEN=205,REFRESH=40;
// Cars of the spec 0096 avenues are about this far apart; here the street density below says how many, per km of street within SPAWN_MAX.
// Spec 0196: `lights` = {at(crossing, dx, dz) → {light: 'green'|'amber'|'red'}}; with it, the cars stop at the line of a crossing that is red (or amber when
// they can still stop in comfort), queue behind each other and go when it turns green. Without it they never wait (the older tests).
export const MIN_WAIT_LEG=9,STUCK_LIMIT=45,EXIT_WAIT=12,DEAD_STAY=3,STOP_LINE=3,STOP_GAP=2,STOP_SHORT=.6,BRAKE=4.5; // the first car of a queue stops with its nose 1.4 m short of the line
export function createAmbient(first,{maxCars=20,seed=0xa3b17,drivable=()=>true,solid=()=>false,weather=()=>1,paints=12,lights=null}={}){
  const random=seeded(seed),cars=[];
  let net=first,max=maxCars;
  let nextId=0,centre=null,candidates=[],pools={},want={},clock=0,since=0;
  const tally={tries:0,quota:0,ring:0,road:0,seen:0,near:0,born:0};
  const refresh=(x,z)=>{
    centre=[x,z];candidates=edgesNear(net,x,z,SPAWN_MAX+30);
    const length={};for(const e of candidates)length[e.cls]=(length[e.cls]??0)+Math.min(e.len,SPAWN_MAX*1.4);
    // About a car per `density` km of street: the quiet flow. Never more than the cap, shared out in proportion.
    const raw={};let total=0;
    for(const c of AMBIENT_ORDER){raw[c]=(length[c]??0)/1000*AMBIENT_CLASSES[c].density*.8;total+=raw[c];}
    // The streets a car may be born on: some part of them lies in the ring around her (length-weighted pick through `cum`).
    pools={};
    for(const e of candidates){
      let inRing=false;
      for(let t=0;t<=e.len&&!inRing;t+=20){const p=at(e.pts,e.cum,t),d=Math.hypot(p.x-x,p.z-z);inRing=d>=SPAWN_MIN-40&&d<=SPAWN_MAX+40;}
      if(!inRing)continue;
      const pool=pools[e.cls]??={edges:[],cum:[]};pool.edges.push(e);pool.cum.push((pool.cum.at(-1)??0)+e.len);
    }
    const scale=total>max?max/total:1;
    want={};for(const c of AMBIENT_ORDER)want[c]=raw[c]*scale;
  };
  const usable=(edge)=>{const m=at(edge.pts,edge.cum,edge.len/2);return drivable(m.x,m.z);};
  const pose=car=>{const p=at(car.leg.points,car.leg.cum,car.s);car.x=p.x;car.z=p.z;car.dx=p.dx;car.dz=p.dz;};
  const place=(edge,dir,s,v)=>{
    const leg=nextLeg(edge,dir,random,{usable});
    const car={id:nextId++,leg,s:Math.min(s,leg.length-.5),v,model:Math.floor(random()*(AMBIENT_CLASSES[edge.cls].speed>10?4:3)),tone:Math.floor(random()*paints),stuck:0,exitWait:0,go:false,dead:false};
    pose(car);return car;
  };
  const have=cls=>cars.reduce((n,c)=>n+(c.leg.edge.cls===cls?1:0),0);
  const spawn=(avatar,view)=>{
    tally.tries++;
    const deficits=AMBIENT_ORDER.map(c=>pools[c]?Math.max(0,want[c]-have(c)):0);
    let pick=random()*deficits.reduce((a,b)=>a+b,0);
    if(!(pick>0)){tally.quota++;return false;}
    let cls=AMBIENT_ORDER[0];
    for(let i=0;i<deficits.length;i++){if(pick<=deficits[i]){cls=AMBIENT_ORDER[i];break;}pick-=deficits[i];}
    if(random()>Math.min(1,want[cls]-have(cls)+.2))return false;
    const pool=pools[cls];
    if(!pool){tally.ring++;return false;}
    // A point on a street of that class inside the ring around her: a few tries, because most streets are nearer or further.
    let edge=null,dir=1,s=0;
    for(let k=0;k<24&&!edge;k++){
      const target=random()*pool.cum.at(-1);let lo=0,hi=pool.cum.length-1;
      while(lo<hi){const mid=(lo+hi)>>1;if(pool.cum[mid]<target)lo=mid+1;else hi=mid;}
      const e=pool.edges[lo];if(e.bad)continue;
      const trim=Math.min(AMBIENT_CLASSES[e.cls].clear,e.len*.45),along=trim+random()*Math.max(0,e.len-2*trim),p=at(e.pts,e.cum,along),d=Math.hypot(p.x-avatar[0],p.z-avatar[1]);
      if(d>=SPAWN_MIN&&d<=SPAWN_MAX){edge=e;s=along-trim;}
    }
    if(!edge){tally.ring++;return false;}
    dir=edge.oneway?1:random()<.5?1:-1;
    const car=place(edge,dir,dir>0?s:Math.max(0,edge.len-2*Math.min(AMBIENT_CLASSES[edge.cls].clear,edge.len*.45)-s),AMBIENT_CLASSES[cls].speed*.7);
    const d=Math.hypot(car.x-avatar[0],car.z-avatar[1]);
    if(d<SPAWN_MIN-6||d>SPAWN_MAX+6){tally.ring++;return false;}
    if(!drivable(car.x,car.z)){tally.road++;return false;}
    if(view?.sees(car.x,car.z)){tally.seen++;return false;}
    if(cars.some(o=>Math.hypot(o.x-car.x,o.z-car.z)<16)){tally.near++;return false;}
    tally.born++;cars.push(car);return true;
  };
  // Distance to the nearest thing in the car's way, Infinity when it is free.
  const gapAhead=(car,avatar)=>{
    let gap=Infinity;
    for(const o of cars){
      if(o===car)continue;
      const rx=o.x-car.x,rz=o.z-car.z,along=rx*car.dx+rz*car.dz,lat=-rx*car.dz+rz*car.dx,same=o.dx*car.dx+o.dz*car.dz;
      if(along>0&&along<40&&Math.abs(lat)<1.8&&same>.3){gap=Math.min(gap,along-LENGTH);continue;}
      // Right of way: a car on her right that is about to cross her path goes first (not between cars that would only brush past: it is only
      // for the ones at an angle). A car that has waited long enough goes on, so four of them at a crossing never stand for ever.
      if(!car.go&&car.s<car.leg.run-.5&&lat>0&&along>-1&&along<12&&lat<9&&Math.abs(same)<.8&&Math.hypot(rx,rz)<14)gap=Math.min(gap,Math.max(0,along-LENGTH/2-2.5));
    }
    if(avatar&&Math.abs(avatar[0]-car.x)<32&&Math.abs(avatar[1]-car.z)<32){
      const {points,cum,length}=car.leg;
      for(let d=LENGTH/2-.2;d<25&&car.s+d<length;d+=.5){
        const p=at(points,cum,car.s+d);
        if(Math.hypot(p.x-avatar[0],p.z-avatar[1])<2.2){gap=Math.min(gap,d-LENGTH/2-1.2);break;}
      }
    }
    return gap;
  };
  // The distance from the car's front to the stop line of the crossing at the end of its leg, when that light says stop. Infinity otherwise.
  // The line is a few metres into the corner (the lane stops short of it already by the street's clearance).
  let dtNow=0;
  const lightGap=car=>{
    if(!lights)return Infinity;
    const {leg}=car,node=endNode(leg.edge,leg.dir),crossing=node?.signal;
    // A car that came into the crossing from one of its own nodes (a slip lane, the other carriageway) has passed its line already.
    // A connector of a few metres is not a place to wait on: the cars pile up on the next junction (they wait on the street before it).
    if(!crossing||startNode(leg.edge,leg.dir).signal===crossing||leg.length<MIN_WAIT_LEG)return Infinity;
    const line=Math.min(leg.length-.5,leg.run+STOP_LINE),front=car.s+LENGTH/2,left=line-front;
    if(left<-.5)return Infinity; // already over the line: it goes on through
    const end=at(leg.points,leg.cum,Math.max(0,leg.run-1)),state=lights.at(crossing,end.dx,end.dz).light;
    // Amber: a car that cannot stop before the line in comfort goes on, the others stop.
    if(state==='amber'&&car.v*car.v/(2*BRAKE)>left+1)return Infinity;
    if(state==='green'||state==='amber'){
      // Spec 0203 (rev. 2): never drive into a crossing there is no room to leave. When the street beyond it is full (a queue back from the next
      // light, a car standing there) the car waits at its line, on its green, until there is room (at most EXIT_WAIT s: no gridlock for ever).
      const next=leg.next;
      if(next&&left<14&&car.exitWait<EXIT_WAIT&&cars.some(o=>o!==car&&o.leg.edge===next[0]&&o.leg.dir===next[1]&&o.s<LENGTH+4&&o.v<2.5)){car.exitWait+=dtNow;return Math.max(0,left);}
      return Infinity;
    }
    return Math.max(0,left);
  };
  return {
    cars,
    get want(){return want;},
    get tally(){return tally;},
    // A new window of the map (she walked on): the cars on the old one drive out their legs.
    setNet(next){net=next;centre=null;},
    setMax(n){max=n;centre=null;},
    gapOf:(car,avatar)=>gapAhead(car,avatar),
    // Moves the flow by `dt` seconds. `avatar` [x, z] is where she stands; `view` {sees(x, z)} tells where the camera looks (may be null).
    step(dt,avatar,view=null){
      if(!avatar||!(dt>0))return;
      clock+=dt;since+=dt;dtNow=dt;
      const arrived=!centre;
      if(!centre||Math.hypot(centre[0]-avatar[0],centre[1]-avatar[1])>REFRESH)refresh(avatar[0],avatar[1]);
      // The flow is already there when she arrives (or crosses to a new part of the city): a burst of tries, then one every 0.35 s.
      if(arrived)for(let i=0;i<40&&cars.length<max;i++)spawn(avatar,view);
      if(since>.35){since=0;if(cars.length<max)spawn(avatar,view);}
      const mood=weather();
      for(const car of cars){
        if(car.dead){car.v=0;continue;} // spec 0203 (rev. 2): a car at the end of its street stays where it stopped until it is taken off the road
        const {leg}=car,cls=AMBIENT_CLASSES[leg.edge.cls],gap=gapAhead(car,avatar);
        let target=cls.speed*mood;
        const light=lightGap(car);car.atLight=light<Infinity;
        if(car.s>leg.run-9)target=Math.min(target,leg.cornerSpeed*(car.s>leg.run?1:Math.max(.8,(leg.run-car.s)/9+.4)));
        target=Math.min(target,Math.sqrt(Math.max(0,2*BRAKE*(Math.min(gap,light+STOP_SHORT)-STOP_GAP))));
        // A solid thing (a wall, a pole) a few metres ahead: stop, and if it never goes away the street is not for cars.
        const ahead=at(leg.points,leg.cum,Math.min(leg.length,car.s+3.4));
        const blocked=target>0&&solid(ahead.x,ahead.z);
        if(blocked)target=0;
        // Spec 0208: where the street surface is not built (a block still loading, or the edge of the playable map) the car stops short of it.
        const reach=at(leg.points,leg.cum,Math.min(leg.length,car.s+4+car.v*car.v/14));
        car.unbuilt=!drivable(reach.x,reach.z);
        if(car.unbuilt)target=0;
        car.v=target>car.v?Math.min(target,car.v+2.2*dt):Math.max(target,car.v-7*dt);
        car.v=Math.max(0,car.v);
        if(car.v<.15&&!car.dead&&!car.atLight){car.stuck+=dt;if(blocked&&car.stuck>2.5){leg.edge.bad=true;net.bad?.add(leg.edge.key);car.dead=true;}if(car.stuck>6)car.go=true;}
        else{if(!car.atLight)car.stuck=0;if(car.v>3&&car.go)car.go=false;}
        // Never advance into her, even when braking cannot make it in time.
        const before={x:car.x,z:car.z,dx:car.dx,dz:car.dz,s:car.s};
        car.s+=car.v*dt;
        if(car.s>=leg.length){
          const [edge,dir]=leg.next??[null,0];
          if(!edge){car.dead=true;car.deadFor=0;car.s=leg.length-.01;car.v=0;}
          else{
            const over=car.s-leg.length;
            car.leg=nextLeg(edge,dir,random,{usable});car.s=over;car.exitWait=0;
          }
        }
        pose(car);
        if(avatar&&car.v>0&&carDistance(car,avatar)<AVATAR+.1&&carDistance(car,avatar)<carDistance(before,avatar)-1e-4){Object.assign(car,before);car.v=0;}
      }
      for(let i=cars.length-1;i>=0;i--){
        const c=cars[i],d=Math.hypot(c.x-avatar[0],c.z-avatar[1]),unseen=view?!view.sees(c.x,c.z):false;
        if(c.dead)c.deadFor=(c.deadFor??0)+dt;
        if(d>HIDE_FAR||d>HIDE_UNSEEN&&unseen||c.dead&&(unseen||c.deadFor>DEAD_STAY&&d>9)||!drivable(c.x,c.z)||c.unbuilt&&c.stuck>8||c.stuck>40&&unseen||c.stuck>STUCK_LIMIT&&!c.atLight&&Math.hypot(c.x-avatar[0],c.z-avatar[1])>30)cars.splice(i,1); // spec 0196: a jam of cars on a knot of short streets is never left for ever; spec 0208: never on unbuilt ground
      }
    },
    clear(fn){for(let i=cars.length-1;i>=0;i--)if(fn(cars[i].x,cars[i].z))cars.splice(i,1);},
  };
}
