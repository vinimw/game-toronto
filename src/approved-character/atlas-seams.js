// The approved avatar uses one auto-unwrapped texture atlas with hundreds of
// small UV islands. The space between islands holds stray colours (hair
// strokes, gold specks) that bilinear filtering and mipmaps blend into the
// island edges, drawing dotted seams on hair and clothes. These helpers find
// every texel a triangle touches and give each untouched texel the colour of
// the nearest touched one. Touched texels are never modified. Spec 0014.

// Conservative coverage: a texel counts when its square overlaps a triangle.
// UV (0,0) is the first image row, as in glTF.
export function atlasCoverage(uv, index, width, height) {
  const mask = new Uint8Array(width*height);
  const count = index ? index.length : uv.length/2;
  for (let t=0; t+2<count; t+=3) {
    const a=index?index[t]:t, b=index?index[t+1]:t+1, c=index?index[t+2]:t+2;
    const ax=uv[a*2]*width, ay=uv[a*2+1]*height;
    const bx=uv[b*2]*width, by=uv[b*2+1]*height;
    const cx=uv[c*2]*width, cy=uv[c*2+1]*height;
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))), maxX=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))), maxY=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    if (minX>maxX || minY>maxY) continue;
    if (area===0) { // degenerate: mark its bounding texels only when tiny
      if (maxX-minX<2 && maxY-minY<2) for (let y=minY;y<=maxY;y++) mask.fill(1,y*width+minX,y*width+maxX+1);
      continue;
    }
    // Edge functions E(p)=A*x+B*y+C, positive inside. A texel square is
    // outside an edge when E at its best corner is still negative.
    const s=area>0?1:-1;
    const edges=[[ax,ay,bx,by],[bx,by,cx,cy],[cx,cy,ax,ay]].map(([x0,y0,x1,y1])=>{
      const A=-(y1-y0)*s, B=(x1-x0)*s;
      return [A,B,-(A*x0+B*y0),.5*(Math.abs(A)+Math.abs(B))];
    });
    const [[A0,B0,C0,R0],[A1,B1,C1,R1],[A2,B2,C2,R2]]=edges;
    for (let y=minY; y<=maxY; y++) {
      const py=y+.5, row=y*width;
      for (let x=minX; x<=maxX; x++) {
        const px=x+.5;
        if (A0*px+B0*py+C0+R0>=0 && A1*px+B1*py+C1+R1>=0 && A2*px+B2*py+C2+R2>=0) mask[row+x]=1;
      }
    }
  }
  return mask;
}

// For each texel, the index of the covered texel whose colour it takes:
// itself when covered, the nearest covered texel (breadth-first, 4-connected)
// otherwise, -1 when the atlas has no coverage at all.
export function nearestCoveredTexel(mask, width, height) {
  const size=width*height, source=new Int32Array(size).fill(-1), queue=new Int32Array(size);
  let head=0, tail=0;
  for (let i=0; i<size; i++) if (mask[i]) { source[i]=i; queue[tail++]=i; }
  while (head<tail) {
    const i=queue[head++], from=source[i], x=i%width;
    if (x>0 && source[i-1]<0) { source[i-1]=from; queue[tail++]=i-1; }
    if (x<width-1 && source[i+1]<0) { source[i+1]=from; queue[tail++]=i+1; }
    if (i>=width && source[i-width]<0) { source[i-width]=from; queue[tail++]=i-width; }
    if (i<size-width && source[i+width]<0) { source[i+width]=from; queue[tail++]=i+width; }
  }
  return source;
}

// Copies RGBA pixels in place. Returns how many texels changed source.
export function fillAtlasGutter(pixels, source) {
  let filled=0;
  for (let i=0; i<source.length; i++) {
    const from=source[i];
    if (from===i || from<0) continue;
    const to=i*4, at=from*4;
    pixels[to]=pixels[at]; pixels[to+1]=pixels[at+1]; pixels[to+2]=pixels[at+2]; pixels[to+3]=pixels[at+3];
    filled++;
  }
  return filled;
}

const mapSlots=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap'];
function readPixels(image, width, height) {
  const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height)
    :Object.assign(document.createElement('canvas'),{width,height});
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if (!context) throw new Error('No 2D canvas to read the avatar atlas');
  context.drawImage(image,0,0);
  return context.getImageData(0,0,width,height);
}

// One atlas: the meshes that sample it and every image laid out on it.
// Runs in the worker, or on the main thread as a fallback.
export function cleanAtlasJob({meshes,images,width,height}) {
  const mask=new Uint8Array(width*height);
  for (const {uv,index} of meshes) {
    const part=atlasCoverage(uv,index,width,height);
    for (let i=0;i<mask.length;i++) mask[i]|=part[i];
  }
  const source=nearestCoveredTexel(mask,width,height);
  let filled=0;
  const pixels=images.map(image=>{
    const data=readPixels(image,width,height);
    filled+=fillAtlasGutter(data.data,source);
    return data;
  });
  return {pixels,filled};
}

let worker;
function runInWorker(job) {
  worker ??= new Worker(new URL('./atlas-seams.worker.js',import.meta.url),{type:'module'});
  return new Promise((resolve,reject)=>{
    const done=event=>{
      worker.removeEventListener('message',done);worker.removeEventListener('error',failed);
      event.data?.error?reject(new Error(event.data.error)):resolve(event.data);
    };
    const failed=event=>{worker.removeEventListener('message',done);worker.removeEventListener('error',failed);worker.terminate();worker=null;reject(event.error??new Error(event.message||'Atlas worker failed'));};
    worker.addEventListener('message',done);worker.addEventListener('error',failed);
    worker.postMessage(job);
  });
}

// Cleans the gutter of every texture sampled by the meshes of a parsed glTF,
// before the first upload. The work runs in a worker so a background avatar
// load does not stall the frame; without workers it runs here. On failure the
// original textures stay in use. Returns a small report for diagnostics.
export async function cleanAvatarAtlas(gltf, {useWorker=true}={}) {
  const started=performance.now();
  const atlases=new Map();
  gltf.scene.traverse(object=>{
    const uv=object.geometry?.attributes.uv;
    if (!object.isMesh || !uv || uv.isInterleavedBufferAttribute || uv.normalized || uv.itemSize!==2) return;
    for (const material of [object.material].flat()) for (const slot of mapSlots) {
      const texture=material?.[slot], image=texture?.image;
      if (!image?.width || !image?.height) continue;
      const atlas=atlases.get(texture.source) ?? {textures:new Set(),geometries:new Set(),image};
      atlas.textures.add(texture); atlas.geometries.add(object.geometry);
      atlases.set(texture.source,atlas);
    }
  });
  // Group images that share the same meshes and size, so one mask serves all.
  const jobs=new Map();
  for (const atlas of atlases.values()) {
    const {width,height}=atlas.image;
    const key=[...atlas.geometries].map(geometry=>geometry.uuid).join()+':'+width+'x'+height;
    const job=jobs.get(key) ?? {width,height,geometries:atlas.geometries,atlases:[]};
    job.atlases.push(atlas); jobs.set(key,job);
  }
  const bitmaps=[...atlases.values()].every(atlas=>typeof ImageBitmap!=='undefined'&&atlas.image instanceof ImageBitmap);
  const canWork=useWorker && bitmaps && typeof Worker!=='undefined' && typeof OffscreenCanvas!=='undefined';
  const report={textures:0,filled:0,ms:0,thread:canWork?'worker':'main'};
  for (const {width,height,geometries,atlases:list} of jobs.values()) {
    const job={width,height,images:list.map(atlas=>atlas.image),
      meshes:[...geometries].map(geometry=>({uv:geometry.attributes.uv.array.slice(),index:geometry.index?.array.slice()??null}))};
    const {pixels,filled}=canWork?await runInWorker(job):cleanAtlasJob(job);
    list.forEach((atlas,i)=>{
      for (const texture of atlas.textures) { texture.image=pixels[i]; texture.needsUpdate=true; }
      atlas.image.close?.();
    });
    report.textures+=list.length; report.filled+=filled;
  }
  worker?.terminate(); worker=null;
  report.ms=Math.round(performance.now()-started);
  return report;
}
