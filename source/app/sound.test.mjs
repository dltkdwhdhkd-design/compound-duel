import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createSound} from './sound.mjs'

const names='deal lift drop cancel seal click refill launch incoming hit impact block guard success challenge fail turn urgent victory end'.split(' ')
const cases=[]
class Context {
  constructor(){
    cases.push(this)
    this.sampleRate=44100
    this.state='running'
    this.currentTime=0
    this.output=[]
    this.events=[]
    this.destination={}
  }
  createBuffer(n, length){return {length,getChannelData:()=>new Float32Array(length)}}
  createGain(){return this.node('gain')}
  createBufferSource(){return this.node('noise')}
  createOscillator(){return this.node('tone')}
  createBiquadFilter(){return this.node('filter')}
  node(kind){
    const events=this.events, out=this.output, dest=this.destination
    const param = {
      value:1, setValueAtTime(v,t){this.value=v;events.push([kind,'set',v,t])},
      exponentialRampToValueAtTime:(v,t)=>events.push([kind,'exp',v,t]),
      linearRampToValueAtTime:(v,t)=>events.push([kind,'ramp',v,t])
    }
    return {
      gain:param, frequency:param, Q:{},
      connect(destination){if(destination===dest && kind==='gain')out.push(this)},
      disconnect(){this.disconnected=true},
      start(t=0){if(this.buffer?.length!==1)events.push([kind,'start',this.type,t])},
      stop(t=0){events.push([kind,'stop',0,t])}
    }
  }
  async close(){this.state='closed'}
}
test('module tolerates SSR, unlocks only from gesture calls, and supports Safari',()=>{
  const s=createSound()
  s.play('click')
  s.unlock()
  assert.equal(globalThis.AudioContext, undefined)
  globalThis.webkitAudioContext=Context
  s.play('lift')
  assert.equal(cases.length,0)
  s.unlock()
  s.unlock()
  assert.equal(cases.length,1)
  const c=cases.at(-1)
  const variants=new Set()
  for(const name of names){
    c.events=[]
    s.play(name,{power:3})
    const frames=c.events
    const starts=frames.filter(x=>x[1]==='start')
    assert.ok(starts.length>=1,name)
    assert.equal(frames.filter(x=>x[1]==='stop').length,starts.length,name)
    assert.ok(frames.every(x=>Number.isFinite(x[3]) && x[3]>=0 && x[3]<.8),name)
    variants.add(JSON.stringify(frames))
    s.setEnabled(false)
    s.setEnabled(true)
  }
  assert.equal(variants.size,names.length)
  s.dispose()
  assert.equal(c.state,'closed')
  delete globalThis.webkitAudioContext
})
test('major impact suppresses minor cues, then mute stops even scheduled sources',()=>{
  globalThis.AudioContext=Context
  const s=createSound()
  s.unlock()
  const c=cases.at(-1)
  s.play('hit',{power:3})
  const before=c.events.length
  s.play('turn')
  assert.equal(c.events.length,before)
  s.play('victory')
  assert.ok(c.events.some(x=>x[1]==='start'&&x[3]>.6))
  c.currentTime=.018
  s.setEnabled(false)
  const n=c.events.length
  assert.ok(c.output.every(b=>b.disconnected))
  assert.equal(c.events.filter(x=>x[1]==='stop' && x[3]===c.currentTime).length,c.events.filter(x=>x[1]==='start').length)
  s.play('drop')
  assert.equal(c.events.length,n)
  s.setEnabled(true)
  s.play('drop')
  assert.ok(c.events.length>n)
  s.dispose()
  delete globalThis.AudioContext
})
test('interrupted output and pending resume are safely cleared on mute or tab interruption',async()=>{
  let resolve
  globalThis.AudioContext=class extends Context {
    constructor(){super();this.state='suspended'}
    resume(){return new Promise(r=>{resolve=()=>{this.state='running';r()}})}
  }
  const s=createSound()
  s.unlock()
  const c=cases.at(-1)
  s.play('launch')
  s.setEnabled(false)
  s.setEnabled(true)
  resolve()
  await Promise.resolve()
  assert.equal(c.events.length,0)
  s.play('deal')
  c.state='interrupted'
  c.onstatechange()
  assert.ok(c.output.every(b=>b.disconnected))
  s.unlock()
  s.play('turn')
  s.play('hit')
  resolve()
  await Promise.resolve()
  assert.equal(c.output.length,2)
  s.dispose()
  delete globalThis.AudioContext
})
