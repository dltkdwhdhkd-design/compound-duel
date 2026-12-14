import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, atomTotals, coefficients, createGame, MOLECULES, REACTIONS, role, shieldSlots, tick, validBundle, view } from './core.mjs'

const game = (settings = {}) => createGame(settings, 0)
const all = ['lab','nitrogen','metal']
const jobs = { ready:'captain', declare:'captain', pass:'captain', defend:'defense', challenge:'watch', accept:'watch' }
function send(s, ti, a, si) {
  const seat = si ?? s.teams[ti].hands.findIndex((_, i) => role(s, ti, i) === jobs[a.type])
  return act(s, ti, seat, a, 1)
}
function illegal(s, ti, a, si) {
  const before = JSON.stringify(s)
  assert.throws(() => send(s, ti, a, si), /[가-힣]/)
  assert.equal(JSON.stringify(s), before, 'rejected command must be atomic')
}
function ready(s) { s.teams.forEach((_, i) => send(s, i, { type: 'ready' })) }
function declare(s, reaction, target = null, coeff = coefficients(reaction)) {
  send(s, s.active, { type: 'declare', reaction, target, coeff })
}
function accept(s) {
  assert.equal(s.phase, 'review')
  const ti = s.active
  for (let i = 0; i < 4; i++) {
    if (ti !== i && !s.accepted.includes(i)) send(s, i, { type: 'accept' })
  }
}
function pass(s) { send(s, s.active, { type: 'pass' }) }
function atoms(t) {
  return [...t.deck, ...t.discard, ...t.hands.flat(), ...t.slots.flatMap(b => b?.atoms || [])].sort()
}
function checkStock(s) {
  const expected = [...Array(24).fill('H'), ...Array(24).fill('O'), ...Array(6).fill('C')]
  if (s.settings.packs.includes('metal')) expected.push(...Array(4).fill('Mg'))
  if (s.settings.packs.includes('nitrogen')) expected.push(...Array(6).fill('N'))
  expected.sort()
  for (const team of s.teams) assert.deepEqual(atoms(team), expected)
}
// Seed an otherwise legal position using only atoms from this team's own deck.
function arrange(t, mols = [], hands = []) {
  const stock = atoms(t)
  const take = x => {
    const index = stock.indexOf(x)
    assert.notEqual(index, -1)
    return stock.splice(index, 1)[0]
  }
  t.slots = Array.from({ length: 5 }, (_, i) => {
    const mol = mols[i]
    return mol ? { mol, atoms: MOLECULES[mol].atoms.map(take), locked: true, hot: false } : null
  })
  t.hands = t.hands.map((_, i) => [...(hands[i] || [])].map(take))
  for (const hand of t.hands) while (hand.length < 9 - t.hands.length) hand.push(stock.pop())
  t.deck = stock
  t.discard = []
}

test('exact hand sizes, atom counts, roles and private player views', () => {
  const s = game({ sizes: [3,4,5,4], packs: all, seconds: 90, silent: true })
  assert.equal(s.deadline, 90000)
  checkStock(s)
  s.teams.forEach((t, i) => {
    assert.equal(t.hands.length, s.settings.sizes[i])
    assert.ok(t.hands.every(h => h.length === 9-t.hands.length))
    assert.ok(t.silent)
    assert.equal(role(s, i, 0), 'captain')
  })
  assert.equal(role(s, 0, 2), 'watch')
  assert.equal(role(s, 2, 4), 'helper')
  const v = view(s, 0, 1)
  assert.deepEqual(v.teams[0].hands[1], s.teams[0].hands[1])
  assert.equal(v.teams.flatMap(t => t.hands.flat()).filter(Boolean).length, 6)
  assert.equal(view(s, -1, -1).teams.flatMap(t => t.hands.flat()).filter(Boolean).length, 0)
  assert.ok(v.teams.every(t => t.deck.every(x => x === null)))
  v.teams[0].hands[1].length = 0
  assert.equal(s.teams[0].hands[1].length, 6)
  assert.throws(() => game({ packs: ['other'] }))
  assert.throws(() => game({ sizes: [2,4,4,4] }))
})

test('five bench spaces, personal limit, team limit, locked bundles, incomplete groups and captain permissions', () => {
  const s = game({ sizes: [3,4,5,4] })
  const play = (slot, mol = 'O2') => ({ type: 'play', slot, mol, hand: 0 })
  for (const a of [play(-1), play(5), play(0, 'N2'), play(0, 'NH3'), play(0, '__proto__'), {...play(0), hand: -1}]) {
    illegal(s, 0, a, 0)
  }
  illegal(s, 0, { type: 'ready' }, 1)
  send(s, 0, play(0), 0)
  illegal(s, 0, { type: 'discard', slot: 0 }, 1)
  illegal(s, 0, play(0, 'H2'), 1)
  send(s, 0, play(0), 1)
  illegal(s, 0, play(0), 2)
  send(s, 0, { type: 'discard', slot: 0 }, 0)
  send(s, 0, play(0), 0)
  send(s, 0, play(0), 0)
  illegal(s, 0, play(1), 0)
  send(s, 0, play(1), 1)
  send(s, 0, play(1), 1)
  send(s, 0, play(2), 2)
  send(s, 0, play(2), 2)
  illegal(s, 0, play(3), 2)
  send(s, 1, play(3), 0)
  send(s, 1, play(4), 0)
  illegal(s, 1, play(2), 0)
  send(s, 1, { type: 'ready' })
  illegal(s, 1, play(3), 1)
  tick(s, s.deadline)
  assert.deepEqual(s.order, [0,1,2,3])
  assert.equal(s.teams[1].discard.length, 2)
  assert.ok(s.teams[1].slots.every(x => !x))
  checkStock(s)
})

test('round 4 example as specified, including the 7 hand plays, 9 reacting atoms, damage and cooling', () => {
  const s = game()
  s.round = 4
  const t = s.teams[1], enemy = s.teams[3]
  s.teams.forEach((team,i) => team.stars = [2,4,6,9][i])
  arrange(t, ['H2O','O2'], ['HHOOC','HHHOO','HHOOC','HHOOC'])
  arrange(enemy, ['H2O'])
  for (const [seat, atom, n] of [[0,'C',1],[1,'H',2],[2,'H',2],[3,'O',2]]) {
    for (let j = 0; j < n; j++) send(s, 1, { type: 'play', hand: t.hands[seat].indexOf(atom), slot: seat === 3 ? 2 : 3, mol: seat === 3 ? 'O2' : 'CH4' }, seat)
  }
  assert.deepEqual(t.played, [1,2,2,2])
  ready(s)
  assert.equal(s.active, 1)
  declare(s, 'methane', 3)
  assert.equal(s.pending.slots.flatMap(i => t.slots[i].atoms).length, 9)
  assert.equal(t.stars, 4)
  accept(s)
  assert.equal(s.phase, 'defense')
  assert.equal(t.stars, 8)
  assert.deepEqual(t.first, ['methane'])
  assert.deepEqual(shieldSlots(t, 'carbon'), [0])
  assert.equal(t.slots.filter(b => b?.hot).length, 3)
  illegal(s, 3, { type: 'defend', slots: [0,0] })
  illegal(s, 3, { type: 'defend', slots: [0] }, 3)
  send(s, 3, { type: 'defend', slots: [0] })
  assert.equal(enemy.stars, 7)
  assert.equal(enemy.discard.length, 3)
  assert.equal(s.phase, 'refill')
  assert.equal(shieldSlots(t, 'carbon').length, 4)
  send(s, 1, { type: 'refill', hand: 0 }, 0)
  illegal(s, 1, { type: 'refill', hand: 0 }, 0)
  tick(s, s.deadline)
  assert.equal(role(s, 1, 0), 'captain')
  assert.ok(t.hands.every(hand => hand.length === 5))
  checkStock(s)
})

test('avoid scoring malformed declarations even if nobody challenges, retain valid materials', () => {
  const s = game()
  const t = s.teams[0]
  arrange(t, ['H2','H2','O2'])
  arrange(s.teams[1], ['C','O2'])
  ready(s)
  const standard = { type: 'declare', reaction: 'hydrogen', coeff: [2,1,2] }
  for (const fields of [{target:1},{reaction:'toString'},{reaction:'lab'},{coeff:[3,1,2]},{coeff:[2,1,-1]},{coeff:[2,1,2,3]}]) {
    illegal(s, 0, {...standard, ...fields})
  }
  illegal(s, 1, standard)
  illegal(s, 0, standard, 1)
  declare(s, 'hydrogen', null, [2,1,1])
  illegal(s, 0, { type: 'challenge' })
  illegal(s, 1, { type: 'challenge' }, 0)
  illegal(s, 2, { type: 'challenge', slot: 4 })
  accept(s)
  assert.equal(t.stars, 0)
  assert.equal(t.slots.filter(validBundle).length, 3)
  assert.equal(s.active, 1)
  assert.ok(s.log.some(l => l.includes('2H₂ + O₂ → 2H₂O')))
  checkStock(s)
})

test('wrong bundles lock on count, remain challengeable and are then discarded', () => {
  const s = game()
  const t = s.teams[0]
  arrange(t, ['C'], ['OH'])
  arrange(s.teams[1], ['C','O2'])
  for (let i = 0; i < 2; i++) send(s, 0, { type: 'play', hand: 0, slot: 1, mol: 'O2' }, 0)
  assert.ok(t.slots[1].locked && !validBundle(t.slots[1]))
  ready(s)
  declare(s, 'carbon')
  s.teams[1].stars = 2
  send(s, 1, { type: 'challenge', slot: 0 })
  assert.equal(s.teams[1].stars, 1)
  illegal(s, 1, { type: 'challenge', slot: 1 })
  send(s, 2, { type: 'challenge', slot: 1 })
  assert.equal(s.teams[2].stars, 1)
  assert.equal(t.stars, 0)
  assert.ok(t.slots[0] && !t.slots[1])
  assert.equal(s.active, 1)
  checkStock(s)
})

test('correct coefficient objection awards the watcher team, not the declarer', () => {
  const s = game()
  arrange(s.teams[0], ['C','O2'])
  ready(s)
  declare(s, 'carbon', null, [1,1,2])
  send(s, 2, { type: 'challenge' })
  assert.deepEqual(s.teams.map(t => t.stars), [0,0,1,0])
  assert.deepEqual(s.teams[0].first, [])
  checkStock(s)
})

test('even tie order, only one discovery bonus, two-hit limit, optional attack and zero floor', () => {
  const s = game()
  s.round = 2
  s.teams.forEach(t => arrange(t, ['C','O2']))
  s.teams[3].first.push('carbon')
  ready(s)
  assert.deepEqual(s.order, [3,2,1,0])
  for (let i=0; i<2; i++) {
    declare(s, 'carbon', 0)
    accept(s)
  }
  assert.equal(s.teams[3].stars, 1)
  assert.equal(s.teams[2].stars, 2)
  assert.equal(s.teams[0].stars, 0)
  assert.equal(s.teams[0].hits, 2)
  for (const target of [0,1,4,'3']) illegal(s, 1, { type: 'declare', reaction: 'carbon', coeff: [1,1,1], target })
  declare(s, 'carbon', 3)
  accept(s)
  assert.equal(s.teams[3].stars, 0, 'fresh shield cannot defend yet')
  declare(s, 'carbon')
  accept(s)
  assert.equal(s.teams[0].stars, 2)
  assert.equal(s.phase, 'refill')
  for (let ti=0; ti<4; ti++) for (let si=0; si<4; si++) send(s, ti, { type: 'refill' }, si)
  assert.equal(s.round, 3)
  assert.ok(s.teams.every(t => !t.hits))
  checkStock(s)
})

test('lab keeps fresh oxygen for a single chained combustion even on a full bench', () => {
  const s = game({ packs: all })
  const t = s.teams[0]
  arrange(t, ['O2','H2O2','H2O2','C','H2O'])
  arrange(s.teams[1], ['C','O2'])
  ready(s)
  declare(s, 'lab')
  accept(s)
  assert.ok(s.chain)
  assert.equal(t.slots.length, 5)
  assert.equal(t.discard.length, 3)
  assert.equal(t.stars, 3)
  assert.equal(t.slots[s.chainSlot].mol, 'O2')
  illegal(s, 0, { type: 'declare', reaction: 'lab', coeff: coefficients('lab') })
  declare(s, 'carbon')
  assert.ok(s.pending.slots.includes(s.chainSlot))
  accept(s)
  assert.equal(t.stars, 5)
  assert.equal(t.slots[0].mol, 'O2')
  assert.equal(s.active, 1)
  assert.equal(s.chain, false)
  checkStock(s)
})

test('ammonia only accepts a water shield and silences exactly one assembly if unblocked', () => {
  for (const block of [true,false]) {
    const s = game({ packs: ['nitrogen'] })
    s.round = 2
    const t = s.teams[0]
    arrange(s.teams[3], REACTIONS.nitrogen.inputs)
    arrange(t, ['CO2','H2O'])
    ready(s)
    declare(s, 'nitrogen', 0)
    accept(s)
    assert.equal(s.phase, 'defense')
    assert.equal(s.teams[3].discard.length, 8)
    illegal(s, 0, { type: 'defend', slots: [0] })
    send(s, 0, { type: 'defend', slots: block ? [1] : [] })
    assert.equal(t.hits, 1)
    assert.equal(t.nextSilent, !block)
    assert.equal(s.phase, 'refill')
    tick(s, s.deadline)
    assert.equal(t.silent, !block)
    assert.equal(t.nextSilent, false)
    ready(s)
    assert.equal(t.silent, false)
    checkStock(s)
  }
})

test('magnesium bypasses both shield types and respects two uses per game', () => {
  const s = game({ packs: ['metal'] })
  s.round = 2
  const t = s.teams[3], d = s.teams[0]
  arrange(t, [...REACTIONS.metal.inputs,'C'])
  arrange(s.teams[2], ['C','O2'])
  arrange(d, ['CO2','H2O'])
  d.stars = 5
  t.metalUsed = 2
  ready(s)
  illegal(s, 3, { type: 'declare', reaction: 'metal', coeff: coefficients('metal'), target: 0 })
  t.metalUsed = 1
  declare(s, 'metal', 0)
  accept(s)
  assert.equal(d.stars, 3)
  assert.equal(d.hits, 1)
  assert.equal(t.metalUsed, 2)
  assert.equal(t.discard.length, 4)
  assert.equal(shieldSlots(d, 'carbon').length, 2)
  assert.equal(s.active, 2)
  checkStock(s)
})

test('timers, automatic review and defense, endgame discovery tiebreak, joint winners', () => {
  const s = game({ rounds: 5 })
  s.round = 5
  s.teams.forEach(t => { t.stars = 9 })
  s.teams[2].stars = 11
  s.teams[3].stars = 11
  s.teams[3].first.push('methane')
  arrange(s.teams[0], ['C','O2'])
  arrange(s.teams[1], ['CO2'])
  assert.equal(tick(s, 59999), false)
  assert.throws(() => act(s, 0, 0, { type: 'ready' }, 60000))
  assert.equal(tick(s, 60000), true)
  assert.equal(s.deadline, 95000)
  act(s, 0, 0, { type: 'declare', reaction: 'carbon', coeff: [1,1,1], target: 1 }, 61000)
  assert.equal(s.deadline, 71000)
  tick(s, 71000)
  assert.equal(s.phase, 'defense')
  assert.equal(s.deadline, 83000)
  tick(s, 83000)
  assert.equal(s.teams[1].stars, 8)
  assert.equal(s.phase, 'end')
  assert.equal(s.deadline, null)
  assert.deepEqual(s.winners, [0,3])
  assert.equal(tick(s, 1e6), false)
  illegal(s, 0, { type: 'pass' })
  checkStock(s)
  const idle = game()
  tick(idle, 1e7)
  assert.deepEqual(idle.winners, [0,1,2,3])
})

test('deck exhaustion shuffles the discard pile and stops if both are empty', () => {
  const s = game()
  ready(s)
  assert.equal(s.phase, 'refill')
  const t = s.teams[1]
  t.deck = []
  t.discard = ['O']
  t.hands[0].length = 3
  tick(s, s.deadline)
  assert.equal(t.hands[0].length, 4)
  assert.equal(t.hands[0][3], 'O')
  assert.equal(t.deck.length + t.discard.length, 0)
})

test('valid duplicate material is consumed regardless of its position on the bench', () => {
  for (const badIndex of [0,1]) {
    const s = game()
    const t = s.teams[0]
    arrange(t, ['C','C','O2'], ['H'])
    const bad = t.slots[badIndex]
    ;[bad.atoms[0], t.hands[0][0]] = [t.hands[0][0], bad.atoms[0]]
    ready(s)
    declare(s, 'carbon')
    assert.deepEqual(s.pending.slots, [1 - badIndex, 2])
    accept(s)
    assert.equal(t.stars, 2)
    assert.equal(t.slots[badIndex], null)
    assert.equal(t.slots[1 - badIndex].mol, 'CO2')
    checkStock(s)
  }
})

test('a correct equation and a malformed reactant are judged independently', () => {
  const s = game()
  arrange(s.teams[0], ['C'], ['OH'])
  for (let n = 0; n < 2; n++) send(s, 0, { type: 'play', mol: 'O2', slot: 1, hand: 0 }, 0)
  s.teams[1].stars = 2
  ready(s)
  declare(s, 'carbon')
  send(s, 1, { type: 'challenge' })
  assert.equal(s.teams[1].stars, 1)
  assert.equal(s.phase, 'review')
  send(s, 2, { type: 'challenge', slot: 1 })
  assert.equal(s.teams[2].stars, 1)
  assert.equal(s.teams[0].stars, 0)
  assert.equal(s.phase, 'refill')
  checkStock(s)
})

test('bad reactants still fail automatically if no watcher spots them', () => {
  const s = game()
  arrange(s.teams[0], ['O2'], ['H'])
  send(s, 0, { type: 'play', mol: 'C', slot: 1, hand: 0 }, 0)
  ready(s)
  declare(s, 'carbon')
  accept(s)
  assert.equal(s.teams[0].stars, 0)
  assert.equal(s.teams[0].slots[1], null)
  assert.equal(s.teams[0].slots[0].mol, 'O2')
  checkStock(s)
})

test('a balanced multiple is distinguished from an unbalanced equation', () => {
  for (const [coeff, balanced] of [[[2,2,2],true], [[2,2,1],false]]) {
    const s = game()
    arrange(s.teams[0], ['C','O2','C','O2'])
    ready(s)
    declare(s, 'carbon', null, coeff)
    accept(s)
    assert.equal(s.teams[0].stars, 0)
    assert.equal(s.teams[0].slots.filter(validBundle).length, 4)
    const result = s.log.find(l => l.includes('반응 무효'))
    assert.equal(result.includes('원자 수는 맞지만'), balanced)
    assert.equal(result.includes('가장 작은 정수비'), balanced)
    assert.ok(result.includes('C + O₂ → CO₂'))
    checkStock(s)
  }
})

test('empty turns cost no time and teams with only shields keep their defenses', () => {
  const s = game()
  arrange(s.teams[0], ['H2O','CO2'])
  arrange(s.teams[1], ['O2'])
  arrange(s.teams[2], ['CH4'])
  tick(s, 60000)
  assert.equal(s.phase, 'refill')
  assert.equal(s.deadline, 90000)
  assert.equal(s.log.filter(line => line.includes('건너뛰었어요')).length, 4)
  assert.deepEqual(shieldSlots(s.teams[0], 'carbon'), [0,1])
  tick(s, 90000)
  assert.equal(s.round, 2)
  assert.equal(s.phase, 'assembly')
  checkStock(s)
})

test('auto-pass looks only at labels, permits short coefficients, and respects metal caps', () => {
  const s = game({ packs: all })
  arrange(s.teams[0], ['Mg','Mg','O2'])
  s.teams[0].metalUsed = 2
  arrange(s.teams[1], ['H2','O2'])
  arrange(s.teams[2], ['Mg','O2'])
  arrange(s.teams[3], ['H2O2'])
  tick(s, 60000)
  assert.equal(s.active, 1)
  assert.equal(s.deadline, 95000)
  declare(s, 'hydrogen', null, [1,1,1])
  assert.equal(s.phase, 'review')
  send(s, 0, { type: 'challenge' })
  assert.equal(s.teams[0].stars, 1)
  assert.equal(s.active, 2)
  pass(s)
  assert.equal(s.active, 3)
  pass(s)
  assert.equal(s.phase, 'refill')
  checkStock(s)
})

test('lab without a fuel passes its extra turn, keeping the oxygen and products', () => {
  const s = game({ packs: all })
  arrange(s.teams[0], ['H2O2','H2O2','N2'])
  arrange(s.teams[2], ['C','O2'])
  ready(s)
  declare(s, 'lab')
  accept(s)
  assert.equal(s.active, 2)
  assert.equal(s.chain, false)
  assert.equal(s.chainSlot, -1)
  assert.equal(s.teams[0].stars, 3)
  assert.equal(s.teams[0].slots.filter(x => x?.hot).length, 3)
  assert.deepEqual(shieldSlots(s.teams[0], 'carbon'), [])
  assert.ok(s.log.some(l => l.includes('연속 반응을 건너뛰었어요')))
  pass(s)
  assert.equal(s.phase, 'refill')
  assert.equal(shieldSlots(s.teams[0], 'carbon').length, 2)
  checkStock(s)
})

test('atom totals distinguish whole groups from subscripts in the review exercise', () => {
  assert.deepEqual(atomTotals('hydrogen', [1,1,1]), [{H:2,O:2},{H:2,O:1}])
  assert.deepEqual(atomTotals('methane', [1,2,1,2]), [{C:1,H:4,O:4},{C:1,O:4,H:4}])
  for (const id of Object.keys(REACTIONS)) {
    const [before,after] = atomTotals(id,coefficients(id))
    assert.deepEqual(before,after)
  }
})

test('mistakes appear only after the match, scoped to the team and teacher', () => {
  const s=game()
  arrange(s.teams[0], ['C','O2'])
  arrange(s.teams[1], ['O2'], ['H'])
  send(s, 1, {type:'play',mol:'C',slot:1,hand:0},0)
  ready(s)
  declare(s,'carbon',null,[1,1,2])
  accept(s)
  assert.equal(view(s,0,0).corrections, undefined)
  assert.equal(view(s,-1,-1).corrections, undefined)
  tick(s,1e8)
  assert.equal(s.phase,'end')
  assert.equal(view(s,-1,-1).corrections.length,2)
  assert.deepEqual(view(s,0,1).corrections,[{round:1,team:0,reaction:'carbon',coeff:[1,1,2]}])
  assert.deepEqual(view(s,1,2).corrections,[{round:1,team:1,mol:'C',atoms:['H']}])
  assert.deepEqual(view(s,2,3).corrections,[])
})
