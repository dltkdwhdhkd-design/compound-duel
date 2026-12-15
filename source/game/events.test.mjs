import test from 'node:test'
import assert from 'node:assert/strict'
import { act, coefficients, createGame, defenseResult, MOLECULES, REACTIONS, role, shieldCandidates, shieldLimit, shieldSlots, tick, view } from './core.mjs'

function setup(reaction, {shields=[], prepare, stars=4, target=1, round=2, first=true, coeff=coefficients(reaction)}={}) {
  const game = createGame({packs:['lab','metal','nitrogen']}, 0)
  game.round = round
  const [attacker, defender] = game.teams
  const fill = (team, mols) => mols.forEach((mol,i)=>{
    team.slots[i] = {mol, atoms:[...MOLECULES[mol].atoms], locked:true, hot:false}
  })
  fill(attacker, REACTIONS[reaction].inputs)
  fill(defender, shields)
  prepare?.(defender)
  if (!first) attacker.first.push(reaction)
  defender.stars = stars
  tick(game,game.deadline)
  issue(game,0,'captain',{type:'declare',reaction,coeff,target})
  assert.equal(game.eventId,0,'a pending declaration cannot trigger an attack')
  return game
}

function issue(g,team,job,action) {
  const seat=g.teams[team].hands.findIndex((_,i)=>role(g,team,i)===job)
  act(g,team,seat,action,g.deadline-1)
}

test('legacy saves, card focus, visibility, and rejection of repeated touches',()=>{
  const g=createGame({},0)
  assert.equal(g.eventId,0)
  assert.deepEqual(g.events,[])
  delete g.eventId
  delete g.events
  assert.equal(view(g,0,1).eventId,0)
  assert.deepEqual(view(g,-1,-1).events,[])
  const [one,two]=g.teams[0].hands[1]
  const card={type:'play',mol:'O2',slot:2,hand:0,played:0}
  act(g,0,1,card,1)
  assert.throws(()=>act(g,0,1,card,1))
  act(g,0,1,{...card,played:1},1)
  act(g,0,2,{type:'discard',slot:2},2)
  const placements=[
    {id:1,type:'place',round:1,team:0,seat:1,slot:2,atom:one,mol:'O2',locked:false},
    {id:2,type:'place',round:1,team:0,seat:1,slot:2,atom:two,mol:'O2',locked:true},
    {id:3,type:'discard',round:1,team:0,slot:2}
  ]
  assert.deepEqual(view(g,0,2).events,placements)
  for(const team of [-1,1,2,3]){
    const snapshot=view(g,team,0)
    assert.deepEqual(snapshot.events,[])
    assert.equal(snapshot.eventId,3)
  }
  tick(g,g.deadline)
  act(g,0,1,{type:'refill',hand:0},g.deadline-1)
  assert.deepEqual(g.events,placements,'hand exchanges do not generate events')
  tick(g,g.deadline)
  act(g,0,1,{type:'play',slot:0,mol:'C',hand:0},g.deadline-1)
  assert.equal(g.events.at(-1).round,2)
  assert.equal(g.eventId,4)
})

test('the latest 24 effects retain their identifiers across filtering and serialization',()=>{
  let g=createGame({},0)
  for(let i=0;i<32;i++){
    if(i===17) g=JSON.parse(JSON.stringify(g))
    act(g,i%4,Math.floor(i/8),{type:'play',slot:Math.floor(i/8),hand:0,mol:'H2'},1)
  }
  assert.equal(g.eventId,32)
  assert.deepEqual(g.events.map(e=>e.id),Array.from({length:24},(_,i)=>9+i))
  assert.deepEqual(view(g,0,0).events.map(e=>e.id),[9,13,17,21,25,29])
  assert.equal(view(g,1,1).eventId,32)
})

test('attack resolves once, in order, with actual star losses including zero',()=>{
  for(const stars of [0,1,6]){
    const g=setup('methane',{stars})
    for(const team of [1,2,3]) issue(g,team,'watch',{type:'accept'})
    const expected=[
      {id:1,type:'reaction',round:2,team:0,reaction:'methane',earned:4,first:true,target:1,power:3,defending:false},
      {id:2,type:'impact',round:2,team:0,reaction:'methane',power:3,target:1,loss:Math.min(3,stars),blocked:0,silenced:false}
    ]
    assert.deepEqual(g.events,expected)
    assert.equal(g.phase,'refill')
    for (const i of [-1,0,1,2,3]) assert.deepEqual(view(g,i,1).events,expected)
    tick(g,g.deadline)
    assert.deepEqual(g.events,expected)
  }
})

test('no attack means no impact, including lab decomposition',()=>{
  for (const reaction of ['carbon','hydrogen','methane','lab','nitrogen','metal']){
    const g=setup(reaction,{round:1,first:false,target:null})
    tick(g,g.deadline)
    const power=REACTIONS[reaction].power
    assert.deepEqual(g.events,[{id:1,type:'reaction',round:1,team:0,reaction,earned:power,first:false,target:null,power,defending:false}])
  }
})

test('defense separates initial launch from partial, full or timeout impact',()=>{
  for (const shields of [0,1,2]){
    const g=setup('hydrogen',{shields:['H2O','CO2']})
    tick(g,g.deadline)
    assert.equal(g.phase,'defense')
    assert.equal(g.eventId,1)
    assert.equal(g.events[0].defending,true)
    assert.throws(()=>issue(g,1,'defense',{type:'defend',slots:[3]}))
    assert.equal(g.eventId,1)
    if (shields) issue(g,1,'defense',{type:'defend',slots:[0,1].slice(0,shields)})
    else tick(g,g.deadline)
    assert.deepEqual(g.events[1],{id:2,type:'impact',round:2,team:0,reaction:'hydrogen',power:2,target:1,blocked:shields,loss:2-shields,silenced:false})
  }
})

test('public candidates ignore atom correctness until defense, including on the review snapshot',()=>{
  const g=setup('methane',{shields:['H2O','CO2','CO2','H2O','H2O'],stars:1,prepare(t){
    t.slots[0].atoms=['H','O','O']
    t.slots[1].atoms=['C','H','O']
    t.slots[2].atoms=['O','C','O']
    t.slots[3].hot=true
    t.slots[4].locked=false
    t.slots[4].atoms.pop()
    assert.deepEqual(shieldCandidates(t),[0,1,2])
    assert.deepEqual(shieldCandidates(t,'nitrogen'),[0])
  }})
  assert.equal(g.phase,'review')
  const defender=view(g,0,1).teams[1]
  assert.deepEqual(shieldCandidates(defender,'methane'),[0,1,2])
  assert.deepEqual(shieldSlots(defender,'methane'),[2])
  assert.deepEqual(shieldSlots(defender,'nitrogen'),[])
  for(const id of ['lab','metal']){
    assert.deepEqual(shieldCandidates(defender,id),[])
    assert.deepEqual(shieldSlots(defender,id),[])
    assert.equal(shieldLimit(id),0)
  }
  tick(g,g.deadline)
  assert.equal(g.phase,'defense')
  const before=structuredClone(g)
  for(const slots of [[0],[1],[3],[2,2],[2,1]]){
    assert.throws(()=>issue(g,1,'defense',{type:'defend',slots}),/방패/)
    assert.deepEqual(g,before)
  }
  const preview=defenseResult(g.teams[1],'methane',[2])
  assert.deepEqual(preview,{power:3,blocked:1,loss:1,silenced:false})
  assert.deepEqual(g,before)
  issue(g,1,'defense',{type:'defend',slots:[2]})
  assert.equal(g.teams[1].stars,0)
  assert.deepEqual(g.events[1],{id:2,type:'impact',round:2,team:0,reaction:'methane',target:1,...preview})
})

test('malformed shields alone never open a defense turn or reduce the impact',()=>{
  for(const reaction of ['hydrogen','nitrogen']){
    const g=setup(reaction,{shields:['H2O','CO2'],prepare(t){
      t.slots[0].atoms=['O','O','H']
      t.slots[1].atoms=['C','C','O']
    }})
    assert.equal(shieldCandidates(g.teams[1],reaction).length,reaction==='nitrogen'?1:2)
    tick(g,g.deadline)
    assert.equal(g.phase,'refill')
    assert.equal(g.events[0].defending,false)
    assert.equal(g.teams[1].hits,1)
    assert.equal(g.teams[1].stars,reaction==='nitrogen'?4:2)
    assert.equal(g.teams[1].nextSilent,reaction==='nitrogen')
    assert.deepEqual(g.events.map(e=>e.type),['reaction','impact'])
    assert.equal(g.events[1].blocked,0)
  }
})

test('inventory size and per-attack limits are distinct for normal and special reactions',()=>{
  for(const reaction of ['carbon','nitrogen']){
    const g=setup(reaction,{shields:['H2O','CO2','H2O']})
    const t=g.teams[1]
    assert.deepEqual(shieldSlots(t,reaction),reaction==='carbon'?[0,1,2]:[0,2])
    assert.equal(shieldLimit(reaction),1)
    tick(g,g.deadline)
    const before=structuredClone(g)
    assert.throws(()=>issue(g,1,'defense',{type:'defend',slots:[0,2]}),/방패/)
    assert.deepEqual(g,before)
    issue(g,1,'defense',{type:'defend',slots:[2]})
    assert.equal(t.slots[2],null)
    assert.deepEqual(shieldSlots(t,'carbon'),[0,1])
    assert.equal(g.events[1].blocked,1)
    assert.equal(g.events[1].loss,0)
    assert.equal(g.events[1].silenced,false)
  }
})

test('metal ignores shields and nitrogen distinguishes blocked or silenced outcomes',()=>{
  for(const [reaction,shields,blocked,loss,silenced] of [
    ['metal',['H2O','CO2'],0,2,false],
    ['nitrogen',['CO2'],0,0,true],
    ['nitrogen',['H2O'],1,0,false]
  ]){
    const g=setup(reaction,{shields})
    tick(g,g.deadline)
    assert.equal(g.events[0].defending,Boolean(blocked))
    if(blocked) issue(g,1,'defense',{type:'defend',slots:[0]})
    assert.deepEqual(g.events[1],{id:2,type:'impact',round:2,team:0,reaction,power:2,target:1,blocked,loss,silenced})
  }
})

test('challenge outcomes are separate from invalid declaration failures',()=>{
  const wrong=setup('carbon',{coeff:[1,1,2]})
  issue(wrong,1,'watch',{type:'challenge'})
  assert.deepEqual(wrong.events,[
    {id:1,type:'challenge',round:2,team:1,target:0,valid:true,delta:1},
    {id:2,type:'fail',round:2,team:0,reaction:'carbon'}
  ])
  const unnoticed=setup('carbon',{coeff:[1,1,2]})
  tick(unnoticed,unnoticed.deadline)
  assert.deepEqual(unnoticed.events,[{id:1,type:'fail',round:2,team:0,reaction:'carbon'}])
  const correct=setup('carbon')
  for(const team of [1,2]) issue(correct,team,'watch',{type:'challenge'})
  assert.deepEqual(correct.events,[
    {id:1,type:'challenge',round:2,team:1,target:0,valid:false,delta:-1},
    {id:2,type:'challenge',round:2,team:2,target:0,valid:false,delta:0}
  ])
  tick(correct,correct.deadline)
  assert.deepEqual(correct.events.map(e=>e.type),['challenge','challenge','reaction','impact'])
})
