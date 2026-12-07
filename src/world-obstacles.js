// Scene-owned plan-view broadphase. Solid trunks and low rocks intersect
// the walking plane; their visual assets can stream independently.
export function createObstacleGrid(cellSize=8){
  const cells=new Map(),entries=new Map();
  function keys(x,z,r){
    const result=[];
    for(let i=Math.floor((x-r)/cellSize);i<=Math.floor((x+r)/cellSize);i++)
      for(let j=Math.floor((z-r)/cellSize);j<=Math.floor((z+r)/cellSize);j++)result.push(i+':'+j);
    return result;
  }
  function remove(id){
    const entry=entries.get(id);
    if(!entry)return;
    for(const key of entry.keys){
      const bucket=cells.get(key);
      bucket.delete(entry);
      if(!bucket.size)cells.delete(key);
    }
    entries.delete(id);
  }
  return {
    remove,
    add(obstacle){
      const {id,x,z,radius,halfX,halfZ}=obstacle;
      const reach=radius??Math.hypot(halfX,halfZ);
      if(!id||![x,z,reach].every(Number.isFinite)||reach<=0)throw new Error('Invalid environmental obstacle');
      remove(id);
      const entry={...obstacle,keys:keys(x,z,reach)};
      entries.set(id,entry);
      for(const key of entry.keys){
        if(!cells.has(key))cells.set(key,new Set());
        cells.get(key).add(entry);
      }
    },
    query(x,z,r){
      for(const key of keys(x,z,r))for(const entry of cells.get(key)??[]){
        const dx=x-entry.x,dz=z-entry.z;
        let distance;
        if(entry.radius!==undefined)distance=Math.hypot(dx,dz)-entry.radius;
        else{
          const c=Math.cos(entry.yaw??0),s=Math.sin(entry.yaw??0);
          const u=Math.abs(dx*c-dz*s)-entry.halfX,v=Math.abs(dx*s+dz*c)-entry.halfZ;
          distance=Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v));
        }
        if(distance<=r){const {keys,...obstacle}=entry;return {obstacle,distance};}
      }
      return null;
    },
    list(){return [...entries.values()].map(({keys,...entry})=>entry);},
  };
}
