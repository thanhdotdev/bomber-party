interface MapBGMTheme {
  melody: number[];
  bass: number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  stepMs: number;
}

const MAP_BGM: Record<string, MapBGMTheme> = {
  classic: {
    leadWave: 'triangle', bassWave: 'sine', stepMs: 165,
    melody: [
      523.25, 659.25, 783.99, 659.25, 880.00, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 1046.5, 880.00, 783.99, 0,
    ],
    bass: [130.81, 0, 196.00, 0, 174.61, 0, 196.00, 0],
  },
  ice: {
    // Twinkling crystalline Noel / Winter chimes!
    leadWave: 'sine', bassWave: 'triangle', stepMs: 175,
    melody: [
      659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0,
      659.25, 783.99, 523.25, 587.33, 659.25, 0, 1046.5, 0,
    ],
    bass: [261.63, 0, 196.00, 0, 174.61, 0, 196.00, 0],
  },
  pirate: {
    // Swashbuckling sea-shanty adventure bounce!
    leadWave: 'triangle', bassWave: 'sawtooth', stepMs: 155,
    melody: [
      440.00, 523.25, 587.33, 587.33, 587.33, 659.25, 698.46, 698.46,
      698.46, 783.99, 659.25, 659.25, 587.33, 523.25, 587.33, 0,
    ],
    bass: [146.83, 0, 220.00, 0, 174.61, 0, 130.81, 0],
  },
  desert: {
    // Exotic harmonic minor desert temple melody!
    leadWave: 'triangle', bassWave: 'sine', stepMs: 170,
    melody: [
      440.00, 466.16, 554.37, 587.33, 659.25, 587.33, 554.37, 466.16,
      440.00, 554.37, 659.25, 698.46, 880.00, 698.46, 659.25, 0,
    ],
    bass: [110.00, 0, 164.81, 0, 110.00, 0, 146.83, 0],
  },
  factory: {
    // Punchy industrial arcade synth groove!
    leadWave: 'square', bassWave: 'sawtooth', stepMs: 150,
    melody: [
      329.63, 0, 392.00, 440.00, 0, 392.00, 329.63, 293.66,
      329.63, 440.00, 493.88, 587.33, 523.25, 493.88, 440.00, 0,
    ],
    bass: [110.00, 110.00, 0, 130.81, 146.83, 0, 164.81, 0],
  },
  jungle: {
    // Playful tropical syncopated groove!
    leadWave: 'triangle', bassWave: 'sine', stepMs: 160,
    melody: [
      587.33, 659.25, 783.99, 0, 880.00, 783.99, 659.25, 783.99,
      587.33, 0, 523.25, 587.33, 659.25, 783.99, 880.00, 0,
    ],
    bass: [146.83, 0, 196.00, 146.83, 0, 196.00, 130.81, 0],
  },
  lego: {
    // Bright playful toy-box arcade theme!
    leadWave: 'triangle', bassWave: 'triangle', stepMs: 155,
    melody: [
      523.25, 659.25, 783.99, 1046.5, 880.00, 783.99, 659.25, 783.99,
      698.46, 880.00, 783.99, 659.25, 587.33, 783.99, 523.25, 0,
    ],
    bass: [130.81, 0, 196.00, 0, 174.61, 0, 196.00, 0],
  },
};

export class SoundEngine {
  ctx: AudioContext | null = null;
  sfxOn = true;
  bgmOn = true;
  bgmTimer: number | null = null;
  bgmStep = 0;
  fastMode = false;
  mapTheme = 'classic';
  private wasPlayingBeforeHide = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
  }

  private handleVisibility = () => {
    if (document.visibilityState === 'hidden') {
      this.wasPlayingBeforeHide = this.bgmTimer !== null;
      this.stopBGM();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (document.visibilityState === 'visible') {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.wasPlayingBeforeHide && this.bgmOn) {
        this.startBGM();
      }
      this.wasPlayingBeforeHide = false;
    }
  };

  setSFX(on: boolean) {
    this.sfxOn = on;
  }

  setBGM(on: boolean) {
    this.bgmOn = on;
    if (!on) this.stopBGM();
  }

  dispose() {
    this.stopBGM();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibility);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  haptic(pattern: number | number[]) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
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

  setMapTheme(mapId: string) {
    const next = MAP_BGM[mapId] ? mapId : 'classic';
    if (next === this.mapTheme) return;
    this.mapTheme = next;
    if (this.bgmTimer !== null) {
      this.stopBGM();
      if (this.bgmOn) this.startBGM();
    }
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
    const theme = MAP_BGM[this.mapTheme] || MAP_BGM.classic;
    const stepMs = this.fastMode ? Math.round(theme.stepMs * 0.76) : theme.stepMs;
    const leadGain = theme.leadWave === 'square' ? 0.018 : 0.028;
    const bassGain = theme.bassWave === 'sawtooth' ? 0.022 : 0.04;

    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmOn || !this.ctx || this.ctx.state !== 'running') return;
      const mFreq = theme.melody[this.bgmStep % theme.melody.length];
      const bFreq = theme.bass[this.bgmStep % theme.bass.length];
      if (mFreq > 0) this._toneRaw(theme.leadWave, mFreq, mFreq, (stepMs / 1000) * 0.82, leadGain, 0);
      if (bFreq > 0) this._toneRaw(theme.bassWave, bFreq, bFreq, (stepMs / 1000) * 0.88, bassGain, 0);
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

  place() {
    this.haptic(12);
    this._tone('triangle', 260, 140, 0.09, 0.14);
  }

  boom(element = 'water') {
    this.haptic(22);
    if (element === 'water') {
      this._noise(0.24, 1100, 0.14, 'bandpass');
      this._tone('sine', 340, 95, 0.18, 0.15);
      this._tone('sine', 240, 520, 0.12, 0.09, 0.05);
    } else if (element === 'ice') {
      this._noise(0.18, 2200, 0.12, 'highpass');
      this._tone('triangle', 1480, 740, 0.16, 0.11);
      this._tone('sine', 2100, 1180, 0.14, 0.08, 0.04);
    } else if (element === 'lightning') {
      this._noise(0.2, 1800, 0.15, 'bandpass');
      this._tone('sawtooth', 880, 140, 0.14, 0.13);
      this._tone('square', 520, 960, 0.09, 0.09, 0.04);
    } else if (element === 'gold' || element === 'rainbow') {
      this._noise(0.22, 900, 0.13, 'bandpass');
      this._tone('triangle', 220, 60, 0.2, 0.13);
      [659, 880, 1175].forEach((f, i) => this._tone('sine', f, f * 1.15, 0.11, 0.07, i * 0.035));
    } else {
      this._noise(0.32, 340, 0.18, 'lowpass');
      this._tone('sawtooth', 140, 32, 0.28, 0.15);
    }
  }

  countdownBeep(n: number) {
    const freq = n === 1 ? 660 : 520;
    this._tone('triangle', freq, freq, 0.12, 0.13);
  }

  countdownGo() {
    this.haptic([15, 25, 30]);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone('triangle', f, f, 0.14, 0.12, i * 0.04));
  }

  powerup() {
    this.haptic(14);
    [523, 659, 784, 1046].forEach((f, i) => this._tone('sine', f, f, 0.08, 0.1, i * 0.045));
  }

  kick()    { this._tone('triangle', 180, 440, 0.11, 0.14); }
  bubble()  { this.haptic([24, 30, 24]); this._tone('sine', 240, 580, 0.16, 0.14); this._tone('sine', 580, 380, 0.12, 0.1, 0.14); }
  pop()     { this.haptic(35); this._tone('sine', 620, 140, 0.12, 0.16); this._noise(0.08, 1200, 0.12); }
  rescue()  { [440, 554, 659, 880].forEach((f, i) => this._tone('triangle', f, f, 0.09, 0.12, i * 0.05)); }
  portal()  { this._tone('sine', 300, 1100, 0.22, 0.12); }
  callout() { this._tone('sine', 660, 880, 0.09, 0.1); this._tone('sine', 880, 1046, 0.09, 0.09, 0.06); }

  fanfare() {
    this.haptic([20, 40, 20, 40, 50]);
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0].forEach((f, i) =>
      this._tone('triangle', f, f, 0.16, 0.12, i * 0.07),
    );
    // Soft celebratory applause shimmer
    this._noise(0.45, 2400, 0.06, 'bandpass');
  }
}
