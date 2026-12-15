import {useState} from "react"
import {X, Shield, Layers} from 'lucide-react'
import {MOLECULES as M, REACTIONS as R,coefficients} from '../game/core.mjs'
import {Star} from './Art'
export const team=i=>(i+1)+'모둠'
export const roles={captain:'대장',defense:'방어',watch:'감시',record:'기록',helper:'조립'}
export const packs={lab:['실험실','분해로 만든 산소로 연속 반응'],nitrogen:['질소','악취로 다음 조립 때 대화 금지'],metal:['금속','방패를 뚫는 마그네슘 섬광']}
export const allowed=(items,settings)=>Object.keys(items).filter(k=>!settings||!items[k].pack||settings.packs.includes(items[k].pack))
export const formula=m=>M[m].formula
export const uniq=arr=>[...new Set(arr)]
export function eq(id,cc=coefficients(id)){
 let i=0;
 return [R[id].inputs,R[id].outputs].map(side=>uniq(side).map(m=>{const n=cc[i++];return (n>1?n:'')+formula(m)}).join(' + ')).join(' → ')
}
export function Atoms({atoms}){return <span className="atoms">{atoms.map((a,i)=><span key={i} className={"dot a"+a}>{a}</span>)}</span>}
export function Book({settings,first=[],compact=false}){
 const [demo,open]=useState('')
 return <div className="book">
 {!compact&&<><h3>조립 도감</h3><div className="mGrid">{allowed(M,settings).filter(k=>!['NH3','MgO'].includes(k)).map(k=><div key={k}>
 <div><b className="chem">{formula(k)}</b> {M[k].name}{['H2O','CO2'].includes(k)&&<Shield size={17}/>}</div>
 <Atoms atoms={M[k].atoms}/></div>)}</div>
 <h3>반응 도감</h3><p className="sub">반응식을 눌러 카드가 어떻게 다시 묶이는지 확인하세요.</p></>}
 {allowed(R,settings).map(k=><div key={k} className={"recipe "+(first.includes(k)?'earned':'')}><button className="tryReaction" onClick={()=>open(k===demo?"":k)} title={demo===k?"접기":"원자 카드로 보기"} aria-expanded={demo===k}><div className="between"><b className="recipeName">{R[k].name}<Layers aria-hidden="true" size={15}/></b><span className="flex gold"><Star size={17}/>{R[k].power}{first.includes(k)?<span className="mint">달성</span>:null}</span></div><div className="chem">{eq(k)}</div></button>{demo===k&&<Repack id={k}/>}</div>)}
 {!compact&&<><p>각 반응에 처음 성공하면 보너스 별을 1개 얻어요. 같은 반응을 다시 하면 기본 화력만큼만 얻어요.</p>
 {(!settings||settings.packs.length>0)&&<><h3>확장 팩</h3>
 {(!settings||settings.packs.includes('lab'))&&<p><b>실험실</b>　과산화 수소 분해로는 공격할 수 없어요. 대신 막 생긴 산소를 써서 같은 차례에 한 번 더 반응할 수 있어요.</p>}
 {(!settings||settings.packs.includes('nitrogen'))&&<p><b>질소</b>　암모니아는 별 피해 대신 악취를 남겨요. 물 한 묶음으로 막지 못하면 다음 조립 시간에 손짓으로만 소통해요.</p>}
 {(!settings||settings.packs.includes('metal'))&&<p><b>금속</b>　마그네슘 연소는 한 판에 두 번까지 가능해요. 섬광은 방패를 무시해요.</p>}
 <p>악취와 섬광도 공격 횟수에 포함돼요. 암모니아와 산화 마그네슘은 방패로 남지 않아요.</p></>}</>}
 </div>
}
function Tutorial(){
 const [step,set]=useState(0)
 return <><p>네 모둠이 원자 카드를 모아 분자를 만들어요. 마지막 라운드에 <b>별이 가장 많은 모둠</b>이 이겨요!</p>
 <div className="demo">
 <div className="between"><strong>수소 연소를 해 볼까요?</strong><span>{step+1} / 3</span></div>
 <div className="examples">{[["H2","H2","O2"],["H2","H2","O2"],["H2O","H2O"]][step].map((k,i)=><div className="example" key={step+':'+i}><Atoms atoms={M[k].atoms}/><b className="chem">{formula(k)}</b></div>)}</div>
 <div className="exampleText">{['수소 카드 2장을 겹치면 H₂ 한 묶음이에요. 작은 숫자 ₂는 한 묶음에 든 수소 원자 수예요.','H₂가 두 묶음이므로 2H₂라고 써요. 앞의 큰 숫자 2는 묶음의 수예요. 산소도 한 묶음 준비해요.','2H₂ + O₂ → 2H₂O. 물 두 묶음이 생겨요. 반응 전후 모두 수소 4장, 산소 2장이에요.'][step]}</div>
 <button className="btn small azure" onClick={()=>set((step+1)%3)}>{['계수 알아보기','다시 묶기','처음부터 보기'][step]}</button>
 </div>
 <h3>모둠 이동</h3><p>경기 시작 전 대기실에서 ‘모둠 이동’을 누르고 자리가 있는 모둠을 고르세요. 선생님은 이름 옆 ‘이동’을 눌러 배치를 바꿀 수 있어요.</p>
 <h3>조립</h3><p>카드를 빈칸에 끌어다 놓고 만들 묶음을 고르세요. 묶음을 먼저 고르고 손패의 카드를 누르는 방법도 있어요.</p><p>손패는 나만 봐요. 팀원과 말로 상의해 실험대의 빈칸에 만들 묶음을 정하고 원자 카드를 내세요. 각자 최대 2장, 모둠 합계 최대 8장이에요. 3명인 모둠은 한 명당 3장까지 낼 수 있어요.</p>
 <p>완성한 묶음은 통째로만 버릴 수 있어요. 시간이 끝나면 미완성 묶음은 사라져요. 메테인 연소에는 원자 9장이 필요하니 한 라운드 전에 재료를 준비하세요.</p>
 <h3>반응과 검산</h3><p>별이 적은 모둠부터 반응해요. 동점이면 홀수 라운드엔 모둠 번호 순서, 짝수에는 역순이에요. 대장이 실험대 재료로 반응 하나를 고르고 계수를 가장 작은 정수비로 맞춰 소리 내어 읽으세요. 필요한 재료 종류가 없어 선언할 수 없으면 차례가 자동으로 넘어가요. 첫 라운드는 공격 없이 별만 얻어요.</p>
 <p>감시 담당은 계수가 틀리면 ‘반응식 이의 제기’를 누르세요. 묶음의 원자 카드가 틀리면 그 칸을 먼저 누르고 이의를 제기하세요. 맞는 이의 제기는 별 +1과 반응 무효, 틀린 지적은 별 −1이에요. 틀린 반응은 이의가 없어도 무효예요.</p>
 <h3>공격과 방어</h3><p>성공하면 화력만큼 별을 얻고, 종류별 첫 성공은 별을 1개 더 얻어요. 2라운드부터 대장이 반응을 고른 다음 공격할 모둠을 누르고 공격을 선언하세요. 별만 얻으려면 ‘공격 안 함’을 고르세요. 한 모둠은 라운드마다 두 번까지만 공격받아요.</p>
 <p>점수판의 ‘후보’는 물이나 이산화 탄소로 채운 묶음 수예요. 원자 구성이 맞아야 방패로 쓸 수 있어요. 방금 반응으로 만든 뜨거운 묶음은 다음 라운드부터 쓸 수 있어요.</p>
 <p>방어 담당은 ‘사용 가능’ 표시가 있는 묶음을 골라요. 한 묶음으로 화력 1을 막고, 남은 화력만큼 별을 잃어요. 별은 0개 아래로 줄지 않아요. 쓸 수 있는 방패가 없으면 바로 공격 결과가 나와요.</p>
 <h3>보충과 승리</h3><p>각자 손패를 한 장까지 버린 뒤 보충해요. 모둠이 3명이면 6장, 4명이면 5장, 5명이면 4장으로 채워요. 덱이 비면 버린 카드를 섞어요. 기록 담당은 별과 최초 성공을 확인하고, 역할은 매 라운드 한 자리씩 돌아가요.</p><p>마지막에 별이 같으면 성공한 반응 종류가 많은 쪽이 이겨요. 그것도 같으면 공동 우승이에요.</p>
 <h3>혼자 연습</h3><p>1모둠의 팀원 네 명을 직접 맡고 AI 세 모둠과 겨뤄요. 손패와 역할은 한 화면에서 모두 다룰 수 있어요. 연습 중 도감이나 도움말을 열면 시계가 멈춰요.</p></>
}
export function Modal({title,children,close,wide=false}){
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section role="dialog" aria-modal="true" aria-label={title} className={'panel dialog '+(wide?'wide':'')}>
 <div className="between dialogHead"><h2>{title}</h2><button className="icon" aria-label="닫기" onClick={close}><X/></button></div><div className="dialogBody">{children}</div></section></div>
}
export function ReviewTips(){
 return <div className="reviewTips">
 <b className="flex"><Layers size={19}/>검산 순서</b>
 <p>각 칸의 원자 카드가 위에 적힌 화학식과 맞는지 살펴보세요.</p>
 <p>계수와 아래 첨자를 곱해 원자 수를 세고, 반응 전후를 비교하세요. 계수는 가장 작은 정수비인가요?</p>
 <p className="sub">검산이 끝나면 도감을 다시 볼 수 있어요.</p>
 </div>
}
export function Guide({type,game,me,close,reviewing=false}){
 if(type!=='log'&&(game?.phase==='review'||reviewing))return <Modal title="검산 중" close={close}><ReviewTips/></Modal>
 return <Modal title={{help:"게임 방법",book:"원자와 반응 도감",log:"경기 기록"}[type]} close={close} wide>
 {type==='help'?<Tutorial/>:type==='book'?<Book settings={game?.settings} first={game?.teams[me]?.first}/>:<div className="events">{game.log.slice().reverse().map((l,i)=><p key={i}>{l}</p>)}</div>}
 </Modal>
}


export function Repack({id}){
 const [after,flip]=useState(false)
 const {inputs,outputs}=R[id]
 const row=side=>{
  const positions={},groups=[]
  const n=side.reduce((s,k)=>s+M[k].atoms.length,0),unit=Math.min(9,96/(n+side.length*.8))
  let cursor=(100-(n+(side.length-1)*.8)*unit)/2
  side.forEach((k,i)=>{
   const width=M[k].atoms.length*unit
   groups.push({k,left:cursor,width})
   M[k].atoms.forEach(a=>{
    if(!positions[a])positions[a]=[]
    positions[a].push(cursor)
    cursor+=unit
   })
   cursor+=unit*.8
  })
  return {positions,groups,unit}
 }
 const l=row(inputs),r=row(outputs),dest=after?r:l
 return <div className="repack">
 <div className="between"><b className="gold">{after?'생성물':'반응물'} {dest.groups.length}묶음</b>
 <button className="btn small azure" onClick={()=>flip(!after)}>{after?'처음으로':'다시 묶기'}</button></div>
 <div className="movement">
 {dest.groups.map(({left,width,k},i)=><div className="group" key={Number(after)+':'+i} style={{left:(left-.8)+'%',width:(width+1.6)+'%'}}><b className="chem">{formula(k)}</b></div>)}
 {Object.keys(l.positions).map(a=>l.positions[a].map((_,i)=><span className="moving" style={{left:dest.positions[a][i]+'%',width:dest.unit+'%'}} key={a+i}><span className={'dot a'+a}>{a}</span></span>))}
 </div>
 <div className="atomCounts">{Object.entries(l.positions).map(([a,ar])=><span key={a}>{a} {ar.length}장</span>)}</div><p className="sub">다시 묶어도 원자의 종류와 수는 그대로예요.</p></div>
}

