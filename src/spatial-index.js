// Uniform grid over items' bounding boxes (docs/specs/0018): candidate lookup for the
// Toronto street plans, which grew from one block to 1.5 km of Bloor St W. Queries return
// item indices in their original order, so callers keep "first match wins" semantics.
export function createGridIndex(items,boundsOf,cell=24){
  const grid=new Map(),key=(i,j)=>i+':'+j;
  items.forEach((item,index)=>{
    const [w,n,e,s]=boundsOf(item);
    for(let i=Math.floor(w/cell);i<=Math.floor(e/cell);i++)for(let j=Math.floor(n/cell);j<=Math.floor(s/cell);j++){
      const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(index);
    }
  });
  return {
    // Indices of items whose box (grown by `pad`) may contain the point.
    near([x,z],pad=0){
      const seen=new Set();
      for(let i=Math.floor((x-pad)/cell);i<=Math.floor((x+pad)/cell);i++)for(let j=Math.floor((z-pad)/cell);j<=Math.floor((z+pad)/cell);j++)
        for(const index of grid.get(key(i,j))??[])seen.add(index);
      return [...seen].sort((a,b)=>a-b);
    },
  };
}
export const pointsBounds=(points,pad=0)=>{
  let w=Infinity,n=Infinity,e=-Infinity,s=-Infinity;
  for(const [x,z] of points){if(x<w)w=x;if(x>e)e=x;if(z<n)n=z;if(z>s)s=z;}
  return [w-pad,n-pad,e+pad,s+pad];
};
