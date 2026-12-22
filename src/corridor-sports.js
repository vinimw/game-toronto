// Spec 0097: the pitches, play areas and pools of the playable sectors around Sherwood Park, drawn flat on the ground. The importer
// keeps their OSM outlines in each sector's `sports` list ({osmId, kind, points}); this turns an outline into coloured fills and
// painted lines (world metres, x east, z south). Colours and markings are ESTIMATED from the kind of pitch (no photo used); the
// baseball diamond's home plate is the corner of its outline nearest a right angle, which is how OSM draws a field (a fan from home plate).
const FILL={baseball:0x7aa653,soccer:0x72a24c,pitch:0x78a653,tennis:0x5d8b78,basketball:0x74848b,bowls:0x82b85a,playground:0xb7a07c,splash:0x86b6c8,pool:0x3f9fc4};
const LINE=0xf1efe6,DIRT=0xb88b5b,COPING=0xe6e1d3;
export const SPORT_Y={fill:.02,inner:.03,line:.04};

const open=r=>r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
const centre=r=>r.reduce((a,p)=>[a[0]+p[0]/r.length,a[1]+p[1]/r.length],[0,0]);
const rotate=([x,z],yaw)=>[x*Math.cos(yaw)-z*Math.sin(yaw),x*Math.sin(yaw)+z*Math.cos(yaw)];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];

// Home plate of a baseball outline: the vertex whose interior angle is closest to a right angle (and under 115°); the field opens along that angle's bisector.
export function homePlate(ring){
  let best=null;
  for(let i=0;i<ring.length;i++){
    const p=ring[i],a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length];
    const u=[a[0]-p[0],a[1]-p[1]],v=[b[0]-p[0],b[1]-p[1]],lu=Math.hypot(...u),lv=Math.hypot(...v);if(lu<1||lv<1)continue;
    const angle=Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(lu*lv))));
    if(angle<=Math.PI*115/180&&(!best||Math.abs(angle-Math.PI/2)<Math.abs(best.angle-Math.PI/2)))best={angle,p,dir:[u[0]/lu+v[0]/lv,u[1]/lu+v[1]/lv]};
  }
  const c=centre(ring);
  if(!best)return {home:c,yaw:0};  // a rounded outline: the diamond sits at its centre
  const l=Math.hypot(...best.dir)||1;return {home:best.p,yaw:Math.atan2(best.dir[1]/l,best.dir[0]/l)};
}

// {fills:[{points,color,y}], lines:[{points,half,color,y,closed}]} for one sports item.
export function sportsPieces(item){
  const ring=open(item.points??[]);if(ring.length<3)return {fills:[],lines:[]};
  const fills=[{points:ring,color:FILL[item.kind]??FILL.pitch,y:SPORT_Y.fill}],lines=[];
  const outline=(half=.07,color=LINE)=>lines.push({points:ring,half,color,y:SPORT_Y.line,closed:true});
  switch(item.kind){
    case 'baseball':{
      const {home,yaw}=homePlate(ring),side=27.4,c=centre(ring);
      // Only a field big enough for a diamond gets one (a mapped backstop corner or a tee-ball pitch does not).
      const span=Math.max(...ring.map(p=>Math.hypot(p[0]-c[0],p[1]-c[1])));
      if(span>side*.9){
        const at=(a,b)=>add(home,rotate([a,b],yaw)),h=side*Math.SQRT1_2;
        const first=at(h,-h),second=at(2*h,0),third=at(h,h);
        fills.push({points:[home,first,second,third],color:DIRT,y:SPORT_Y.inner});
        fills.push({points:[at(h*.5,0),at(h,-h*.62),at(2*h-h*.5,0),at(h,h*.62)],color:FILL.baseball,y:SPORT_Y.inner+.004});
        lines.push({points:[home,at(60,-60)],half:.07,color:LINE,y:SPORT_Y.line,closed:false});
        lines.push({points:[home,at(60,60)],half:.07,color:LINE,y:SPORT_Y.line,closed:false});
        for(const b of [first,second,third])fills.push({points:[[b[0]-.4,b[1]-.4],[b[0]+.4,b[1]-.4],[b[0]+.4,b[1]+.4],[b[0]-.4,b[1]+.4]],color:0xf4f1e8,y:SPORT_Y.line});
        fills.push({points:[[home[0]-.35,home[1]-.35],[home[0]+.35,home[1]-.35],[home[0]+.35,home[1]+.35],[home[0]-.35,home[1]+.35]],color:0xf4f1e8,y:SPORT_Y.line});
      }
      break;}
    case 'soccer':{
      outline(.1);
      // The halfway line across the pitch's short axis.
      let best=null;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!best||l>best.l)best={l,a,b};}
      const c=centre(ring),d=[(best.b[0]-best.a[0])/best.l,(best.b[1]-best.a[1])/best.l],n=[-d[1],d[0]],w=Math.min(...ring.map(p=>Math.abs((p[0]-c[0])*n[0]+(p[1]-c[1])*n[1])))||15;
      lines.push({points:[[c[0]-n[0]*w,c[1]-n[1]*w],[c[0]+n[0]*w,c[1]+n[1]*w]],half:.07,color:LINE,y:SPORT_Y.line,closed:false});
      break;}
    case 'tennis':case 'basketball':case 'bowls':case 'pitch':outline(.06);break;
    case 'splash':fills.push({points:ring,color:0xa9cfdc,y:SPORT_Y.inner});break;
    case 'pool':lines.push({points:ring,half:.2,color:COPING,y:SPORT_Y.line,closed:true});break;
    default:break;
  }
  return {fills,lines};
}
