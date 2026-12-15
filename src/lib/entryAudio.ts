/**
 * Web-Audio graph used by the "hold to enter" gate.
 *
 *   <audio> ─▶ low-pass ─▶ duck ─▶ out ─▶ speakers      (the music, muffled while the hole feeds)
 *   noise/sub oscillators ─▶ riser ─▶ out               (a synthesised "pull" that swells with the hold)
 *
 * The music starts on the very first press (so there is no delay), is ducked and low-passed, and opens up as
 * the hold completes. Everything is driven by `progress(0..1)` once per frame via setTargetAtTime (click-free).
 */
export class EntryAudio {
  readonly ctx: AudioContext
  private filter: BiquadFilterNode
  private duck: GainNode
  private out: GainNode
  private riser: GainNode
  private noiseFilter: BiquadFilterNode
  private sub: OscillatorNode
  private sub2: OscillatorNode
  private tone: OscillatorNode
  private toneGain: GainNode
  private noise: AudioBufferSourceNode
  private started = false
  private src: MediaElementAudioSourceNode

  constructor(audio: HTMLAudioElement) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC({ latencyHint: 'interactive' })
    const c = this.ctx
    this.src = c.createMediaElementSource(audio)
    this.filter = c.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = 0.8
    this.filter.frequency.value = 300
    this.duck = c.createGain()
    this.duck.gain.value = 0
    this.out = c.createGain()
    this.out.gain.value = 0.8
    this.src.connect(this.filter).connect(this.duck).connect(this.out).connect(c.destination)

    // synthesised pull: filtered noise + a beating sub + a rising thin tone
    this.riser = c.createGain()
    this.riser.gain.value = 0
    const len = c.sampleRate * 2
    const buf = c.createBuffer(1, len, c.sampleRate)
    const d = buf.getChannelData(0)
    let b0 = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      b0 = 0.985 * b0 + 0.015 * w // brown-ish
      d[i] = b0 * 14
    }
    this.noise = c.createBufferSource()
    this.noise.buffer = buf
    this.noise.loop = true
    this.noiseFilter = c.createBiquadFilter()
    this.noiseFilter.type = 'bandpass'
    this.noiseFilter.Q.value = 0.9
    this.noiseFilter.frequency.value = 120
    const noiseGain = c.createGain()
    noiseGain.gain.value = 0.55
    this.noise.connect(this.noiseFilter).connect(noiseGain).connect(this.riser)

    this.sub = c.createOscillator()
    this.sub2 = c.createOscillator()
    this.sub.type = this.sub2.type = 'sine'
    this.sub.frequency.value = 42
    this.sub2.frequency.value = 43.7
    const subGain = c.createGain()
    subGain.gain.value = 0.5
    this.sub.connect(subGain)
    this.sub2.connect(subGain)
    subGain.connect(this.riser)

    this.tone = c.createOscillator()
    this.tone.type = 'sine'
    this.tone.frequency.value = 160
    this.toneGain = c.createGain()
    this.toneGain.gain.value = 0
    this.tone.connect(this.toneGain).connect(this.riser)
    this.riser.connect(this.out)
  }

  /** Output level (the player's volume / mute) – applied here so it works with the graph. */
  setLevel(v: number) {
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }

  async begin() {
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined)
    if (!this.started) {
      this.started = true
      this.noise.start()
      this.sub.start()
      this.sub2.start()
      this.tone.start()
    }
    this.progress(0.0001)
  }

  /** h = hold progress 0..1 */
  progress(h: number) {
    const t = this.ctx.currentTime
    const k = 0.06
    this.duck.gain.setTargetAtTime(0.32 + 0.68 * h * h, t, k)
    this.filter.frequency.setTargetAtTime(280 * Math.pow(75, h), t, k) // 280 Hz → 21 kHz
    this.riser.gain.setTargetAtTime(0.5 * Math.pow(h, 1.35), t, k)
    this.noiseFilter.frequency.setTargetAtTime(90 + 1500 * h * h, t, k)
    this.sub.frequency.setTargetAtTime(42 + 30 * h, t, k)
    this.sub2.frequency.setTargetAtTime(43.7 + 31 * h, t, k)
    this.tone.frequency.setTargetAtTime(150 + 650 * h * h, t, k)
    this.toneGain.gain.setTargetAtTime(0.1 * h * h, t, k)
  }

  /** the hole completed: open everything up and let the pull die away */
  finish() {
    const t = this.ctx.currentTime
    this.duck.gain.cancelScheduledValues(t)
    this.duck.gain.setTargetAtTime(1, t, 0.25)
    this.filter.frequency.cancelScheduledValues(t)
    this.filter.frequency.setTargetAtTime(21000, t, 0.35)
    this.riser.gain.cancelScheduledValues(t)
    this.riser.gain.setTargetAtTime(0.0001, t + 0.05, 0.28)
    this.toneGain.gain.setTargetAtTime(0, t, 0.12)
    // a soft low thump as the page tears open
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(70, t)
    o.frequency.exponentialRampToValueAtTime(30, t + 0.7)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    o.connect(g).connect(this.out)
    o.start(t)
    o.stop(t + 1)
  }

  /** released early: fade it all out (caller pauses the element afterwards) */
  fadeOut(ms = 380) {
    const t = this.ctx.currentTime
    const k = ms / 1000 / 3
    this.duck.gain.setTargetAtTime(0, t, k)
    this.riser.gain.setTargetAtTime(0, t, k)
  }

  dispose() {
    try {
      this.noise.stop()
      this.sub.stop()
      this.sub2.stop()
      this.tone.stop()
    } catch {
      /* not started */
    }
    this.src.disconnect()
    void this.ctx.close().catch(() => undefined)
  }
}
