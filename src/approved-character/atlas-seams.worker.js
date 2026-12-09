import {cleanAtlasJob} from './atlas-seams.js';

// Spec 0014: avatar atlas gutter fill off the main thread.
self.addEventListener('message',({data})=>{
  try {
    const result=cleanAtlasJob(data);
    for (const image of data.images) image.close?.();
    self.postMessage(result,result.pixels.map(image=>image.data.buffer));
  } catch (error) {
    self.postMessage({error:error.message});
  }
});
