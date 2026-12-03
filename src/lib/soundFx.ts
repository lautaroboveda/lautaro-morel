class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxMuted: boolean = false;
  private musicMuted: boolean = false;

  private masterMusicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicPlaying: boolean = false;
  private stepIndex: number = 0;

  constructor() {
    try {
      const legacyMuted = localStorage.getItem('mesa_arcade_muted') === '1';
      const storedSfx = localStorage.getItem('laugames_sfx_muted');
      const storedMusic = localStorage.getItem('laugames_music_muted');
      this.sfxMuted = storedSfx !== null ? storedSfx === '1' : legacyMuted;
      this.musicMuted = storedMusic !== null ? storedMusic === '1' : legacyMuted;
    } catch {
      this.sfxMuted = false;
      this.musicMuted = false;
    }
  }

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
    if (this.ctx && !this.noiseBuffer) {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  setSfxMuted(next: boolean): void {
    this.sfxMuted = next;
    try {
      localStorage.setItem('laugames_sfx_muted', next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  setMusicMuted(next: boolean): void {
    this.musicMuted = next;
    try {
      localStorage.setItem('laugames_music_muted', next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (next) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
  }

  unlockAndAutoStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.musicMuted && !this.musicPlaying) {
      this.startMusic();
    }
  }

  startMusic(): void {
    if (this.musicMuted || this.musicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 0.65);
    master.connect(ctx.destination);
    this.masterMusicGain = master;

    // Cyber echo bus for sharp arpeggiator & lead plucks
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.19;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2100;

    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(master);

    this.musicPlaying = true;
    this.stepIndex = 0;

    // Dark E-Phrygian / Minor Hacker Thriller Progression (4 bars x 16 sixteenth steps)
    const progression = [
      {
        bass: 82.41, // E2
        arp: [164.81, 246.94, 329.63, 349.23, 392.0, 493.88], // E3, B3, E4, F4, G4, B4
        lead: 659.25, // E5
      },
      {
        bass: 65.41, // C2
        arp: [130.81, 196.0, 261.63, 329.63, 392.0, 493.88], // C3, G3, C4, E4, G4, B4
        lead: 523.25, // C5
      },
      {
        bass: 55.0, // A1
        arp: [110.0, 164.81, 220.0, 261.63, 329.63, 392.0], // A2, E3, A3, C4, E4, G4
        lead: 587.33, // D5
      },
      {
        bass: 87.31, // F2 (Phrygian tension)
        arp: [174.61, 220.0, 246.94, 329.63, 349.23, 493.88], // F3, A3, B3, E4, F4, B4
        lead: 622.25, // D#5
      },
    ];

    const arpOrder = [0, 2, 4, 3, 1, 5, 2, 4, 0, 3, 5, 2, 1, 4, 3, 5];

    const playBassPulse = (freq: number, accent: boolean) => {
      if (!this.musicPlaying || !this.masterMusicGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.Q.value = 4.5;
      filter.frequency.setValueAtTime(accent ? 760 : 420, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.11);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(accent ? 0.095 : 0.068, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.115);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterMusicGain);

      osc.start(now);
      osc.stop(now + 0.13);
    };

    const playArpNote = (freq: number, isLead = false) => {
      if (!this.musicPlaying || !this.masterMusicGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type = isLead ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isLead ? 1900 : 2600, now);

      const dur = isLead ? 0.34 : 0.13;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(isLead ? 0.032 : 0.045, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterMusicGain);
      env.connect(delay);

      osc.start(now);
      osc.stop(now + dur + 0.03);
    };

    const playKick = () => {
      if (!this.musicPlaying || !this.masterMusicGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);

      env.gain.setValueAtTime(0.14, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

      osc.connect(env);
      env.connect(this.masterMusicGain);
      osc.start(now);
      osc.stop(now + 0.12);
    };

    const playHat = (open = false) => {
      if (!this.musicPlaying || !this.masterMusicGain || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;

      const env = ctx.createGain();
      env.gain.setValueAtTime(open ? 0.032 : 0.018, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + (open ? 0.07 : 0.03));

      src.connect(hp);
      hp.connect(env);
      env.connect(this.masterMusicGain);
      src.start(now);
    };

    const tick = () => {
      if (!this.musicPlaying || this.musicMuted) return;
      const bar = Math.floor(this.stepIndex / 16) % progression.length;
      const step = this.stepIndex % 16;
      const current = progression[bar];

      // Rolling 16th cyber-bassline
      const bassOctave = step === 7 || step === 15 ? current.bass * 2 : current.bass;
      playBassPulse(bassOctave, step % 4 === 0);

      // Driving electronic kick on quarter beats
      if (step % 4 === 0) {
        playKick();
      }
      // Crisp off-beat hi-hats
      if (step % 4 === 2) {
        playHat(true);
      } else if (step % 2 === 1) {
        playHat(false);
      }

      // Syncopated cyber arpeggiator
      if (step % 2 === 0 || step === 7 || step === 11) {
        const idx = arpOrder[step] % current.arp.length;
        playArpNote(current.arp[idx], false);
      }

      // Moody high synth lead hook
      if (step === 0 || step === 6 || step === 12) {
        playArpNote(current.lead, true);
      }

      this.stepIndex = (this.stepIndex + 1) % (progression.length * 16);
    };

    tick();
    // 118 BPM sixteenth-note grid (~127ms per step)
    this.musicTimer = window.setInterval(tick, 127);
  }

  stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.masterMusicGain && this.ctx) {
      const node = this.masterMusicGain;
      const now = this.ctx.currentTime;
      try {
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(node.gain.value, now);
        node.gain.linearRampToValueAtTime(0.0001, now + 0.25);
        window.setTimeout(() => {
          try {
            node.disconnect();
          } catch {
            // ignore
          }
        }, 300);
      } catch {
        // ignore
      }
      this.masterMusicGain = null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delaySec = 0
  ) {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  move() {
    this.playTone(320, 0.07, 'triangle', 0.07);
  }

  drop() {
    this.playTone(220, 0.09, 'sine', 0.09);
    this.playTone(165, 0.08, 'triangle', 0.05, 0.04);
  }

  hit() {
    this.playTone(480, 0.06, 'square', 0.045);
  }

  paddle() {
    this.playTone(280, 0.06, 'triangle', 0.07);
  }

  merge(level = 1) {
    const freq = Math.min(880, 280 + level * 42);
    this.playTone(freq, 0.09, 'sine', 0.07);
  }

  flag() {
    this.playTone(540, 0.05, 'triangle', 0.06);
  }

  reveal() {
    this.playTone(390, 0.045, 'sine', 0.045);
  }

  win() {
    this.playTone(523.25, 0.12, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.09, 0.18);
  }

  gameOver() {
    this.playTone(260, 0.15, 'sawtooth', 0.05, 0);
    this.playTone(195, 0.24, 'sawtooth', 0.05, 0.12);
  }
}

export const soundFx = new SoundEngine();
