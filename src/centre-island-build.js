// Spec 0074 (V8): what stands on the ferry docks and on Centre Island's shore: pier rails, bollards,
// fenders, the gangway, signs, the waiting benches and the skyline viewing platform. Geometry goes
// into the waterfront zone's shared batches (the same kit as toronto-harbour.js); collision is
// registered once by the caller. Every size is ESTIMATED; positions come from centre-island.js.
import * as THREE from 'three';
import {ISLAND_PIER_HALF,ISLAND_PIER_LENGTH} from './centre-island.js';

export function islandBuilders({at,kit,own,obstacle}){
  const {box,rod,bar,C,unit,place,signTexture}=kit;
  const steel=new THREE.Color(0x4a5056),rail=new THREE.Color(0xe7e4db),timber=new THREE.Color(0x8a6a48),slat=new THREE.Color(0x9a6b43),fender=new THREE.Color(0x1d1f22),
    red=new THREE.Color(0xb3261e),lamp=new THREE.Color(0xf2e6b8);
  const along=(p,n,t,a,s)=>[p[0]+n[0]*a+t[0]*s,p[1]+n[1]*a+t[1]*s];
  const yaw=n=>Math.atan2(n[0],n[1]);

  function sign(group,text,center,faceNormal,top,{width=7,bg='#1d3a4f',ink='#f4f2ec'}={}){
    const texture=signTexture(text,bg,ink);if(!texture)return;
    const geometry=new THREE.PlaneGeometry(width,width/6),material=new THREE.MeshStandardMaterial({map:texture,roughness:.7});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(center[0],top,center[1]);mesh.rotation.y=Math.atan2(faceNormal[0],faceNormal[1]);mesh.name='toronto:ferry-sign';
    group.add(mesh);own.push(geometry,material,texture);
  }
  function post(b,x,z,y,height,radius,id){rod(b.solid,x,y,z,radius,height,steel);if(id)obstacle(id,x,z,radius+.04,height);}

  // A pier: rails on both sides (open at the gangway), bollards and fenders on the berth side, lamps, bench, sign.
  function dock(b,group,dockPlan,{name,label}){
    const {shore,normal:n,tangent:t,pier,berth}=dockPlan,top=at(...pier.root)+.05;
    const midAlong=ISLAND_PIER_LENGTH-13;
    for(const s of [-1,1]){
      const open=s===berth.side;
      let previous=null;
      for(let a=-3;a<=ISLAND_PIER_LENGTH-.2;a+=2){
        const p=along(shore,n,t,a,s*(ISLAND_PIER_HALF-.12)),gap=open&&Math.abs(a-midAlong)<2.2;
        if(!gap){rod(b.solid,p[0],top,p[1],.035,1.05,rail);}
        if(previous&&!gap&&!(open&&Math.abs(a-2-midAlong)<2.2)){for(const h of [.55,1.05])bar(b.solid,[previous[0],top+h,previous[1]],[p[0],top+h,p[1]],.03,rail);}
        previous=gap?null:p;
      }
      // The pier's end is closed with a rail across; the berth side carries fenders and bollards.
      const e1=along(shore,n,t,ISLAND_PIER_LENGTH-.1,-ISLAND_PIER_HALF+.1),e2=along(shore,n,t,ISLAND_PIER_LENGTH-.1,ISLAND_PIER_HALF-.1);
      if(s===1)for(const h of [.55,1.05])bar(b.solid,[e1[0],top+h,e1[1]],[e2[0],top+h,e2[1]],.03,rail);
    }
    for(let a=midAlong-9;a<=midAlong+9;a+=3){
      const p=along(shore,n,t,a,berth.side*(ISLAND_PIER_HALF+.06));
      box(b.solid,p[0],top-.35,p[1],.28,.5,.9,fender,yaw(n));
    }
    for(const a of [midAlong-12,midAlong,midAlong+11]){const p=along(shore,n,t,a,berth.side*(ISLAND_PIER_HALF-.35));rod(b.solid,p[0],top,p[1],.14,.55,fender);}
    // Gangway: planks from the pier edge to the boat's door.
    const g=berth.gangway,gx=(g.from[0]+g.to[0])/2,gz=(g.from[1]+g.to[1])/2,gl=Math.hypot(g.to[0]-g.from[0],g.to[1]-g.from[1]);
    box(b.solid,gx,top+.04,gz,gl+.2,.09,1.9,timber,Math.atan2(g.to[0]-g.from[0],g.to[1]-g.from[1])+Math.PI/2);
    for(const k of [-1,1]){const r=along([gx,gz],n,t,k*.95,0);for(const h of [.55,1.05])bar(b.solid,[g.from[0]+n[0]*k*.95,top+h,g.from[1]+n[1]*k*.95],[g.to[0]+n[0]*k*.95,top+h,g.to[1]+n[1]*k*.95],.03,red);void r;}
    // Lamps and waiting benches near the pier's root, and the sign.
    for(const [a,s] of [[3,-1],[3,1],[19,-1]]){
      const p=along(shore,n,t,a,s*(ISLAND_PIER_HALF-.25));
      rod(b.solid,p[0],top,p[1],.06,4,steel);bar(b.solid,[p[0],top+4,p[1]],[p[0]-t[0]*s*.5,top+4.15,p[1]-t[1]*s*.5],.04,steel);
      b.solid.add(unit.blob,place(p[0]-t[0]*s*.55,top+4.1,p[1]-t[1]*s*.55,0,[.2,.12,.2]),lamp);obstacle(`${name}:lamp:${a}:${s}`,p[0],p[1],.1,4);
    }
    for(const s of [-1,1]){
      const p=along(shore,n,t,-1.5,s*(ISLAND_PIER_HALF+3.2)),h=Math.atan2(n[1],-n[0]);void h;
      box(b.solid,p[0],at(...p)+.43,p[1],.5,.07,1.8,slat,yaw(n));box(b.solid,p[0]+t[0]*s*.22,at(...p)+.72,p[1]+t[1]*s*.22,.06,.45,1.8,slat,yaw(n));
      rod(b.solid,p[0]-n[0]*.7,at(...p),p[1]-n[1]*.7,.05,.43,steel);rod(b.solid,p[0]+n[0]*.7,at(...p),p[1]+n[1]*.7,.05,.43,steel);
      obstacle(`${name}:bench:${s}`,p[0],p[1],.9,.8);
    }
    const sp=along(shore,n,t,-2.5,0);
    for(const s of [-1,1]){const px=along(sp,n,t,0,s*3.6);rod(b.solid,px[0],at(...px),px[1],.09,4.6,steel);obstacle(`${name}:sign-post:${s}`,px[0],px[1],.14,4.6);}
    if(label){sign(group,label,sp,[-n[0],-n[1]],at(...sp)+3.5,{width:7.2});sign(group,label,sp,n,at(...sp)+3.5,{width:7.2});}
  }

  // The skyline viewing platform on the north shore: a timber deck, rails on the three water sides, benches, a sign.
  function viewpoint(b,group,view){
    if(!view)return;
    const n=view.normal,t=[-n[1],n[0]],[hw,hd]=view.half,c=view.centre,y=at(...c)+.18;
    box(b.solid,c[0],y-.09,c[1],hw*2,.18,hd*2,timber,yaw(n)+Math.PI/2*0);
    for(const k of [-1,1])for(let a=-hw;a<=hw;a+=2){const p=along(c,t,n,a,k*0);void p;}
    // Posts and rails along the water edge (the edge facing `normal`) and both short sides.
    const corners=[[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]].map(([a,d])=>[c[0]+t[0]*a+n[0]*d,c[1]+t[1]*a+n[1]*d]);
    const sides=[[0,1],[1,2],[3,0]];
    for(const [i,j] of sides){
      const p=corners[i],q=corners[j],l=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.round(l/1.8));
      for(let m=0;m<=k;m++){const x=p[0]+(q[0]-p[0])*m/k,z=p[1]+(q[1]-p[1])*m/k;rod(b.solid,x,y,z,.04,1.05,rail);obstacle(`viewpoint:post:${i}:${m}`,x,z,.08,1.05);}
      for(const h of [.55,1.05])bar(b.solid,[p[0],y+h,p[1]],[q[0],y+h,q[1]],.03,rail);
    }
    for(const a of [-hw*.45,hw*.45]){
      const p=[c[0]+t[0]*a+n[0]*(hd-1.1),c[1]+t[1]*a+n[1]*(hd-1.1)];
      box(b.solid,p[0],y+.43,p[1],1.8,.07,.5,slat,yaw(n)+Math.PI/2);box(b.solid,p[0]-n[0]*.22,y+.72,p[1]-n[1]*.22,1.8,.45,.06,slat,yaw(n)+Math.PI/2);
      obstacle(`viewpoint:bench:${a}`,p[0],p[1],.9,.9);
    }
    const sp=[c[0]-n[0]*(hd-.4)+t[0]*(hw-1),c[1]-n[1]*(hd-.4)+t[1]*(hw-1)];
    rod(b.solid,sp[0],y,sp[1],.07,2.4,steel);obstacle('viewpoint:sign-post',sp[0],sp[1],.12,2.4);
    sign(group,'DOWNTOWN TORONTO VIEW',sp,[-n[0],-n[1]],y+2.5,{width:3.6});
  }
  return {dock,viewpoint};
}
