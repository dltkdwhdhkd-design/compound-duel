import {createGame, act, tick, role, MOLECULES, shieldSlots, shieldLimit, REACTIONS, coefficients} from '../game/core.mjs'

// Hold the clock steady for each exercise. Use real turns, scoring and effects
// without a network session or changes to a class game.
const start = 60000
function turn(g, team, action) {
  const job = {declare:'captain',pass:'captain',accept:'watch',challenge:'watch',defend:'defense'}[action.type]
  const seat = g.teams[team].hands.findIndex((_, i) => role(g,team,i) === job)
  act(g,team,seat,action,start+1)
}
function bundle(t, i, mol, atoms = MOLECULES[mol].atoms) {
  // Draw from the actual cards so the deck inspected by a player is consistent.
  for(const atom of atoms) {
    const pile = [t.deck,...t.hands].find(cards => cards.includes(atom))
    pile.splice(pile.indexOf(atom),1)
  }
  t.slots[i] = {mol,atoms:[...atoms],hot:false,locked:true}
}

export function scenario(step, variant = 0) {
  const g = createGame({},0)
  g.round = 2
  const [me,other,,last] = g.teams
  g.teams.forEach((t,i) => { t.stars = [4,5,3,4][i] })
  const incoming = step === 1 && variant === 1 ? 'methane' : 'hydrogen'
  if(step === 0) {
    ;['C','H2','H2','O2'].forEach((m,i) => bundle(me,i,m))
    bundle(other,0,'CO2')
    bundle(last,0,'H2O')
    last.hits = 2
  } else {
    REACTIONS[incoming].inputs.forEach((m,i) => {
      const wrong = step === 2 && variant === 1 && i === 2
      bundle(other,i,m,wrong ? ['O','H'] : undefined)
    })
    if(step === 1) {
      bundle(me,0,'H2O')
      bundle(me,1,'CO2')
      bundle(me,2,'H2O')
      me.slots[2].hot = true
      if(variant===1) {
        // Let team 2 attack before team 1 takes its turn and clears bad bundles.
        other.stars=me.stars
        bundle(me,3,'CO2',['C','H','O'])
      }
    }
  }
  tick(g,start)
  if(step !== 0) {
    const coeff = step === 2 && variant === 0 ? [2,1,1] : coefficients(incoming)
    turn(g,1,{type:'declare',reaction:incoming,coeff,target:step === 1 ? 0 : null})
    if(step === 1) for(const i of [0,2,3]) turn(g,i,{type:'accept'})
  }
  g.log = []
  return g
}

export function settle(original,action) {
  const g = structuredClone(original)
  turn(g,0,action)
  // Only opponents act automatically. Leave the student's decision intact.
  for(const i of [1,2,3]) {
    if(g.phase==='review' && g.active !== i && !g.accepted.includes(i)) turn(g,i,{type:'accept'})
  }
  if(g.phase==='defense') {
    const {target,reaction} = g.pending
    const slots = shieldSlots(g.teams[target],reaction).slice(0,shieldLimit(reaction))
    turn(g,target,{type:'defend',slots})
  }
  return g
}

export function passed(before,after,step,variant) {
  const delta = i => after.teams[i].stars - before.teams[i].stars
  if(step === 0) return delta(2) === -2
  if(step === 1) return delta(0) === -variant
  return delta(0) === (variant === 2 ? 0 : 1)
}
