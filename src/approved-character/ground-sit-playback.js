import {MathUtils, Quaternion} from 'three';

const sampleRate=60;
const step=1/sampleRate;

// Sample the existing terrain-aware rise once, then play that same clip in
// both directions. Solving IK live in reverse would traverse its wrist and
// elbow constraints in a different order and produce a different gesture.
export class GroundSitPlayback {
  constructor(solver,bones,{budgetMs=4,now=()=>performance.now()}={}) {
    this.solver=solver;
    this.bones=bones;
    this.budgetMs=budgetMs;
    this.now=now;
    this.reference=new Float32Array(bones.length*7);
    this.live=new Float32Array(bones.length*7);
    this.rotation=new Quaternion();
    this.nextRotation=new Quaternion();
    this.reset();
  }

  get active(){return this.requested||this.cursor>0;}
  get phase(){
    if(!this.active)return 'standing';
    if(!this.requested)return 'rising';
    return this.frames&&this.cursor===this.frames.length-1?'seated':'sitting';
  }
  get skinSupportWeight(){return this.current?.skin??0;}
  get lapClearance(){return this.current?.lap??{L:null,R:null};}
  supportDiagnostics(){return this.current?.support??null;}

  setSeated(requested){
    if(this.requested===requested)return;
    this.requested=requested;
    if(!this.requested&&!this.cursor)this.discard();
  }

  advance(dt,moving) {
    if(moving&&this.requested){
      this.setSeated(false);
    }
    if(this.frames){
      this.cursor=MathUtils.clamp(this.cursor+(this.requested?1:-1)*dt*sampleRate,0,this.frames.length-1);
      if(this.cursor<1e-7&&!this.requested)this.discard();
      else if(this.requested&&this.frames.length-1-this.cursor<1e-7)this.cursor=this.frames.length-1;
    }
    return this.active;
  }

  discard(){
    this.solver.reset();
    this.frames=null;
    this.pending=null;
    this.current=null;
    this.cursor=0;
  }

  reset(){
    this.restore();
    this.requested=false;
    this.discard();
  }

  restore(){
    if(!this.applied)return;
    this.write(this.live);
    this.applied=false;
  }

  read(pose){
    let i=0;
    for(const bone of this.bones){
      bone.position.toArray(pose,i);
      bone.quaternion.toArray(pose,i+3);
      i+=7;
    }
  }

  write(a,b=a,fraction=0){
    let i=0;
    for(const bone of this.bones){
      bone.position.set(
        MathUtils.lerp(a[i],b[i],fraction),
        MathUtils.lerp(a[i+1],b[i+1],fraction),
        MathUtils.lerp(a[i+2],b[i+2],fraction),
      );
      bone.quaternion.copy(this.rotation.fromArray(a,i+3)
        .slerp(this.nextRotation.fromArray(b,i+3),fraction).normalize());
      i+=7;
    }
  }

  sample(){
    const pose=new Float32Array(this.reference.length);
    this.read(pose);
    this.pending.push({
      pose,bodyProgress:this.solver.progress,skin:this.solver.skinSupportWeight,support:this.solver.supportDiagnostics(),
      lap:{...this.solver.lapClearance},
    });
  }

  bake(root,terrain){
    const deadline=this.now()+this.budgetMs;
    const {solver}=this;
    this.read(this.live);
    if(!this.pending){
      this.reference.set(this.live);
      this.pending=[];
      // Establish the planted hand, then finish the known seated pose
      // before sampling the approved rise.
      solver.prepareRise(root,terrain);
      this.sample();
      solver.restore();
      solver.toggle();
    }else{
      this.write(this.reference);
    }
    do{
      solver.advance(step,false);
      solver.apply(root,terrain);
      this.sample();
      solver.restore();
      if(!solver.active){
        this.frames=this.pending.reverse();
        this.pending=null;
        solver.reset();
        break;
      }
    }while(this.now()<deadline);
    this.write(this.live);
  }

  apply(root,terrain){
    if(!this.active)return;
    if(!this.frames){
      this.bake(root,terrain);
      if(!this.frames)return;
    }
    this.read(this.live);
    const index=Math.floor(this.cursor);
    const fraction=this.cursor-index;
    const a=this.frames[index],b=this.frames[index+1]??a;
    this.write(a.pose,b.pose,fraction);
    this.solver.easeLateralLean(root,MathUtils.lerp(a.bodyProgress,b.bodyProgress,fraction),
      1-this.cursor/(this.frames.length-1));
    this.current={...this.frames[Math.round(this.cursor)],skin:MathUtils.lerp(a.skin,b.skin,fraction)};
    this.applied=true;
  }
}
