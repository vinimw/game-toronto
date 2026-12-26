// Spec 0167: the intro is a list of parts. Each part is a module of steps ({character, title, description,
// highlight, previousButton?, nextButton}); to add part 02, drop `part-02.js` (same shape) next to part 01 and list it below.
import part01 from './part-01.js';

export const introParts=Object.freeze([part01]);

const SPEAKERS={both:['man','woman'],male:['man'],female:['woman']};

// Flat list of steps across every part, numbered for the "01 / 03" counter.
export function introSteps(parts=introParts){
  const steps=parts.flatMap(part=>part.intro?.steps??[]);
  return steps.map((step,index)=>({
    ...step,
    index,
    number:String(index+1).padStart(2,'0'),
    total:String(steps.length).padStart(2,'0'),
    speakers:SPEAKERS[step.character]??SPEAKERS.both,
    last:index===steps.length-1,
  }));
}
