import {role, shieldCandidates, shieldSlots} from '../game/core.mjs'

// Until a team has had its turn, even an unused bundle can be challenged.
// Only the player making the defense decision needs a validated list.
export function guardInfo(room, i) {
  const {game:g} = room
  const t = g.teams[i]
  const defending = g.phase === 'defense' && g.pending.target === i &&
    room.team === i && (room.solo || role(g,i,room.seat) === 'defense')
  if (defending) return {slots:shieldSlots(t,g.pending.reaction), confirmed:true, defending:true}
  if (g.phase === 'refill' || g.phase === 'end') return {slots:shieldSlots(t), confirmed:true}
  return {slots:shieldCandidates(t), confirmed:false}
}

// The engine prefers a correct copy when there are duplicate labels. Avoid
// identifying that copy while classmates are still checking the declaration.
export function reviewMarks(g) {
  const {slots} = g.teams[g.active]
  const used = g.pending.slots
  return used.filter(i => !slots.some((s,j) => s?.mol === slots[i].mol && !used.includes(j)))
}
