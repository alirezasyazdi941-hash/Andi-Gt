import { VehicleInput } from './VehiclePhysics';

export interface TouchControlState {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  boost: boolean;
}

/**
 * Handles keyboard (WASD / Arrows / Space / Shift / C / G / R / L / Esc)
 * and multi-touch mobile controls, plus procedural Web Audio engine/tire synthesis.
 */
export class VehicleController {
  private keys = new Set<string>();
  public touchState: TouchControlState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    boost: false,
  };

  private audioCtx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  public audioEnabled = false;

  constructor(
    private readonly callbacks: {
      onCycleCamera: () => void;
      onResetVehicle: () => void;
      onTogglePause: () => void;
      onToggleHeadlights: () => void;
      onToggleGeometricMode: () => void;
    }
  ) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);

    if (e.repeat) return;
    if (code === 'KeyC') this.callbacks.onCycleCamera();
    else if (code === 'KeyR') this.callbacks.onResetVehicle();
    else if (code === 'Escape') this.callbacks.onTogglePause();
    else if (code === 'KeyL') this.callbacks.onToggleHeadlights();
    else if (code === 'KeyG') this.callbacks.onToggleGeometricMode();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public getInput(): VehicleInput {
    const kbThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const kbHandbrake = this.keys.has('Space');
    const kbBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    return {
      throttle: Math.max(kbThrottle, this.touchState.throttle),
      brake: Math.max(kbBrake, this.touchState.brake),
      steer: Math.max(-1, Math.min(1, kbLeft - kbRight + this.touchState.steer)),
      handbrake: kbHandbrake || this.touchState.handbrake,
      boost: kbBoost || this.touchState.boost,
    };
  }

  public setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    if (enabled) {
      this.ensureAudioInitialized();
      if (this.audioCtx?.state === 'suspended') {
        void this.audioCtx.resume();
      }
      if (this.engineGain) {
        this.engineGain.gain.value = 0.055;
      }
    } else {
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.screechGain) this.screechGain.gain.value = 0;
    }
  }

  private ensureAudioInitialized(): void {
    if (this.audioCtx) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx = new Ctx();

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 280;

      this.engineGain = this.audioCtx.createGain();
      this.engineGain.gain.value = 0.055;

      this.engineOsc = this.audioCtx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 48;

      this.engineSubOsc = this.audioCtx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 24;

      this.engineOsc.connect(filter);
      this.engineSubOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.audioCtx.destination);
      this.engineOsc.start();
      this.engineSubOsc.start();

      const bufSize = this.audioCtx.sampleRate;
      const noiseBuf = this.audioCtx.createBuffer(1, bufSize, this.audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noiseSrc = this.audioCtx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const bandpass = this.audioCtx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1150;
      bandpass.Q.value = 6.5;

      this.screechGain = this.audioCtx.createGain();
      this.screechGain.gain.value = 0;

      noiseSrc.connect(bandpass);
      bandpass.connect(this.screechGain);
      this.screechGain.connect(this.audioCtx.destination);
      noiseSrc.start();
    } catch {
      // Ignore if AudioContext blocked
    }
  }

  public updateAudio(rpm: number, driftIntensity: number, paused: boolean): void {
    if (
      !this.audioEnabled ||
      !this.audioCtx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineGain ||
      !this.screechGain
    ) {
      return;
    }
    if (paused) {
      this.engineGain.gain.value = 0;
      this.screechGain.gain.value = 0;
      return;
    }
    const baseFreq = 32 + (rpm / 6800) * 120;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, this.audioCtx.currentTime, 0.04);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, this.audioCtx.currentTime, 0.04);
    this.engineGain.gain.setTargetAtTime(
      0.05 + (rpm / 6800) * 0.045,
      this.audioCtx.currentTime,
      0.05
    );
    this.screechGain.gain.setTargetAtTime(driftIntensity * 0.065, this.audioCtx.currentTime, 0.04);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
