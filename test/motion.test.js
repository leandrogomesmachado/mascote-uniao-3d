import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DURATION,CONTACT,GOAL,ballAt,applyMotion,createClip} from '../src/motion.js';
test('bola parada antes do contato e progressão até o gol',()=>{
  assert.deepEqual(ballAt(0),ballAt(CONTACT));
  assert.ok(ballAt(CONTACT+.1).z>ballAt(CONTACT).z);
  assert.ok(ballAt((CONTACT+GOAL)/2).y>1);
  assert.ok(ballAt(GOAL).z>16);
  assert.ok(Math.abs(ballAt(DURATION).y-.2316)<1e-7);
});
test('timeline completa possui valores finitos e termina de joelhos',()=>{
  const node=name=>{const g=new T.Group();g.name=name;return g;};
  const limb=name=>({upper:node(name+'upper'),lower:node(name+'lower'),end:node(name+'end')});
  const m={root:node('root'),hips:node('hips'),torso:node('torso'),head:node('head'),arms:[limb('al'),limb('ar')],legs:[limb('ll'),limb('lr')],eyes:[{eye:node('el'),brow:node('bl')},{eye:node('er'),brow:node('br')}]};
  m.animated=[m.root,m.hips,m.torso,m.head,...m.arms.flatMap(Object.values),...m.legs.flatMap(Object.values),...m.eyes.flatMap(Object.values)];
  const ball=node('ball');
  for(let t=0;t<=DURATION;t+=.03){
    applyMotion(m,ball,t);
    for(const n of [...m.animated,ball])assert.ok([...n.position.toArray(),...n.quaternion.toArray(),...n.scale.toArray()].every(Number.isFinite));
  }
  applyMotion(m,ball,DURATION);
  assert.ok(m.root.position.y<-.5);
  assert.ok(m.legs.every(l=>l.lower.rotation.x>1.5));
  const clip=createClip(m,ball,0);
  assert.equal(clip.duration,DURATION);
  assert.ok(clip.tracks.length>10);
  assert.ok(clip.validate());
});
