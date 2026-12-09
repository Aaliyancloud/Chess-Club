// Gentle synthesized chess audio feedback using Web Audio API (no external mp3 dependencies)

class ChessSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.12, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // ignore audio context errors
    }
  }

  public move() {
    this.playTone(220, 0.07, 'triangle', 0.14);
    this.playTone(140, 0.05, 'sine', 0.1, 0.015);
  }

  public capture() {
    this.playTone(165, 0.11, 'sawtooth', 0.12);
    this.playTone(95, 0.09, 'triangle', 0.15, 0.01);
  }

  public check() {
    this.playTone(523.25, 0.12, 'sine', 0.12);
    this.playTone(659.25, 0.16, 'sine', 0.12, 0.06);
  }

  public success() {
    this.playTone(523.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.12, 0.09);
    this.playTone(783.99, 0.24, 'triangle', 0.14, 0.18);
  }

  public error() {
    this.playTone(190, 0.12, 'sawtooth', 0.09, 0);
    this.playTone(150, 0.16, 'sawtooth', 0.09, 0.09);
  }
}

export const chessAudio = new ChessSoundEngine();
