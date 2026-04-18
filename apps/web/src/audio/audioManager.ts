// Phase 3: Layered ambient audio mixer + creature voice playback via Web Audio API
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  async init(): Promise<void> {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 1.0;
    this.master.connect(this.ctx.destination);
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  /** Shared master bus — voice engine and ambient layers should connect here */
  getMaster(): GainNode | null {
    return this.master;
  }

  setMasterVolume(v: number): void {
    if (this.master) this.master.gain.value = Math.max(0, Math.min(1, v));
  }

  dispose(): void {
    this.master?.disconnect();
    this.master = null;
    this.ctx?.close();
    this.ctx = null;
  }
}
