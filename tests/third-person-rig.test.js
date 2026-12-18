import assert from 'node:assert/strict';
import test from 'node:test';
import {ThirdPersonRig,coupledRigSettings,steerResponse} from '../src/third-person-rig.js';
import {angleDelta} from '../src/camera-follow.js';
import {joystickAxes} from '../src/controls.js';
import {PlayerController,WALK_SPEED} from '../src/player-controller.js';
import {projectCameraMovement} from '../src/movement.js';

const close=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
function sim(fps,heading=0){
  const rig=new ThirdPersonRig(heading),player=new PlayerController();
  let yaw=heading,lookYaw=heading,position=[0,0];
  return (right,forward,extra={})=>{
    const dt=1/fps;
    const result=rig.step({right,forward,dt,yaw,manualYaw:lookYaw,...extra});
    yaw=result.cameraYaw;
    if(!result.manual&&(!result.planar||result.following))lookYaw=yaw;
    const motion=player.move(position,{...result.move,dt,canWalk:()=>true});
    position=motion.position;
    if(result.planar)result.locomotionHeading=rig.faceKeyboardMotion(motion.heading,dt,result.diagonal);
    return {...result,position,speed:motion.speed};
  };
}

for(const fps of [30,60,120]){
  test(`coupled steering starts body and camera on the same frame at ${fps} Hz`,()=>{
    for(const axes of [[1,1],[-1,1],joystickAxes(18,-24),joystickAxes(38,0)]){
      const step=sim(fps);
      const straight=step(0,1);
      close(straight.locomotionHeading,0);close(straight.cameraYaw,0);
      const curve=step(...axes);
      const sign=-Math.sign(axes[0]);
      assert.ok(sign*curve.locomotionHeading>0&&sign*curve.cameraYaw>0);
      assert.equal(curve.targetYaw,curve.locomotionHeading);
      assert.ok(curve.speed>0);
      let last=curve,turned=curve.locomotionHeading;
      for(let i=1;i<fps*4;i++){
        const next=step(...axes);
        const turn=angleDelta(last.locomotionHeading,next.locomotionHeading);
        assert.ok(sign*turn>0);
        assert.equal(next.targetYaw,next.locomotionHeading);
        assert.ok(sign*angleDelta(last.cameraYaw,next.cameraYaw)>0);
        assert.ok(Math.abs(angleDelta(next.cameraYaw,next.locomotionHeading))<.4);
        assert.equal(next.move.right,0);
        last=next;turned+=turn;
      }
      assert.ok(sign*turned>Math.PI/2);
      const resumed=step(0,1);
      close(resumed.locomotionHeading,last.locomotionHeading);
      close(resumed.targetYaw,last.targetYaw);
      assert.ok(Math.abs(angleDelta(resumed.cameraYaw,resumed.targetYaw))<Math.abs(angleDelta(last.cameraYaw,last.targetYaw)));
    }
  });

  test(`touch orbit steers advance and keeps its direction after release at ${fps} Hz`,()=>{
    const step=sim(fps,3.12);
    let result;
    for(let i=0;i<fps;i++)result=step(0,.7,{dragging:true,manualYaw:-1});
    assert.equal(result.manual,true);
    close(angleDelta(result.cameraYaw,result.move.yaw),0);
    close(angleDelta(result.locomotionHeading,result.cameraYaw),0,.06);
    const resumed=step(0,.7);
    assert.equal(resumed.manual,false);
    close(angleDelta(result.cameraYaw,resumed.move.yaw),0);
    close(angleDelta(resumed.cameraYaw,result.cameraYaw),0);
  });

  test(`touch reverse turns the body and keeps the orbit steady at ${fps} Hz`,()=>{
    const step=sim(fps);
    const first=step(0,-1);
    assert.ok(Math.abs(first.locomotionHeading)<.4*Math.PI,'first frame turns gradually');
    let result;
    for(let i=0;i<fps;i++)result=step(0,-1);
    close(result.position[0],0);
    assert.ok(result.position[1]>WALK_SPEED);
    close(result.cameraYaw,0);
    close(Math.abs(result.locomotionHeading),Math.PI,.002);
    const idle=step(0,0);
    close(idle.locomotionHeading,result.locomotionHeading);
    const resumed=step(0,1);
    close(resumed.move.yaw,0);
    assert.ok(Math.abs(angleDelta(idle.locomotionHeading,resumed.locomotionHeading))<.4*Math.PI);
  });
}

test('driven arc and analog speed are independent of render yaw and frame rate',()=>{
  const paths=[30,60,120].map(fps=>{
    const step=sim(fps),input=joystickAxes(18,-24);
    let result;
    for(let i=0;i<fps*2;i++)result=step(...input);
    assert.ok(result.speed>0&&result.speed<WALK_SPEED);
    return result;
  });
  for(const result of paths.slice(1)){
    close(result.position[0],paths[0].position[0]);
    close(result.position[1],paths[0].position[1]);
    close(angleDelta(result.locomotionHeading,paths[0].locomotionHeading),0);
    close(angleDelta(result.cameraYaw,paths[0].cameraYaw),0,.017);
  }
  close(coupledRigSettings.turnRate,1.5);
});

test('joystick steering is gentle near the center and unchanged at full lock',()=>{
  assert.equal(steerResponse(0),0);
  for(const small of [.02,.08,.1,-.1,-.05])assert.equal(steerResponse(small),0,'dead zone');
  close(steerResponse(1),1);close(steerResponse(-1),-1);
  close(steerResponse(2),1,1e-12);
  let last=0;
  for(let x=.11;x<=1;x+=.01){
    const y=steerResponse(x);
    assert.ok(y>last&&y<=1,'strictly increasing');
    close(steerResponse(-x),-y);
    last=y;
  }
  // The old response was linear; half deflection must now turn well under half as fast.
  assert.ok(steerResponse(.5)<.4&&steerResponse(.5)>.1);
  assert.ok(steerResponse(.5)*coupledRigSettings.turnRate<.5*Math.PI*2/3/2);
});

for(const fps of [30,60,120]){
  test(`a half-deflected joystick turns the heading at the shaped rate at ${fps} Hz`,()=>{
    for(const side of [1,-1]){
      const step=sim(fps);
      step(0,1);
      let result;
      for(let i=0;i<fps;i++)result=step(side*.5,.5);
      close(result.locomotionHeading,-side*steerResponse(.5)*coupledRigSettings.turnRate,1e-9);
      const full=sim(fps);
      for(let i=0;i<fps;i++)result=full(side,0);
      close(result.locomotionHeading,-side*coupledRigSettings.turnRate,1e-9);
    }
  });
}

test('a joystick resting inside the dead zone drives straight',()=>{
  const step=sim(60);
  let result;
  for(let i=0;i<60;i++)result=step(.09,1);
  close(result.locomotionHeading,0);
  assert.ok(result.speed>0);
});


test('a short orbit gesture holds the view at rest until travel resumes',()=>{
  const rig=new ThirdPersonRig();
  rig.orbitManually();
  const step=(forward,yaw)=>rig.step({right:0,forward,dt:1/60,yaw,manualYaw:1});
  const drag=step(1,0);
  assert.equal(drag.manual,true);
  assert.ok(drag.cameraYaw>0);
  const idle=step(0,drag.cameraYaw);
  assert.equal(idle.targetYaw,1);
  const resumed=step(1,idle.cameraYaw);
  close(resumed.targetYaw,idle.cameraYaw);
  assert.equal(resumed.manual,false);
  close(resumed.cameraYaw,idle.cameraYaw);
});

for(const fps of [30,60,120]){
  test(`held keyboard diagonal traces a wide arc and settles to its tangent at ${fps} Hz`,()=>{
    const step=sim(fps);
    let result;
    for(let i=0;i<fps;i++)result=step(1,0,{keyboard:true});
    close(result.position[0],WALK_SPEED);
    close(result.position[1],0);
    close(result.cameraYaw,0);
    step(0,0);
    result=step(0,1,{keyboard:true});
    const origin=result.position;
    let totalTurn=0;
    let previousTarget=null;
    let maximumExcursion=0;
    const steps=Math.ceil(fps*(Math.PI*2/coupledRigSettings.keyboardTurnRate+.056));
    for(let i=0;i<steps;i++){
      result=step(1,1,{keyboard:true});
      if(previousTarget!==null)totalTurn+=angleDelta(previousTarget,result.steeringYaw);
      previousTarget=result.steeringYaw;
      maximumExcursion=Math.max(maximumExcursion,Math.hypot(result.position[0]-origin[0],result.position[1]-origin[1]));
      close(result.speed,WALK_SPEED,.001);
    }
    assert.ok(Math.abs(totalTurn+2*Math.PI)<.04);
    assert.ok(maximumExcursion>WALK_SPEED*2.39&&maximumExcursion<WALK_SPEED*2.49);
    assert.ok(Math.hypot(result.position[0]-origin[0],result.position[1]-origin[1])<.55);
    assert.ok(Math.abs(angleDelta(result.cameraYaw,result.targetYaw))<.13);
    const tangent=result.steeringYaw, endOfTurn=result.position;
    for(let i=0;i<fps;i++)result=step(0,1,{keyboard:true});
    close(angleDelta(result.targetYaw,tangent),0);
    const [lateral,forward]=projectCameraMovement(result.position.map((v,i)=>v-endOfTurn[i]),tangent);
    close(lateral,0);
    close(forward,WALK_SPEED);
    assert.ok(Math.abs(angleDelta(result.cameraYaw,tangent))<.003);
    const finalYaw=result.cameraYaw;
    result=step(0,0);
    close(result.cameraYaw,finalYaw);
    result=step(1,0);
    assert.equal(result.move.right,0);
  });
}

test('manual orbit takes priority over the keyboard diagonal follow',()=>{
  const rig=new ThirdPersonRig();
  const dt=1/60;
  const first=rig.step({right:1,forward:1,dt,yaw:0,manualYaw:0,keyboard:true});
  assert.equal(first.cameraYaw,0);
  const manual=rig.step({right:1,forward:1,dt,yaw:first.cameraYaw,manualYaw:.7,keyboard:true,dragging:true});
  assert.ok(manual.cameraYaw>first.cameraYaw);
  assert.equal(manual.following,false);
  const change=angleDelta(first.move.yaw,manual.move.yaw);
  assert.ok(change<0&&Math.abs(change)<coupledRigSettings.keyboardTurnRate*dt);
  const released=rig.step({right:1,forward:1,dt,yaw:manual.cameraYaw,manualYaw:.7,keyboard:true});
  assert.equal(released.manual,true);
  assert.equal(released.following,false);
});

test('W follows a manual yaw change and keeps the new direction after override',()=>{
  const rig=new ThirdPersonRig();
  let yaw=0,manualYaw=0;
  const step=(dragging=false)=>{
    const result=rig.step({right:0,forward:1,dt:1/60,yaw,manualYaw,dragging,keyboard:true});
    yaw=result.cameraYaw;
    if(result.following)manualYaw=yaw;
    return result;
  };
  close(step().move.yaw,0);
  rig.orbitManually(1);
  manualYaw=1;
  for(let i=0;i<20;i++){
    const result=step(true);
    assert.equal(result.manual,true);
    close(angleDelta(result.move.yaw,result.cameraYaw),0);
  }
  for(let i=0;i<120;i++){
    const result=step();
    close(angleDelta(result.move.yaw,result.cameraYaw),0,.002);
  }
  const result=step();
  assert.equal(result.following,true);
  assert.ok(Math.abs(angleDelta(result.move.yaw,1))<.001);
});

test('pitch and zoom input do not steer W while the camera settles from a diagonal',()=>{
  const rig=new ThirdPersonRig();
  const options={dt:1/60,keyboard:true};
  const diagonal=rig.step({...options,right:1,forward:1,yaw:0,manualYaw:0});
  rig.orbitManually(0);
  const forward=rig.step({...options,right:0,forward:1,yaw:diagonal.cameraYaw,manualYaw:diagonal.cameraYaw});
  close(angleDelta(forward.move.yaw,diagonal.steeringYaw),0);
  assert.equal(forward.following,false);
});

test('adding D during W starts from the current heading without a diagonal snap',()=>{
  for(const side of [1,-1]){
    const step=sim(60,Math.PI-.002);
    const forward=step(0,1,{keyboard:true});
    const turn=step(side,1,{keyboard:true});
    const turnStep=angleDelta(forward.targetYaw,turn.steeringYaw);
    assert.ok(-side*turnStep>0&&Math.abs(turnStep)<coupledRigSettings.keyboardTurnRate/60);
    const shift=turn.position.map((v,i)=>v-forward.position[i]);
    assert.ok(Math.abs(projectCameraMovement(shift,forward.targetYaw)[0])<.001);
    const release=step(0,1,{keyboard:true});
    close(angleDelta(turn.steeringYaw,release.targetYaw),0);
  }
});

test('switching directly from W to D eases into lateral movement and keeps the camera fixed',()=>{
  const step=sim(60);
  const forward=step(0,1,{keyboard:true});
  const initial=step(1,0,{keyboard:true});
  assert.ok(Math.abs(angleDelta(forward.targetYaw,initial.move.yaw-Math.PI/2))<.08);
  assert.equal(initial.following,false);
  let final;
  for(let i=0;i<60;i++)final=step(1,0,{keyboard:true});
  close(final.cameraYaw,0);
  assert.ok(Math.abs(final.move.yaw)<.001);
});

test('keyboard steering has the same rate in all three key orders',()=>{
  for(const side of [1,-1]){
    const fromStrafe=sim(60),fromForward=sim(60),together=sim(60);
    const strafe=fromStrafe(side,0,{keyboard:true});
    fromForward(0,1,{keyboard:true});
    let strafeTurn,forwardTurn;
    for(let i=0;i<60;i++){
      strafeTurn=fromStrafe(side,1,{keyboard:true});
      forwardTurn=fromForward(side,1,{keyboard:true});
      const simultaneous=together(side,1,{keyboard:true});
      close(angleDelta(strafeTurn.steeringYaw,forwardTurn.steeringYaw),0);
      close(angleDelta(simultaneous.steeringYaw,forwardTurn.steeringYaw),0);
      if(i===0){
        const originalHeading=strafe.move.yaw-side*Math.PI/2;
        const motionHeading=strafeTurn.move.yaw-side*Math.PI/4;
        assert.ok(Math.abs(angleDelta(originalHeading,motionHeading))<.05);
      }
    }
    assert.ok(Math.abs(angleDelta(strafeTurn.move.yaw,forwardTurn.move.yaw))<.002);
  }
});

test('explicit alignment during forward movement keeps the current tangent',()=>{
  const rig=new ThirdPersonRig();
  const dt=1/60;
  const initial=rig.step({right:1,forward:1,dt,yaw:0,manualYaw:0,keyboard:true});
  const straight=rig.step({right:0,forward:1,dt,yaw:initial.cameraYaw,manualYaw:initial.cameraYaw,keyboard:true});
  rig.align({keepKeyboard:true});
  const aligned=rig.step({right:0,forward:1,dt,yaw:straight.cameraYaw,manualYaw:straight.cameraYaw,keyboard:true});
  close(angleDelta(straight.move.yaw,aligned.move.yaw),0);
  assert.equal(aligned.following,true);
});

test('reversing diagonal steering changes its rate smoothly without slowing the walk',()=>{
  const step=sim(60);
  step(0,1,{keyboard:true});
  let prior;
  for(let i=0;i<60;i++)prior=step(1,1,{keyboard:true});
  const reversal=step(-1,1,{keyboard:true});
  assert.ok(angleDelta(prior.steeringYaw,reversal.steeringYaw)<0);
  let current=reversal,change=0;
  for(let i=0;i<20;i++){
    prior=current;
    current=step(-1,1,{keyboard:true});
    change=angleDelta(prior.steeringYaw,current.steeringYaw);
    close(current.speed,WALK_SPEED,.001);
  }
  assert.ok(change>.012&&change<.015);
});

test('keyboard curve turns the character before the camera and keeps a modest lag',()=>{
  const step=sim(60);
  step(0,1,{keyboard:true});
  const first=step(1,1,{keyboard:true});
  assert.ok(first.locomotionHeading<0);
  close(first.cameraYaw,0);
  let frame;
  for(let i=0;i<60;i++)frame=step(1,1,{keyboard:true});
  const followLag=angleDelta(frame.locomotionHeading,frame.cameraYaw);
  assert.ok(followLag>.06&&followLag<.16);
  assert.ok(Math.abs(angleDelta(frame.locomotionHeading,frame.steeringYaw))<.07);
});
