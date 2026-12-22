// Spec 0097: the pitches, play areas and pools around Sherwood Park are drawn flat from the sector's `sports` list.
import test from 'node:test';
import assert from 'node:assert/strict';
import {sportsPieces,homePlate,SPORT_Y} from '../src/corridor-sports.js';

// A baseball field as OSM draws it: a fan with home plate at the apex, 60 m out.
const fan=(home=[100,200])=>[home,[home[0]+60,home[1]-60],[home[0]+85,home[1]],[home[0]+60,home[1]+60],home];

test('home plate is the corner nearest a right angle of a baseball outline and the field opens along its bisector',()=>{
  const {home,yaw}=homePlate(fan().slice(0,-1));
  assert.deepEqual(home,[100,200]);
  assert.ok(Math.abs(yaw)<.05,'the fan opens east');
});

test('a baseball field gets a dirt diamond, foul lines and four white bases',()=>{
  const {fills,lines}=sportsPieces({kind:'baseball',points:fan()});
  assert.ok(fills.some(f=>f.color===0xb88b5b),'infield dirt');
  assert.equal(fills.filter(f=>f.color===0xf4f1e8).length,4);
  assert.equal(lines.filter(l=>!l.closed).length,2,'two foul lines');
});

test('a tiny baseball outline gets no diamond',()=>{
  const {fills}=sportsPieces({kind:'baseball',points:[[0,0],[10,0],[10,10],[0,10],[0,0]]});
  assert.equal(fills.length,1);
});

test('courts, pitches, pools and play areas have a fill and the layers stay in order',()=>{
  const square=[[0,0],[20,0],[20,30],[0,30],[0,0]];
  for(const kind of ['soccer','tennis','basketball','bowls','pitch','playground','splash','pool']){
    const {fills,lines}=sportsPieces({kind,points:square});
    assert.ok(fills.length>=1,kind);
    for(const l of lines)assert.ok(l.y>fills[0].y,kind+' lines sit over the fill');
  }
  assert.ok(SPORT_Y.line<.056,'under the walks');
  assert.equal(sportsPieces({kind:'soccer',points:square}).lines.length,2,'outline and halfway line');
  assert.equal(sportsPieces({kind:'pool',points:square}).lines.length,1);
});

test('a degenerate outline draws nothing',()=>{
  assert.deepEqual(sportsPieces({kind:'tennis',points:[[0,0],[1,1]]}),{fills:[],lines:[]});
});
