import test from 'node:test'
import assert from 'node:assert/strict'
import {scenario,settle,passed} from '../app/lesson.mjs'
import {shieldCandidates,shieldSlots} from '../game/core.mjs'

function verifyStock(g) {
  for (const t of g.teams) {
    const atoms = [...t.deck,...t.hands.flat(),...t.discard,...t.slots.flatMap(s=>s?.atoms||[])]
    assert.equal(atoms.length,54)
    assert.equal(atoms.filter(a=>a==='C').length,6)
    assert.equal(atoms.filter(a=>a==='O').length,24)
    assert.equal(atoms.filter(a=>a==='H').length,24)
  }
}
const attack = {type:'declare',reaction:'hydrogen',coeff:[2,1,2],target:2}
test('training uses actual attacks, shields and event order without consuming the starting state',()=>{
  const before = scenario(0)
  const snapshot = structuredClone(before)
  for(const [target,loss,blocked] of [[1,1,1],[2,2,0]]) {
    const after = settle(before,{...attack,target})
    assert.deepEqual(after.events.map(e=>e.type),['reaction','impact'])
    assert.equal(after.events[1].target,target)
    assert.equal(after.events[1].loss,loss)
    assert.equal(after.events[1].blocked,blocked)
    assert.equal(passed(before,after,0,0),target===2)
    assert.equal(after.teams[0].stars,7)
    verifyStock(after)
  }
  const guarded = settle(before,{...attack,target:1,reaction:'carbon',coeff:[1,1,1]})
  assert.equal(guarded.events.at(-1).loss,0)
  assert.equal(guarded.events.at(-1).blocked,1)
  assert.throws(()=>settle(before,{...attack,target:3}),/두 번/)
  assert.equal(settle(before,{...attack,target:null}).events.some(e=>e.type==='impact'),false)
  assert.equal(settle(before,{...attack,coeff:[1,1,1]}).events.at(-1).type,'fail')
  assert.equal(passed(before,settle(before,{type:'pass'}),0,0),false)
  assert.deepEqual(before,snapshot)
})
test('practice defense handles full block, partial block and direct hit in both exercises',()=>{
  for(const variant of [0,1]) {
    const g = scenario(1,variant)
    assert.equal(g.phase,'defense')
    assert.deepEqual(shieldCandidates(g.teams[0],g.pending.reaction),variant?[0,1,3]:[0,1])
    assert.deepEqual(shieldSlots(g.teams[0],g.pending.reaction),[0,1])
    if (variant) assert.throws(()=>settle(g,{type:'defend',slots:[3]}),/방패/)
    assert.throws(()=>settle(g,{type:'defend',slots:[2]}),/방패/)
    for(const slots of [[0,1],[1],[]]){
      const after = settle(g,{type:'defend',slots})
      const impact = after.events.at(-1)
      assert.equal(impact.type,'impact')
      assert.equal(impact.target,0)
      assert.equal(impact.loss,2+variant-slots.length)
      assert.equal(impact.blocked,slots.length)
      assert.equal(impact.id,g.eventId+1)
      assert.equal(passed(g,after,1,variant),slots.length===2)
      verifyStock(after)
    }
  }
})
test('training challenges differentiate wrong counts, wrong cards and valid declarations',()=>{
  const answers = [{type:'challenge'},{type:'challenge',slot:2},{type:'accept'}]
  for(const [variant,correct] of answers.entries()) {
    const g = scenario(2,variant)
    assert.equal(g.phase,'review')
    for(const answer of answers) {
      const after = settle(g,answer)
      assert.equal(passed(g,after,2,variant),answer===correct)
      verifyStock(after)
    }
  }
})
