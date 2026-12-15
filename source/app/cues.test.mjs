import test from 'node:test'
import assert from 'node:assert/strict'
import {cues} from './cues.mjs'
const a={id:1,round:2,type:'reaction',team:2,target:0,power:2,reaction:'hydrogen',first:true,earned:3}
const b={...a,id:2,type:'impact',blocked:0,loss:2}
test('attack, defender, onlooker and no target have different feedback',()=>{
 const sounds=me=>cues([a,b],0,me).map(c=>c.sound)
 assert.deepEqual(sounds(2),['launch','impact'])
 assert.deepEqual(sounds(0),['incoming','hit'])
 assert.deepEqual(sounds(-1),['launch','impact'])
 assert.equal(cues([{...a,target:null}],0,2)[0].sound,'success')
 assert.deepEqual(cues([{type:'fail',team:0,id:3}],0,0).map(c=>c.sound),['fail'])
})
test('defense feedback handles blocked, limited loss and silence',()=>{
 assert.equal(cues([{...b,loss:0}],1,0)[0].sound,'hit')
 assert.equal(cues([{...b,blocked:1}],1,2)[0].sound,'guard')
 assert.equal(cues([{...b,blocked:2,loss:0}],1,0)[0].sound,'block')
 assert.equal(cues([{...b,reaction:'nitrogen',blocked:1,loss:0}],1,0)[0].sound,'block')
})
test('reconnect, batched and delayed defense do not repeat launch',()=>{
 assert.equal(cues([a,b],0,0)[1].delay,390)
 assert.deepEqual(cues([a,b],1,0).map(c=>c.delay),[0])
 assert.deepEqual(cues([a,b],2,2),[])
 assert.deepEqual(cues([{id:5,team:2,type:'place',locked:true}],2,1),[])
})

test('defense prompt is only shown when there is still a decision to make',()=>{
 const pending={...a,defending:true}
 assert.equal(cues([pending],0,0)[0].defending,true)
 const batch=cues([pending,{...b,blocked:1,loss:1}],0,0)
 assert.equal(batch[0].defending,false)
 assert.equal(batch[1].sound,'guard')
 assert.equal(batch[1].loss,1)
 assert.equal(pending.defending,true)
})

test('impact labels use actual star loss and distinguish a partial block from a full one',()=>{
 for(const [blocked,loss,result,sound] of [
  [0,0,'별 손실 없음','hit'],
  [0,1,'별 −1','hit'],
  [1,0,'방어 1 · 별 손실 없음','guard'],
  [1,1,'방어 1 · 별 −1','guard'],
  [2,0,'완전 방어','block']
 ]){
  const [impact]=cues([{...b,blocked,loss}],1,0)
  assert.equal(impact.result,result)
  assert.equal(impact.sound,sound)
  assert.equal(impact.kind,blocked===2?'block':'hit')
 }
})

test('special attacks show water, odor or flash results, never ordinary shield damage',()=>{
 for(const [reaction,blocked,loss,silenced,result,sound] of [
  ['nitrogen',1,0,false,'물로 악취 방어','block'],
  ['nitrogen',0,0,true,'악취 적중','hit'],
  ['metal',0,1,false,'섬광 · 별 −1','hit'],
  ['metal',0,0,false,'섬광 · 별 손실 없음','hit']
 ]){
  const events=[{...a,reaction,defending:!!blocked},{...b,reaction,blocked,loss,silenced}]
  const [launch,impact]=cues(events,0,0)
  assert.equal(launch.defending,false)
  assert.equal(impact.result,result)
  assert.equal(impact.sound,sound)
  assert.equal(impact.delay,390)
  assert.equal(cues(events,1,2)[0].result,result)
 }
})
