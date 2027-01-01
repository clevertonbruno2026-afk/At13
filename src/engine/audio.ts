/**
 * Synthesized stadium atmosphere, crowd chants, ball kicks, and match SFX via Web Audio API.
 */
class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  // Persistent ambient crowd bed nodes
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdActive = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopCrowdAmbience();
    } else if (this.crowdActive) {
      this.startCrowdAmbience();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private makePinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  /** Continuous subtle stadium murmuring bed during a live match. */
  public startCrowdAmbience(): void {
    this.crowdActive = true;
    const ctx = this.ensureContext();
    if (!ctx || this.crowdSource) return;

    const buffer = this.makePinkNoiseBuffer(ctx, 4.0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);
    filter.Q.setValueAtTime(0.6, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.8);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.crowdSource = source;
    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  /** Smoothly adjusts stadium volume & tone based on match intensity (0..1). */
  public setCrowdExcitement(level: number): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter || this.muted) return;
    const clamped = Math.max(0, Math.min(1, level));
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.linearRampToValueAtTime(0.042 + clamped * 0.068, now + 0.35);
    this.crowdFilter.frequency.cancelScheduledValues(now);
    this.crowdFilter.frequency.linearRampToValueAtTime(480 + clamped * 380, now + 0.35);
  }

  public stopCrowdAmbience(): void {
    if (this.crowdSource) {
      try {
        this.crowdSource.stop();
        this.crowdSource.disconnect();
      } catch {
        // already stopped
      }
      this.crowdSource = null;
      this.crowdFilter = null;
      this.crowdGain = null;
    }
  }

  /** Rhythmic stadium crowd chant ("Olê / Ô-ô-ô!" + claps). */
  public playCrowdChant(intensity: 'normal' | 'loud' = 'normal'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = intensity === 'loud' ? 0.095 : 0.058;

    // 4 rhythmic chanting swells + stadium claps
    [0, 0.48, 0.96, 1.5].forEach((offset, i) => {
      const start = now + offset;
      const dur = i === 3 ? 0.72 : 0.38;

      // Vowel-like formant noise chant
      const buf = this.makePinkNoiseBuffer(ctx, dur + 0.08);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(i % 2 === 0 ? 460 : 590, start);
      f1.Q.setValueAtTime(2.6, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(vol * 1.4, start + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      src.connect(f1);
      f1.connect(g);
      g.connect(ctx.destination);
      src.start(start);
      src.stop(start + dur + 0.04);

      // Crowd clapping pulse
      if (i < 3) {
        const cBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.055), ctx.sampleRate);
        const cd = cBuf.getChannelData(0);
        for (let k = 0; k < cd.length; k++) {
          cd[k] = (Math.random() * 2 - 1) * Math.exp(-k / (cd.length * 0.25));
        }
        const cSrc = ctx.createBufferSource();
        cSrc.buffer = cBuf;
        const cFilt = ctx.createBiquadFilter();
        cFilt.type = 'bandpass';
        cFilt.frequency.setValueAtTime(1400, start + 0.22);
        cFilt.Q.setValueAtTime(1.2, start + 0.22);
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(vol * 0.85, start + 0.22);
        cSrc.connect(cFilt);
        cFilt.connect(cGain);
        cGain.connect(ctx.destination);
        cSrc.start(start + 0.22);
      }
    });
  }

  /** Dramatic "Uuuuuh!" crowd groan on shots off target, saves, or blocked free kicks. */
  public playCrowdOoh(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.88;
    const buf = this.makePinkNoiseBuffer(ctx, dur + 0.1);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Crowd boo / protest on harsh fouls, red cards, or cancelled VAR goals. */
  public playCrowdBoo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 1.1;
    const buf = this.makePinkNoiseBuffer(ctx, dur + 0.08);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(410, now);
    filter.frequency.linearRampToValueAtTime(300, now + dur);
    filter.Q.setValueAtTime(2.4, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Subtle realistic leather ball kick thud. */
  public playKick(power: 'soft' | 'hard' = 'soft'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const startFreq = power === 'hard' ? 175 : 135;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (power === 'hard' ? 0.1 : 0.065));

    const vol = power === 'hard' ? 0.14 : 0.055;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (power === 'hard' ? 0.11 : 0.07));

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Satisfying net ripple swish when the ball hits the back of the net. */
  public playNetSwish(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.24;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + dur);
    filter.Q.setValueAtTime(1.1, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  /** Resonant metallic clang when a shot hits the goalpost or crossbar! */
  public playPostClang(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [340, 695, 1180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.55);
      g.gain.setValueAtTime(i === 0 ? 0.14 : 0.075 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);
    });
  }

  /** Crisp turf slide / ball-winning tackle sound. */
  public playTackle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.14;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(880, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  public playWhistle(double = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const blow = (startOffset: number, dur: number) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2880, ctx.currentTime + startOffset);
      lfo.frequency.setValueAtTime(42, ctx.currentTime + startOffset);
      lfoGain.gain.setValueAtTime(110, ctx.currentTime + startOffset);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + startOffset + 0.02);
      gain.gain.setValueAtTime(0.055, ctx.currentTime + startOffset + dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      lfo.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + dur + 0.02);
      lfo.stop(ctx.currentTime + startOffset + dur + 0.02);
    };

    blow(0, 0.28);
    if (double) blow(0.36, 0.42);
  }

  public playGoalCheer(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Massive roaring stadium noise swell
    const bufferSize = Math.floor(ctx.sampleRate * 2.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.55;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(580, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1350, ctx.currentTime + 0.35);
    filter.frequency.exponentialRampToValueAtTime(520, ctx.currentTime + 2.1);
    filter.Q.setValueAtTime(0.8, ctx.currentTime);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, ctx.currentTime);
    nGain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.14);
    nGain.gain.setValueAtTime(0.14, ctx.currentTime + 0.9);
    nGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + 2.2);

    // Subtle triumphant stadium chord
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.06);
      g.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.06);
      g.gain.linearRampToValueAtTime(0.048, ctx.currentTime + idx * 0.06 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.95);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.06);
      osc.stop(ctx.currentTime + 1.0);
    });

    // Follow-up celebratory chant swell
    setTimeout(() => {
      if (!this.muted) this.playCrowdChant('loud');
    }, 650);
  }
}

export const sound = new SoundManager();
