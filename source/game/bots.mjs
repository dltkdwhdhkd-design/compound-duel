// Bots know only their own team's card counts and the publicly visible benches.
// Every move, including a deliberate student mistake, goes through the same
// permission, timing, card and scoring checks as a human move.
import {act, role, MOLECULES, REACTIONS, coefficients, correctEquation, validBundle, shieldSlots} from './core.mjs';

const pick = list => list[Math.floor(Math.random()*list.length)];
const sum = xs => xs.reduce((n,v)=>n+v,0);
const count = (xs,a) => xs.filter(x=>x===a).length;
const seatFor = (s,i,job) => s.teams[i].hands.findIndex((_,j)=>role(s,i,j)===job);
const scored = (team,id) => REACTIONS[id].power + (team.first.includes(id) ? 0 : 1);
const shield = mol => mol==='CO2' || mol==='H2O';

function recipes(s,t) {
  return Object.keys(REACTIONS).filter(id=>{
    const r=REACTIONS[id];
    if(r.pack && !s.settings.packs.includes(r.pack)) return false;
    if(id==='metal' && t.metalUsed>=2) return false;
    if(s.chain && s.phase==='reaction' && !r.inputs.includes('O2')) return false;
    return true;
  });
}

// A second reaction after decomposition must actually use the released O₂.
// Score the two together, but only declare one at a time.
function options(s,t) {
  const ids=recipes(s,t);
  const result=ids.map(id=>({id,mols:REACTIONS[id].inputs,value:scored(t,id)}));
  if(ids.includes('lab')) {
    for(const next of ids) {
      const needs=[...REACTIONS[next].inputs];
      const k=needs.indexOf('O2');
      if(k<0) continue;
      needs.splice(k,1);
      result.push({id:'lab',mols:[...REACTIONS.lab.inputs,...needs],
                   value:scored(t,'lab')+scored(t,next)});
    }
  }
  return result;
}

// Match an atom request to a seat with a remaining play. Allocate scarce
// atoms first and backtrack when sharing a player's limit blocks the rest.
function allocate(t,requests) {
  if(requests.length+sum(t.played)>8) return null;
  const caps=t.played.map(n=>(t.hands.length===3 ? 3 : 2)-n);
  const cards=t.hands.map(hand=>{
    const multiset={};
    for(const a of hand) multiset[a]=(multiset[a]||0)+1;
    return multiset;
  });
  for(const a of new Set(requests.map(q=>q.atom))) {
    const stock=sum(cards.map((c,i)=>Math.min(caps[i],c[a]||0)));
    const qs=requests.filter(q=>q.atom===a);
    if(qs.length>stock) return null;
    for(const q of qs) q.spare=stock-qs.length;
  }
  requests.sort((a,b)=>a.spare-b.spare || (a.atom<b.atom?-1:a.atom>b.atom?1:0));
  const failed=new Set();
  function assign(k) {
    if(k===requests.length) return true;
    const q=requests[k], a=q.atom;
    // All previous symbols have been exhausted as requests; within the
    // current run of this symbol, remaining stock can affect feasibility.
    const key=k+'/'+caps.join('')+'/'+cards.map(c=>c[a]||0).join('');
    if(failed.has(key)) return false;
    for(let i=0;i<cards.length;i++) {
      if(caps[i]<=0 || !cards[i][a]) continue;
      q.seat=i; caps[i]--; cards[i][a]--;
      if(assign(k+1)) return true;
      caps[i]++; cards[i][a]++;
    }
    failed.add(key);
    return false;
  }
  return assign(0) ? {requests,left:cards} : null;
}

function plan(t,want,final) {
  const spare=[],need=[...want];
  const cost={CH4:0.8,O2:0.5,H2:0.4,Mg:0.5,C:0.3,H2O2:0.6,N2:0.4};
  t.slots.forEach((slot,i)=>{
    if(!slot) {spare.push({i,cost:0}); return;}
    if(!slot.locked) return;
    const n=need.indexOf(slot.mol);
    if(n>=0 && validBundle(slot)) { need.splice(n,1); return; }
    const price=shield(slot.mol) ? (final?1.1:0.52) : (final?0.01:cost[slot.mol]||0.2);
    spare.push({i,cost:validBundle(slot)?price:0.01});
  });
  if(need.length>spare.length) return null;
  const use=spare.sort((a,b)=>a.cost-b.cost).slice(0,need.length);
  const match=allocate(t,need.flatMap((mol,n)=>
    MOLECULES[mol].atoms.map(atom=>({mol,atom,slot:use[n].i}))));
  if(!match) return null;
  return {...match,discard:use.filter(x=>t.slots[x.i]).map(x=>x.i),
          cost:sum(use.map(x=>x.cost)),want};
}

function assemble(s,i,now) {
  const t=s.teams[i], final=s.round===s.settings.rounds;
  const silent=t.silent || s.settings.silent;
  const choices=[];
  for(const option of options(s,t)) {
    const p=plan(t,option.mols,final);
    if(!p) continue;
    const value=option.value - p.cost*0.65 + Math.random()*1.85;
    choices.push({...p,value});
  }
  // Occasionally invest a turn in a nine-card recipe. Reserve materials
  // only where they fit, so that keeping a shield is also a real option.
  let best=choices.sort((a,b)=>b.value-a.value)[0];
  if(!final && (!best || Math.random()<(silent?0.32:0.18))) {
    best=plan(t,['CH4','O2'],false) || plan(t,['CH4'],false) || best;
  }
  if(!best) best=plan(t,[],final);
  const primary=new Set(best.want);
  const reserve=['O2','O2','CH4','H2','H2O','CO2'];
  if(s.settings.packs.includes('lab')) reserve.push('H2O2','H2O2');
  if(s.settings.packs.includes('metal') && t.metalUsed<2) reserve.push('Mg');
  if(s.settings.packs.includes('nitrogen')) reserve.push('N2');
  if(best.want.length<5 && (final || !choices.length || Math.random()<0.78)) {
    const extras=final ? ['H2O','CO2'] : [pick(reserve),'H2','O2','CH4','H2O','CO2'];
    const allowance=Math.random()<0.68 ? 0.53 : 0.12;
    for(const mol of extras) {
      const candidate=plan(t,[...best.want,mol],final);
      if(!candidate || candidate.cost>best.cost+allowance) continue;
      best=candidate; break;
    }
  }
  // Some mistaken declarations have correct coefficients but a wrong
  // atom in a reactant. Replace only with an unused card of the same seat.
  if(Math.random()<(silent?0.12:0.055)) {
    const wrong=best.requests.filter(q=>primary.has(q.mol) && !shield(q.mol)
      && Object.entries(best.left[q.seat]).some(([a,n])=>n>0 && a!==q.atom));
    if(wrong.length) {
      const q=pick(wrong), rest=best.left[q.seat];
      q.atom=pick(Object.keys(rest).filter(a=>a!==q.atom && rest[a]>0));
    }
  }
  const leader=seatFor(s,i,'captain');
  for(const slot of best.discard) act(s,i,leader,{type:'discard',slot},now);
  for(const q of best.requests) {
    const hand=t.hands[q.seat].indexOf(q.atom);
    act(s,i,q.seat,{type:'play',slot:q.slot,mol:q.mol,hand},now);
  }
  act(s,i,leader,{type:'ready'},now);
}

function target(s,i,id) {
  if(s.round===1 || id==='lab') return null;
  const candidates=[];
  s.teams.forEach((t,j)=>{
    if(j===i || t.hits>=2) return;
    const guards=shieldSlots(t,id).length;
    const threat=t.stars+0.25*t.first.length;
    const absorbed=id==='metal'?0:Math.min(guards,REACTIONS[id].power);
    candidates.push({j,value:threat - 1.4*absorbed + Math.random()*6.5});
  });
  return candidates.sort((a,b)=>b.value-a.value)[0]?.j ?? null;
}

function react(s,i,now) {
  const t=s.teams[i], leader=seatFor(s,i,'captain');
  const onTable=t.slots.filter(x=>x?.locked).map(x=>x.mol);
  const available=options(s,t).filter(opt=>opt.mols.every(mol=>
    count(onTable,mol)>=count(opt.mols,mol)));
  if(!available.length) return act(s,i,leader,{type:'pass'},now);
  const id=available.map(o=>({...o,value:o.value+Math.random()*1.2}))
                    .sort((a,b)=>b.value-a.value)[0].id;
  const coeff=[...coefficients(id)];
  if(Math.random()<0.1) {
    const k=coeff.length-1;
    coeff[k]=coeff[k]===1?2:1;
  }
  act(s,i,leader,{type:'declare',reaction:id,coeff,target:target(s,i,id)},now);
}

function review(s,i,now) {
  const team=s.teams[s.active];
  const wrong=team.slots.findIndex(x=>x?.locked && !validBundle(x));
  const notices=Math.random()<0.12;
  let a={type:'accept'};
  if(notices && !correctEquation(s)) a={type:'challenge'};
  else if(notices && wrong>=0) a={type:'challenge',slot:wrong};
  act(s,i,seatFor(s,i,'watch'),a,now);
}

function defend(s,i,now) {
  const t=s.teams[i],id=s.pending.reaction;
  const guards=shieldSlots(t,id).sort((a,b)=>Number(t.slots[a].mol==='H2O')-Number(t.slots[b].mol==='H2O'));
  const power=REACTIONS[id].power;
  // Spending every shield can still leave the score at zero. In that case
  // keep them for the next attack, just as we keep water if silence is moot.
  const n=id==='nitrogen'
    ? Number(s.round<s.settings.rounds && !s.settings.silent && !t.nextSilent)
    : Math.min(t.stars, power) > Math.max(0, power-guards.length) ? power : 0;
  act(s,i,seatFor(s,i,'defense'),{type:'defend',slots:guards.slice(0,n)},now);
}

function refill(s,i,now) {
  const t=s.teams[i], remaining=t.hands.flat(), seats=t.hands.length;
  const ideal={H:7,O:7,C:2,N:2,Mg:t.metalUsed>=2?0:2};
  for(let j=0;j<seats;j++) {
    if(t.refilled[j]) continue;
    const a={type:'refill'};
    let high=1.25;
    t.hands[j].forEach((atom,k)=>{
      const score=(count(remaining,atom)-ideal[atom])*0.4 + count(t.hands[j],atom)*0.35;
      if(score>high || (atom==='Mg' && t.metalUsed>=2)) {
        a.hand=k; high=score;
      }
    });
    if(a.hand!==undefined) remaining.splice(remaining.indexOf(t.hands[j][a.hand]),1);
    act(s,i,j,a,now);
    if(s.phase!=='refill') break;
  }
}

export function botStep(s,i,now=Date.now()) {
  const t=s.teams[i];
  if(!t || (s.deadline!=null && now>=s.deadline)) return false;
  if(s.phase==='assembly' && !t.ready) assemble(s,i,now);
  else if(s.phase==='reaction' && s.active===i) react(s,i,now);
  else if(s.phase==='review' && s.active!==i && !s.accepted.includes(i)) review(s,i,now);
  else if(s.phase==='defense' && s.pending.target===i) defend(s,i,now);
  else if(s.phase==='refill' && !t.refilled.every(Boolean)) refill(s,i,now);
  else return false;
  return true;
}
