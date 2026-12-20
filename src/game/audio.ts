import { WeaponId } from './types';

/**
 * Procedural Web Audio API synthesizer for realistic FPS audio
 * with zero external audio file dependencies.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceStarted = false;
  private volume = 0.72;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambienceStarted && this.ctx && this.masterGain) {
      this.startAmbience();
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private startAmbience() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    this.ambienceStarted = true;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.05, now);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    this.ambienceGain = g;

    const scheduleRumble = () => {
      if (this.ctx && this.ctx.state === 'running' && Math.random() < 0.65) {
        this.playDistantBoom();
      }
      window.setTimeout(scheduleRumble, 6500 + Math.random() * 9000);
    };
    window.setTimeout(scheduleRumble, 4500);
  }

  public setAmbienceActive(active: boolean) {
    if (!this.ambienceGain || !this.ctx) return;
    this.ambienceGain.gain.setTargetAtTime(active ? 0.055 : 0.025, this.ctx.currentTime, 0.4);
  }

  private playDistantBoom() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, t);
    filter.frequency.exponentialRampToValueAtTime(45, t + 1.4);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.65);
  }

  public playGunshot(weapon: WeaponId, distance = 0) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const atten = distance <= 0 ? 1 : Math.max(0.04, 1 / (1 + distance * 0.075));
    const t = this.ctx.currentTime;

    // 1. Suppressed / braked transient crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = weapon === 'sniper' ? 920 : weapon === 'ar' ? 1480 : 1920;
    const duration = weapon === 'sniper' ? 0.36 : weapon === 'ar' ? 0.13 : 0.11;
    filter.frequency.setValueAtTime(baseFreq * (0.94 + Math.random() * 0.12), t);
    filter.frequency.exponentialRampToValueAtTime(210, t + duration);
    filter.Q.value = weapon === 'sniper' ? 0.68 : 0.92;

    const nGain = this.ctx.createGain();
    const peak = (weapon === 'sniper' ? 0.68 : weapon === 'ar' ? 0.42 : 0.33) * atten;
    nGain.gain.setValueAtTime(peak, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + duration + 0.02);

    // 2. Sub-bass chest punch
    const osc = this.ctx.createOscillator();
    osc.type = weapon === 'sniper' ? 'sawtooth' : 'triangle';
    const startHz = weapon === 'sniper' ? 165 : weapon === 'ar' ? 195 : 235;
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + (weapon === 'sniper' ? 0.24 : 0.08));

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime((weapon === 'sniper' ? 0.58 : 0.32) * atten, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + (weapon === 'sniper' ? 0.25 : 0.09));

    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.27);

    // 3. Sniper desert canyon echo tail
    if (weapon === 'sniper' && atten > 0.12) {
      const tail = this.ctx.createBufferSource();
      tail.buffer = this.noiseBuffer;
      const tailFilter = this.ctx.createBiquadFilter();
      tailFilter.type = 'lowpass';
      tailFilter.frequency.setValueAtTime(680, t + 0.08);
      tailFilter.frequency.exponentialRampToValueAtTime(125, t + 0.92);
      const tGain = this.ctx.createGain();
      tGain.gain.setValueAtTime(0.001, t);
      tGain.gain.linearRampToValueAtTime(0.24 * atten, t + 0.07);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.98);
      tail.connect(tailFilter);
      tailFilter.connect(tGain);
      tGain.connect(this.masterGain);
      tail.start(t);
      tail.stop(t + 1.02);
    }
  }

  public playBoltCycle() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const clack = (offset: number, f1: number, f2: number, gVal: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f1, t + offset);
      osc.frequency.exponentialRampToValueAtTime(f2, t + offset + 0.055);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f1 * 1.3;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gVal, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.06);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + 0.07);
    };
    clack(0.0, 880, 480, 0.14);
    clack(0.16, 1120, 620, 0.16);
  }

  public playReload(weapon: WeaponId) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const click = (offset: number, freq: number, dur = 0.045, gain = 0.14) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, t + offset + dur);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq * 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      osc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      osc.start(t + offset);
      osc.stop(t + offset + dur + 0.01);
    };

    if (weapon === 'pistol') {
      click(0.16, 520, 0.04, 0.14);
      click(0.58, 690, 0.05, 0.17);
      click(0.86, 980, 0.055, 0.19);
    } else if (weapon === 'sniper') {
      click(0.28, 390, 0.06, 0.16);
      click(1.05, 510, 0.06, 0.17);
      click(1.65, 820, 0.07, 0.19);
      click(1.92, 1120, 0.06, 0.21);
    } else {
      click(0.25, 440, 0.05, 0.15);
      click(0.95, 650, 0.055, 0.18);
      click(1.38, 1020, 0.065, 0.2);
    }
  }

  public playSlide() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(750, t);
    f.frequency.exponentialRampToValueAtTime(240, t + 0.48);
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.52);
  }

  public playEmptyClick() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  public playFootstep(sprinting: boolean) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(sprinting ? 500 : 340, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(sprinting ? 0.11 : 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.085);
  }

  public playHitMarker(kind: 'hit' | 'headshot' | 'kill') {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    if (kind === 'headshot') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1950, t);
      osc.frequency.exponentialRampToValueAtTime(1320, t + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'kill' ? 1200 : 1650, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(kind === 'kill' ? 0.25 : 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playPlayerHurt() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playExplosion(distance = 0) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const atten = distance <= 0 ? 1 : Math.max(0.1, 1 / (1 + distance * 0.04));
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(65, t + 1.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.85 * atten, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.25);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.6);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.65 * atten, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.7);
  }
}

export const soundEngine = new SoundEngine();
