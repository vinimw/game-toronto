import {corridorPolyline} from './station-corridor.js';

// Frame that keeps the park entrance and the whole station corridor legible.
export const corridorFrame=[-330,-335,150,40];
export function mapFrame(world,position){
  if(!world.city)return world.bbox;
  const [w,n,e]=world.city.bbox;
  const union=[Math.min(world.bbox[0],w),Math.min(world.bbox[1],n),Math.max(world.bbox[2],e),world.bbox[3]];
  return position&&position[1]<120&&position[0]>-360&&position[0]<200?corridorFrame:union;
}

// The playable city is only the corridor; everything north of Bloor outside it is context.
function contextOutline(world){
  const bloor=world.features.filter(f=>f.kind==='path'&&f.name==='Bloor Street West').flatMap(f=>f.points).sort((a,b)=>a[0]-b[0]);
  return bloor.length?bloor:null;
}

export function drawLocalMap(canvas,world,portals,position,memories=[]){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height)return;
  const ratio=Math.min(devicePixelRatio,2);
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/width,canvas.height/height);

  const [west,north,east,south]=mapFrame(world,position);
  const padding=17;
  const scale=Math.max(.01,Math.min((width-2*padding)/(east-west),(height-2*padding)/(south-north)));
  const xy=([x,z])=>[width/2+(x-(west+east)/2)*scale,height/2+(z-(north+south)/2)*scale];
  ctx.fillStyle='#e8ebd9';ctx.fillRect(0,0,width,height);
  const [left,top]=xy([west,north]),[right,bottom]=xy([east,south]);
  ctx.fillStyle='#dce2cd';ctx.fillRect(left,top,right-left,bottom-top);
  ctx.save();
  ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
  // Only the imported boxes carry map data; outside them the map stays blank.
  const boxes=[world.bbox,...(world.city?[world.city.bbox]:[])];
  ctx.beginPath();for(const [a,b,c,d] of boxes){const [x0,y0]=xy([a,b]),[x1,y1]=xy([c,d]);ctx.rect(x0,y0,x1-x0,y1-y0);}ctx.clip();
  const fills={green:'#b7cb9b',water:'#9dc9c7',building:'#baaa97',sport:'#a6b87b'};
  for(const kind of ['green','sport','water','building','path','rail']){
    for(const feature of world.features){
      if(feature.kind!==kind||!feature.points.length)continue;
      ctx.beginPath();
      feature.points.forEach((point,i)=>{
        const [x,y]=xy(point);
        if(i)ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
      });
      if(fills[kind]){
        ctx.closePath();ctx.fillStyle=fills[kind];ctx.fill();
      }else{
        ctx.lineJoin='round';ctx.lineCap='round';
        ctx.strokeStyle=kind==='rail'?'#a18b78':'#fcf7e6';
        ctx.lineWidth=['primary','secondary','residential'].includes(feature.tags?.highway)?3:1.4;
        ctx.stroke();
      }
    }
  }
  if(world.city){
    // Context north of Bloor St W outside the corridor: dimmed and labelled.
    const bloor=contextOutline(world),[cw,cn,ce,cs]=world.city.area;
    if(bloor){
      ctx.save();
      ctx.beginPath();ctx.rect(left-2,top-2,right-left+4,bottom-top+4);
      const [ax,ay]=xy([cw,cn]),[bx,by]=xy([ce,cs]);ctx.rect(ax,ay,bx-ax,by-ay);ctx.clip('evenodd');
      ctx.beginPath();
      const first=bloor[0],last=bloor.at(-1),far=world.bbox[1]-400;
      ctx.moveTo(...xy([world.bbox[0]-400,far]));ctx.lineTo(...xy([world.bbox[0]-400,first[1]]));
      for(const point of bloor)ctx.lineTo(...xy(point));
      ctx.lineTo(...xy([world.bbox[2]+400,last[1]]));ctx.lineTo(...xy([world.bbox[2]+400,far]));ctx.closePath();
      ctx.fillStyle='rgba(232,226,212,.78)';ctx.fill();
      ctx.restore();
      ctx.setLineDash([4,3]);ctx.strokeStyle='#4d7b65';ctx.lineWidth=1.4;
      ctx.strokeRect(ax,ay,bx-ax,by-ay);ctx.setLineDash([]);
    }
    const route=corridorPolyline(world);
    if(route){
      ctx.beginPath();route.forEach((point,i)=>i?ctx.lineTo(...xy(point)):ctx.moveTo(...xy(point)));
      ctx.setLineDash([5,4]);ctx.strokeStyle='#b75d70';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([]);
    }
  }
  ctx.restore();
  ctx.strokeStyle='#9faa90';ctx.lineWidth=1;ctx.strokeRect(left,top,right-left,bottom-top);
  const label=(text,point,{color='#3e5346',size=10,align='center',angle=0}={})=>{
    const [x,y]=xy(point);if(x<left||x>right||y<top||y>bottom)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.font=`700 ${size}px system-ui`;ctx.textAlign=align;
    ctx.lineWidth=3;ctx.strokeStyle='#fbf8eecc';ctx.strokeText(text,0,0);ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
  };
  if(world.city){
    const station=world.city.station;
    label('Bloor St W',[-100,-128],{angle:-.29});
    label('High Park Ave',[-48,-235],{angle:1.27});
    label('fora da área',[-260,-250],{color:'#8b8576',size:9});
    label('fora da área',[110,-215],{color:'#8b8576',size:9});
    label('High Park',[-30,-30],{color:'#3f6b4c',size:11});
    const [sx,sy]=xy(station.entrance.position);
    ctx.fillStyle='#da291c';ctx.fillRect(sx-5,sy-5,10,10);ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.strokeRect(sx-5,sy-5,10,10);
    label('Estação High Park',[station.entrance.position[0]-4,station.entrance.position[1]-9],{color:'#9b2418',align:'right'});
    const [dx,dy]=xy(station.destination);
    ctx.beginPath();ctx.arc(dx,dy,7,0,Math.PI*2);ctx.strokeStyle='#b75d70';ctx.lineWidth=2;ctx.stroke();
  }

  function marker(point,{color,radius,square=false,offset=0}){
    const [x,y]=xy(point),at=Math.max(radius+2,Math.min(width-radius-2,x+offset));
    const row=Math.max(radius+2,Math.min(height-radius-2,y));
    if(offset){
      ctx.strokeStyle=color;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(at,row);ctx.stroke();
    }
    ctx.beginPath();
    if(square)ctx.rect(at-radius,row-radius,2*radius,2*radius);
    else ctx.arc(at,row,radius,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#fffaf0';ctx.lineWidth=2;ctx.stroke();
  }
  const close=(a,b,pixels)=>Math.hypot(a[0]-b[0],a[1]-b[1])*scale<pixels;
  for(const portal of portals)marker(portal.position,{color:'#9b6b2f',radius:5,square:true,
    offset:close(portal.position,position,18)?17:0});
  for(const point of memories)marker(point,{color:'#b95164',radius:5,
    offset:close(point,position,18)||portals.some(portal=>close(portal.position,point,14))?-17:0});
  marker(position,{color:'#274c40',radius:7});
  ctx.fillStyle='#354639';ctx.font='700 12px system-ui';ctx.textAlign='right';ctx.fillText('↑ N',width-8,15);
}
