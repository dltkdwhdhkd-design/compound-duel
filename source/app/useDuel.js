import {projectKey, canPlayHere, fallbackURL, requestRoom, pagesOrigin} from './pages.mjs'
import {useRef,useState,useEffect} from 'react'
import {act,tick,createGame,role} from '../game/core.mjs'
import {botStep} from '../game/bots.mjs'
export const initial={rounds:6,seconds:60,packs:[],silent:false,sizes:[4,4,4,4]}
const tag=g=>[g.round,g.phase,g.active,Number(g.chain)].join(':')
export function useDuel(){
 const sessionKey=projectKey(location.pathname)+':room'
 const link=new URLSearchParams(location.search)
 const roomCode=link.get('room')
 async function openMode(mode){
  if(guard.current)return
  if(mode==='solo'){show('solo');return}
  const generationAtStart=generation.current
  guard.current=true;setBusy(true)
  const ok=await canPlayHere(location.origin)
  if(generationAtStart!==generation.current)return
  guard.current=false;setBusy(false)
  if(ok)show(mode)
  else location.assign(fallbackURL(mode,roomCode))
 }
 const [room,set]=useState(null),current=useRef(null),[busy,setBusy]=useState(false),[err,notify]=useState(''),[modal,show]=useState(''),[connection,lost]=useState(false),[recall,remember]=useState(null)
 const stamp=room?.stamp,solo=room?.solo,code=room?.code,paused=room?.paused
 const timer=useRef(null),guard=useRef(false),generation=useRef(0)
 function message(s){clearTimeout(timer.current);notify(s);timer.current=setTimeout(()=>notify(''),3200)}
 function save(v){try{if(v)sessionStorage.setItem(sessionKey,JSON.stringify(v));else sessionStorage.removeItem(sessionKey)}catch{}remember(v)}
 function install(r){current.current=r;set(r)}
 function home(retain=false){
  if(!retain&&!current.current?.solo)save(null)
  generation.current++;install(null);show('');lost(false);setBusy(false);guard.current=false
  if(location.search){try{history.replaceState(null,'',location.pathname)}catch{}}
 }
 async function call(op,data={}){
  const sync=op==='sync',old=current.current
  if(guard.current)return false
  // Ignore previous reconnects, including late errors, once a new session starts.
  if(!old)generation.current++
  const gen=generation.current
  if(!sync){guard.current=true;setBusy(true)}
  try{
   const payload={code:old?.code,token:old?.token,stamp:old?.stamp,...data,op}
   if (location.origin !== pagesOrigin) {
    if (op==='create'||op==='join') location.assign(fallbackURL(op,data.code??roomCode))
    return false
   }
   const {response:res,data:r}=await requestRoom(payload)
   if(gen!==generation.current)return false
   if(!res.ok||r.error){
    if(['removed','expired'].includes(r.code)){home();message(r.error)}
    else if(sync&&old){lost(true)}else message(r.error||'연결에 실패했어요.')
    return false
   }
   if(op==='leave'){home();return true}
   const live=current.current
   if(live&&(live.code!==r.code||live.token!==r.token))return false
   if(live&&live.version>r.version)return !sync
   lost(false)
   r.offset=r.now-Date.now()
   if(current.current?.version!==r.version||!sync||!current.current)install(r)
   if(!old||old.team!==r.team)save({token:r.token,code:r.code,team:r.team})
   if(!old){
    // Keep the QR code available to the join form until entry succeeds.
    try{
     const params=new URLSearchParams(location.search)
     if(params.has('room')||params.has('mode')){
      params.delete('room');params.delete('mode')
      const rest=params.toString()
      history.replaceState(history.state,'',location.pathname+(rest?'?'+rest:'')+(location.hash||''))
     }
    }catch{}
    show('')
   }else if(!!old.game!==!!r.game)show('')
   else if(old.team!==r.team&&r.team>=0)message((r.team+1)+'모둠으로 이동했어요.')
   return true
  }catch(e){
   if(gen===generation.current){if(sync&&old)lost(true);else if(sync)message('방에 연결할 수 없어요. 인터넷 연결을 확인하세요.');else message('처리 결과를 받지 못했어요. 경기 화면이나 참가 명단을 확인하세요.')}
   return false
  }finally{if(!sync&&gen===generation.current){guard.current=false;setBusy(false)}}
 }
 useEffect(()=>{
  let saved
  try{saved=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
  const key=roomCode,mode=link.get('mode')
  const restoring=saved&&(mode==='join'?saved.team>=0:saved.team<0)&&globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.type==='reload'
  if(saved)remember(saved)
  if(mode==='training'&&!key)return
  if(key&&/^\d{6}$/.test(key)&&key!==saved?.code)openMode('join')
  else if(!key&&['create','join'].includes(mode)&&!restoring)openMode(mode)
  else if(saved)call('sync',saved)
 },[])
 useEffect(()=>{
  if(!code||solo)return
  let reading=false
  async function poll(){
   if(reading||!current.current||current.current.code!==code)return
   reading=true;await call('sync');reading=false
  }
  const id=setInterval(poll,room.game?1200:1800)
  window.addEventListener('focus',poll)
  return ()=>{clearInterval(id);window.removeEventListener('focus',poll)}
 },[code,!!room?.game,solo])
 function practice(settings){
  const n=Date.now(),g=createGame(settings,n)
  generation.current++;install({solo:true,team:0,seat:0,people:[['나','팀원 2','팀원 3','팀원 4'],[],[],[]],game:g,settings:g.settings,since:n,stamp:tag(g),offset:0})
  show('');lost(false)
 }
 function commit(r,g,now){
  const stage=tag(g)
  install({...r,game:g,stamp:stage,ran:stage===r.stamp?r.ran:false,since:stage!==r.stamp?now:r.since})
 }
 const freeze=!!solo&&!!(modal||paused)
 useEffect(()=>{
  if(!solo)return
  if(freeze){
   const n=Date.now()
   const r=current.current
   if(r)r.froze=n
   return ()=>{
    const v=current.current
    if(!v?.solo||!v.froze)return
    const delta=Date.now()-v.froze
    if(v.game.deadline)v.game.deadline+=delta
    v.since+=delta;delete v.froze
    install({...v})
   }
  }
  function automate(){
   const r=current.current
   if(!r?.solo||r.paused||r.game.phase==='end')return
   const now=Date.now(),g=r.game
   if(now>=g.deadline){const x=structuredClone(g);tick(x,now);commit(r,x,now);return}
   const delay={assembly:g.teams[0].ready?150:1900,reaction:1300,review:g.active===0?1750:g.accepted.includes(0)?350:5700,defense:1900,refill:800}[g.phase]
   if(now-r.since<delay||r.ran)return
   const x=structuredClone(g)
   let did=false
   for(let i=1;i<4;i++){
    if(botStep(x,i,now))did=true
    if(tag(x)!==r.stamp)break
   }
   if(did)commit(r,x,now)
   if(current.current.stamp===r.stamp)current.current.ran=true
  }
  const id=setInterval(automate,180)
  return ()=>clearInterval(id)
 },[solo,freeze,stamp])
 async function send(action,seat){
  const r=current.current
  if(!r||r.stamp!==stamp){message('단계가 바뀌었어요. 실험대를 다시 확인하세요.');return false}
  if(!r.solo)return call('act',{action})
  const g=structuredClone(r.game)
  const job=({declare:'captain',pass:'captain',ready:'captain',defend:'defense',challenge:'watch',accept:'watch'})[action.type]
  const index=job?g.teams[0].hands.findIndex((_,j)=>role(g,0,j)===job):seat??0
  const now=Date.now()
  try{
   if(action.type==='refillAll'){
    g.teams[0].hands.forEach((_,i)=>{if(!g.teams[0].refilled[i])act(g,0,i,{type:'refill',hand:action.discards[i]},now)})
   }else act(g,0,index,action,now)
   commit({...r,ran:false},g,now)
   return true
  }catch(e){message(e.message);return false}
 }
 function pause(){if(solo)install({...current.current,paused:!paused});else call(paused?'resume':'pause')}
 return {room,modal,show,openMode,err,message,send,busy,call,home,practice,pause,recall,connection}
}

