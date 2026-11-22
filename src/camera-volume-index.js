/** Keep the camera's per-frame vegetation checks limited to nearby volumes. */
export function createCameraVolumeIndex(volumes,{cellSize=48,radius=64}={}){
  const all=volumes.slice(),grid=new Map();
  for(const volume of all){
    const key=`${Math.floor(volume.center[0]/cellSize)}:${Math.floor(volume.center[2]/cellSize)}`;
    const cell=grid.get(key)??[];cell.push(volume);grid.set(key,cell);
  }
  let focusCell='';
  return (x,z)=>{
    if(x===null||z===null){
      focusCell='';volumes.splice(0,volumes.length,...all);return;
    }
    const cellKey=`${Math.floor(x/cellSize)}:${Math.floor(z/cellSize)}`;
    if(cellKey===focusCell)return;
    focusCell=cellKey;
    const minX=Math.floor((x-radius)/cellSize),maxX=Math.floor((x+radius)/cellSize);
    const minZ=Math.floor((z-radius)/cellSize),maxZ=Math.floor((z+radius)/cellSize);
    const nearby=[];
    for(let cx=minX;cx<=maxX;cx++)for(let cz=minZ;cz<=maxZ;cz++)
      nearby.push(...(grid.get(`${cx}:${cz}`)??[]));
    volumes.splice(0,volumes.length,...nearby);
  };
}
