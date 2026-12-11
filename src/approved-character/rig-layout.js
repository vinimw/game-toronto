// Pivots measured in the approved GLB's bind pose. Each finger includes three
// joints and a tip sample. The source hands are posed asymmetrically.
export const handLayout = {
  R: {
    Thumb: [[.006,.016,-.003],[.002,.033,-.009],[.004,.046,-.014],[.008,.058,-.017]],
    Index: [[-.010,.038,.021],[-.016,.057,.023],[-.015,.074,.025],[-.014,.085,.025]],
    Middle: [[-.008,.039,.032],[-.007,.058,.034],[-.001,.077,.035],[.006,.090,.035]],
    Ring: [[.003,.037,.043],[.004,.053,.046],[.013,.070,.046],[.019,.081,.045]],
    Pinky: [[.009,.032,.053],[.010,.044,.055],[.016,.055,.057],[.026,.065,.053]],
  },
  L: {
    Thumb: [[-.019,.012,-.004],[-.015,.029,-.012],[-.019,.043,-.017],[-.016,.054,-.022]],
    Index: [[-.002,.033,.017],[.005,.052,.020],[.004,.068,.020],[.002,.081,.021]],
    Middle: [[-.008,.036,.028],[-.008,.054,.029],[-.015,.071,.030],[-.019,.086,.030]],
    Ring: [[-.013,.033,.039],[-.015,.049,.042],[-.027,.065,.042],[-.027,.077,.040]],
    Pinky: [[-.022,.028,.048],[-.022,.039,.051],[-.028,.049,.051],[-.034,.060,.050]],
  },
};

// Face patches use Head-local coordinates with +Z forward. Surface weights
// follow the sculpt and the baked features of this specific character.
export const faceLayout = [
  {name:'Jaw',pivot:[0,.012,.025],patch:[0,.012,.073],radius:[.073,.045,.066],weight:.88},
  {name:'UpperLip',pivot:[0,.024,.100],radius:[.025,.011,.022],weight:.90},
  {name:'LowerLip',parent:'Jaw',pivot:[0,.016,.100],radius:[.025,.011,.022],weight:.90},
  ...['L','R'].flatMap(side=>{
    const sign=side==='L'?1:-1;
    const patch=(name,x,y,z,radius,weight,parent)=>({name:name+'.'+side,pivot:[x*sign,y,z],radius,weight,parent});
    return [
      patch('LipCorner',.020,.021,.088,[.015,.014,.022],.86),
      patch('Cheek',.052,.048,.081,[.026,.022,.026],.65),
      patch('Eye',.042,.073,.089,[.023,.012,.018],.82),
      patch('UpperLid',.043,.083,.090,[.029,.013,.021],.88),
      patch('LowerLid',.042,.063,.089,[.026,.011,.019],.82),
      patch('BrowInner',.029,.112,.101,[.017,.015,.023],.88),
      patch('BrowOuter',.053,.111,.091,[.019,.015,.024],.88),
    ];
  }),
];
