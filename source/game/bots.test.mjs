import test from 'node:test';
import assert from 'node:assert/strict';
import {botStep} from './bots.mjs';
import {act, createGame, coefficients, validBundle, tick, MOLECULES, REACTIONS} from './core.mjs';

test('AI teams play full matches under all expansion and hand-size combinations',()=>{
  const originalRandom=Math.random;
  let x=101;
  Math.random=()=>((x=(Math.imul(1664525,x)+1013904223) >>> 0)/4294967296);
  try {
    const seen=new Set();
    let mistakes=0, combo=0;
    for(let n=0;n<64;n++) {
      const packs=['lab','nitrogen','metal'].filter((_,j)=>n & (1<<j));
      const sizes=Array.from({length:4},(_,j)=>3+(j+n)%3);
      const rounds=n%3===2?5:6;
      let now=1_800_000_000_000;
      const s=createGame({packs,sizes,rounds,seconds:n%3?60:90,silent:n%5===0},now);
      for(let step=0;s.phase!=='end';step++) {
        assert.ok(step<400,'bots must not stall, even if no reaction is available');
        const phase=s.phase;
        const chain=s.chain;
        let moved=false;
        for(let j=0;j<4;j++) {
          const i=(step+j)%4;
          if(!botStep(s,i,++now)) continue;
          moved=true;
          const t=s.teams[i];
          if(phase==='assembly') {
            assert.ok(t.played.reduce((a,b)=>a+b,0)<=8);
            assert.ok(t.played.every(n=>n<=(sizes[i]===3?3:2)));
          }
          if(phase==='reaction' && s.phase==='review') {
            const p=s.pending;
            seen.add(p.reaction);
            if(chain) combo++;
            if(s.round===1) assert.equal(p.target,null);
            if(p.target!==null) assert.notEqual(p.target,i);
            if(coefficients(p.reaction).some((c,k)=>c!==p.coeff[k])
              || t.slots.some(b=>b && !validBundle(b))) mistakes++;
          }
          break;
        }
        assert.ok(moved,'unhandled AI step: '+phase);
      }
      assert.equal(s.round,rounds);
      assert.ok(s.winners.length>0);
      assert.ok(s.teams.every(t=>t.stars>=0 && t.hits<=2));
      assert.equal(botStep(s,0,now),false);
    }
    assert.ok(combo>0 && mistakes>0);
    assert.deepEqual(seen,new Set(['carbon','hydrogen','methane','lab','nitrogen','metal']));
  } finally {Math.random=originalRandom;}
});

const slot=mol=>({mol,locked:true,hot:false,atoms:[...MOLECULES[mol].atoms]});
function defense(id,shields,stars,settings={}) {
  const s=createGame({packs:['nitrogen'],...settings},0);
  s.round=2;
  const t=s.teams[0];
  t.stars=stars;
  shields.forEach((mol,i)=>{t.slots[i]=slot(mol);});
  REACTIONS[id].inputs.forEach((mol,i)=>{s.teams[3].slots[i]=slot(mol);});
  tick(s,s.deadline);
  act(s,3,1,{type:'declare',reaction:id,coeff:coefficients(id),target:0},60001);
  tick(s,s.deadline);
  assert.equal(s.phase,'defense');
  return s;
}

test('AI saves shields when they cannot save any stars and spends them when they can',()=>{
  for(const [stars,shields,remaining,result] of [
    [1,['CO2','H2O'],2,0],
    [2,['CO2','H2O'],0,1],
    [1,['CO2','H2O','H2O'],0,1],
    [0,['CO2','H2O','H2O'],3,0],
    [5,['CO2','H2O','H2O','H2O'],1,5]
  ]) {
    const s=defense('methane',shields,stars);
    assert.ok(botStep(s,0,s.deadline-1));
    assert.equal(s.teams[0].slots.filter(Boolean).length,remaining);
    assert.equal(s.teams[0].stars,result);
  }
});

test('AI uses water only if doing so prevents silence',()=>{
  for(const [silent,alreadySilent] of [[false,false],[true,false],[false,true]]) {
    const s=defense('nitrogen',['H2O','CO2'],2,{silent});
    s.teams[0].nextSilent=alreadySilent;
    assert.ok(botStep(s,0,s.deadline-1));
    assert.equal(!!s.teams[0].slots[0],silent||alreadySilent);
    assert.equal(s.teams[0].slots[1].mol,'CO2');
    assert.equal(s.teams[0].nextSilent,silent||alreadySilent);
  }
});

test('an attentive AI challenges only the faulty equation or the faulty bundle',t=>{
  t.mock.method(Math,'random',()=>0);
  for(const [badAtom,badCoeff] of [[true,false],[false,true],[false,false]]) {
    const s=createGame({},0);
    s.teams[0].slots[0]=slot('C');
    s.teams[0].slots[1]=slot('O2');
    if(badAtom) s.teams[0].slots[0].atoms[0]='H';
    tick(s,s.deadline);
    act(s,0,0,{type:'declare',reaction:'carbon',coeff:[1,1,badCoeff?2:1]},60001);
    assert.ok(botStep(s,1,60002));
    if(badAtom||badCoeff) {
      assert.equal(s.teams[1].stars,1);
      assert.equal(s.phase,'refill');
    } else {
      assert.equal(s.teams[1].stars,0);
      assert.deepEqual(s.accepted,[1]);
      assert.equal(s.phase,'review');
    }
  }
});
