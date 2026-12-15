import {useEffect,useRef} from 'react'
import {cues} from './cues.mjs'

export const gentle=()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const palette={
 carbon:['#ff7a42','#ffce42','#fff9be'],
 hydrogen:['#4199ff','#59f7ff','#e9ffff'],
 methane:['#ff3858','#ff9135','#fff86e'],
 nitrogen:['#8e4aff','#9bff7a','#e0ffb8'],
 metal:['#c0b1ff','#fff2a4','#fff'],
 lab:['#5279ff','#9df8ff','#fff']
}
const gold=['#ff8e32','#ffdd47','#fffdb8'],mint=['#1bd9d1','#6cffff','#edffff'],red=['#ce144f','#ff5962','#ffdc93']
function spot(selector,index=0){
 const node=document.querySelector(selector),rect=node?.getBoundingClientRect()
 const visible=rect&&rect.bottom>16&&rect.top<innerHeight-14
 return visible?{node,x:rect.x+rect.width/2,y:rect.y+rect.height/2,w:rect.width,h:rect.height}:
 {node:null,x:innerWidth*(index+.5)/4,y:Math.min(innerHeight*.26,145),w:innerWidth/4,h:46}
}
const marker=i=>spot('[data-score="'+i+'"]',i)
export function animate(node,keys,time,delay=0,ease='ease-out'){
 if(!node?.animate||gentle())return
 const a=node.animate(keys,{duration:time,delay,easing:ease})
 return a
}
function scene(layer){
 const jobs=new Set()
 let alive=true,prompt=null
 function hidePrompt(){
  prompt?.label?.remove()
  prompt=null
 }
 function later(fn,ms){
  const id=setTimeout(()=>{jobs.delete(id);if(alive&& !document.hidden)fn()},ms)
  jobs.add(id)
 }
 function draw(tag,cls,x,y){
  const node=document.createElement(tag)
  node.className=cls
  node.style.left=x+'px';node.style.top=y+'px'
  layer.append(node)
  return node
 }
 function sprite(cls,x,y,frames,duration,style={},text=''){
  const node=draw('div',cls,x,y)
  Object.assign(node.style,style)
  node.textContent=text
  if(!node.animate){setTimeout(()=>node.remove(),duration);return node}
  const a=node.animate(frames,{duration,easing:'linear',fill:'both'})
  a.onfinish=a.oncancel=()=>node.remove()
  return node
 }
 function label(pos,text,color,small=false){
  const y=Math.min(innerHeight-30,Math.max(35,pos.y+pos.h*.46))
  const frames=gentle()?[{opacity:1},{opacity:1,offset:.8},{opacity:0}]:[
   {transform:'translate(-50%,12px) scale(.44)',opacity:0},
   {transform:'translate(-50%,-14px) scale(1.15)',opacity:1,offset:.12},
   {transform:'translate(-50%,-10px) scale(1)',offset:.25},
   {transform:'translate(-50%,-18px) scale(1)',opacity:1,offset:.76},
   {transform:'translate(-50%,-34px) scale(.95)',opacity:0}]
  const node=sprite('fxText'+(small?' fxSmall':''),pos.x,y,frames,small?980:1410,{color},text)
  const edge=Math.min(innerWidth/2,node.offsetWidth*.58+4)
  node.style.left=Math.max(edge,Math.min(innerWidth-edge,pos.x))+'px'
  return node
 }
 function burst(p,colors,power=1,ring=true){
  if(gentle())return
  const radius=40+power*17
  if(ring){
   sprite('fxRing',p.x,p.y,[{transform:'scale(.12)',opacity:1},{transform:'scale(1)',opacity:.82,offset:.32},{transform:'scale(1.48)',opacity:0}],360,{color:colors[1],width:radius*1.3+'px'})
   sprite('fxSpark',p.x,p.y,[{transform:'scale(.2) rotate(0)',opacity:0},{transform:'scale(1.2) rotate(11deg)',opacity:1,offset:.23},{transform:'scale(.62) rotate(26deg)',opacity:0}],290,{background:colors[2],width:radius+'px'})
  }
  const n=ring?12+power*4:8
  for(let i=0;i<n;i++){
   const theta=(i+Math.random()*.5)*Math.PI*2/n
   const length=(ring?radius:34)*(.65+Math.random()*.7)
   const dx=Math.cos(theta)*length,dy=Math.sin(theta)*length
   sprite('fxBit'+(i%4===0?' fxPlus':''),p.x,p.y,[
    {transform:'scale(.5)',opacity:1},
    {transform:'translate('+dx*.72+'px,'+dy*.72+'px) scale(1.15) rotate(40deg)',opacity:1,offset:.37},
    {transform:'translate('+dx+'px,'+(dy+19)+'px) rotate(95deg) scale(.2)',opacity:0}
   ],320+Math.random()*260,{background:colors[i%3],width:(i%4===0?12:4+Math.random()*4)+'px',color:colors[i%3]})
  }
 }
 function arc(a,b,colors,power){
  if(gentle())return
  const frames=[],lift=Math.min(90,Math.max(36,Math.abs(a.x-b.x)*.16),a.y-5)
  for(let j=0;j<=20;j++){
   const t=j/20,dx=(b.x-a.x)*t,dy=(b.y-a.y)*t-4*lift*t*(1-t)
   frames.push({offset:t,transform:'translate('+dx+'px,'+dy+'px) scale('+(1+.3*Math.sin(t*3.14))+')',opacity:j===20?0:1})
  }
  for(let j=6;j>=0;j--){
   const width=(25+power*5)*(1-j*.12)
   const el=draw('div','fxOrb',a.x,a.y)
   el.style.cssText+=';width:'+width+'px;background:'+colors[j<2?2:j<4?1:0]+';color:'+colors[1]
   if(!el.animate){el.remove();continue}
   const ani=el.animate(frames,{duration:375,delay:j*13,easing:'cubic-bezier(.37,0,.7,.78)',fill:'both'})
   ani.onfinish=ani.oncancel=()=>el.remove()
  }
 }
 function rim(color){
  if(!gentle())sprite('fxRim',0,0,[{opacity:0},{opacity:.84,offset:.12},{opacity:0}],510,{color})
 }
 function impact(e,fx){
  const dst=marker(e.target),full=e.kind==='block',partial=!full&&e.blocked>0
  const tint=full?mint:e.silenced?palette.nitrogen:red
  fx.play(e.sound,e)
  if(e.victim)rim(tint[0])
  burst(dst,tint,e.power)
  if(full||partial){
   if(full&&!gentle())sprite('fxGuard',dst.x,dst.y,[{transform:'scale(.32)',opacity:0},{transform:'scale(1.24)',opacity:1,offset:.21},{transform:'scale(.95)',opacity:.92,offset:.6},{transform:'scale(1.1)',opacity:0}],540)
   animate(dst.node,[{boxShadow:'0 0 0 3px #a6ffff, inset 0 0 44px #4cffe3'},{boxShadow:'0 0 0 0 transparent'}],620)
  }
  if(!full){
   const n=4+e.power*1.6
   const shake=[0,-n,n*.9,-n*.6,n*.4,-n*.25,0].map((x,i)=>({transform:'translate('+x+'px,'+(i%2?2:0)+'px) rotate('+x*.28+'deg)'}))
   animate(dst.node,shake,360)
   if(e.victim)animate(document.querySelector('.work'),shake.map((_,i)=>({transform:'translateX('+[0,-4,4,-3,2,-1,0][i]+'px)'})),290)
   animate(dst.node?.querySelector('.flask'),[{filter:'brightness(2)'},{filter:'brightness(1)'}],460)
  }
  const prefix=e.victim?'우리 모둠':(e.target+1)+'모둠'
  label(dst,prefix+' '+e.result,full?'#71ffe8':e.silenced?'#cdff6d':'#ffb5a8')
 }
 function play(e,fx,r){
  if(e.kind==='place'||e.kind==='discard'){
   const place=spot('[data-drop="'+e.slot+'"]')
   if(!place.node||r.game.phase!=='assembly')return
   const self=r.solo||e.seat===r.seat
   const delay=self?145:0
   later(()=>{
    if(!place.node.isConnected)return
    fx.play(e.sound)
    animate(place.node,[{transform:'scale(1)'},{transform:'scale(.94)'},{transform:'scale(1.04)'},{transform:'scale(1)'}],310)
    if(e.kind==='discard')return
    burst(place,e.locked?gold:mint,1,false)
    if(e.locked)label(place,'카드 채움','#ffe376',true)
    else if(!self)label(place,e.atom+' +1','#c1ffff',true)
   },delay)
   return
  }
  if(e.kind==='block'||e.kind==='hit'){
   impact(e,fx)
   return
  }
  const src=marker(e.team)
  if(e.kind==='challenge'||e.kind==='fail'){
   const delta=e.delta>0?' +1':e.delta<0?' −1':''
   fx.play(e.sound)
   label(src,e.kind==='fail'?'반응 무효':(e.valid?'이의 인정':'이의 기각')+delta,e.valid?'#76ffdf':'#ffb6a6')
   return
  }
  const attack=e.kind==='launch',tint=palette[e.reaction]||gold
  fx.play(e.sound,e)
  burst(src,attack?tint:gold,1,!attack)
  // On small screens keep adjacent gain and loss labels on separate rows.
  const reward=attack&&src.w<185?{...src,y:src.y-src.h-6}:src
  label(reward,(e.first?'첫 성공 ':'')+'★ +'+e.earned,'#ffdf57',true)
  animate(src.node,[{transform:'scale(1)'},{transform:'translateY(-7px) scale(1.045)'},{transform:'none'}],345)
  if(attack){
   const dst=marker(e.target)
   arc(src,dst,tint,e.power)
   if(e.defending&&r.game.phase==='defense'&&r.game.active===e.team&&r.game.pending?.target===e.target){
    const turn={}
    prompt=turn
    later(()=>{
     if(prompt!==turn)return
     burst(dst,tint,1,false)
     if(e.victim)rim('#ef5a2c')
     turn.label=label(dst,e.victim?'방어 준비!':(e.target+1)+'모둠 방어 차례','#ffdb85')
    },370)
   }
  }
 }
 function win(r,fx){
  const won=r.team===-1||r.game.winners.includes(r.team)
  fx.play(won?'victory':'end')
  if(!won||gentle())return
  for(let i=0;i<46;i++){
   const x=innerWidth*Math.random(),y=innerHeight*(.6+Math.random()*.45)
   const c=[...gold,...mint,'#ff8abc','#9d9aff'][i%8]
   sprite('fxBit',x,-16,[{opacity:0},{opacity:1,offset:.16},{opacity:1,offset:.72},{opacity:0,transform:'translate('+Math.round(Math.random()*120-60)+'px,'+y+'px) rotate(600deg)'}],1300+Math.random()*1300,{background:c,width:'7px',height:'11px'})
  }
 }
 return {play,win,later,hidePrompt,clear(){alive=false;for(const job of jobs)clearTimeout(job);layer.replaceChildren()}}
}
export function DuelFX({r,fx}){
 const host=useRef(null),stage=useRef(null),g=r.game
 const prior=useRef({id:g.eventId||0,stamp:r.stamp,phase:g.phase,round:g.round})
 useEffect(()=>{
  const layer=host.current
  stage.current=scene(layer)
  if(g.phase==='assembly'&&!r.paused&&!document.hidden)fx.play('deal')
  return ()=>stage.current?.clear()
 },[])
 useEffect(()=>{
  const last=prior.current,id=g.eventId||0,sc=stage.current
  prior.current={id,stamp:r.stamp,phase:g.phase,round:g.round}
  if(g.phase!=='defense'||last.stamp!==r.stamp)sc.hidePrompt()
  if(document.hidden||id<last.id)return
  const fresh=cues(g.events||[],last.id,r.team)
  const action=fresh.some(e=>e.kind!=='place'&&e.kind!=='discard')
  // Small batches are normal on a busy bench. Do not replay a backlog
  // accumulated while the browser was disconnected.
  if(fresh.length<=8&&g.round-last.round<=1){
   for(const e of fresh){
    const delay=gentle()?Math.min(90,e.delay):e.delay
    if(delay)sc.later(()=>sc.play(e,fx,r),delay)
    else sc.play(e,fx,r)
   }
  }
  if(g.phase==='end'&&last.phase!=='end')sc.later(()=>sc.win(r,fx),action?1100:80)
  if(last.stamp!==r.stamp&&!r.paused&&g.phase!=='end'){
   if(g.phase==='assembly')fx.play('deal')
   else if(!action&&g.phase==='refill')fx.play('refill')
   else if(!action&&(g.phase==='reaction'&&g.active===r.team||g.phase==='review'&&g.active!==r.team))fx.play('turn')
  }
 },[g.eventId,r.stamp])
 return <div ref={host} className="fxLayer" aria-hidden="true"/>
}
