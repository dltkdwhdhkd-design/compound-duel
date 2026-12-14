// Synthesis only. Call unlock() directly from a pointer or key gesture.
export function createSound() {
  let ctx, noise, pending, enabled = true
  let seed = 7213
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
  const voices = new Set()
  const lanes = new Map()

  function stop(voice, fade = 0) {
    const now = ctx.currentTime
    if (fade) {
      const gain = voice.bus.gain
      gain.setValueAtTime(gain.value, now)
      gain.linearRampToValueAtTime(0, now + fade)
    } else {
      voice.bus.disconnect()
      voices.delete(voice)
    }
    for (const src of voice.sources) {
      try { src.stop(now + fade) } catch {}
    }
  }
  function silence() {
    pending = null
    for (const voice of voices) stop(voice)
    lanes.clear()
  }
  function dispose() {
    silence()
    if (!ctx) return
    ctx.onstatechange = null
    try { ctx.close().catch(() => {}) } catch {}
    ctx = noise = null
  }
  function setEnabled(value) {
    enabled = !!value
    if (!enabled) silence()
  }
  function unlock() {
    if (!enabled) return
    try {
      if (ctx?.state === 'closed') dispose()
      const fresh = !ctx
      if (fresh) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return
        const c = ctx = new Audio({ latencyHint: 'interactive' })
        noise = c.createBuffer(1, Math.ceil(c.sampleRate * .5), c.sampleRate)
        const data = noise.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
        c.onstatechange = () => {
          if (ctx === c && c.state !== 'running') silence()
        }
      }
      if (ctx.state !== 'running') {
        const token = pending = {}
        Promise.resolve(ctx.resume()).then(() => {
          if (pending !== token) return
          pending = null
          if (token.until > Date.now() && ctx.state === 'running') play(token.name, token.options)
        }, () => { if (pending === token) pending = null })
      } else if (!fresh) return
      // Silent one-frame buffer also primes the output path on mobile Safari.
      const primer = ctx.createBufferSource()
      primer.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      primer.connect(ctx.destination)
      primer.start()
    } catch { dispose() }
  }

  function play(name, options = {}) {
    if (!enabled || !ctx) return
    if (ctx.state !== 'running') {
      // Never queue a series of old cues during a mobile interruption.
      if (pending) Object.assign(pending, {name, options, until: Date.now() + 120})
      return
    }
    pending = null
    try { synthesize(name, options) } catch { silence() }
  }

  function synthesize(name, options) {
    const paper = ['click','deal','lift','drop','cancel','seal','refill'].includes(name)
    const final = name === 'victory' || name === 'end'
    const major = ['hit','impact','guard','block','launch','incoming'].includes(name)
    const lane = paper ? 'cards' : 'events'
    const rank = final ? 4 : major ? 3 : ['success','challenge','fail'].includes(name) ? 2 : 1
    const prev = lanes.get(lane), now = ctx.currentTime
    if (prev && prev.until > now) {
      if (prev.rank > rank || (name === prev.name && now - prev.at < .06)) return
      if (name === 'click' && now - prev.at < .08) return
    }
    // Let the final impact land before the results motif.
    const delay = final && prev?.rank === 3 ? Math.max(0, prev.until - now) : 0
    if (!delay && prev && voices.has(prev)) stop(prev, .005)
    const at = now + delay + .003
    const power = Math.max(1, Math.min(3, Number(options.power) || 1))
    const bus = ctx.createGain()
    bus.connect(ctx.destination)
    const level = major ? .40 + .045 * power : .43
    bus.gain.setValueAtTime(level, now)
    const voice = {name, rank, bus, at, until: at, sources: new Set()}
    voices.add(voice)
    lanes.set(lane, voice)
    function layer(kind, start, from, to, duration, volume, attack = .004) {
      const t = at + start, end = t + duration
      const air = kind === 'noise'
      const src = air ? ctx.createBufferSource() : ctx.createOscillator()
      const env = ctx.createGain(), pitch = air ? ctx.createBiquadFilter() : src
      if (air) {
        src.buffer = noise
        pitch.type = 'bandpass'
        pitch.Q.value = .68
        src.connect(pitch)
      } else src.type = kind
      pitch.frequency.setValueAtTime(from, t)
      pitch.frequency.exponentialRampToValueAtTime(to, end)
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(volume, t + attack)
      env.gain.exponentialRampToValueAtTime(.0001, end)
      pitch.connect(env)
      env.connect(bus)
      voice.until = Math.max(voice.until, end)
      voice.sources.add(src)
      src.onended = () => {
        voice.sources.delete(src)
        if (!voice.sources.size) {
          bus.disconnect()
          voices.delete(voice)
        }
      }
      if (air) src.start(t, random() * .18)
      else src.start(t)
      src.stop(end)
    }
    const air = (...args) => layer('noise', ...args)
    const tone = (...args) => layer('sine', ...args)
    const notes = (frequencies, span = .075, len = .16, vol = .115) =>
      frequencies.forEach((f, i) => layer('triangle', i * span, f, f, len, vol, .007))
    function slide(t, v) {
      air(t, 1250, 5700, .073, .18 * v, .021)
      air(t + .033, 4700, 1080, .055, .13 * v, .005)
      tone(t + .036, 420, 149, .049, .105 * v)
    }
    function thump(t, weight) {
      tone(t, 194, 68, .14, .32 * weight)
      layer('triangle', t, 371, 111, .077, .22 * weight)
      air(t, 2500, 275, .104, .45 * weight, .002)
    }
    switch (name) {
      case 'click':
        tone(0, 840, 520, .042, .112)
        air(0, 2900, 900, .03, .09)
        break
      case 'deal': case 'refill':
        for (let i=0;i<(name === 'deal' ? 4 : 3);i++) slide(.054 * i, .82)
        if (name === 'refill') tone(.17, 659, 988, .14, .12)
        break
      case 'lift': slide(0, 1); break
      case 'cancel': air(0, 3300, 630, .125, .17, .027); break
      case 'drop': case 'seal':
        air(0, 4320, 730, .052, .22)
        thump(.022, .53)
        air(.049, 3800, 1250, .043, .16)
        if (name === 'seal') {
          tone(.043, 784, 784, .125, .15)
          tone(.096, 1175, 1175, .165, .118)
        }
        break
      case 'launch':
        air(0, 480, 4390, .19, .42, .074)
        layer('triangle', 0, 175, 865, .155, .14, .04)
        thump(.088, .93)
        break
      case 'incoming':
        layer('triangle', 0, 930, 260, .18, .154, .025)
        air(.03, 890, 3800, .19, .23, .066)
        break
      case 'hit':
        thump(0, 1)
        tone(.013, 132, 49, .195 + .03 * power, .33, .012)
        air(.028, 850, 170, .20, .34)
        air(.087, 3400, 600, .115, .14)
        break
      case 'impact':
        thump(0, .81)
        layer('triangle', .016, 660, 163, .143, .17)
        air(.046, 3700, 1330, .117, .24)
        break
      case 'block': case 'guard':
        thump(0, name === 'guard' ? .86 : .42)
        ;[833,1250,2015].forEach((f,i) => tone(.007+i*.008, f, f*.99, .21, .158/(1+i)))
        if (name === 'block') tone(.079, 1666, 1666, .19, .08)
        else tone(.064, 182, 63, .15, .25)
        break
      case 'success': notes([523,659,784]); break
      case 'challenge': notes([440,880,660], .055); break
      case 'fail': notes([392,277], .088, .19); break
      case 'turn': notes([587,784], .058, .126, .09); break
      case 'urgent': notes([698,698], .113, .083, .087); break
      case 'victory': notes([523,659,784,1047,1319,1568], .09, .266); break
      case 'end': notes([784,659,523], .115, .24); break
      default: stop(voice)
    }
  }
  return {unlock, setEnabled, play, dispose}
}
