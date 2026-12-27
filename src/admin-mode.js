// Spec 0217: admin mode. A typed code reveals the switch in Config; with the switch on, the open map travels to any street and the album can open a locked memory.
import {nearSegment} from './geo.js';
import {roadIndexOf,roadsAround} from './ambient-roads.js';

export const ADMIN_CODE='q1w2e3';

// Feeds one key at a time and calls `onMatch` when the last keys typed spell `code`. Keys are never swallowed: the game keeps reading them.
export function createCodeWatcher(code,onMatch){
  let typed='';
  return key=>{
    if(typeof key!=='string'||key.length!==1)return;
    typed=(typed+key.toLowerCase()).slice(-code.length);
    if(typed===code){typed='';onMatch();}
  };
}

// The point on a drivable street closest to `point`, searching wider rings until `limit` metres. `accept(x,z)` keeps only streets she can stand on (the built part of the map). Null when no street is near.
export function nearestStreet(roads,point,limit=3000,accept=()=>true){
  if(!roads?.length)return null;
  const index=roadIndexOf(roads);
  for(const half of [...new Set([150,500,1500,limit])].filter(h=>h<=limit)){
    let best=null;
    for(const road of roadsAround(index,point[0],point[1],half)){
      for(let i=1;i<road.points.length;i++){
        const a=road.points[i-1],b=road.points[i],gap=nearSegment(point,a,b);
        if(best&&gap>=best.distance)continue;
        const vx=b[0]-a[0],vz=b[1]-a[1],n=vx*vx+vz*vz||1,t=Math.max(0,Math.min(1,((point[0]-a[0])*vx+(point[1]-a[1])*vz)/n));
        const length=Math.sqrt(n);
        const at=[a[0]+vx*t,a[1]+vz*t];
        if(!accept(at[0],at[1]))continue;
        best={distance:gap,point:at,direction:[vx/length,vz/length],name:road.name??''};
      }
    }
    if(best&&best.distance<=half)return best;
  }
  return null;
}

// Where she may stand: the street point first, then rings around it, nearest first.
export function standingCandidates([x,z],reach=10){
  const out=[[x,z]];
  for(let r=1;r<=reach;r+=1)for(let i=0;i<12;i++){const a=i*Math.PI/6;out.push([x+Math.sin(a)*r,z+Math.cos(a)*r]);}
  return out;
}

// A small yes/no card over the game. `ask` resolves true or false; asking again closes the previous question as "no".
export function createConfirm(root){
  const box=document.createElement('div');
  box.className='admin-confirm hidden';box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');
  box.innerHTML='<div class="admin-confirm-card"><p class="eyebrow">ADMIN MODE</p><h3 class="admin-confirm-title"></h3><p class="admin-confirm-body"></p><div class="admin-confirm-actions"><button type="button" data-no>Cancel</button><button type="button" data-yes></button></div></div>';
  root.append(box);
  let settle=null;
  const done=answer=>{box.classList.add('hidden');const s=settle;settle=null;s?.(answer);};
  box.querySelector('[data-no]').onclick=()=>done(false);
  box.querySelector('[data-yes]').onclick=()=>done(true);
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();done(false);}},true);
  return {
    ask({title,body='',yes='Yes'}){
      done(false);
      box.querySelector('.admin-confirm-title').textContent=title;
      box.querySelector('.admin-confirm-body').textContent=body;
      box.querySelector('[data-yes]').textContent=yes;
      box.classList.remove('hidden');box.querySelector('[data-yes]').focus({preventScroll:true});
      return new Promise(resolve=>{settle=resolve;});
    },
    close:()=>done(false),
  };
}
