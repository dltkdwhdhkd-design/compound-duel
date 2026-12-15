"use client"
import {useState,useEffect,useMemo} from 'react'
import {BookOpen, ScrollText, CircleHelp, Volume2, VolumeX, Maximize, Minimize, Home, Pause, Play, Copy, X, Check, Users} from 'lucide-react'
import {Hero,PixelIcon} from './Art'
import {Modal,Guide,team,packs} from './Guide'
import {initial,useDuel} from './useDuel'
import {qrcode} from '../vendor/qrcode.mjs'
import {projectKey} from './pages.mjs'
import Arena from './Arena'
import {createSound} from './sound.mjs'
import Training from './Training'
import {Swords,ArrowRight} from 'lucide-react'

function Setup({mode,api}){
 const solo=mode==='solo', [s,set]=useState(initial)
 function choose(k,v){set({...s,[k]:v})}
 return <Modal title={solo?'혼자 연습':'방 만들기'} close={()=>api.show('')}>
 <p className="intro">{solo?'1모둠 네 명의 손패를 직접 조작해 AI 세 모둠과 겨뤄요.':'선생님이 진행하고 학생은 각자 기기로 참가해요. 한 모둠은 3~5명, 빈 모둠은 AI가 맡아요.'}</p>
 {['rounds','seconds'].map((k,i)=><div className="between option" key={k}><b>{i?'조립 시간':'라운드 수'}</b><div className="flex">{(i?[60,90]:[6,5]).map(v=><button key={v} className={'choice '+(s[k]===v?'chosen':'')} aria-pressed={s[k]===v} onClick={()=>choose(k,v)}>{v}{i?'초':'회'}</button>)}</div></div>)}
 <div className="between option"><b>확장 팩</b><span className="muted">{s.packs.length?s.packs.length+'개 선택':'기본판'}</span></div>
 <div className="packlist">{Object.entries(packs).map(([k,[n,d]])=><button key={k} aria-pressed={s.packs.includes(k)} className={'pack '+(s.packs.includes(k)?'chosen':'')} onClick={()=>choose('packs',s.packs.includes(k)?s.packs.filter(x=>x!==k):[...s.packs,k])}>
 <span className="checkbox">{s.packs.includes(k)&&<Check size={17}/>}</span><div><b>{n}</b><span>{d}</span></div></button>)}</div>
 {!solo&&<label className="toggle flex"><input type="checkbox" checked={s.silent} onChange={e=>choose('silent',e.target.checked)}/> 조립 중 대화 금지</label>}
 <button className="btn goldBtn full" disabled={api.busy} onClick={()=>solo?api.practice(s):api.call('create',{settings:s})}>{solo?'연습 시작':api.busy?'준비 중…':'대기실 열기'}</button>
 </Modal>
}
function Join({api}){
 const [code,setCode]=useState(()=>new URLSearchParams(location.search).get('room')?.replace(/\D/g,'').slice(0,6)||''),[name,setName]=useState(''),[side,setSide]=useState(0)
 return <Modal title="방 참가하기" close={()=>api.show('')}>
 <form onSubmit={e=>{e.preventDefault();api.call('join',{code,name,team:side})}}>
 <label>방 코드<input type="text" inputMode="numeric" required pattern="[0-9]{6}" placeholder="숫자 6자리" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} /></label>
 <label>닉네임<input type="text" maxLength={8} required placeholder="실명 대신 별명 사용 · 8자 이내" value={name} onChange={e=>setName(e.target.value)}/></label>
 <div className="field">내 모둠</div><div className="sides">{[0,1,2,3].map(i=><button key={i} type="button" aria-pressed={side===i} className={'choice t'+i+(side===i?' chosen':'')} onClick={()=>setSide(i)}>{team(i)}</button>)}</div>
 <button className="btn mintBtn full" disabled={api.busy}>{api.busy?'접속 중…':'참가하기'}</button></form></Modal>
}
function Lobby({api}){
 const r=api.room,host=r.team<0,total=r.people.flat().length,ok=r.people.every(a=>!a.length||a.length>=3)
 const url=location.origin+location.pathname+'?room='+r.code
 const qr=useMemo(()=>{let q=qrcode(0,'M');q.addData(url);q.make();return q.createDataURL(5,20)},[url])
 const [big,zoom]=useState(false),[remove,pick]=useState(null),[moving,move]=useState(null)
 async function relocate(to){
  const data=host?{...moving,to}:{to}
  if(await api.call('move',data)){
   if(host)api.message(moving.name+' 님을 '+team(to)+'으로 옮겼어요.')
   move(null)
  }
 }
 const changed=moving&&r.people[moving.team]?.[moving.seat]!==moving.name
 const copy=()=>navigator.clipboard?.writeText(url).then(()=>api.message('참가 링크를 복사했어요.')).catch(()=>zoom(true))??zoom(true)
 return <section className="lobby panel">
 <div className="between"><h2>{host?'대기실':team(r.team)+' 대기실'}</h2><b className="flex muted"><Users size={19}/>{total} / 20명</b></div>
 <div className="joinarea"><button onClick={()=>zoom(true)} className="qr" aria-label="QR 코드 확대"><img src={qr} alt="참가 QR 코드"/></button>
 <div><div className="muted">방 코드</div><strong className="joincode">{r.code}</strong><div className="sub">{r.settings.rounds}라운드 · 조립 {r.settings.seconds}초 · {r.settings.packs.map(k=>packs[k][0]).join(' + ')||'기본판'}{r.settings.silent?' · 대화 금지':''}</div></div>
 <button className="btn small" onClick={copy}><Copy size={18}/> 참가 링크 복사</button></div>
 <div className="people">{r.people.map((a,i)=><div className={"teamBox t"+i} key={i}><div className="between"><b>{team(i)}</b><span>{a.length}명</span></div>
 {!a.length&&<p>AI 모둠</p>}
 {a.map((n,j)=><div className="person between" key={n}><span>{r.team===i&&r.seat===j?'★ ':''}{n}</span>{host&&<div className="personActions"><button className="moveLink" aria-label={n+' 모둠 이동'} onClick={()=>move({team:i,seat:j,name:n})}>이동</button><button aria-label={n+' 내보내기'} className="micro" onClick={()=>pick({team:i,seat:j,name:n})}><X size={16}/></button></div>}</div>)}
 {!!a.length&&a.length<3&&<p className="gold">{3-a.length}명 더 필요해요</p>}
 </div>)}</div>
 <p>{host?'모둠별로 3~5명이 모이면 시작하세요. 사람이 없는 모둠은 AI가 맡아요.':'모둠을 바꾸려면 게임 시작 전에 ‘모둠 이동’을 누르세요.'}</p>
 <div className="actions"><button className="btn" onClick={()=>api.show('exit')}>{host?'방 닫기':'나가기'}</button>
 {!host&&<button className="btn mintBtn" disabled={api.busy} onClick={()=>move({team:r.team,seat:r.seat,name:r.people[r.team][r.seat]})}>모둠 이동</button>}
 {host&&<button className="btn goldBtn" disabled={api.busy||!ok} onClick={()=>api.call('start')}>{total?'게임 시작':'AI 시범 경기'}</button>}</div>
 {big&&<Modal title={'방 코드 '+r.code} close={()=>zoom(false)}><div className="bigqr"><img src={qr} alt="참가 QR 코드"/><input aria-label="참가 링크" readOnly value={url} onFocus={e=>e.target.select()}/></div></Modal>}
 {moving&&<Modal title="모둠 이동" close={()=>move(null)}>
 {changed?<p>명단이 바뀌었어요. 창을 닫고 다시 선택해 주세요.</p>:<>
 <p><b>{moving.name}</b> 님이 이동할 모둠을 고르세요.</p>
 <div className="moveChoices">{r.people.map((members,i)=><button className={'choice t'+i} key={i} disabled={api.busy||i===moving.team||members.length>=5} onClick={()=>relocate(i)}>
 <b>{team(i)}</b><small>{members.length} / 5명</small><span>{i===moving.team?'현재 모둠':members.length===5?'정원 마감':'여기로 이동'}</span>
 </button>)}</div></>}
 </Modal>}
 {remove&&<Modal title="참가자 내보내기" close={()=>pick(null)}><p>{team(remove.team)}의 {remove.name} 님을 내보낼까요?</p><button className="btn full rose" onClick={()=>{api.call('remove',remove);pick(null)}}>내보내기</button></Modal>}
 </section>
}
function Splash({api}){
 return <section className="splash">
 <Hero/>
 <p className="slogan">원자를 모아 분자를 만들고, <b>별</b>을 차지하라!</p>
 <div className="modes">{[['solo','혼자 연습','azure'],['create','방 만들기','goldBtn'],['enter','방 참가','mintBtn']].map(([k,label,c])=><button key={k} disabled={api.busy} onClick={()=>api.openMode(k==='enter'?'join':k)} className={'btn mode '+c}><PixelIcon kind={k}/>{label}</button>)}</div>
 {api.busy&&<div className="toast" role="status">교실 서버에 연결하고 있어요…</div>}
 <button className="lessonLink" disabled={api.busy} onClick={api.startLesson}><Swords size={19}/> 작전 연습실 <span>공격 · 방어 · 검산</span><ArrowRight size={17}/></button>
 {api.recall&&<button className="reconnect" onClick={()=>api.call('sync',api.recall)}>방 {api.recall.code} 다시 연결</button>}
 </section>
}
function Toolbar({api,sound,setSound}){
 const r=api.room,g=r?.game,host=r?.team<0,[wide,expand]=useState(false)
 useEffect(()=>{function fs(){expand(!!document.fullscreenElement||document.body.classList.contains('maximize'))};document.addEventListener('fullscreenchange',fs);return ()=>document.removeEventListener('fullscreenchange',fs)},[])
 async function fullscreen(){
  if(document.fullscreenElement){await document.exitFullscreen();return}
  if(!wide&&document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();return}catch{}}
  document.body.classList.toggle('maximize');expand(!wide);api.message(wide?'기본 화면으로 돌아왔어요.':'확대 화면으로 전환했어요.')
 }
 return <header className="toolbar"><div className="flex">
 {r&&<button className="nav icon" aria-label="홈으로" title="홈으로" onClick={()=>api.show('exit')}><Home size={21}/></button>}
 <button className="nav" title="게임 방법" aria-label="게임 방법" onClick={()=>api.show('help')}><CircleHelp/> <span>게임 방법</span></button>
 <button className="nav" title="도감" aria-label="도감" onClick={()=>api.show('book')}><BookOpen/><span>도감</span></button>
 {g&&<button className="nav" aria-label="경기 기록" onClick={()=>api.show('log')}><ScrollText/><span>기록</span></button>}
 </div>
 <div className="flex">
 {g&&g.phase!=='end'&&(r.solo||host)&&<button className="nav icon" aria-label={r.paused?'재개':'일시 정지'} title={r.paused?'재개':'일시 정지'} onClick={api.pause}>{r.paused?<Play/>:<Pause/>}</button>}
 <button className="nav icon" aria-label={sound?'효과음 끄기':'효과음 켜기'} title={sound?'효과음 끄기':'효과음 켜기'} aria-pressed={sound} onClick={()=>setSound(!sound)}>{sound?<Volume2/>:<VolumeX/>}</button>
 <button className="nav icon" aria-label={wide?'전체 화면 종료':'전체 화면'} title={wide?'전체 화면 종료':'전체 화면'} onClick={fullscreen}>{wide?<Minimize/>:<Maximize/>}</button>
 </div></header>
}
export default function Game(){
 const api=useDuel(),{modal,show,room:r}=api,g=r?.game
 const [sound,setSound]=useState(true),[training,learn]=useState(false)
 const [lessonReview,setLessonReview]=useState(false)
 const fx=useMemo(createSound,[])
 const pref=()=>projectKey(location.pathname)+':volume'
 useEffect(()=>{
  let on=true
  try{on=localStorage.getItem(pref())!=='0'}catch{}
  setSound(on);fx.setEnabled(on)
  const params=new URLSearchParams(location.search)
  if(params.get('mode')==='training'&&!params.get('room'))learn(true)
  return ()=>fx.dispose()
 },[fx])
 function volume(on){
  fx.setEnabled(on);setSound(on)
  if(on){fx.unlock();fx.play('success')}
  try{localStorage.setItem(pref(),on?'1':'0')}catch{}
 }
 const controls={...api,fx,startLesson:()=>{
  api.home(true)
  try{history.replaceState(null,'',location.pathname+'?mode=training')}catch{}
  learn(true);window.scrollTo(0,0)
 }}
 function exitLesson(){learn(false);api.home(true);window.scrollTo(0,0)}
 useEffect(()=>{function key(e){if(e.key==='Escape'&&modal)show('')};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)},[modal])
 const host=r?.team<0
 return <main className={(training?'training':!r?'home':g?'match':'waiting')+(modal?' dialogOpen':'')}
  onPointerDownCapture={fx.unlock} onKeyDownCapture={fx.unlock}
  onClickCapture={e=>{fx.unlock();if(e.target.closest('button:not(.tableCard):not([aria-label^="효과음"])'))fx.play('click')}}>
 <div className="lab" aria-hidden="true"/>
 <Toolbar api={controls} sound={sound} setSound={volume}/>
 {training?<Training api={controls} exit={exitLesson} onReview={setLessonReview}/>:!r?<Splash api={controls}/>:!g?<Lobby api={controls}/>:<Arena api={controls}/>}
 {r?.paused&&<div className="overlay pauseLayer"><div className="panel pauseCard"><Pause size={36}/><h2>일시 정지</h2>{r.solo||host?<div className="actions"><button className="btn" onClick={()=>show('exit')}>나가기</button><button className="btn goldBtn" onClick={api.pause}>계속하기</button></div>:<p>선생님이 다시 시작할 때까지 기다려 주세요.</p>}</div></div>}
 {['help','log','book'].includes(modal)&&<Guide type={modal} reviewing={training&&lessonReview} game={g} me={r?.team} close={()=>show('')}/>}
 {['solo','create'].includes(modal)&&<Setup mode={modal} api={api}/>}
 {modal==='join'&&<Join api={api}/>}
 {modal==='exit'&&r&&<Modal title={!g&&host?'방을 닫을까요?':'첫 화면으로 돌아갈까요?'} close={()=>show('')}><p>{r.solo?'진행 중인 연습 기록은 사라져요.':!g?host?'참가자도 모두 대기실에서 나가게 됩니다.':'현재 모둠에서 나가게 됩니다.':g.phase==='end'?'같은 탭에서 다시 연결하면 다음 경기에도 참여할 수 있어요.':'경기는 계속됩니다. 같은 탭의 첫 화면에서 다시 연결할 수 있어요.'}</p><div className="actions"><button className="btn" onClick={()=>show('')}>취소</button><button className="btn rose" onClick={()=>!g?api.call('leave'):api.home(!r.solo)}>{!g&&host?'방 닫기':'나가기'}</button></div></Modal>}
 {api.connection&&<div className="offline">연결을 복구하고 있어요…</div>}
 {api.err&&<div className="toast" role="status">{api.err}</div>}
 </main>
}

