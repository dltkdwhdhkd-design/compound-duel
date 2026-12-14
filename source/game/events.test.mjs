import test from 'node:test'
import assert from 'node:assert/strict'
import { act, coefficients, createGame, MOLECULES, REACTIONS, role, tick, view } from './core.mjs'

function setup(reaction, {shields=[], stars=4, target=1, round=2, first=true, coeff=coefficients(reaction)}={}) {
  const game = createGame({packs:['lab','metal','nitrogen']}, 0)
  game.round = round
  const [attacker, defender] = game.teams
  const fill = (team, mols) => mols.forEach((mol,i)=>{
    team.slots[i] = {mol, atoms:[...MOLECULES[mol].atoms], locked:true, hot:false}
  })
  fill(attacker, REACTIONS[reaction].inputs)
  fill(defender, shields)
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
