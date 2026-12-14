import {useRef,useEffect} from 'react'
import {Orb} from './Art'
import {animate,gentle} from './DuelFX'

const names={H:'수소',O:'산소',C:'탄소',N:'질소',Mg:'마그네슘'}
const numbers={H:1,O:8,C:6,N:7,Mg:12}
function Face({a}){
 return <span className={'cardFace a'+a} aria-hidden="true">
  <span className="cardInk">
   <span className="atomSymbol">{a}</span><span className="atomIndex">{numbers[a]}</span>
   <i className="halo"/><Orb a={a} cls="cardOrb"/><i className="twinkle"/><i className="twinkle b"/>
   <span className="atomLabel">{names[a]}</span>
  </span>
 </span>
}
function bounds(el){
 const box=el.getBoundingClientRect()
 return {x:box.x+box.width/2,y:box.y+box.height/2,w:el.offsetWidth,h:el.offsetHeight}
}
function ghost(card,box){
 const copy=card.querySelector('.cardFace').cloneNode(true)
 copy.classList.add('cardGhost')
 Object.assign(copy.style,{width:box.w+'px',height:box.h+'px',left:box.x+'px',top:box.y+'px'})
 document.body.appendChild(copy)
 return copy
}
function move(ghost,end,start,abort=false){
 if(!ghost)return
 const dx=end.x-start.x,dy=end.y-start.y
 const x=dx*.55,y=dy*.54-Math.min(62,Math.hypot(dx,dy)*.34)
 const flight=animate(ghost,[
  {transform:'translate(-50%,-50%) rotate(-6deg) scale(1.08)'},
  {transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px) rotate('+(dx>0?10:-10)+'deg) scale(1.18)',offset:.51},
  {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) rotate(0) scale('+(abort?1:.42)+')',opacity:abort?1:.44}
 ],abort?155:222,0,'cubic-bezier(.25,.15,.48,1)')
 if(flight)flight.oncancel=flight.onfinish=()=>ghost.remove()
 else ghost.remove()
}
// Animation follows the hand and target coordinates without holding up a turn.
export function flyCard(card,slot,carried){
 const end=document.querySelector('[data-drop="'+slot+'"]')
 if(!card?.isConnected||!end||gentle()){carried?.copy?.remove();return}
 const start=carried?.current||bounds(card)
 move(carried?.copy||ghost(card,start),bounds(end),start)
}
function clearDrag(d){
 if(!d)return
 d.target?.classList.remove('overCard')
 d.card.classList.remove('lifting')
 document.body.classList.remove('movingCard')
}
function HandCard({a,h,seat,done,busy,exchange,chosen,play,fx,label,count,played,epoch}){
 const drag=useRef(null),block=useRef(false)
 const spread=h-(count-1)/2
 const style={'--angle':(spread*3.5)+'deg','--bend':(spread*spread*1.6)+'px','--wait':(h*52+seat*23)+'ms','--count':count}
 function cancel(){
  const d=drag.current
  if(d){clearDrag(d);d.copy?.remove();drag.current=null}
 }
 useEffect(()=>()=>cancel(),[])
 useEffect(()=>{if(done||busy)cancel()},[done,busy])
 function start(e){
  if(exchange||busy||done||!e.isPrimary||e.button!==0)return
  const card=e.currentTarget,box=bounds(card)
  block.current=false
  drag.current={card,box,id:e.pointerId,x:e.clientX,y:e.clientY,epoch}
  try{card.setPointerCapture(e.pointerId)}catch{}
  card.classList.add('lifting')
  fx.play('lift')
 }
 function follow(e){
  const d=drag.current
  if(!d||e.pointerId!==d.id)return
  if(!d.copy){
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return
   block.current=true
   d.copy=ghost(d.card,d.box)
   document.body.classList.add('movingCard')
  }
  const lift=e.pointerType==='touch'?28:0
  d.current={x:e.clientX,y:e.clientY-lift}
  d.copy.style.left=d.current.x+'px';d.copy.style.top=d.current.y+'px'
  const get=y=>document.elementFromPoint(e.clientX,y)?.closest('[data-drop]')
  const target=get(e.clientY)||get(d.current.y)
  if(target!==d.target){
   d.target?.classList.remove('overCard')
   if(target?.dataset.closed!=='true')target?.classList.add('overCard')
   d.target=target
  }
 }
 function stop(e){
  const d=drag.current
  if(!d||e.pointerId!==d.id)return
  if(d.copy)follow(e)
  clearDrag(d);drag.current=null
  if(!d.copy)return
  const i=Number(d.target?.dataset.drop)
  if(done||busy||!Number.isInteger(i)||d.target.dataset.closed==='true'||(d.epoch?.[i]??0)!==(epoch?.[i]??0)){
   fx.play('cancel');move(d.copy,d.box,d.current,true)
   return
  }
  play(seat,h,d.card,i,d)
 }
 function tap(e){
  if(block.current&&e.detail!==0){block.current=false;return}
  if(exchange)fx.play(chosen?'cancel':'lift')
  else if(!e.detail)fx.play('lift')
  play(seat,h,e.currentTarget)
 }
 return <button type="button" className={'tableCard'+(chosen?' exchangePick':'')} style={style}
   aria-label={label+' '+a+' 카드 '+(h+1)} aria-pressed={exchange?!!chosen:undefined}
   data-hand={seat+'-'+(h+played)} disabled={busy||done} onClick={tap} onPointerDown={start}
   onPointerMove={follow} onPointerUp={stop} onPointerCancel={cancel} onLostPointerCapture={cancel}
   onContextMenu={e=>e.preventDefault()} onDragStart={e=>e.preventDefault()}>
   <Face a={a}/>{chosen&&<span className="exchangeTag">교환</span>}
  </button>
}
export function CardRow({hand,seat,t,done,busy,exchange,selected,fx,play,name}){
 return <div className={'fanRow'+(exchange?' trade':'')}>
  {hand.map((a,h)=><HandCard key={h+t.played[seat]} a={a} h={h} count={hand.length}
     seat={seat} done={done} busy={busy} play={play} fx={fx} label={name}
     chosen={exchange&&selected[seat]===h} exchange={exchange} played={t.played[seat]} epoch={t.slotEpochs}/>)}
 </div>
}
export function PickRecipe({choice,list,choose,close,formula,molecules,atoms:Atoms,modal:Modal,busy}){
 return <Modal title={(choice.slot+1)+'번 칸에 카드 놓기'} close={close}>
  <div className="heldCard"><Face a={choice.atom}/><p><b>{names[choice.atom]} 카드</b>를 골랐어요.<br/>어떤 묶음을 만들까요?</p></div>
  <div className="followRecipes">{list.map(m=><button key={m} className="choice" disabled={busy} onClick={()=>choose(m)}>
    <strong className="chem">{formula(m)}</strong><Atoms atoms={molecules[m].atoms}/>
   </button>)}</div>
 </Modal>
}
export function Vial({i}){
 const liquid=['#42deff','#ff7088','#50eeaa','#ffc546'][i]
 const base=['#1970ce','#c62a68','#13887d','#ed6727'][i]
 return <svg className="flask" viewBox="0 0 42 46" shapeRendering="crispEdges" aria-hidden="true">
  <ellipse cx="21" cy="42" rx="15" ry="2" fill="#09042c" opacity=".6"/>
  <g className="bottle">
   <path d="M15 4h12v4h3v5h-3v5h3v3h4v4h3v4h2v8h-3v3h-4v2H10v-2H6v-3H3v-8h2v-4h3v-4h4v-3h3v-5h-3V8h3Z" stroke="#070625" strokeWidth="3" fill="#d6f8ff"/>
   <path fill="#8051bf" d="M18 5h7v6h-7z"/><path fill="#ffc37c" d="M16 3h10v5H16z"/><path fill="#a55a40" d="M16 6h10v2H16z"/>
   <path fill="#6882cb" d="M15 12h12v6h-3v-4h-6v5h-3zM30 21h3v4h-3zM33 25h3v4h-3z"/>
   <path fill="#fff" d="M12 9h17v2H12zM9 24h3v-3h4v3h-3v3H9z"/>
   <path fill={base} d="M6 29h3v-3h24v3h3v7h-3v2h-3v2H12v-2H9v-2H6z"/>
   <path fill={liquid} d="M6 29h3v-4h8v-2h9v2h6v2h3v7h-3v2H10v-2H6z"/>
   <path fill="#fff" d="M9 28h3v3H9zM14 25h4v2h-4zM23 18h2v2h-2z"/>
   <g fill="#120c35">
    {i===0?<path d="M14 28h3v5h-3zM25 28h3v5h-3zM19 32h4v2h-4z"/>:i===1?<path d="M13 28h3v1h2v3h-4v-2h-1zM29 28h-3v1h-2v3h4v-2h1zM19 33h4v1h-4z"/>:i===2?<path d="M13 30h1v-2h3v2h1v2h-2v-2h-1v2h-2zM24 30h1v-2h3v2h1v2h-2v-2h-1v2h-2zM19 32h4v3h-4z"/>:<path d="M11 28h20v2h-2v3h-5v-1h-2v-2h-2v2h-2v1h-5v-3h-2zM19 34h4v1h-4z"/>}
   </g>
  </g>
  <g className="vialBubbles" fill={liquid}><path d="M8 14h3v3H8zM32 5h3v3h-3zM6 5h2v2H6z"/></g>
 </svg>
}
