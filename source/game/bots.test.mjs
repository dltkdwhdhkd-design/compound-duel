import test from 'node:test';
import assert from 'node:assert/strict';
import {botStep} from './bots.mjs';
import {createGame, coefficients, validBundle} from './core.mjs';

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
