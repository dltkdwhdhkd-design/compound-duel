function impactLabel(e,full) {
 if(e.reaction==='nitrogen')return full?'물로 악취 방어':'악취 적중'
 if(full)return '완전 방어'
 const detail=e.reaction==='metal'?'섬광 · ':e.blocked?'방어 '+e.blocked+' · ':''
 return detail+(e.loss?'별 −'+e.loss:'별 손실 없음')
}

// Polls can include both an accepted reaction and its damage. A defense
// decision may instead arrive in a later poll, or after returning to the tab.
export function cues(events,after,me) {
 const list=events.filter(e=>e.id>after)
 const cues=[]
 let launch=null
 for(const e of list) {
  const own=e.team===me,victim=e.target===me
  if(e.type==='reaction'){
   const attack=e.target!=null
   const sound=!attack?'success':victim?'incoming':'launch'
   cues.push({...e,kind:attack?'launch':'bonus',sound,own,victim,delay:0})
   launch=attack?cues[cues.length-1]:null
  }else if(e.type==='impact'){
   const full=e.blocked>0&&(e.reaction==='nitrogen'||e.blocked>=e.power)
   const follow=launch&&launch.team===e.team&&launch.target===e.target&&launch.round===e.round&&launch.reaction===e.reaction
   if(follow)launch.defending=false
   const sound=full?'block':e.blocked?'guard':victim?'hit':'impact'
   cues.push({...e,kind:full?'block':'hit',result:impactLabel(e,full),sound,own,victim,delay:follow?390:0})
   launch=null
  }else if(e.type==='place'&&own){
   cues.push({...e,kind:'place',sound:e.locked?'seal':'drop',delay:0})
  }else if(e.type==='discard'&&own){
   cues.push({...e,kind:'discard',sound:'cancel',delay:0})
  }else if(e.type==='challenge'||e.type==='fail'){
   cues.push({...e,kind:e.type,sound:e.valid?'challenge':'fail',delay:0})
  }
 }
 return cues
}
