import test from 'node:test'
import assert from 'node:assert/strict'
import {guardInfo,reviewMarks} from './guards.mjs'
import {scenario} from './lesson.mjs'
import {act,createGame,coefficients,tick,view} from '../game/core.mjs'

const bundle=(mol, ...atoms)=>({mol,atoms,locked:true,hot:false})

test('a public label or highlight cannot verify the atoms in a reviewable bundle',()=>{
  const g=createGame({},0)
  const t=g.teams[0]
  t.slots=[bundle('H2O','H','C','O'),bundle('CO2','C','O','O'),
    bundle('O2','O','C'),bundle('O2','O','O'),bundle('C','C')]
  const publicInfo={slots:[0,1],confirmed:false}
  assert.deepEqual(guardInfo({game:g,team:0,solo:true},0),publicInfo)
  tick(g,g.deadline)
  assert.deepEqual(guardInfo({game:g,team:0,seat:0},0),publicInfo)
  act(g,0,0,{type:'declare',reaction:'carbon',coeff:coefficients('carbon')},g.deadline-1)
  assert.deepEqual(g.pending.slots,[4,3])
  for (const team of [0,1,-1]){
    const game=view(g,team,2)
    assert.deepEqual(reviewMarks(game),[4])
    assert.deepEqual(guardInfo({game,team,seat:2},0),publicInfo)
  }
  act(g,1,2,{type:'challenge',slot:0},g.deadline-1)
  assert.equal(g.teams[1].stars,1)
  assert.deepEqual(guardInfo({game:g,team:0,seat:0},0),{slots:[1],confirmed:true})
})

test('only the acting defender sees usable slots, including in solo and on a rotated seat',()=>{
  const game=scenario(1,1)
  const pub={slots:[0,1,3],confirmed:false}
  const usable={slots:[0,1],confirmed:true,defending:true}
  for (const [team,seat] of [[-1,-1],[0,1],[0,3],[1,2],[2,2]]){
    assert.deepEqual(guardInfo({game:view(game,team,seat),team,seat},0),pub)
  }
  const defender={game,team:0,seat:2}
  assert.deepEqual(guardInfo(defender,0),usable)
  assert.deepEqual(guardInfo({game,team:0,solo:true},0),usable)
  game.pending.reaction='nitrogen'
  assert.deepEqual(guardInfo(defender,0),{...usable,slots:[0]})
  game.phase='review'
  assert.deepEqual(guardInfo(defender,0),pub)
})
