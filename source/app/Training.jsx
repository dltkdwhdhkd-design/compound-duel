import {useState,useEffect} from 'react'
import {ArrowLeft,ChevronRight,Flame,Shield,ScanSearch,FlaskConical,RotateCcw,Trophy,Target,Check} from 'lucide-react'
import {ReactPanel,Defend,Review,RetryEquation,Summary,Inspect} from './Arena'
import {DuelFX} from './DuelFX'
import {scenario,settle,passed} from './lesson.mjs'
import {Star} from './Art'
import {team} from './Guide'

const tabs = ['공격','방어','검산','오답 복습']
const icons = [Flame,Shield,ScanSearch,FlaskConical]
const panels = [ReactPanel,Defend,Review,RetryEquation]
const variants = [[],['화력 2','화력 3'],['문제 1','문제 2','문제 3'],['수소 연소','메테인 연소','숯 연소']]
const exercises = [
  {reaction:'hydrogen',coeff:[1,1,1]},
  {reaction:'methane',coeff:[1,1,1,1]},
  {reaction:'carbon',coeff:[2,2,2]}
]
const objectives = [
  ['방패 후보가 없는 모둠을 찾아 별 2개를 잃게 하세요.'],
  ['방패 두 개로 공격을 완전히 막으세요.','화력 3을 상대로 별을 한 개만 잃게 하세요.'],
  ['반응식과 묶음을 검산하세요. 카드가 틀렸다면 그 칸을 먼저 누르세요.'],
  ['원자 수를 맞추고 계수를 가장 작은 정수비로 나타내세요.']
]
const tips = [
  ['수소 연소(2H₂ + O₂ → 2H₂O)의 화력은 2예요. 2모둠은 방패로 1을 막지만 3모둠은 방패가 없어요.'],
  ['물과 이산화 탄소 한 묶음씩으로 화력 2를 모두 막을 수 있어요.','1번과 2번으로 화력 2를 막아요. 3번 물은 아직 뜨겁고, 4번 이산화 탄소에는 산소 대신 수소 카드가 들어 있어요.'],
  ['수소 원자가 왼쪽에는 4개, 오른쪽에는 2개예요. 물의 계수를 2로 고쳐야 하므로 반응식에 이의를 제기해요.',
   '반응식은 맞아요. 3번 칸에 산소 카드 대신 수소 카드가 한 장 섞였으니 그 칸에 이의를 제기해요.',
   '양쪽 모두 수소 원자 4개, 산소 원자 2개예요. 묶음도 맞으니 ‘이상 없음’을 눌러요.']
]
const people = [['나','친구 1','친구 2','친구 3'],[],[],[]]

function Result({before,after,step,variant,retry,next,nextLabel}) {
  const success = passed(before,after,step,variant)
  return <div className="lessonResult">
    <h2 role="status" className={success?'mint':'gold'}>{success?<><Trophy/>목표 달성!</>:<><Target/>결과를 살펴보세요</>}</h2>
    <div className="lessonScores">{before.teams.map((t,i)=>{
      const n = after.teams[i].stars
      if(i && t.stars===n && !after.events?.some(e=>e.type==='impact'&&e.target===i))return null
      return <span key={i} className={'t'+i}><b>{team(i)}</b><Star size={19}/>{t.stars} → {n}</span>
    })}</div>
    {after.log.filter(l=>!/건너뛰었어요|보충 ·/.test(l)).map((line,i)=><p key={i}>{line}</p>)}
    <div className="lessonTip">{tips[step][variant]}</div>
    <div className="actions">
      <button className={'btn '+(!success?'mintBtn':'')} onClick={retry}><RotateCcw size={17}/>한 번 더</button>
      <button className={'btn '+(success?'goldBtn':'')} onClick={next}>{nextLabel}<ChevronRight size={17}/></button>
    </div>
  </div>
}

function practice(step,variant,revision) {
  return {step,variant,revision,before:step===3?null:scenario(step,variant),after:null}
}

export default function Training({api,exit,onReview}) {
  const [session,set] = useState(()=>practice(0,0,0))
  const [completed,mark] = useState({})
  const [inspect,look] = useState(null)
  const {step,variant,revision,before,after} = session
  useEffect(()=>{onReview(step===2&&!after)},[step,after,onReview])
  const game = after || before
  const room = game && {solo:true,training:true,team:0,seat:0,game,people,settings:game.settings,offset:0,
    stamp:'lesson.'+revision+'.'+game.phase+'.'+game.eventId}
  const View = panels[step]
  const start = (i,v=0) => {
    look(null)
    set(practice(i,v,revision+1))
    window.scrollTo(0,0)
  }
  const retry = () => start(step,variant)
  const more = variant+1 < variants[step].length
  const next = () => more ? start(step,variant+1) : start(step+1)
  const nextLabel = more ? '다음 문제' : tabs[step+1]
  const panelApi = {room,busy:false,message:api.message,fx:api.fx,send:action=>{
    if(after)return false
    try{
      const result = settle(before,action)
      if(passed(before,result,step,variant))mark(prev=>({...prev,[step+'-'+variant]:true}))
      window.scrollTo(0,0)
      set({...session,after:result})
      return true
    }catch(error){ api.message(error.message);return false }
  }}
  return <section className="lesson" aria-label="작전 연습실">
    <div className="between lessonBar">
      <h1>작전 연습실 <small>시간 제한 없음</small></h1>
      <button className="btn small" onClick={exit}><ArrowLeft size={16}/>첫 화면</button>
    </div>
    <nav className="lessonTabs" aria-label="연습 선택">{tabs.map((tab,i)=>{
      const Icon = icons[i]
      return <button key={tab} className="choice" aria-pressed={step===i} onClick={()=>{if(step!==i)start(i)}}>
        <Icon size={18}/>{tab}
      </button>
    })}</nav>
    {room&&<Summary r={room} inspect={look}/>}
    <article className="panel work">
      <div className="lessonTask">
        <div className="between">
          <b><Target size={18}/>{step===3?'계수 고치기':'1모둠 · '+['대장','방어 담당','감시 담당'][step]}</b>
          {!after&&<button className="minor" onClick={retry}><RotateCcw size={15}/> 다시 하기</button>}
        </div>
        <p>{objectives[step][variant]||objectives[step][0]}</p>
        {!!variants[step].length&&<div className="lessonOptions">{variants[step].map((name,i)=>
          <button className={'choice'+(variant===i?' chosen':'')} key={name} aria-pressed={variant===i} onClick={()=>{if(i!==variant)start(step,i)}}>
            {completed[step+'-'+i]&&<Check size={14} aria-label="달성"/>}{name}
          </button>)}</div>}
      </div>
      <section key={revision} className="stage">
        {after?<Result {...{before,after,step,variant,retry,next,nextLabel}}/>:<View api={panelApi} item={exercises[variant]}/>}
      </section>
    </article>
    {room&&<DuelFX key={revision} r={room} fx={api.fx}/>}
    {room&&inspect!==null&&<Inspect r={room} i={inspect} close={()=>look(null)}/>}
  </section>
}
