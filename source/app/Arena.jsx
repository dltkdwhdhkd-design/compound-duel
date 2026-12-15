import {useState,useEffect,useRef} from 'react'
import {Clock3, Flame, Plus, Shield, ScrollText, Trophy, SkipForward, BookOpen, VolumeX} from 'lucide-react'
import {MOLECULES as M,REACTIONS as R,role,coefficients,shieldCandidates,shieldLimit,defenseResult,atomTotals} from '../game/core.mjs'
import {guardInfo,reviewMarks} from './guards.mjs'
import {Star} from './Art'
import {DuelFX} from './DuelFX'
import {CardRow,PickRecipe,flyCard,Vial} from './CardTable'
import {Layers3,Check,Target,ShieldCheck} from 'lucide-react'
import {team,roles,formula,eq,Atoms,Modal,Book,ReviewTips,allowed,uniq} from './Guide'
const ids=[0,1,2,3]
const phaseLabel={assembly:'조립',reaction:'반응',review:'검산',defense:'방어',refill:'보충',end:'종료'}
const sum=a=>a.reduce((x,y)=>x+y,0)
const slotName=(s,i)=>(i+1)+'번 칸 '+(s?formula(s.mol)+' '+s.atoms.join(' '):'비어 있음')
function timeLabel(r){
 if(r.pausedRemaining!=null)return Math.ceil(r.pausedRemaining/1000)
 return Math.ceil(Math.max(0,r.game.deadline-(r.froze||Date.now())-(r.offset||0))/1000)
}
function Clock({r,fx}){
 const [n,update]=useState(()=>timeLabel(r))
 useEffect(()=>{update(timeLabel(r));const id=setInterval(()=>update(timeLabel(r)),175);return ()=>clearInterval(id)},[r])
 const max=({assembly:r.game.settings.seconds,reaction:35,review:10,defense:12,refill:30})[r.game.phase]||60
 const warned=useRef(false)
 useEffect(()=>{
  if(n<=5&&n>0&&!warned.current&&!r.paused&&!r.froze&&!document.hidden){
   warned.current=true;fx.play('urgent')
  }
 },[n,r.paused])
 return <div className={'clock '+(n<=10?'urgent':'')}><Clock3 size={20}/><strong>{n}</strong>초
  <div className="clockBar" aria-hidden="true"><i style={{transform:'scaleX('+Math.min(1,n/max)+')'}}/></div></div>
}
function Bench({t,pick,mark=[],draft,small=false,guard,drop=false,busy=false}){
 const shields=guard?.slots??shieldCandidates(t)
 return <div className={'slots '+(small?'compact':'')}>{t.slots.map((x,i)=>{
  const plan=draft?.index===i?draft.mol:null
  const mol=x?.mol||plan,selected=mark.includes(i)
  const Tag=pick?'button':'div'
  const usable=shields.includes(i),defending=guard?.defending
  const shieldLabel=guard?.confirmed?(defending?(selected?'선택됨':'사용 가능'):'방패'):'방패 후보'
  const status=x?.hot?(mol==='O2'?'연속':'뜨거움'):usable?shieldLabel:defending?'사용 불가':'카드 채움'
  return <Tag key={i} data-drop={drop?i:undefined} data-closed={drop?!!x?.locked:undefined}
   className={'slot '+(selected?'marked ':'')+(x?.hot?'hot ':'')+(x?'built ':'')+(defending?(usable?'usable':'faded'):'')}
   onClick={pick?()=>pick(i):undefined} disabled={pick&&defending?busy||!usable:undefined}
   aria-pressed={pick&&defending&&usable?selected:undefined}
   aria-label={pick?slotName(x,i)+(x?.locked?' · '+status:''):undefined}>
  <span className="slotNum">{i+1}</span>
  {mol?<><strong className="chem">{formula(mol)}</strong><Atoms key={x?.atoms.length??0} atoms={x?x.atoms:[]}/>
   {x?.hot?<span className="tagHot"><Flame size={15}/>{status}</span>:
    usable?<span className={'tagShield'+(guard?.confirmed?' confirmed':'')}>{defending&&selected?<Check size={14}/>:<Shield size={14}/>}{status}</span>:
    x?.locked?<span className="doneTag">{status}</span>:<span className="sub">{x?.atoms.length||0}/{M[mol].atoms.length}장</span>}</>:<Plus className="emptyPlus" size={23}/>}</Tag>
 })}</div>
}
export function Summary({r,inspect}){
 const g=r.game
 return <div className="summary">{g.teams.map((t,i)=>{
  const mine=r.team===i,live=g.active===i,bot=!r.people[i].length,ready=g.phase==='assembly'?t.ready:g.phase==='refill'?t.refilled.every(Boolean):false
  const guard=guardInfo(r,i),count=guard.slots.length
  const label=guard.defending?'사용 가능':guard.confirmed?'방패':'방패 후보'
  return <button data-score={i} key={i} onClick={()=>inspect(i)} className={'score panel t'+i+(live?' live':'')+(mine?' mine':'')+(g.phase==='defense'&&g.pending?.target===i?' underAttack':'')} aria-label={team(i)+' 실험대 보기 · 별 '+t.stars+'개 · '+label+' '+count+'개'}>
  <Vial i={i}/><span className="scoreName">{team(i)} <em>{mine?'나':bot?'AI':''}</em></span>
  <b className="points" key={t.stars}><Star size={24}/>{t.stars}</b>
  <span className="scoreInfo">{t.silent?'대화 금지':ready?'준비 완료':live?'반응 중':g.phase==='assembly'?sum(t.played)+'/8장':'피격 '+t.hits+'/2'}</span>
  <span className={'guard'+(guard.confirmed?' confirmed':'')} title={label+' '+count+'개'}><Shield size={15}/>{guard.defending?'가능 ':guard.confirmed?'':'후보 '}{count}</span>
  </button>
 })}</div>
}
function Members({r,i}){
 const t=r.game.teams[i]
 return <div className="roster">{t.hands.map((_,j)=><span key={j}><b>{r.people[i][j]||'AI '+(j+1)}</b> {jobName(r.game,i,j)} · {t.played[j]}장</span>)}</div>
}
function jobName(g,i,j){
 const job=role(g,i,j)
 return g.teams[i].hands.length===3&&job==='watch'?'감시·기록':job==='helper'?'보조':roles[job]
}
export function Inspect({r,i,close}){
 const t=r.game.teams[i]
 return <Modal title={team(i)+' 실험대'} wide close={close}>
 <div className="between inspectTitle"><span className="flex gold"><Star/>{t.stars}개</span><span>피격 {t.hits}/2회</span></div>
 <Bench t={t} guard={guardInfo(r,i)}/><Members r={r} i={i}/>
 <h3>처음 성공한 반응</h3><p>{t.first.map(id=>R[id].name).join(' · ')||'아직 없어요.'}</p>
 <p>남은 덱 {t.deck.length}장 · 버린 카드 {t.discard.length}장</p>
 </Modal>
}
function Hands({r,play,exchange,selected,busy,fx}){
 const me=r.team,t=r.game.teams[me],solo=r.solo,limit=t.hands.length===3?3:2
 return <div className={'hands '+(solo?'multi':'')}>{t.hands.map((hand,j)=>{
  if(!solo&&r.seat!==j)return null
  const done=exchange?t.refilled[j]:t.played[j]>=limit||sum(t.played)>=8||t.ready
  return <div className={'hand '+(done?'used':'')} key={j}>
   <div className="between"><b>{r.people[me][j]} <small>{jobName(r.game,me,j)}</small></b><span className="sub">{exchange?(selected[j]!=null?'교환 1장':'교환 없음'):t.played[j]+' / '+limit+'장'}</span></div>
   <CardRow hand={hand} seat={j} t={t} done={done} busy={busy} play={play} fx={fx} exchange={exchange} selected={selected} name={r.people[me][j]||''}/>
  </div>
 })}</div>
}
function Assemble({api}){
 const {room:r,send,busy,message}=api,me=r.team,g=r.game,t=g.teams[me],captain=r.solo||role(g,me,r.seat)==='captain'
 const [draft,set]=useState(null),[remove,ask]=useState(null),[finish,confirm]=useState(false)
 const [held,hold]=useState(null)
 const recipes=allowed(M,g.settings).filter(k=>!['NH3','MgO'].includes(k))
 const open=t.slots.findIndex(s=>!s)
 const partial=t.slots.findIndex(s=>s&&!s.locked)
 const focus=draft&&!t.slots[draft.index]?.locked?draft.index:partial>=0?partial:open
 const current=t.slots[focus]
 const mol=current?.mol||(focus===draft?.index?draft?.mol:null)
 const total=sum(t.played)
 const disabled=busy||total>=8
 const changed=remove&&(!t.slots[remove.slot]?.locked||remove.epoch!==(t.slotEpochs?.[remove.slot]??0))
 useEffect(()=>{if(changed){ask(null);message('선택한 묶음이 바뀌어 버리기를 취소했어요.')}},[changed])
 function select(i){
  const s=t.slots[i]
  if(s?.locked){ask({slot:i,epoch:t.slotEpochs?.[i]??0});return}
  set({index:i,mol:s?.mol||(!current?mol:null)})
 }
 function choose(k){
  const i=current||focus<0?open:focus
  if(i<0){message('칸이 가득 찼어요. 완성한 묶음을 눌러 비울 수 있어요.');return}
  set({index:i,mol:k})
 }
 async function submit(card,k,carried){
  const {seat,hand,slot,atom,played,epoch,el}=card
  const existing=t.slots[slot]
  if(busy||existing?.locked||existing&&existing.mol!==k||played!==t.played[seat]||t.hands[seat][hand]!==atom||(t.slotEpochs?.[slot]??0)!==epoch){
   carried?.copy?.remove()
   message('실험대가 바뀌었어요. 카드를 다시 골라 주세요.')
   return
  }
  flyCard(el,slot,carried)
  if(await send({type:'play',slot,hand,mol:k,played,epoch},seat)){
   if((existing?.atoms.length||0)+1>=M[k].atoms.length)set(null)
   else set({index:slot,mol:k})
  }else api.fx.play('cancel')
 }
 function play(seat,hand,el,slot=focus,carried){
  if(slot<0){carried?.copy?.remove();message('먼저 완성한 묶음을 눌러 칸을 비우세요.');return}
  const card={seat,hand,slot,el,atom:t.hands[seat][hand],played:t.played[seat],epoch:t.slotEpochs?.[slot]??0}
  const k=t.slots[slot]?.mol||(slot===focus||!current?mol:null)
  if(!k){
   carried?.copy?.remove()
   hold(card)
   return
  }
  submit(card,k,carried)
 }
 const ready=()=>send({type:'ready'})
 if(t.ready)return <><h2>조립 완료</h2><p>다른 모둠이 조립을 마치면 반응을 시작해요.</p><Bench t={t}/></>
 return <>
 <div className="between benchTitle"><h2>{team(me)} 실험대</h2><span className="count">{total} / 8장</span>
 <span className="capacity" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} className={i<total?'usedPip':''}/>)}</span>
 {captain&&<button disabled={busy} onClick={()=>total===8&&partial<0?ready():confirm(true)} className="btn small goldBtn">조립 완료</button>}</div>
 {t.silent&&<div className="alert"><VolumeX size={18}/> 대화 금지! 손짓으로만 의논하세요.</div>}
 <Bench t={t} drop pick={select} mark={focus!==-1?[focus]:[]} draft={mol?{index:focus,mol}:null}/>
 <div className="instruction" aria-live="polite">{total===8?'카드 8장을 모두 냈어요. 대장이 조립을 마칠 수 있어요.':mol?<><span>{focus+1}번 칸 · {M[mol].name}</span><Atoms atoms={M[mol].atoms}/><span>원자 카드를 내세요.</span></>:focus<0?'완성한 묶음을 눌러 자리를 비울 수 있어요.':<><span className="gold">카드를 칸에 끌어다 놓으세요.</span><span>묶음을 먼저 고른 뒤 카드를 눌러도 돼요.</span></>}</div>
 <div className="materials">{recipes.map(k=><button key={k} onClick={()=>choose(k)} className={'material '+(k===mol?'chosen':'')} disabled={disabled}><b className="chem">{formula(k)}</b><span>{M[k].name.replace('(숯)','')}</span></button>)}</div>
 <div className="between handLabel"><b className="flex"><Layers3 size={18}/>{r.solo?'모둠 손패':'내 손패'}</b><span className="sub"><i className="deckBack"/>덱 {t.deck.length}장　·　버린 카드 {t.discard.length}장</span></div>
 <Hands fx={api.fx} r={r} play={play} busy={busy}/>
 {!r.solo&&<Members r={r} i={me}/>}
 {held&&<PickRecipe choice={held} modal={Modal} formula={formula} molecules={M} atoms={Atoms} list={recipes} busy={busy}
  close={()=>{hold(null);api.fx.play('cancel')}} choose={k=>{hold(null);submit(held,k)}}/>}
 {remove&&!changed&&<Modal title="묶음 버리기" close={()=>ask(null)}><p>{remove.slot+1}번 칸의 {formula(t.slots[remove.slot].mol)} 묶음을 통째로 버릴까요? 이번에 낸 카드 수는 줄어들지 않아요.</p><div className="actions"><button className="btn" onClick={()=>ask(null)}>취소</button><button className="btn rose" disabled={busy} onClick={()=>{send({type:'discard',...remove});ask(null)}}>버리기</button></div></Modal>}
 {finish&&<Modal title="조립을 마칠까요?" close={()=>confirm(false)}><p>{partial>=0?'덜 만든 묶음은 조립 시간이 끝나면 버리게 돼요. ':''}완료하면 이번 라운드에 우리 모둠은 더 이상 카드를 낼 수 없어요.</p><div className="actions"><button className="btn" onClick={()=>confirm(false)}>계속 조립</button><button className="btn goldBtn" disabled={busy} onClick={ready}>완료하기</button></div></Modal>}
 </>
}
function EquationEditor({id,coeff,adjust}){
 let index=0
 return <div className="equationEdit">{[R[id].inputs,R[id].outputs].map((side,j)=><div className="sideEq" key={j}>
 {j===1&&<span>→</span>}{uniq(side).map((m,k)=>{const q=index++,n=coeff[q];return <div key={m} className="term">{k>0&&<span>+</span>}<button className="coefficient" aria-label={formula(m)+' 계수 '+n} onClick={()=>adjust(coeff.map((a,i)=>q===i?a%5+1:a))}>{n}</button>{formula(m)}</div>})}</div>)}</div>
}
export function ReactPanel({api}){
 const {room:r,send,busy}=api,g=r.game,t=g.teams[g.active],can=r.team===g.active&&(r.solo||role(g,r.team,r.seat)==='captain')
 const [id,select]=useState(null),[coeff,adjust]=useState([]),[target,aim]=useState(undefined)
 const attacking=!!id&&g.round>1&&id!=='lab'
 const needsTarget=attacking&&target===undefined
 const leader=t.hands.findIndex((_,i)=>role(g,g.active,i)==='captain')
 const who=r.people[g.active][leader]||team(g.active)
 const keys=allowed(R,g.settings).filter(k=>!g.chain||R[k].inputs.includes('O2'))
 const setId=k=>{if(id===k)return;select(k);adjust(coefficients(k).map(()=>1));aim(undefined)}
 const enough=k=>R[k].inputs.every(m=>t.slots.filter(s=>s?.mol===m).length>=R[k].inputs.filter(x=>x===m).length)
 return <><h2>{team(g.active)} {g.chain?'연속 반응':'반응 차례'}</h2>
 <Bench t={t} mark={g.chain?[g.chainSlot]:[]}/>
 {!can?<p className="waitingText">{who} 대장이 {g.round>1?'반응과 공격 대상을':'반응을'} 고르고 있어요.</p>:<>
 <p>{g.chain?'방금 생긴 산소를 사용하는 반응을 고르세요.':g.round===1?'반응을 고르세요. 1라운드는 공격 없이 별만 얻어요.':'대장 차례예요. 반응을 고른 뒤 공격 대상을 선택하세요.'}</p>
 <div className="reactionList">{keys.map(k=><button key={k} className={'choice '+(id===k?'chosen':'')} onClick={()=>setId(k)} disabled={k==='metal'&&t.metalUsed>=2}>
 <b>{R[k].name}</b><span className="flex gold"><Star size={17}/>{R[k].power}{!t.first.includes(k)?' +1':''}</span>
 <small>{k==='metal'&&t.metalUsed>=2?'사용 완료':enough(k)?'재료 보유':'재료 부족'}</small></button>)}</div>
 {id&&<>
 <EquationEditor id={id} coeff={coeff} adjust={adjust}/>
 <p className="sub">숫자를 눌러 계수를 가장 작은 정수비로 맞추고 식을 읽으세요.</p>
 {attacking?<div className="aim">
 <div className="between"><b className="flex"><Target size={19}/>공격 대상 선택</b>
 <span className="gold">{id==='nitrogen'?'악취 · 물 1개로 방어':id==='metal'?'섬광 · 화력 '+R[id].power+' · 방어 불가':'화력 '+R[id].power}</span></div>
 <div className="targets" role="group" aria-label="공격 대상">
 {ids.filter(i=>i!==r.team).map(i=>{
  const other=g.teams[i],blocked=other.hits>=2,candidates=shieldCandidates(other,id).length
  const info=blocked?'이미 2회 피격':'별 '+other.stars+'개'+(id==='metal'?' · 방어 불가':' · '+(id==='nitrogen'?'물 후보':'방패 후보')+' '+candidates+'개')
  return <button key={i} aria-label={team(i)+' · '+info} className={'choice t'+i+(target===i?' chosen':'')} aria-pressed={target===i} onClick={()=>aim(i)} disabled={blocked||busy}>
   <Vial i={i}/><b>{team(i)}</b>
   {blocked?<small>이미 2회 피격</small>:<small><Star size={17}/>{other.stars}{id!=='metal'&&<><Shield size={14}/>{id==='nitrogen'?'물 후보':'후보'} {candidates}</>}</small>}
  </button>
 })}
 <button className={'choice '+(target===null?'chosen':'')} aria-pressed={target===null} onClick={()=>aim(null)} disabled={busy}><ShieldCheck size={22}/><b>공격 안 함</b><small>별만 얻기</small></button>
 </div>
 {id!=='metal'&&<p className="aimHint">{id==='nitrogen'?'악취는 별을 깎지 않아요. 물 후보 중 원자 구성이 맞는 묶음만 쓸 수 있어요.':'방패 후보는 물과 이산화 탄소예요. 원자 구성이 맞아야 화력 1을 막아요.'}</p>}
 </div>:id==='lab'&&<p className="gold sub">분해 반응은 공격할 수 없어요. 생성된 산소로 연속 반응을 노리세요.</p>}
 </>}
 <div className="actions"><button disabled={busy} className="btn" onClick={()=>send({type:'pass'})}>차례 넘기기</button>
 <button disabled={busy||!id||needsTarget} className={'btn '+(attacking&&target!=null?'rose armed':'goldBtn')} onClick={()=>send({type:'declare',reaction:id,coeff,target:attacking?target:null})}>{needsTarget?'대상을 선택하세요':!attacking?'반응 선언':target==null?'공격 없이 선언':team(target)+' 공격 선언'}</button></div></>}
 </>
}
export function Review({api}){
 const {room:r,send,busy}=api,g=r.game,p=g.pending,t=g.teams[g.active],me=r.team
 const can=me>=0&&me!==g.active&&!g.accepted.includes(me)&&(r.solo||role(g,me,r.seat)==='watch')
 const [obj,point]=useState(null)
 return <><h2>{team(g.active)} · {R[p.reaction].name}</h2>
 <div className="bigEq chem">{eq(p.reaction,p.coeff)}</div>
 <Bench t={t} pick={can?i=>{if(t.slots[i])point(i===obj?null:i)}:null} mark={obj!==null?[obj]:reviewMarks(g)}/>
 <p className="sub">{p.target==null?'공격 없음':'공격 대상 '+team(p.target)} · 검산 완료 {g.accepted.length}/3</p>
 {can?<><p>{obj!=null?obj+1+'번 칸의 카드가 맞는지 검산하세요. 선택을 해제하려면 같은 칸을 누르세요.':'원자 수와 계수를 확인하세요. 특정 묶음에 이의가 있으면 해당 칸을 누르세요.'}</p>
 <p className="gold sub">이의 인정 시 별 +1, 기각 시 별 −1</p>
 <div className="actions"><button className="btn rose" disabled={busy} onClick={()=>send({type:'challenge',slot:obj??undefined})}>{obj!=null?obj+1+'번 칸 이의 제기':'반응식 이의 제기'}</button>
 <button className="btn mintBtn" disabled={busy} onClick={()=>send({type:'accept'})}>이상 없음</button></div></>:<p className="waitingText">{g.accepted.includes(me)?'검산을 마쳤어요.':'다른 모둠의 감시 담당이 검산 중이에요.'}</p>}
 </>
}
export function Defend({api}){
 const {room:r,send,busy}=api,g=r.game,p=g.pending,t=g.teams[p.target]
 const [slots,update]=useState([])
 const guard=guardInfo(r,p.target),id=p.reaction,stink=id==='nitrogen'
 const title=<><h2>{team(p.target)} 방어 차례</h2><p className="attack">{team(g.active)}의 {R[id].name} · {stink?'악취':'화력 '+R[id].power}</p></>
 if(!guard.defending)return <>{title}<Bench t={t}/><p className="waitingText">{team(p.target)} 방어 담당이 방패를 고르고 있어요.</p></>
 const max=Math.min(shieldLimit(id),guard.slots.length)
 const selected=slots.filter(i=>guard.slots.includes(i)).slice(0,max)
 const result=defenseResult(t,id,selected),base=defenseResult(t,id,[])
 const noChange=g.round===g.settings.rounds?'마지막 라운드라 다음 조립이 없어요.':
  g.settings.silent||t.nextSilent?'물을 써도 다음 조립 때 대화 금지는 유지돼요.':null
 function pick(i){
  if(busy||!guard.slots.includes(i))return
  if(selected.includes(i))update(selected.filter(j=>j!==i))
  else if(selected.length<max)update([...selected,i])
  else api.message('최대 '+max+'개까지 쓸 수 있어요. 선택한 방패를 다시 누르면 해제돼요.')
 }
 const stars=loss=>loss?'별 −'+loss:'별 손실 없음'
 return <>{title}
 <div className="guardBar"><b><ShieldCheck size={18}/>사용 가능 {guard.slots.length}개</b>
 <span>선택 {selected.length}개 · 최대 {max}개</span></div>
 <Bench t={t} guard={guard} mark={selected} pick={pick} busy={busy}/>
 <p>{stink?'물 한 묶음으로 악취를 막아요. 별은 줄지 않아요.':'사용할 방패를 누르세요. 한 묶음으로 화력 1을 막아요.'}</p>
 <div role="status" className="shieldPreview">
 {stink?<><b className="mint">{result.silenced?'방어 안 함 · 악취 적중':'물 1개 사용 · 악취 방어'}</b>
 {noChange?<small>{noChange}</small>:<span>다음 조립 때 대화 {result.silenced?'금지':'가능'}</span>}</>:
 <><span>방어 안 하면 {stars(base.loss)}</span><b className="mint">방어 {result.blocked} · {stars(result.loss)}</b>
 <span>남는 별 {t.stars-result.loss}개</span>
 {selected.length>0&&result.loss===base.loss&&<small>지금 선택한 방패를 써도 잃는 별은 같아요.</small>}</>}
 </div>
 <div className="actions"><button className="btn" disabled={busy} onClick={()=>send({type:'defend',slots:[]})}>방어 안 함</button>
 <button className="btn mintBtn" disabled={busy||!selected.length} onClick={()=>send({type:'defend',slots:selected})}>{stink?'물':'방패'} {selected.length}개 사용</button></div></>
}
function Refill({api}){
 const {room:r,send,busy}=api,me=r.team,t=r.game.teams[me],done=!r.solo?t.refilled[r.seat]:t.refilled.every(Boolean)
 const [discards,set]=useState({})
 return <><h2>손패 보충</h2><Bench t={t} guard={guardInfo(r,me)}/>
 {done?<p>다른 모둠의 보충을 기다리고 있어요.</p>:<>
 <p>한 사람당 한 장까지 바꿀 수 있어요. 버릴 카드를 고르거나 그대로 보충하세요.</p>
 <Hands fx={api.fx} r={r} exchange play={(i,j)=>set({...discards,[i]:discards[i]===j?null:j})} selected={discards} busy={busy}/>
 <div className="actions"><button className="btn goldBtn" disabled={busy} onClick={()=>send(r.solo?{type:'refillAll',discards}:{type:'refill',hand:discards[r.seat]})}>{Object.values(discards).some(i=>i!=null)?'교환하고 보충':'그대로 보충'}</button></div></>}
 </>
}


function Host({api}){
 const {room:r,call,busy}=api,g=r.game,p=g.pending
 const [reset,ask]=useState(false)
 return <>
 <div className="between"><h2>교실 점수판</h2><span className="mint">방 {r.code}</span></div>
 <div className="broadcast">{g.active>=0?<><b>{team(g.active)} {phaseLabel[g.phase]}</b>{p&&<span className="chem">{eq(p.reaction,p.coeff)}</span>}{p?.target!=null&&<span>대상 {team(p.target)}</span>}</>:<b>{g.phase==='assembly'?'모둠별 동시 조립':'손패 보충'} · {g.teams.filter(t=>g.phase==='assembly'?t.ready:t.refilled.every(Boolean)).length}/4 완료</b>}</div>
 <div className="classroom">{g.teams.map((t,i)=><section key={i} className={'classTeam t'+i+(g.active===i?' lit':'')}>
 <div className="between"><b>{team(i)}{!r.people[i].length?' AI':''}</b><span className="sub">{t.silent?'대화 금지':g.phase==='assembly'?sum(t.played)+'/8장':g.phase==='refill'?t.refilled.filter(Boolean).length+'/'+t.hands.length+'명':'최초 성공 '+t.first.length+'종'}</span></div>
 <Bench t={t} small guard={guardInfo(r,i)} mark={p&&g.active===i&&g.phase==='review'?reviewMarks(g):[]}/>
 <div className="classNames">{r.people[i].map((n,j)=><span key={j}>{n} · {jobName(g,i,j)}</span>)}</div></section>)}</div>
 <div className="actions"><button className="btn small" onClick={()=>ask(true)}>대기실로</button><button className="btn small azure" disabled={busy} onClick={()=>call('advance')}><SkipForward size={16}/> 현재 단계 마감</button></div>
 {reset&&<Modal title="대기실로 돌아갈까요?" close={()=>ask(false)}><p>모둠과 참가자는 그대로 두고 진행 중인 경기를 초기화해요.</p><div className="actions"><button className="btn" onClick={()=>ask(false)}>취소</button><button className="btn rose" onClick={()=>call('restart')}>경기 초기화</button></div></Modal>}
 </>
}
export function RetryEquation({item}){
 const id=item.reaction
 const [cc,edit]=useState(item.coeff)
 const good=coefficients(id).every((n,i)=>cc[i]===n)
 const [left,right]=atomTotals(id,cc)
 const atoms=uniq([...Object.keys(left),...Object.keys(right)])
 const balanced=atoms.every(a=>left[a]===right[a])
 return <>
 <p>{R[id].name} · 숫자를 눌러 계수를 고쳐 보세요.</p>
 <EquationEditor id={id} coeff={cc} adjust={edit}/>
 <div className="diffAtoms">{atoms.map(a=><span key={a} className={left[a]===right[a]?'mint':'gold'}>{a} 원자 {left[a]||0}개 → {right[a]||0}개</span>)}</div>
 <p role="status" className={good?'mint':'sub'}>{good?'맞았어요! 반응 전후에 각 원자의 수가 같아요.':balanced?'원자 수가 같아요. 계수를 가장 작은 정수비로 줄여 보세요.':'노란색으로 표시된 원자의 수가 양쪽에서 같은지 살펴보세요.'}</p>
 </>
}
function Corrections({r}){
 const list=(r.game.corrections||[]).filter(x=>r.team<0||r.team===x.team)
 const [open,show]=useState(false),[index,pick]=useState(0)
 if(!list.length)return null
 const item=list[index]
 return <>
 <button className="btn mintBtn" onClick={()=>show(true)}>오답 복습 {list.length}개</button>
 {open&&<Modal title={item.round+'라운드 · '+team(item.team)+' 복습'} close={()=>show(false)} wide>
 <div className="practiceReview">
 {item.reaction?<RetryEquation key={index} item={item}/>:<>
 <p><b className="chem">{formula(item.mol)}</b> 한 묶음에 어떤 원자가 필요한지 비교해 보세요.</p>
 <div className="diffAtoms"><span>제출한 카드 <Atoms atoms={item.atoms}/></span><span className="mint">필요한 카드 <Atoms atoms={M[item.mol].atoms}/></span></div>
 </>}
 <div className="between"><button className="btn small" disabled={index===0} onClick={()=>pick(index-1)}>이전</button><span>{index+1} / {list.length}</span>
 {index+1===list.length?<button className="btn small goldBtn" onClick={()=>show(false)}>닫기</button>:<button className="btn small azure" onClick={()=>pick(index+1)}>다음</button>}</div>
 </div></Modal>}
 </>
}
function Final({api}){
 const {room:r,home,practice,call,show}=api,g=r.game
 const order=ids.slice().sort((i,j)=>g.teams[j].stars-g.teams[i].stars||g.teams[j].first.length-g.teams[i].first.length)
 return <div className="result panel"><div className="champ"><Trophy size={48}/><h2>{g.winners.map(team).join(' · ')} {g.winners.length>1?'공동 ':''}우승!</h2><p>{g.round}라운드 최종 결과</p></div>
 {order.map((i,n)=>{
  const t=g.teams[i],rank=order.findIndex(j=>g.teams[j].stars===t.stars&&g.teams[j].first.length===t.first.length)+1
  return <div key={i} className={'rank t'+i+(rank===1?' winner':'')}><b>{rank}위</b><strong>{team(i)}</strong><div><b>처음 성공한 반응 {t.first.length}종</b><p className="sub">{t.first.map(k=>R[k].name).join(' · ')||'없음'}</p></div><b className="points"><Star size={27}/>{t.stars}</b></div>
 })}
 <p className="sub">별이 같을 때는 성공한 반응의 종류가 더 많은 모둠이 이겨요.</p>
 {!r.solo&&r.team>=0&&<p className="mint">선생님이 대기실로 돌아가면 함께 이동해요.</p>}
 <div className="actions"><Corrections r={r}/><button className="btn" onClick={()=>home(!r.solo)}>첫 화면</button><button className="btn" onClick={()=>show('log')}>경기 기록</button>
 {r.solo?<button className="btn goldBtn" onClick={()=>practice(g.settings)}>다시 연습</button>:r.team<0?<button className="btn goldBtn" onClick={()=>call('restart')}>대기실로</button>:null}</div></div>
}
const phases={assembly:Assemble,reaction:ReactPanel,review:Review,defense:Defend,refill:Refill}
export default function Arena({api}){
 const {room:r,show}=api,g=r.game,host=r.team===-1,me=r.team
 const [look,inspect]=useState(null)
 const Board=host?Host:phases[g.phase]
 const eventCount=useRef(g.log.length)
 const [notice,pop]=useState(null)
 useEffect(()=>{
  const entries=g.log.slice(eventCount.current).filter(line=>/성공!|피격|화력 |별 −|이의 인정|이의 기각|반응 무효|악취|섬광|불발/.test(line))
  eventCount.current=g.log.length
  if(entries.length)pop({entries,id:g.log.length})
 },[g.log.length])
 useEffect(()=>{
  if(!notice)return
  let tm=setTimeout(()=>pop(null),2700)
  return ()=>clearTimeout(tm)
 },[notice])
 
 useEffect(()=>{inspect(null);if(!host&&window.scrollY>50)window.scrollTo(0,0)},[r.stamp])
 return <><DuelFX r={r} fx={api.fx}/>{g.phase==='end'?<Final api={api}/>:<section className="game">
 <div className="gameStatus"><strong>{g.round}<small> / {g.settings.rounds}</small> 라운드</strong><b>{phaseLabel[g.phase]}</b><Clock key={r.stamp} r={r} fx={api.fx}/></div>
 <Summary r={r} inspect={inspect}/>
 {!host&&!r.solo&&<div className={'myRole t'+me}><b>{team(me)} · {r.people[me][r.seat]}</b><span>이번 역할　{jobName(g,me,r.seat)}</span></div>}
 {g.order.length>0&&g.active>=0&&<div className="order"><span>반응 순서</span>{g.order.map(i=><b key={i} className={g.active===i?'current':''}>{team(i)}</b>)}</div>}
 <div className="boardGrid">
 <article className="panel work"><section className="stage" key={host?'host':r.stamp}><Board api={api}/></section></article>
 <aside>
 <div className="panel">
 {g.phase==='review'?<ReviewTips/>:<>
 <div className="between"><b className="flex"><BookOpen size={19}/>반응 도감</b><button className="minor" onClick={()=>show('book')}>전체 보기</button></div>
 <Book compact settings={g.settings} first={g.teams[me]?.first}/><p className="sub">종류별 첫 성공은 보너스 별 +1</p></>}
 </div>
 <div className="panel feed"><div className="between"><b className="flex"><ScrollText size={19}/>경기 기록</b><button className="minor" onClick={()=>show('log')}>전체 보기</button></div>
 <div className="news" key={g.log.length} aria-live="polite">{g.log.slice(-4).reverse().map((l,i)=><p key={i}>{l}</p>)}</div>
 </div></aside>
 </div>
 {notice&&<div role="status" key={notice.id} className="notice">{notice.entries.slice(0,3).map((x,i)=><div key={i}>{x}</div>)}</div>}
 {look!==null&&<Inspect r={r} i={look} close={()=>inspect(null)}/>}
 </section>}</>
}

