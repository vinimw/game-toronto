// The clip already closes at the same pose, but its incoming and outgoing
// tangents differ at the wrap. Round only the keys immediately around that seam.
export function smoothLoopSeam(track, duration) {
  const {times,values,ValueTypeName} = track;
  const last=times.length-1;
  if(last<3 || Math.abs(times[0])>1e-5 || Math.abs(times[last]-duration)>1e-5) return;
  const size=track.getValueSize();
  if (ValueTypeName!=='quaternion' && ValueTypeName!=='vector') return;
  const quaternion=ValueTypeName==='quaternion';
  const pose=index=>Array.from(values.subarray(index*size,(index+1)*size));
  const first=pose(0), end=pose(last);
  const align=value=>{
    const flip=quaternion && first.reduce((dot,component,i)=>dot+component*value[i],0)<0;
    return flip ? value.map(component=>-component) : value;
  };
  const final=align(end);
  // This correction applies only to tracks that already close at the seam.
  if (first.some((value,i)=>Math.abs(value-final[i])>1e-4)) return;
  const incoming=last-1, outgoing=1;
  const before=align(pose(incoming)), after=align(pose(outgoing));
  const beforeBefore=align(pose(incoming-1)), afterAfter=align(pose(outgoing+1));
  const startSpan=times[outgoing]-times[0], endSpan=times[last]-times[incoming];
  if (startSpan<=0 || endSpan<=0) return;
  const slope=(a,b,span)=>a.map((value,i)=>(b[i]-value)/span);
  const from=slope(before,first,endSpan), to=slope(first,after,startSpan);
  const seam=from.map((value,i)=>(value+to[i])*.5);
  const beforeSlope=slope(beforeBefore,before,times[incoming]-times[incoming-1]);
  const afterSlope=slope(after,afterAfter,times[outgoing+1]-times[outgoing]);
  const newTimes=[], samples=[];
  const append=(time,value)=>{
    if(quaternion){
      const magnitude=Math.hypot(...value);
      value=value.map(component=>component/magnitude);
    }
    newTimes.push(time);
    samples.push(...value);
  };
  function round(t0,t1,a,b,velocityA,velocityB){
    const span=t1-t0;
    // Extra keys make the linear/quaternion interpolants approximate the
    // cubic without touching the middle of the approved motion.
    for(let sample=1;sample<8;sample++){
      const t=sample/8, t2=t*t, t3=t2*t;
      append(t0+span*t,a.map((value,i)=>(2*t3-3*t2+1)*value
        +(t3-2*t2+t)*span*velocityA[i]+(-2*t3+3*t2)*b[i]
        +(t3-t2)*span*velocityB[i]));
    }
  }
  append(times[0],first);
  round(times[0],times[outgoing],first,after,seam,afterSlope);
  for(let i=outgoing;i<=incoming;i++)append(times[i],pose(i));
  round(times[incoming],times[last],before,first,beforeSlope,seam);
  append(times[last],first);
  track.times=new Float32Array(newTimes);
  track.values=new Float32Array(samples);
}

export function prepareLocomotionLoop(clip) {
  const firstFrame=Math.min(...clip.tracks.map(track=>track.times[0]));
  if (firstFrame>0 && firstFrame<clip.duration) {
    // Three.js holds the first key from time zero to its timestamp. The
    // exported locomotion starts at frame 1, so trim that hold on every repeat.
    for (const track of clip.tracks) track.shift(-firstFrame);
    clip.duration-=firstFrame;
  }
  for (const track of clip.tracks) smoothLoopSeam(track,clip.duration);
}
