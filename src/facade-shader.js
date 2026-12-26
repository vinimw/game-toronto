// Procedural facade, roof and opening patterns for generic OSM buildings.
// Driven by the per-vertex attributes aFacade (u, v, wall length, storey
// height) and aSurface (kind, seed, flags) written by building-facade.js.
// No textures. Patterns fade with screen-space derivatives, and the shared
// `facadeDetail` uniform turns them off for the Low quality profile.
// Windows, doors and materials are illustrative, not surveyed.

import {night} from './night-lighting.js'; // spec 0153
export const facadeDetail={value:1};
export function setFacadeDetail(profile){facadeDetail.value=profile==='low'?0:1;}

const declarations=`
uniform float facadeDetail,facadeNight;
varying vec4 vFacade;
varying vec3 vSurface;
float facadeGlass=0.;
vec3 facadeGlow=vec3(0.);
float fcHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fcNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(fcHash(i),fcHash(i+vec2(1.,0.)),f.x),mix(fcHash(i+vec2(0.,1.)),fcHash(i+vec2(1.,1.)),f.x),f.y);
}
`;

const pattern=`
// Derivatives must be taken outside the branch below (uniform control flow).
float fcPx=max(fwidth(vFacade.x),fwidth(vFacade.y))+1e-5;
#include <color_fragment>
if(facadeDetail>.5&&vSurface.x>.5){
  float fcKind=vSurface.x,fcSeed=vSurface.y;
  float fcU=vFacade.x,fcV=vFacade.y;
  // Fine courses fade out before they alias.
  float fcFine=1.-smoothstep(.02,.07,fcPx);
  vec3 fcBase=diffuseColor.rgb,fcOut=fcBase;
  bool fcWall=fcKind<3.5||(fcKind>5.5&&fcKind<6.5);
  // Hand-painted wobble: warp the pattern coordinates with soft noise.
  vec2 fcWarp=vec2(fcNoise(vec2(fcU,fcV)*2.1+fcSeed*9.)-.5,fcNoise(vec2(fcU,fcV)*2.1+17.)-.5)*.06;
  float wu=fcU+fcWarp.x,wv=fcV+fcWarp.y;

  if(fcKind<1.5){
    // Painted brick: soft courses with a light, low-contrast mortar.
    float row=floor(wv/.0775);
    float bx=(wu+mod(row,2.)*.1075+fcSeed*7.)/.215;
    float fx=fract(bx),fy=fract(wv/.0775);
    float mortar=max(1.-smoothstep(.03,.2,fy),1.-smoothstep(.015,.09,fx));
    vec3 brick=fcBase*(1.+(fcHash(vec2(floor(bx),row))-.5)*.22);
    fcOut=mix(fcBase,mix(brick,vec3(.62,.55,.48),mortar*.42),fcFine);
  }else if(fcKind<2.5){
    // Clapboards with a soft shadow under each board.
    float fy=fract(wv/.15),id=floor(wv/.15);
    float shade=1.-.14*(1.-smoothstep(0.,.2,fy));
    fcOut=fcBase*(1.+(fcHash(vec2(id,fcSeed*13.))-.5)*.05)*mix(.96,shade,fcFine);
  }else if(fcKind<3.5){
    // Plaster with brush strokes.
    float n=fcNoise(vec2(wu,wv)*1.1)*.55+fcNoise(vec2(wu*4.,wv*.9))*.45;
    fcOut=fcBase*(.92+.16*n);
  }else if(fcKind<4.5){
    // Roof shingles in staggered courses.
    float row=floor(wv/.2),fy=fract(wv/.2);
    float tab=floor((wu+mod(row,2.)*.15)/.3);
    float shadow=(1.-smoothstep(0.,.22,fy))*.26;
    fcOut=fcBase*(1.+(fcHash(vec2(tab,row))-.5)*.2)*(1.-shadow*fcFine)*(.9+.16*fcNoise(vec2(wu,wv)*.8));
  }else if(fcKind<5.5){
    // Flat roof membrane.
    fcOut=fcBase*(.9+.18*fcNoise(vec2(wu,wv)*2.2));
  }else if(fcKind<6.5){
    // Precast panels with vertical joints.
    float jf=fract(wu/2.4);
    float joint=1.-smoothstep(0.,.02+fcPx*.5,min(jf,1.-jf));
    fcOut=fcBase*(.93+.12*fcNoise(vec2(wu,wv)*.7))*(1.-.08*joint*fcFine);
  }else if(fcKind<7.5){
    // Window glass: sky reflection, a diagonal highlight, and sometimes a curtain.
    float gx=fcU,gy=fcV,rnd=vFacade.z;
    vec3 sky=mix(vec3(.2,.29,.34),vec3(.66,.76,.8),gy*gy*.8+.12);
    float streak=smoothstep(.0,.12,1.-abs(gx+gy*.6-.75)*3.)*.22;
    float edge=smoothstep(0.,.18,min(min(gx,1.-gx),min(gy,1.-gy)));
    vec3 glass=sky*mix(.9,1.,edge)*1.15+streak;
    if(rnd>.45){
      vec3 curtain=rnd>.75?vec3(.82,.72,.58):vec3(.72,.76,.8);
      float side=max(1.-smoothstep(.14,.3,gx),1.-smoothstep(.14,.3,1.-gx));
      glass=mix(glass,curtain*(.85+.2*fcNoise(vec2(gx*9.,gy*3.))),side*.85);
    }
    // Painted muntins: one vertical and one horizontal bar.
    float bar=max(1.-smoothstep(.0,.035+fcPx*2.,abs(gx-.5)),1.-smoothstep(.0,.05+fcPx*2.,abs(gy-.5)));
    glass=mix(glass,vec3(.9,.87,.8),bar*.9*fcFine);
    fcOut=glass;
    facadeGlass=1.-bar*.9;
    facadeGlow=glass*.45*(1.-bar*.9*fcFine); // sky glow so panes stay readable on shaded walls
    if(facadeNight>.001){
      // Spec 0153: after dark the sky stops lighting the panes; about half of them are lit from inside, in a few warm tones.
      float on=step(.5,fract(rnd*7.31+fcSeed*3.17))*facadeNight;
      vec3 warm=mix(vec3(1.,.72,.38),vec3(1.,.9,.62),fract(rnd*13.7));
      float inner=(1.-smoothstep(.0,.18,min(min(gx,1.-gx),min(gy,1.-gy)))*.35)*(1.-bar*.85*fcFine);
      facadeGlow=mix(facadeGlow*(1.-.85*facadeNight),warm*.95*inner,on);
      fcOut=mix(fcOut*(1.-.55*facadeNight),warm*.55,on);
    }
  }else{
    // Painted trim, doors and shutters with a faint brush grain.
    fcOut=fcBase*(.94+.1*fcNoise(vec2(fcU*3.,fcV*14.)));
  }

  if(fcKind<6.5&&fcKind!=4.&&fcKind!=5.){
    // Large soft washes of colour, like watercolour layers.
    float wash=fcNoise(vec2(fcU,fcV)*.3+fcSeed*17.);
    fcOut*=.84+.32*wash;
  }
  if(fcWall){
    // Weathering streaks and damp, mossy ground contact.
    float streak=fcNoise(vec2(fcU*2.4,fcV*.1+fcSeed*5.));
    fcOut*=1.-.16*streak*(1.-smoothstep(0.,7.,fcV));
    float damp=1.-smoothstep(0.,.7,fcV);
    fcOut=mix(fcOut,fcOut*vec3(.66,.8,.56),damp*.55);
    fcOut*=mix(.84,1.,smoothstep(0.,1.6,fcV));
  }
  diffuseColor.rgb=fcOut;
}
`;

export function applyFacadeShader(material){
  const previous=material.onBeforeCompile;
  const previousKey=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>`facade-v3|${previousKey()}`;
  material.onBeforeCompile=(shader,renderer)=>{
    previous?.call(material,shader,renderer);
    shader.uniforms.facadeDetail=facadeDetail;shader.uniforms.facadeNight=night.amount;
    shader.vertexShader='attribute vec4 aFacade;\nattribute vec3 aSurface;\nvarying vec4 vFacade;\nvarying vec3 vSurface;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacade=aFacade;vSurface=aSurface;');
    shader.fragmentShader=declarations+shader.fragmentShader
      .replace('#include <color_fragment>',pattern)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n        totalEmissiveRadiance+=facadeGlow;')
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12,facadeGlass);
        metalnessFactor=mix(metalnessFactor,.15,facadeGlass);`);
  };
  return material;
}
