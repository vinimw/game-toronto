// Spec 0136: how the scroll wheel, a trackpad and a pinch zoom the big map, and the cheap preview drawn while the zoom moves.
export const MIN_RADIUS=70;
const RATE=.004,PINCH_RATE=.012,MAX_STEP=.7;
// A slow notch of a mouse wheel on a Mac reports only a few pixels, like a trackpad does. An event that
// comes alone is a notch, so it always moves the map a visible step; a trackpad only sends its first event alone.
const LONE_STEP=.12,LONE_GAP=150;

// The factor for the visible radius: under 1 zooms in, over 1 zooms out.
export function wheelFactor({deltaY,deltaMode=0,ctrlKey=false},{gap=0,height=600}={}){
  if(!Number.isFinite(deltaY)||!deltaY)return 1;
  const pixels=deltaY*(deltaMode===1?33:deltaMode===2?height:1);
  let step=Math.abs(pixels)*(ctrlKey?PINCH_RATE:RATE);
  if(!ctrlKey&&gap>LONE_GAP)step=Math.max(LONE_STEP,step);
  return Math.exp(Math.sign(pixels)*Math.min(MAX_STEP,step));
}

// Zooms the view {center,radius,scale} and keeps the map point under the cursor where it is.
// dx, dy: the cursor from the middle of the canvas. Returns null once the whole map (`whole`: its radius) fits.
export function zoomView(view,factor,dx,dy,whole){
  const radius=Math.max(MIN_RADIUS,view.radius*factor);
  if(radius>=whole)return null;
  const scale=view.scale*view.radius/radius,shift=1/view.scale-1/scale;
  return {center:[view.center[0]+dx*shift,view.center[1]+dy*shift],radius,scale};
}

// Shows `view` with the last full drawing (`picture`, drawn at `from`) moved and stretched: far cheaper than drawing the map.
export function drawPreview(canvas,picture,from,view){
  const ctx=canvas.getContext('2d'),{width,height}=canvas;
  const pixels=width/canvas.getBoundingClientRect().width,k=view.scale/from.scale;
  const x=width/2*(1-k)+(from.center[0]-view.center[0])*view.scale*pixels;
  const y=height/2*(1-k)+(from.center[1]-view.center[1])*view.scale*pixels;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#eceee2';ctx.fillRect(0,0,width,height);
  ctx.drawImage(picture,x,y,width*k,height*k);
}
