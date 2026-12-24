export class SoundEngine {
  ctx: AudioContext | null = null;
  sfxOn = true;
  bgmOn = true;
  bgmTimer: number | null = null;
  bgmStep = 0;
  fastMode = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleSFX(): boolean {
    this.sfxOn = !this.sfxOn;
    if (this.sfxOn) { this.unlock(); this.powerup(); }
    return this.sfxOn;
  }

  toggleBGM(): boolean {
    this.bgmOn = !this.bgmOn;
    if (this.bgmOn) { this.unlock(); this.startBGM(); }
    else this.stopBGM();
    return this.bgmOn;
  }

  setSuddenTempo(isFast: boolean) {
    if (this.fastMode === isFast) return;
    this.fastMode = isFast;
    if (this.bgmTimer !== null) {
      this.stopBGM();
      if (this.bgmOn) this.startBGM();
    }
  }

  startBGM() {
    if (!this.bgmOn || this.bgmTimer !== null) return;
    this.unlock();
    const melody = [
      523.25, 659.25, 783.99, 659.25, 880.00, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 1046.5, 880.00, 783.99, 0,
      698.46, 880.00, 783.99, 659.25, 587.33, 659.25, 523.25, 440.00,
      523.25, 659.25, 783.99, 880.00, 783.99, 659.25, 523.25, 0,
    ];
    const bass = [
      130.81, 0, 196.00, 0, 174.61, 0, 196.00, 0,
      130.81, 0, 164.81, 0, 196.00, 0, 146.83, 0,
    ];
    const stepMs = this.fastMode ? 128 : 165;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmOn || !this.ctx || this.ctx.state !== 'running') return;
      const mFreq = melody[this.bgmStep % melody.length];
      const bFreq = bass[this.bgmStep % bass.length];
      if (mFreq > 0) this._toneRaw('triangle', mFreq, mFreq, (stepMs / 1000) * 0.85, 0.032, 0);
      if (bFreq > 0) this._toneRaw('sine', bFreq, bFreq, (stepMs / 1000) * 0.9, 0.045, 0);
      this.bgmStep++;
    }, stepMs);
  }

  stopBGM() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private _toneRaw(type: OscillatorType, f0: number, f1: number, dur: number, gainPeak = 0.12, delay = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  private _tone(type: OscillatorType, f0: number, f1: number, dur: number, gainPeak = 0.12, delay = 0) {
    if (!this.sfxOn) return;
    this.unlock();
    this._toneRaw(type, f0, f1, dur, gainPeak, delay);
  }

  private _noise(dur: number, filterFreq = 600, gainPeak = 0.14, filterType: BiquadFilterType = 'lowpass') {
    if (!this.sfxOn) return;
    this.unlock();
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = filterType; filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    src.start(now); src.stop(now + dur + 0.02);
  }

  place() { this._tone('triangle', 260, 140, 0.09, 0.14); }

  boom(element = 'water') {
    if (element === 'water') {
      // Bouncy Bomber VNG water splash + bubble pop
      this._noise(0.24, 1100, 0.14, 'bandpass');
      this._tone('sine', 340, 95, 0.18, 0.15);
      this._tone('sine', 240, 520, 0.12, 0.09, 0.05);
    } else if (element === 'ice') {
      // Crisp icy crystal shatter
      this._noise(0.18, 2200, 0.12, 'highpass');
      this._tone('triangle', 1480, 740, 0.16, 0.11);
      this._tone('sine', 2100, 1180, 0.14, 0.08, 0.04);
    } else if (element === 'lightning') {
      // High-voltage electric zap crackle
      this._noise(0.2, 1800, 0.15, 'bandpass');
      this._tone('sawtooth', 880, 140, 0.14, 0.13);
      this._tone('square', 520, 960, 0.09, 0.09, 0.04);
    } else if (element === 'gold' || element === 'rainbow') {
      // Festive sparkle burst
      this._noise(0.22, 900, 0.13, 'bandpass');
      this._tone('triangle', 220, 60, 0.2, 0.13);
      [659, 880, 1175].forEach((f, i) => this._tone('sine', f, f * 1.15, 0.11, 0.07, i * 0.035));
    } else {
      // Classic fiery / boss boom
      this._noise(0.32, 340, 0.18, 'lowpass');
      this._tone('sawtooth', 140, 32, 0.28, 0.15);
    }
  }

  powerup() { [523, 659, 784, 1046].forEach((f, i) => this._tone('sine', f, f, 0.08, 0.1, i * 0.045)); }
  kick()    { this._tone('triangle', 180, 440, 0.11, 0.14); }
  bubble()  { this._tone('sine', 240, 580, 0.16, 0.14); this._tone('sine', 580, 380, 0.12, 0.1, 0.14); }
  pop()     { this._tone('sine', 620, 140, 0.12, 0.16); this._noise(0.08, 1200, 0.12); }
  rescue()  { [440, 554, 659, 880].forEach((f, i) => this._tone('triangle', f, f, 0.09, 0.12, i * 0.05)); }
  portal()  { this._tone('sine', 300, 1100, 0.22, 0.12); }
  fanfare() { [523, 659, 784, 1046, 1318].forEach((f, i) => this._tone('triangle', f, f, 0.14, 0.13, i * 0.08)); }
}
