class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
  ): void {
    if (this.muted) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Classic Indonesian minimarket "Ding-Dong" entrance bell
  public playDoorChime(): void {
    this.playTone(659.25, 0.24, 'triangle', 0.07, 0);
    this.playTone(523.25, 0.34, 'triangle', 0.07, 0.16);
  }

  public playPickup(): void {
    this.playTone(440, 0.08, 'sine', 0.06, 0);
    this.playTone(587.33, 0.1, 'sine', 0.06, 0.05);
  }

  public playScannerBeep(): void {
    this.playTone(2180, 0.09, 'square', 0.035, 0);
  }

  public playCashRegister(): void {
    this.playTone(1046.5, 0.12, 'triangle', 0.07, 0);
    this.playTone(1318.5, 0.14, 'triangle', 0.07, 0.08);
    this.playTone(1567.98, 0.22, 'triangle', 0.08, 0.16);
  }

  public playVipFanfare(): void {
    this.playTone(523.25, 0.14, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.08, 0.1);
    this.playTone(783.99, 0.14, 'triangle', 0.08, 0.2);
    this.playTone(1046.5, 0.32, 'triangle', 0.09, 0.3);
  }

  public playRushBoost(): void {
    this.playTone(440, 0.12, 'sawtooth', 0.04, 0);
    this.playTone(554.37, 0.12, 'sawtooth', 0.04, 0.09);
    this.playTone(659.25, 0.12, 'sawtooth', 0.04, 0.18);
    this.playTone(880, 0.26, 'sawtooth', 0.05, 0.27);
  }
}

export const soundSynth = new SoundSynth();
