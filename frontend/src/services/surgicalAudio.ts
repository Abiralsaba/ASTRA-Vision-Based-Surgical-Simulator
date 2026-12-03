/**
 * Procedural Web Audio API surgical acoustic cue synthesizer.
 * Zero external MP3/WAV dependencies; respects mute toggle and browser autoplay policies.
 */
class SurgicalAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freqHz: number, durationSec: number, type: OscillatorType, gainPeak: number, delaySec = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqHz, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Crisp sterile latch click when grab ownership locks */
  playGrabClick(): void {
    this.tone(720, 0.055, 'triangle', 0.08);
    this.tone(1140, 0.04, 'sine', 0.05, 0.015);
  }

  /** Soft harmonic surgical chime on target seated / handoff / checkpoint */
  playObjectiveChime(): void {
    this.tone(587.33, 0.14, 'sine', 0.07);
    this.tone(880, 0.18, 'sine', 0.06, 0.06);
  }

  /** Controlled warning double-pulse on vascular breach / wall contact / over-strain */
  playAlertTone(): void {
    this.tone(310, 0.11, 'sawtooth', 0.05);
    this.tone(245, 0.14, 'sawtooth', 0.045, 0.09);
  }

  /** Uplifting chord on full module completion */
  playSessionComplete(): void {
    this.tone(523.25, 0.22, 'sine', 0.07, 0);
    this.tone(659.25, 0.22, 'sine', 0.07, 0.08);
    this.tone(783.99, 0.3, 'sine', 0.07, 0.16);
    this.tone(1046.5, 0.36, 'sine', 0.06, 0.24);
  }
}

export const surgicalAudio = new SurgicalAudioEngine();
