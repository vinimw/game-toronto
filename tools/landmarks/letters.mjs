// Block letters for landmark signage (docs/specs/0043, revisão 6). An original stroke font built
// from boxes (no font file, no logotype): each glyph is a list of strokes in a unit cell (x 0–0.8,
// y 0–1), drawn as boxes of width `stroke` along each segment. Only the glyphs the signs use.
import * as THREE from 'three';

const arc=(cx,cy,rx,ry,a0,a1,n=10)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*Math.PI/180;return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];});
export const GLYPHS={
  R:[[[0,0],[0,1],[.45,1]],arc(.45,.75,.3,.25,90,-90),[[.45,.5],[0,.5]],[[.38,.5],[.8,0]]],
  O:[arc(.4,.5,.4,.5,0,360,24)],
  G:[arc(.4,.5,.4,.5,40,320,20),[[.8,.08],[.8,.45],[.45,.45]]],
  E:[[[.75,1],[0,1],[0,0],[.75,0]],[[0,.5],[.6,.5]]],
  S:[[...arc(.4,.75,.36,.25,20,270,12),...arc(.4,.25,.36,.25,90,-160,12)]],
  C:[arc(.4,.5,.4,.5,40,320,20)],
  N:[[[0,0],[0,1],[.8,0],[.8,1]]],
  T:[[[0,1],[.8,1]],[[.4,1],[.4,0]]],
  // Spec 0080 (V13.1): the Sake Bar Kushi sign.
  K:[[[0,0],[0,1]],[[.8,1],[0,.42]],[[.25,.62],[.8,0]]],
  U:[[[0,1],[0,.3]],arc(.4,.3,.4,.3,180,360,12),[[.8,.3],[.8,1]]],
  H:[[[0,0],[0,1]],[[.8,0],[.8,1]],[[0,.5],[.8,.5]]],
  I:[[[.4,0],[.4,1]],[[.15,1],[.65,1]],[[.15,0],[.65,0]]],
  // Revisão 1 (spec 0080): IZAKAYA and SAKE BAR, and the street number 257.
  A:[[[0,0],[.4,1],[.8,0]],[[.15,.38],[.65,.38]]],
  B:[[[0,0],[0,1],[.45,1]],arc(.45,.76,.3,.24,90,-90),[[.45,.52],[0,.52]],[[.5,.52]],arc(.5,.26,.3,.26,90,-90),[[.5,0],[0,0]]],
  Y:[[[0,1],[.4,.5],[.8,1]],[[.4,.5],[.4,0]]],
  Z:[[[0,1],[.8,1],[0,0],[.8,0]]],
  '2':[[...arc(.4,.72,.36,.28,160,-30,10),[0,0],[.8,0]]],
  '5':[[[.75,1],[.08,1],[.04,.58]],arc(.4,.32,.38,.32,120,-150,12)],
  '7':[[[0,1],[.8,1],[.3,0]]],
  // Revisão 2 (spec 0080): the EC block's street number (124) and the grocery's MARKET board.
  M:[[[0,0],[0,1],[.4,.45],[.8,1],[.8,0]]],
  '1':[[[.18,.8],[.45,1],[.45,0]],[[.18,0],[.72,0]]],
  '4':[[[.6,0],[.6,1],[0,.32],[.8,.32]]],
  // Spec 0083 (V15): STREET GRILL BAR and the number 20.
  L:[[[0,1],[0,0],[.75,0]]],
  '0':[arc(.4,.5,.36,.5,0,360,24)],
  // Revisão 1 (spec 0083): the 23 Baldwin St signs (LIGHT CAFE, JAPANESE YAKITORI IZAKAYA, 23).
  J:[[[.8,1],[.8,.3]],arc(.4,.3,.4,.3,0,-180,12)],
  P:[[[0,0],[0,1],[.45,1]],arc(.45,.75,.3,.25,90,-90),[[.45,.5],[0,.5]]],
  F:[[[.75,1],[0,1],[0,0]],[[0,.52],[.6,.52]]],
  '3':[[...arc(.4,.74,.34,.26,150,-90,10),...arc(.4,.26,.36,.26,90,-150,10)]],
  // Spec 0085 (revisão 1): FOREST HILL VILLAGE on the Montclair Avenue Parkette planter.
  V:[[[0,1],[.4,0],[.8,1]]],
  // Spec 0085 (revisão 2): SECOND CUP and the Spadina Rd shop signs.
  D:[[[0,0],[0,1],[.4,1]],arc(.4,.5,.4,.5,90,-90,14),[[.4,0],[0,0]]],
  W:[[[0,1],[.2,0],[.4,.6],[.6,0],[.8,1]]],
  X:[[[0,0],[.8,1]],[[0,1],[.8,0]]],
  // Spec 0088: the village shop signs (Q, 6, 8, 9 and the marks of names such as WHAT A BAGEL! and TINA'S).
  Q:[arc(.4,.5,.4,.5,0,360,24),[[.5,.3],[.85,-.1]]],
  '6':[arc(.4,.3,.36,.3,0,360,16),[[.04,.3],[.1,.75],[.42,1],[.68,.94]]],
  '8':[arc(.4,.74,.32,.26,0,360,14),arc(.4,.27,.38,.27,0,360,14)],
  '9':[arc(.4,.7,.36,.3,0,360,16),[[.76,.7],[.7,.25],[.38,0],[.12,.06]]],
  '+':[[[.4,.25],[.4,.75]],[[.1,.5],[.7,.5]]],
  '-':[[[.1,.5],[.7,.5]]],
  '.':[[[.36,0],[.44,0]]],
  "'":[[[.4,1],[.4,.72]]],
  '!':[[[.4,1],[.4,.3]],[[.4,0],[.4,.02]]],
  ' ':[],
};

// Geometry of `text` in a local frame: x along the line, y up, z out of the wall; the line is
// centred on x = 0 with its baseline at y = 0. Returns [{geometry, matrix}] boxes to batch.
export function textBoxes(text,{height=3,stroke=.16,depth=.3,advance=1.05}={}){
  const out=[],unit=new THREE.BoxGeometry(1,1,1),w=stroke*height;
  const width=(text.length*advance-(advance-.8))*height;
  [...text].forEach((ch,k)=>{
    const x0=-width/2+k*advance*height;
    for(const line of GLYPHS[ch]??[])for(let i=1;i<line.length;i++){
      const [ax,ay]=line[i-1],[bx,by]=line[i];
      const a=[x0+ax*height,ay*height],b=[x0+bx*height,by*height],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<1e-4)continue;
      const m=new THREE.Matrix4().makeTranslation((a[0]+b[0])/2,(a[1]+b[1])/2,depth/2)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(b[1]-a[1],b[0]-a[0])))
        .multiply(new THREE.Matrix4().makeScale(L+w*.9,w,depth));
      out.push({geometry:unit,matrix:m});
    }
  });
  return out;
}
