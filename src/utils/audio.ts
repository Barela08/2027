// Supports both Admin-uploaded/linked song (HTML5 Audio) and fallback Web Audio music-box chime.

class SurpriseAudioController {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private playing = false;
  private masterGain: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private currentSongUrl = '';

  private readonly notes = [
    587.33, 440.0, 554.37, 493.88,
    369.99, 440.0, 493.88, 369.99,
    392.0, 493.88, 587.33, 440.0,
    440.0, 554.37, 659.25, 587.33,
  ];

  setSongUrl(url: string): void {
    const trimmed = (url || '').trim();
    if (trimmed === this.currentSongUrl) return;
    this.currentSongUrl = trimmed;

    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
    }

    if (trimmed && typeof Audio !== 'undefined') {
      const el = new Audio(trimmed);
      el.loop = true;
      el.volume = 0.55;
      el.preload = 'auto';
      this.audioEl = el;
      if (this.playing) {
        this.stopSynth();
        void el.play().catch(() => {
          this.startSynth();
        });
      }
    } else {
      this.audioEl = null;
      if (this.playing) {
        this.startSynth();
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.08;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private playBell(freq: number, ctx: AudioContext, destination: AudioNode) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.12;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.32, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 1.9);
    overtone.stop(now + 1.9);
  }

  private startSynth(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (this.timer !== null) return;

    const tick = () => {
      if (!this.playing || !this.ctx || !this.masterGain) return;
      if (this.ctx.state !== 'running') return;
      const freq = this.notes[this.step % this.notes.length];
      this.playBell(freq, this.ctx, this.masterGain);
      if (this.step % 4 === 0) {
        this.playBell(freq / 2, this.ctx, this.masterGain);
      }
      this.step += 1;
    };

    tick();
    this.timer = window.setInterval(tick, 680);
  }

  private stopSynth(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  start(): boolean {
    this.playing = true;
    if (this.audioEl && this.currentSongUrl) {
      this.stopSynth();
      void this.audioEl.play().catch(() => {
        // Browser may require first touch; ensurePlaying() retries seamlessly
      });
      return true;
    }
    this.startSynth();
    return true;
  }

  ensurePlaying(): void {
    this.playing = true;
    if (this.audioEl && this.currentSongUrl) {
      if (this.audioEl.paused) {
        this.stopSynth();
        void this.audioEl.play().catch(() => {
          this.startSynth();
        });
      }
      return;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.timer === null) {
      this.startSynth();
    }
  }

  stop(): void {
    this.playing = false;
    this.stopSynth();
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  isPlaying(): boolean {
    return this.playing;
  }
}

export const musicBox = new SurpriseAudioController();
