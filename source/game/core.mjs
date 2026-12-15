// 화합물 대전. Room storage and the practice client both use this JSON state.
// All commands are checked against the current phase, seat and team on the server.
const molecule = (name, formula, atoms, pack = null) => ({ name, formula, atoms, pack })
export const MOLECULES = {
  H2:   molecule('수소', 'H₂', ['H','H']),
  O2:   molecule('산소', 'O₂', ['O','O']),
  CH4:  molecule('메테인', 'CH₄', ['C','H','H','H','H']),
  C:    molecule('탄소(숯)', 'C', ['C']),
  H2O:  molecule('물', 'H₂O', ['H','H','O']),
  CO2:  molecule('이산화 탄소', 'CO₂', ['C','O','O']),
  H2O2: molecule('과산화 수소', 'H₂O₂', ['H','H','O','O'], 'lab'),
  N2:   molecule('질소', 'N₂', ['N','N'], 'nitrogen'),
  Mg:   molecule('마그네슘', 'Mg', ['Mg'], 'metal'),
  NH3:  molecule('암모니아', 'NH₃', ['N','H','H','H'], 'nitrogen'),
  MgO:  molecule('산화 마그네슘', 'MgO', ['Mg','O'], 'metal')
}

const reaction = (name, inputs, outputs, power, pack = null) => ({ name, inputs, outputs, power, pack })
export const REACTIONS = {
  carbon:   reaction('숯 연소', ['C','O2'], ['CO2'], 1),
  hydrogen: reaction('수소 연소', ['H2','H2','O2'], ['H2O','H2O'], 2),
  methane:  reaction('메테인 연소', ['CH4','O2','O2'], ['CO2','H2O','H2O'], 3),
  lab:      reaction('과산화 수소 분해', ['H2O2','H2O2'], ['H2O','H2O','O2'], 2, 'lab'),
  nitrogen: reaction('암모니아 합성', ['N2','H2','H2','H2'], ['NH3','NH3'], 2, 'nitrogen'),
  metal:    reaction('마그네슘 연소', ['Mg','Mg','O2'], ['MgO','MgO'], 2, 'metal')
}

const PACKS = ['lab','nitrogen','metal']
const ROLES = ['captain','defense','watch','record','helper']
const PHASE_TIME = { reaction: 35, review: 10, defense: 12, refill: 30 }
const teamName = i => (i + 1) + '모둠'
const unique = list => [...new Set(list)]
const count = (list, x) => list.filter(v => v === x).length
const handSize = team => 9 - team.hands.length
const isIndex = (x, size) => Number.isInteger(x) && x >= 0 && x < size
const choice = (object, key) => typeof key === 'string' && Object.hasOwn(object, key)
const enabled = (s, item) => !item.pack || s.settings.packs.includes(item.pack)
function check(condition, message) {
  if (!condition) throw new Error(message)
}

export function coefficients(id) {
  const r = REACTIONS[id]
  return [r.inputs, r.outputs].flatMap(side => unique(side).map(x => count(side, x)))
}
function equation(id, coeff = coefficients(id)) {
  const r = REACTIONS[id]
  let i = 0
  return [r.inputs, r.outputs].map(side => unique(side).map(key => {
    const n = coeff[i++]
    return (n === 1 ? '' : n) + MOLECULES[key].formula
  }).join(' + ')).join(' → ')
}

// A claimed bundle can be full, but chemically wrong. Do not reject it on play.
export function validBundle(slot) {
  if (!slot?.locked || !choice(MOLECULES, slot.mol)) return false
  const correct = MOLECULES[slot.mol].atoms
  return slot.atoms.length === correct.length &&
    unique(correct).every(atom => count(slot.atoms, atom) === count(correct, atom))
}

// Public information only. A full bundle can still be challenged during review.
export function shieldCandidates(team, id) {
  if (id === 'metal' || id === 'lab') return []
  return team.slots.flatMap((slot, index) =>
    slot?.locked && !slot.hot &&
    (slot.mol === 'H2O' || (slot.mol === 'CO2' && id !== 'nitrogen')) ? [index] : [])
}

export function shieldSlots(team, id) {
  return shieldCandidates(team, id).filter(i => validBundle(team.slots[i]))
}

export function shieldLimit(id) {
  if (id === 'metal' || id === 'lab') return 0
  return id === 'nitrogen' ? 1 : REACTIONS[id].power
}

// The preview and the final impact must use the same validated selection.
export function defenseResult(team, id, indices) {
  const choices = shieldSlots(team, id)
  check(Array.isArray(indices) && indices.length <= shieldLimit(id) && unique(indices).length === indices.length &&
    [...indices].every(i => choices.includes(i)), '사용할 수 있는 방패를 다시 골라 주세요.')
  const power = REACTIONS[id].power
  const blocked = indices.length
  const loss = id === 'nitrogen' || id === 'lab' ? 0 : Math.min(team.stars, power - blocked)
  return {power, blocked, loss, silenced: id === 'nitrogen' && !blocked}
}

export function role(s, ti, si) {
  const n = s.teams[ti]?.hands.length
  if (!isIndex(si, n)) return null
  return ROLES[(si - (s.round - 1) % n + n) % n]
}

function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = cards[i]
    cards[i] = cards[j]
    cards[j] = swap
  }
  return cards
}

function draw(t) {
  for (const hand of t.hands) {
    while (hand.length < handSize(t)) {
      if (!t.deck.length) {
        if (!t.discard.length) return
        t.deck = shuffle(t.discard)
        t.discard = []
      }
      hand.push(t.deck.pop())
    }
  }
}
function createTeam(size, packs) {
  const team = {
    hands: Array.from({ length: size }, () => []),
    deck: shuffle([
      ...Array(24).fill('H'), ...Array(24).fill('O'), ...Array(6).fill('C'),
      ...Array(packs.includes('nitrogen') ? 6 : 0).fill('N'),
      ...Array(packs.includes('metal') ? 4 : 0).fill('Mg')
    ]),
    slots: Array(5).fill(null),
    discard: [], played: [], ready: false, refilled: [],
    stars: 0, first: [], hits: 0, silent: false, nextSilent: false, metalUsed: 0
  }
  draw(team)
  return team
}

export function createGame(settings = {}, now = Date.now()) {
  const { rounds = 6, seconds = 60, sizes = [4,4,4,4], packs = [], silent = false } = settings
  check([5,6].includes(rounds), '5라운드 또는 6라운드를 골라 주세요.')
  check([60,90].includes(seconds), '조립 시간은 60초 또는 90초예요.')
  check(Array.isArray(sizes) && sizes.length === 4 && [...sizes].every(n => [3,4,5].includes(n)), '네 모둠에 각각 3~5명이 필요해요.')
  check(Array.isArray(packs) && [...packs].every(pack => PACKS.includes(pack)), '알 수 없는 확장 팩이에요.')
  const state = {
    settings: { rounds, seconds, sizes: [...sizes], packs: unique(packs), silent: !!silent },
    round: 1, phase: 'assembly', deadline: null, teams: sizes.map(n => createTeam(n, packs)),
    order: [], active: -1, pending: null, accepted: [], chain: false, chainSlot: -1,
    log: [], winners: [], eventId: 0, events: []
  }
  startAssembly(state, now)
  return state
}

// Small replay window for clients that poll across a phase boundary. Existing
// rooms created before the feed was introduced start numbering on first use.
function emit(s, type, team, data) {
  const events = s.events ??= []
  s.eventId = (s.eventId ?? 0) + 1
  events.push({id: s.eventId, type, round: s.round, team, ...data})
  if (events.length > 24) events.shift()
}

// Only one hand is ever sent. Keep counts, never deck order or teammates' cards.
export function view(s, ti, si) {
  const hidden = list => Array(list.length).fill(null)
  const teams = s.teams.map((t, i) => ({
    ...t, deck: hidden(t.deck), discard: hidden(t.discard),
    hands: t.hands.map((h, j) => ti === i && si === j ? h : hidden(h))
  }))
  const corrections = s.phase === 'end' ? s.corrections?.filter(x => ti < 0 || ti === x.team) : undefined
  const events = (s.events ?? []).filter(e => e.team === ti || (e.type !== 'place' && e.type !== 'discard'))
  return JSON.parse(JSON.stringify({ ...s, teams, corrections, events, eventId: s.eventId ?? 0 }))
}

function enter(s, phase, now) {
  const seconds = phase === 'assembly' ? s.settings.seconds : PHASE_TIME[phase]
  s.phase = phase
  s.deadline = seconds ? now + seconds * 1000 : null
}

function startAssembly(s, now) {
  s.order = []
  for (const t of s.teams) {
    t.played = t.hands.map(() => 0)
    t.refilled = t.hands.map(() => false)
    t.ready = false
    t.hits = 0
    t.silent = s.settings.silent || t.nextSilent
    t.nextSilent = false
  }
  enter(s, 'assembly', now)
  s.log.push(s.round + '라운드 조립 시작' + (s.round === 1 ? ' · 이번에는 공격 없이 별만 얻어요.' : ''))
}

// Concurrent teammates may add to the same bundle. Only invalidate pending
// touches when a slot is emptied, not when a teammate adds another atom.
function checkSlot(t, a) {
  if (a.epoch != null) check(a.epoch === (t.slotEpochs?.[a.slot] ?? 0), '실험대가 바뀌었어요. 칸을 다시 확인해 주세요.')
}

function removeSlot(t, i) {
  t.slotEpochs ??= Array(5).fill(0)
  t.slotEpochs[i]++
  t.discard.push(...t.slots[i].atoms)
  t.slots[i] = null
}
function endAssembly(s, now) {
  s.teams.forEach((t, ti) => {
    t.ready = true
    t.silent = false
    let waste = 0
    t.slots.forEach((slot, i) => {
      if (slot && !slot.locked) {
        waste += slot.atoms.length
        removeSlot(t, i)
      }
    })
    if (waste) s.log.push(teamName(ti) + ' · 미완성 묶음의 카드 ' + waste + '장을 버렸어요.')
  })
  s.order = s.teams.map((_, ti) => ti).sort((a,b) =>
    s.teams[a].stars - s.teams[b].stars || (s.round % 2 ? a - b : b - a))
  s.active = s.order[0]
  s.log.push('반응 순서 · ' + s.order.map(teamName).join(' → '))
  beginReaction(s, now)
}

function clearReaction(s) {
  s.pending = null
  s.accepted = []
  s.chain = false
  s.chainSlot = -1
}

function endRound(s, now) {
  s.active = -1
  for (const t of s.teams) {
    for (const slot of t.slots) if (slot) slot.hot = false
  }
  if (s.round < s.settings.rounds) {
    enter(s, 'refill', now)
    s.log.push('보충 · 손패를 한 장씩 바꿀 수 있어요.')
    return
  }
  const stars = Math.max(...s.teams.map(t => t.stars))
  const first = Math.max(...s.teams.filter(t => t.stars === stars).map(t => t.first.length))
  s.winners = s.teams.flatMap((t, i) => t.stars === stars && t.first.length === first ? [i] : [])
  enter(s, 'end', now)
  s.log.push(s.winners.map(teamName).join(' · ') + (s.winners.length > 1 ? ' 공동 우승!' : ' 우승!') + ' 별 ' + stars + '개 · 최초 성공 ' + first + '종')
}

function endRefill(s, now) {
  for (const team of s.teams) draw(team)
  s.round++
  startAssembly(s, now)
}

// Invalid bundles stay in public view through that team's review window.
// A failed declaration never consumes any valid reactants.
function noteCorrection(s, facts) {
  ;(s.corrections ??= []).push({round:s.round, team:s.active, ...facts})
}

function removeInvalid(s) {
  const t = s.teams[s.active]
  t.slots.forEach((slot, i) => {
    if (slot && !validBundle(slot)) {
      noteCorrection(s, {mol:slot.mol, atoms:[...slot.atoms]})
      const seq = slot.atoms.join(' + ')
      s.log.push(teamName(s.active) + ' · ' + (i+1) + '번 칸 불발. ' + seq + ' 조합은 ' + MOLECULES[slot.mol].formula + ' 조합과 달라요.')
      removeSlot(t, i)
    }
  })
}

// During review, students can still question the coefficients or the atoms
// in a bundle. Skip only if no declaration with positive coefficients exists.
function canDeclare(s) {
  const t = s.teams[s.active]
  const labels = new Set(t.slots.filter(x => x?.locked).map(x => x.mol))
  return Object.entries(REACTIONS).some(([id, r]) =>
    enabled(s, r) && (id !== 'metal' || t.metalUsed < 2) &&
    (!s.chain || r.inputs.includes('O2')) &&
    r.inputs.every(mol => labels.has(mol)))
}

function beginReaction(s, now) {
  if (!canDeclare(s)) {
    const turn = s.chain ? '연속 반응' : '반응'
    s.log.push(teamName(s.active) + ' · 필요한 재료가 없어 ' + turn + '을 건너뛰었어요.')
    return nextTeam(s, now)
  }
  enter(s, 'reaction', now)
  if (s.chain) s.log.push(teamName(s.active) + ' · 방금 만든 산소로 한 번 더 반응할 수 있어요.')
}

function nextTeam(s, now) {
  removeInvalid(s)
  clearReaction(s)
  const next = s.order[s.order.indexOf(s.active) + 1]
  if (next === undefined) return endRound(s, now)
  s.active = next
  beginReaction(s, now)
}

function play(s, ti, si, a) {
  const t = s.teams[ti]
  // Legacy clients can finish a game without sending these optional guards.
  if (a.played != null) check(a.played === t.played[si], '이미 낸 카드예요. 손패를 다시 확인해 주세요.')
  checkSlot(t, a)
  check(isIndex(a.hand, t.hands[si].length), '손패에서 원자 카드를 다시 골라 주세요.')
  check(isIndex(a.slot, t.slots.length), '실험대에서 칸을 골라 주세요.')
  const limit = t.hands.length === 3 ? 3 : 2
  check(t.played[si] < limit, '한 사람이 낼 수 있는 카드는 ' + limit + '장까지예요.')
  check(t.played.reduce((n,x) => n+x, 0) < 8, '모둠 합계 8장을 모두 냈어요.')
  let slot = t.slots[a.slot]
  check(!slot?.locked, '완성된 묶음에는 더 넣을 수 없어요.')
  if (!slot) {
    check(choice(MOLECULES, a.mol) && !['NH3','MgO'].includes(a.mol) && enabled(s, MOLECULES[a.mol]), '도감에서 만들 묶음을 골라 주세요.')
    slot = { mol: a.mol, atoms: [], locked: false, hot: false }
  } else {
    check(a.mol == null || a.mol === slot.mol, '이미 다른 묶음을 만들고 있는 칸이에요.')
  }
  const [card] = t.hands[si].splice(a.hand, 1)
  slot.atoms.push(card)
  slot.locked = slot.atoms.length === MOLECULES[slot.mol].atoms.length
  t.slots[a.slot] = slot
  t.played[si]++
  emit(s, 'place', ti, {seat: si, slot: a.slot, atom: card, mol: slot.mol, locked: slot.locked})
}

function declare(s, a, now) {
  const t = s.teams[s.active]
  const id = a.reaction
  check(choice(REACTIONS, id) && enabled(s, REACTIONS[id]), '이번 판에서 사용할 수 없는 반응이에요.')
  const r = REACTIONS[id]
  check(!s.chain || r.inputs.includes('O2'), '연속 반응에는 방금 생긴 산소를 써야 해요.')
  check(id !== 'metal' || t.metalUsed < 2, '마그네슘 연소는 한 판에 두 번까지예요.')
  check(Array.isArray(a.coeff) && a.coeff.length === coefficients(id).length &&
    [...a.coeff].every(n => Number.isInteger(n) && n >= 1 && n <= 5), '계수는 1부터 5까지의 정수로 골라 주세요.')
  const target = a.target ?? null
  if (target !== null) {
    check(s.round !== 1, '1라운드에는 공격할 수 없어요.')
    check(id !== 'lab', '과산화 수소 분해로는 공격할 수 없어요.')
    check(isIndex(target, s.teams.length) && target !== s.active, '다른 모둠을 골라 주세요.')
    check(s.teams[target].hits < 2, '이번 라운드에 이미 두 번 공격받은 모둠이에요.')
  }
  const slots = []
  unique(r.inputs).forEach((mol, i) => {
    const candidates = t.slots.flatMap((slot, index) => slot?.locked && slot.mol === mol ? [index] : [])
    // Prefer a valid copy regardless of where the team placed it. Keep a
    // malformed copy selectable when a valid one is missing, for review.
    candidates.sort((a, b) => Number(validBundle(t.slots[b])) - Number(validBundle(t.slots[a])))
    if (s.chain && mol === 'O2') {
      check(candidates.includes(s.chainSlot), '방금 생긴 산소가 필요해요.')
      candidates.unshift(...candidates.splice(candidates.indexOf(s.chainSlot), 1))
    }
    check(candidates.length >= a.coeff[i], '실험대에 ' + MOLECULES[mol].formula + ' 묶음이 ' + a.coeff[i] + '개 필요해요.')
    slots.push(...candidates.slice(0, a.coeff[i]))
  })
  s.pending = { reaction: id, coeff: [...a.coeff], target, slots }
  s.accepted = []
  enter(s, 'review', now)
  s.log.push(teamName(s.active) + ' 선언 · ' + equation(id, a.coeff))
}

// Counts for the post-game exercise. Subscripts are part of each molecule,
// coefficients multiply the number of whole groups, including repeated atoms.
export function atomTotals(id, coeff) {
  const r = REACTIONS[id]
  let index = 0
  return [r.inputs, r.outputs].map(side => {
    const totals = {}
    for (const mol of unique(side)) {
      const copies = coeff[index++]
      for (const atom of MOLECULES[mol].atoms) totals[atom] = (totals[atom] ?? 0) + copies
    }
    return totals
  })
}

export function correctEquation(s) {
  return coefficients(s.pending.reaction).every((n, i) => n === s.pending.coeff[i])
}

function correctDeclaration(s) {
  return correctEquation(s) && s.pending.slots.every(i => validBundle(s.teams[s.active].slots[i]))
}

function fail(s, now) {
  const { reaction, coeff } = s.pending
  emit(s, 'fail', s.active, {reaction})
  let solution = ''
  if (!correctEquation(s)) {
    noteCorrection(s, {reaction, coeff:[...coeff]})
    const expected = coefficients(reaction)
    const balanced = expected.every((n, i) => n * coeff[0] === coeff[i] * expected[0])
    solution = balanced
      ? ' 원자 수는 맞지만 이 게임에서는 가장 작은 정수비로 써야 해요. ' + equation(reaction)
      : ' 알맞은 식은 ' + equation(reaction) + '입니다.'
  }
  s.log.push(teamName(s.active) + ' · 반응 무효.' + solution)
  nextTeam(s, now)
}

function review(s, ti, a, now) {
  check(ti !== s.active, '자기 모둠의 반응에는 이의를 제기할 수 없어요.')
  check(!s.accepted.includes(ti), '이미 검산을 마쳤어요.')
  if (a.type === 'challenge') {
    const slot = s.teams[s.active].slots[a.slot]
    check(a.slot == null || (isIndex(a.slot, 5) && !!slot), '검산할 묶음을 골라 주세요.')
    const wrong = a.slot == null ? !correctEquation(s) : !validBundle(slot)
    const t = s.teams[ti]
    emit(s, 'challenge', ti, {target: s.active, valid: wrong, delta: wrong ? 1 : t.stars ? -1 : 0})
    if (wrong) {
      t.stars++
      s.log.push(teamName(ti) + ' · 이의 인정! 별 +1')
      return fail(s, now)
    }
    const loss = Math.min(1, t.stars)
    t.stars -= loss
    s.log.push(teamName(ti) + ' · 이의 기각' + (loss ? ' · 별 −1' : ' · 별 0개'))
  }
  s.accepted.push(ti)
  if (s.accepted.length === s.teams.length - 1) finishReview(s, now)
}

// Repartition atoms only after validating every coefficient and input group.
function makeProducts(s) {
  const { reaction: id, slots } = s.pending
  const r = REACTIONS[id]
  const t = s.teams[s.active]
  for (const i of slots) t.slots[i] = null
  const space = [...slots, ...t.slots.flatMap((x, i) => !x && !slots.includes(i) ? [i] : [])]
  // Lab decomposition can exceed the five spaces by one. Keep the oxygen
  // needed for chaining and send the excess water to the discard pile.
  const outputs = [...r.outputs]
  if (id === 'lab' && space.length < outputs.length) outputs.reverse()
  for (const mol of outputs) {
    const atoms = [...MOLECULES[mol].atoms]
    if (mol === 'MgO' || mol === 'NH3') {
      t.discard.push(...atoms)
      continue
    }
    if (!space.length) {
      s.log.push(teamName(s.active) + ' · 실험대가 가득 차서 ' + MOLECULES[mol].name + ' 한 묶음을 버렸어요.')
      t.discard.push(...atoms)
      continue
    }
    const index = space.shift()
    t.slots[index] = { mol, atoms, locked: true, hot: true }
    if (id === 'lab' && mol === 'O2') s.chainSlot = index
  }
}

function finishReview(s, now) {
  if (!correctDeclaration(s)) return fail(s, now)
  removeInvalid(s)
  const { reaction: id, target } = s.pending
  const t = s.teams[s.active]
  const r = REACTIONS[id]
  const first = !t.first.includes(id)
  const earned = r.power + Number(first)
  if (first) t.first.push(id)
  if (id === 'metal') t.metalUsed++
  t.stars += earned
  const defending = target !== null && shieldSlots(s.teams[target], id).length > 0
  emit(s, 'reaction', s.active, {reaction: id, earned, first, target, power: r.power, defending})
  s.log.push(teamName(s.active) + ' · ' + r.name + ' 성공! 별 +' + earned + (first ? ' (최초 성공 +1 포함)' : ''))
  makeProducts(s)
  s.accepted = []
  if (id === 'lab') {
    s.pending = null
    s.chain = true
    return beginReaction(s, now)
  }
  if (target === null) return nextTeam(s, now)
  const defender = s.teams[target]
  defender.hits++
  if (!defending) return defend(s, [], now)
  enter(s, 'defense', now)
}

function defend(s, indices, now) {
  const { reaction: id, target } = s.pending
  const t = s.teams[target]
  const result = defenseResult(t, id, indices)
  for (const i of indices) removeSlot(t, i)
  const who = teamName(s.active) + ' → ' + teamName(target)
  if (id === 'nitrogen') {
    if (result.silenced) t.nextSilent = true
    s.log.push(who + ' · ' + (!result.silenced ? '물로 악취 방어' :
      s.round === s.settings.rounds ? '악취! 마지막 라운드라 다음 조립은 없어요.' : '악취! 다음 조립 때 대화 금지'))
  } else {
    const {power, blocked, loss} = result
    t.stars -= loss
    const detail = id === 'metal' ? '섬광' : '화력 ' + power + ' · 방어 ' + blocked
    s.log.push(who + ' · ' + detail + (loss ? ' · 별 −' + loss : ' · 별 손실 없음'))
  }
  emit(s, 'impact', s.active, {reaction: id, target, ...result})
  nextTeam(s, now)
}

function pass(s, now) {
  s.log.push(teamName(s.active) + ' · ' + (s.chain ? '연속 반응' : '반응') + ' 건너뜀')
  nextTeam(s, now)
}

export function act(s, ti, si, a, now = Date.now()) {
  check(isIndex(ti, s.teams.length) && isIndex(si, s.teams[ti].hands.length), '참가자만 할 수 있어요.')
  check(a && typeof a.type === 'string', '할 일을 골라 주세요.')
  check(s.phase !== 'end', '이미 끝난 게임이에요.')
  check(now < s.deadline, '제한 시간이 지났어요.')
  const t = s.teams[ti]
  const job = role(s, ti, si)
  switch (s.phase) {
    case 'assembly':
      check(!t.ready, '이미 조립을 마쳤어요.')
      if (a.type === 'play') {
        play(s, ti, si, a)
      } else if (a.type === 'discard') {
        checkSlot(t, a)
        check(isIndex(a.slot, 5) && t.slots[a.slot]?.locked, '완성된 묶음만 통째로 버릴 수 있어요.')
        removeSlot(t, a.slot)
        emit(s, 'discard', ti, {slot: a.slot})
      } else if (a.type === 'ready') {
        check(job === 'captain', '대장만 모둠의 조립을 마칠 수 있어요.')
        t.ready = true
        if (s.teams.every(team => team.ready)) endAssembly(s, now)
      } else throw new Error('지금은 조립 시간이에요.')
      break
    case 'reaction':
      check(s.active === ti && job === 'captain', '지금 반응할 모둠의 대장만 선택할 수 있어요.')
      if (a.type === 'declare') declare(s, a, now)
      else if (a.type === 'pass') pass(s, now)
      else throw new Error('반응을 선언하거나 차례를 넘겨 주세요.')
      break
    case 'review':
      check(job === 'watch', '감시 담당만 검산할 수 있어요.')
      check(a.type === 'accept' || a.type === 'challenge', '지금은 검산 시간이에요.')
      review(s, ti, a, now)
      break
    case 'defense':
      check(ti === s.pending.target && job === 'defense', '공격받는 모둠의 방어 담당만 선택할 수 있어요.')
      check(a.type === 'defend', '지금은 방어 시간이에요.')
      defend(s, a.slots, now)
      break
    case 'refill':
      check(a.type === 'refill', '지금은 보충 시간이에요.')
      check(!t.refilled[si], '이미 보충을 신청했어요.')
      if (a.hand != null) {
        check(isIndex(a.hand, t.hands[si].length), '바꿀 카드 한 장을 골라 주세요.')
        t.discard.push(...t.hands[si].splice(a.hand, 1))
      }
      t.refilled[si] = true
      if (s.teams.every(team => team.refilled.every(Boolean))) endRefill(s, now)
      break
    default:
      throw new Error('현재 단계를 확인해 주세요.')
  }
  return s
}

// Advance from the actual deadline, never the polling client's timestamp.
// A disconnected room thus remains on a single authoritative timeline.
export function tick(s, now = Date.now()) {
  let changed = false
  while (s.deadline != null && now >= s.deadline) {
    changed = true
    const at = s.deadline
    switch (s.phase) {
      case 'assembly': endAssembly(s, at); break
      case 'reaction': pass(s, at); break
      case 'review': finishReview(s, at); break
      case 'defense': defend(s, [], at); break
      case 'refill': endRefill(s, at); break
      default: return changed
    }
  }
  return changed
}
