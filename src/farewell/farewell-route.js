// Spec 0129: the road of the farewell car, from the apartment's front door to the airport's drop-off. The line itself is made by
// tools/build_farewell_route.py from the roads of the map (src/farewell/farewell-route.json); this turns it into something a car can
// follow: rounded corners, the right-hand lane, a speed that slows for curves and stops at both ends, and the street under the wheels.
// Pure functions of the data: the ride, the camera and the tests all read the same line.
import data from './farewell-route.json' with {type:'json'};

export const LANE=1.8;        // metres right of the road's centre line
export const CORNER=9;        // radius of a turn at a crossing, in metres
export const STEP=1.5;        // metres between the samples of the driven line
export const CRUISE=27;       // m/s on a straight (about 97 km/h): faster than the traffic of those streets, so the ride is minutes, not a quarter of an hour
export const CURVE_G=3.2;     // the sideways acceleration she is made to feel in a turn, m/s²
export const ACCEL=2.4,BRAKE=3.2; // m/s²
export const FLOOR=1.2;       // never slower than this, or a car at rest would never start

const abbreviations=[[/\bAvenue\b/g,'Ave'],[/\bStreet\b/g,'St'],[/\bBoulevard\b/g,'Blvd'],[/\bRoad\b/g,'Rd'],[/\bSt\.\s/g,'St '],[/\bAve\.\s/g,'Ave ']];
export const streetName=name=>abbreviations.reduce((text,[from,to])=>text.replace(from,to),String(name??'')).replace(/\s+/g,' ').trim()
  .replace(/^St\. /,'St ');

// The corners of the line rounded with an arc of `radius` (a quadratic curve between the two points where the arc starts and ends).
export function roundCorners(points,radius=CORNER){
  const out=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],p=points[i],b=points[i+1];
    const l1=Math.hypot(p[0]-a[0],p[1]-a[1]),l2=Math.hypot(b[0]-p[0],b[1]-p[1]);
    if(l1<1e-6||l2<1e-6)continue;
    const u1=[(p[0]-a[0])/l1,(p[1]-a[1])/l1],u2=[(b[0]-p[0])/l2,(b[1]-p[1])/l2];
    const turn=Math.acos(Math.max(-1,Math.min(1,u1[0]*u2[0]+u1[1]*u2[1])));
    if(turn<.12){out.push(p);continue;}
    const d=Math.min(radius*Math.tan(turn/2),l1*.45,l2*.45),from=[p[0]-u1[0]*d,p[1]-u1[1]*d],to=[p[0]+u2[0]*d,p[1]+u2[1]*d];
    const steps=Math.max(3,Math.ceil(turn*6));
    for(let k=0;k<=steps;k++){
      const t=k/steps,m=1-t;
      out.push([m*m*from[0]+2*m*t*p[0]+t*t*to[0],m*m*from[1]+2*m*t*p[1]+t*t*to[1]]);
    }
  }
  out.push(points.at(-1));
  return out;
}
const lengths=points=>{const cum=[0];for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return cum;};
function resample(points,step){
  const cum=lengths(points),total=cum.at(-1),out=[],count=Math.max(1,Math.round(total/step));
  let k=1;
  for(let i=0;i<=count;i++){
    const s=total*i/count;
    while(k<points.length-1&&cum[k]<s)k++;
    const span=cum[k]-cum[k-1]||1,t=(s-cum[k-1])/span;
    out.push([points[k-1][0]+(points[k][0]-points[k-1][0])*t,points[k-1][1]+(points[k][1]-points[k-1][1])*t]);
  }
  return out;
}

// `route`: {points:[[x,z]…], streets:[[name,index]…]} like the JSON. Returns the driven line and what the ride needs from it.
export function createRoute(route=data,{lane=LANE,radius=CORNER,cruise=CRUISE,narrow=true}={}){
  const centre=resample(roundCorners(route.points,radius),STEP),n=centre.length;
  const headings=centre.map((p,i)=>{const a=centre[Math.max(0,i-1)],b=centre[Math.min(n-1,i+1)];return Math.atan2(b[0]-a[0],b[1]-a[1]);}); // atan2(dx,dz)
  // The lane narrows to the middle of the way over the last 70 m: the drop-off loop is a single narrow road, and a car at its right edge has its wheels on the verge.
  const centreCum=lengths(centre),centreLength=centreCum.at(-1),fade=i=>narrow?Math.max(0,Math.min(1,(centreLength-centreCum[i]-8)/70)):1; // Spec 0204: a bus keeps its lane to the stop
  let line=centre.map((p,i)=>{const h=headings[i],l=lane*fade(i);return [p[0]-Math.cos(h)*l,p[1]+Math.sin(h)*l];}); // the right-hand side of the way she faces
  // A tight corner pushes the offset line into a kink on its inner side: a few passes of averaging take it out, ends kept where they are.
  for(let pass=0;pass<3;pass++){
    const before=line.map(p=>[...p]);
    for(let i=1;i<n-1;i++){const k=narrow?3:Math.min(3,i,n-1-i),a=Math.max(0,i-k),b=Math.min(n-1,i+k);let x=0,z=0;for(let k=a;k<=b;k++){x+=before[k][0];z+=before[k][1];}line[i]=[x/(b-a+1),z/(b-a+1)];}
  }
  const cum=lengths(line),length=cum.at(-1);
  // Speed: the curve sets a ceiling, then acceleration and braking are made to fit (forward and backward passes), stopped at both ends.
  const turnRate=headings.map((h,i)=>{
    const a=Math.max(0,i-4),b=Math.min(n-1,i+4),dh=Math.atan2(Math.sin(headings[b]-headings[a]),Math.cos(headings[b]-headings[a]));
    return Math.abs(dh)/Math.max(.5,cum[b]-cum[a]);
  });
  const speed=turnRate.map(k=>Math.max(FLOOR*2,Math.min(cruise,Math.sqrt(CURVE_G/Math.max(k,1e-4)))));
  speed[0]=0;speed[n-1]=0;
  for(let i=1;i<n;i++)speed[i]=Math.min(speed[i],Math.sqrt(speed[i-1]**2+2*ACCEL*(cum[i]-cum[i-1])));
  for(let i=n-2;i>=0;i--)speed[i]=Math.min(speed[i],Math.sqrt(speed[i+1]**2+2*BRAKE*(cum[i+1]-cum[i])));
  // The street of each stretch: the JSON names the street from a point of the original line, found again here by its place along it.
  const original=lengths(route.points),originalLength=original.at(-1);
  const streets=route.streets.map(([name,index])=>({name:streetName(name),from:original[Math.min(index,original.length-1)]/originalLength*length}));
  const locate=s=>{const c=Math.max(0,Math.min(length,s)),i=Math.min(n-2,Math.max(0,Math.floor(c/length*(n-1)))),f=c/length*(n-1)-i;return [i,f];};
  return {
    length,points:line,cum,
    // Where the car stands and which way it points (yaw in the game's convention: the way the camera looks when it is behind).
    pose(s){
      const [i,f]=locate(s),a=line[i],b=line[i+1],h=headings[i]+Math.atan2(Math.sin(headings[i+1]-headings[i]),Math.cos(headings[i+1]-headings[i]))*f;
      return {x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,heading:h,yaw:Math.atan2(-Math.sin(h),-Math.cos(h))};
    },
    speedAt(s){const [i,f]=locate(s);return Math.max(FLOOR,speed[i]+(speed[i+1]-speed[i])*f);},
    streetAt(s){return [...streets].reverse().find(street=>s>=street.from-1e-6)?.name??streets[0].name;},
    // The time the whole ride takes at the speeds above, in seconds.
    seconds(){let t=0;for(let i=1;i<n;i++)t+=(cum[i]-cum[i-1])/Math.max(FLOOR,(speed[i]+speed[i-1])/2);return t;},
  };
}
export const ROUTE_DATA=data;
