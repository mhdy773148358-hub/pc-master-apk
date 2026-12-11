import { hapticTap } from './HapticsEngine';

class AudioEngineClass {
  private ctx: AudioContext | null = null;
  private isMuted = false;
  private volume = 0.75;
  private activeMelodyTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setAudioSettings(volume: number, isMuted: boolean) {
    this.volume = Math.max(0, Math.min(1, volume));
    this.isMuted = isMuted;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainScale = 0.14,
    delaySec = 0,
  ) {
    if (this.isMuted || this.volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      const peak = Math.max(0.001, gainScale * this.volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore audio errors in restricted browser contexts
    }
  }

  /** Warm electric-piano / chime synthesizer voice with gentle lowpass filter & harmonic overtone */
  private playWarmVoice(
    freq: number,
    durationSec: number,
    gainScale = 0.14,
    delaySec = 0,
  ) {
    if (this.isMuted || this.volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + durationSec);

      const masterGain = ctx.createGain();
      const peak = Math.max(0.001, gainScale * this.volume);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.exponentialRampToValueAtTime(peak, now + 0.028);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      // Fundamental warm triangle + soft octave sine shimmer
      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.28, now);

      osc1.connect(filter);
      osc2.connect(subGain);
      subGain.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.04);
      osc2.stop(now + durationSec + 0.04);
    } catch {
      // Ignore audio errors in restricted browser contexts
    }
  }

  public playKeyClick() {
    hapticTap('light');
    this.playTone(280, 0.028, 'triangle', 0.055);
    this.playTone(980, 0.015, 'sine', 0.02, 0.004);
  }

  public playMouseClick() {
    hapticTap('light');
    this.playTone(580, 0.022, 'sine', 0.06);
  }

  /** Tactile laptop power-button chime + soft cooling-fan swell + ascending harmonic startup motif */
  public playPowerOn() {
    hapticTap('medium');
    // Tactile switch snap
    this.playTone(210, 0.035, 'triangle', 0.08, 0);
    // Warm rising startup chime (Cmaj9 shimmer)
    this.playWarmVoice(261.63, 0.55, 0.14, 0.06); // C4
    this.playWarmVoice(392.0, 0.65, 0.12, 0.16); // G4
    this.playWarmVoice(493.88, 0.75, 0.12, 0.28); // B4
    this.playWarmVoice(587.33, 0.9, 0.13, 0.42); // D5
    this.playWarmVoice(659.25, 1.1, 0.14, 0.56); // E5
  }

  /** Sweet melodic Windows startup music played when Windows finishes booting */
  public playStartupMusic() {
    // Warm bass foundation
    this.playWarmVoice(130.81, 1.8, 0.11, 0.0); // C3
    this.playWarmVoice(174.61, 1.8, 0.1, 1.15); // F3
    this.playWarmVoice(196.0, 2.2, 0.11, 2.25); // G3

    // Sweet singing arpeggiated melody
    const melody: Array<[number, number, number, number]> = [
      [523.25, 0.55, 0.14, 0.05], // C5
      [659.25, 0.55, 0.14, 0.28], // E5
      [783.99, 0.65, 0.15, 0.52], // G5
      [987.77, 0.85, 0.14, 0.78], // B5
      [880.0, 0.6, 0.14, 1.18], // A5
      [783.99, 0.6, 0.13, 1.48], // G5
      [698.46, 0.65, 0.13, 1.78], // F5
      [783.99, 0.95, 0.15, 2.28], // G5
      [1046.5, 1.45, 0.16, 2.62], // C6 resolution
    ];
    melody.forEach(([freq, dur, gain, delay]) => {
      this.playWarmVoice(freq, dur, gain, delay);
    });
  }

  /** Bright, gentle chord when signing into the Desktop */
  public playDesktopWelcome() {
    this.playWarmVoice(392.0, 0.5, 0.12, 0); // G4
    this.playWarmVoice(523.25, 0.65, 0.14, 0.09); // C5
    this.playWarmVoice(659.25, 0.85, 0.14, 0.18); // E5
    this.playWarmVoice(783.99, 1.05, 0.14, 0.28); // G5
  }

  public playPowerOff() {
    this.playWarmVoice(659.25, 0.35, 0.12, 0);
    this.playWarmVoice(523.25, 0.4, 0.11, 0.15);
    this.playWarmVoice(392.0, 0.5, 0.1, 0.32);
    this.playWarmVoice(261.63, 0.7, 0.1, 0.5);
  }

  public playChargerPlug() {
    this.playTone(480, 0.08, 'sine', 0.1, 0);
    this.playTone(640, 0.14, 'sine', 0.1, 0.07);
  }

  public playUsbPlug() {
    this.playTone(523.25, 0.09, 'triangle', 0.11, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.11, 0.08);
    this.playTone(783.99, 0.15, 'triangle', 0.12, 0.16);
  }

  public playUsbUnplug() {
    this.playTone(659.25, 0.09, 'triangle', 0.1, 0);
    this.playTone(440, 0.16, 'triangle', 0.1, 0.08);
  }

  public playError() {
    hapticTap('error');
    this.playTone(210, 0.14, 'sawtooth', 0.09, 0);
    this.playTone(170, 0.22, 'sawtooth', 0.09, 0.14);
  }

  public playSuccess() {
    hapticTap('success');
    this.playWarmVoice(523.25, 0.2, 0.13, 0);
    this.playWarmVoice(659.25, 0.24, 0.13, 0.1);
    this.playWarmVoice(783.99, 0.42, 0.15, 0.2);
  }

  public playNotification() {
    this.playWarmVoice(587.33, 0.24, 0.12, 0); // D5
    this.playWarmVoice(880.0, 0.42, 0.13, 0.11); // A5
  }

  public playRecycle() {
    this.playTone(340, 0.06, 'triangle', 0.09, 0);
    this.playTone(220, 0.12, 'triangle', 0.08, 0.05);
  }

  public startAmbientTrack(trackIndex = 0) {
    this.stopAmbientTrack();
    const notesByTrack = [
      [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63],
      [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23],
    ];
    const scale = notesByTrack[trackIndex % notesByTrack.length];
    let step = 0;

    const trigger = () => {
      this.playWarmVoice(scale[step % scale.length], 0.52, 0.09);
      step += 1;
    };
    trigger();
    this.activeMelodyTimer = window.setInterval(trigger, 460);
  }

  public stopAmbientTrack() {
    if (this.activeMelodyTimer !== null) {
      window.clearInterval(this.activeMelodyTimer);
      this.activeMelodyTimer = null;
    }
  }
}

export const AudioEngine = new AudioEngineClass();
