import { PhysicsState } from './types';

export class ProceduralAudio {
  private ctx: AudioContext | null = null;
  private rollGain: GainNode | null = null;
  private rollFilter: BiquadFilterNode | null = null;
  private grindGain: GainNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initialized = true;

      // Create looping pink-ish noise buffer for urethane wheels & rail grind hiss
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.45;
      }

      // Rolling urethane hum
      const rollSrc = this.ctx.createBufferSource();
      rollSrc.buffer = noiseBuf;
      rollSrc.loop = true;
      this.rollFilter = this.ctx.createBiquadFilter();
      this.rollFilter.type = 'bandpass';
      this.rollFilter.frequency.value = 180;
      this.rollFilter.Q.value = 1.4;
      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0;
      rollSrc.connect(this.rollFilter);
      this.rollFilter.connect(this.rollGain);
      this.rollGain.connect(this.ctx.destination);
      rollSrc.start();

      // Metallic grind hiss
      const grindSrc = this.ctx.createBufferSource();
      grindSrc.buffer = noiseBuf;
      grindSrc.loop = true;
      this.grindFilter = this.ctx.createBiquadFilter();
      this.grindFilter.type = 'bandpass';
      this.grindFilter.frequency.value = 2600;
      this.grindFilter.Q.value = 4.2;
      this.grindGain = this.ctx.createGain();
      this.grindGain.gain.value = 0;
      grindSrc.connect(this.grindFilter);
      this.grindFilter.connect(this.grindGain);
      this.grindGain.connect(this.ctx.destination);
      grindSrc.start();
    } catch {
      // Ignore audio errors when autoplay/audio blocked
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.silenceContinuous();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public silenceContinuous(): void {
    if (!this.ctx || !this.rollGain || !this.grindGain) return;
    const t = this.ctx.currentTime;
    this.rollGain.gain.setTargetAtTime(0, t, 0.04);
    this.grindGain.gain.setTargetAtTime(0, t, 0.04);
  }

  public updateFromPhysics(state: PhysicsState, isPlaying: boolean): void {
    if (!this.ctx || !this.rollGain || !this.rollFilter || !this.grindGain) return;
    if (this.muted || !isPlaying) {
      this.silenceContinuous();
      return;
    }

    const t = this.ctx.currentTime;
    const isRolling = state.grounded && state.stance === 'riding' && state.speed > 0.6;
    const rollVol = isRolling ? Math.min(0.16, (state.speed / 20) * 0.16) : 0;
    this.rollGain.gain.setTargetAtTime(rollVol, t, 0.06);
    this.rollFilter.frequency.setTargetAtTime(140 + state.speed * 18, t, 0.08);

    const isGrinding = state.stance === 'grinding';
    const grindVol = isGrinding ? Math.min(0.22, 0.09 + (state.speed / 18) * 0.12) : 0;
    this.grindGain.gain.setTargetAtTime(grindVol, t, 0.03);

    if (state.events.jumped) this.playPop(0.95 + Math.random() * 0.12);
    if (state.events.pushed) this.playPush();
    if (state.events.trickTriggered) this.playWhoosh();
    if (state.events.landedIntensity > 0.08) this.playLand(state.events.landedIntensity);
    if (state.events.trickLanded) this.playTrickConfirm();
    if (state.events.bailed) this.playBail();
  }

  private playPop(pitchMul = 1): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * pitchMul, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  private playPush(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.08);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  private playWhoosh(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.12);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  private playLand(intensity: number): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    gain.gain.setValueAtTime(Math.min(0.28, 0.08 + intensity * 0.2), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  private playTrickConfirm(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, t); // D5
    osc.frequency.setValueAtTime(880, t + 0.06); // A5
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  private playBail(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.26);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public dispose(): void {
    this.silenceContinuous();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
