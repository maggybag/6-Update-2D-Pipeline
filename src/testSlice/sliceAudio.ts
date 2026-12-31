// Live Web Audio engine for the opening hook test slice
// Audible, punchy storytime soundtrack engineered to cut through phone & laptop speakers:
// - 0.00-6.14s: Upbeat cheeky storytime groove (118 BPM: electric keys chords, bouncy bass,
//   marimba hook, soft kick + crisp shaker + snappy clap/rim)
// - 6.14-7.90s: Dramatic tape-stop drop + ominous bowed sub/brass tension swell
// - 7.90-21.3s: Driving suspense thriller groove (108 BPM: minor pulse bass, ticking clock hat,
//   heartbeat kick, staccato mystery keys + rising climax swell into Shot 10)
// - Crisp synced SFX + auto-loaded WAV voiceover track

import { SILENCE_DROP_END, SILENCE_DROP_START, SfxKind } from './timeline';

class SliceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voBuffer: AudioBuffer | null = null;
  private voSource: AudioBufferSourceNode | null = null;
  private voGain: GainNode | null = null;
  private loadedUrl: string | null = null;
  private loadingUrlPromise: Promise<number> | null = null;
  private muted = false;
  private musicEnabled = true;
  private lastBeatKey = '';

  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private dropEntered = false;
  private riserFired = false;
  private climaxRiserFired = false;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly MUSIC_SETUP_GAIN = 0.42;
  private readonly MUSIC_SUSPENSE_GAIN = 0.38;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voGain = this.ctx.createGain();

      // Gentle master limiter/compressor feel via balanced gains so music stays clear under VO
      this.masterGain.gain.value = this.muted ? 0 : 1.0;
      this.musicGain.gain.value = this.musicEnabled ? this.MUSIC_SETUP_GAIN : 0;
      this.sfxGain.gain.value = 0.78;
      this.voGain.gain.value = 0.96;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.voGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 1.0, this.ctx.currentTime, 0.03);
    }
  }

  public setMusicEnabled(on: boolean) {
    this.musicEnabled = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? this.MUSIC_SETUP_GAIN : 0, this.ctx.currentTime, 0.06);
    }
  }

  public async loadVoiceUrl(url: string): Promise<number> {
    if (this.loadedUrl === url && this.voBuffer) {
      return this.voBuffer.duration;
    }
    if (this.loadingUrlPromise) {
      return this.loadingUrlPromise;
    }
    this.loadingUrlPromise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch audio (${res.status})`);
        const arr = await res.arrayBuffer();
        const ctx = this.ensureContext();
        const decoded = await ctx.decodeAudioData(arr);
        this.voBuffer = decoded;
        this.loadedUrl = url;
        return decoded.duration;
      } finally {
        this.loadingUrlPromise = null;
      }
    })();
    return this.loadingUrlPromise;
  }

  public async loadVoiceFile(file: File): Promise<number> {
    const ctx = this.ensureContext();
    const arr = await file.arrayBuffer();
    this.voBuffer = await ctx.decodeAudioData(arr);
    this.loadedUrl = null;
    return this.voBuffer.duration;
  }

  public clearVoiceFile() {
    this.stopVoice();
    this.voBuffer = null;
    this.loadedUrl = null;
  }

  public hasVoice(): boolean {
    return this.voBuffer !== null;
  }

  private voStartCtxTime = 0;
  private voStartOffset = 0;
  private voPlaying = false;

  public getVoicePlaybackTime(): number | null {
    if (!this.voPlaying || !this.ctx || !this.voBuffer) return null;
    const elapsed = Math.max(0, this.ctx.currentTime - this.voStartCtxTime);
    return this.voStartOffset + elapsed;
  }

  public startVoiceFrom(offsetSec: number) {
    this.stopVoice();
    if (!this.voBuffer || !this.voGain) return;
    const ctx = this.ensureContext();
    const clamped = Math.max(0, offsetSec);
    if (clamped >= this.voBuffer.duration) return;
    const src = ctx.createBufferSource();
    src.buffer = this.voBuffer;
    src.connect(this.voGain);
    this.voStartCtxTime = ctx.currentTime;
    this.voStartOffset = clamped;
    this.voPlaying = true;
    src.onended = () => {
      if (this.voSource === src) {
        this.voPlaying = false;
      }
    };
    src.start(0, clamped);
    this.voSource = src;
  }

  public stopVoice() {
    this.voPlaying = false;
    this.setDroneLevel(0);
    if (this.voSource) {
      try {
        this.voSource.stop();
        this.voSource.disconnect();
      } catch {
        // already stopped
      }
      this.voSource = null;
    }
  }

  public resetMusic() {
    this.lastBeatKey = '';
    this.dropEntered = false;
    this.riserFired = false;
    this.climaxRiserFired = false;
    this.setDroneLevel(0);
  }

  // Two-harmonic ominous drone (110Hz + 164.8Hz low-passed) so even phone speakers feel the drop!
  private setDroneLevel(level: number) {
    if (!this.ctx || !this.masterGain) return;
    if (!this.droneOscA) {
      this.droneOscA = this.ctx.createOscillator();
      this.droneOscB = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      this.droneGain = this.ctx.createGain();
      this.droneOscA.type = 'sawtooth';
      this.droneOscB.type = 'triangle';
      this.droneOscA.frequency.value = 110;
      this.droneOscB.frequency.value = 164.81; // uneasy low fifth
      this.droneGain.gain.value = 0;
      this.droneOscA.connect(lp);
      this.droneOscB.connect(lp);
      lp.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      this.droneOscA.start();
      this.droneOscB.start();
    }
    this.droneGain!.gain.setTargetAtTime(level, this.ctx.currentTime, 0.08);
  }

  private playTapeStopSweep() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.24);
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  private playRiser(dur = 0.42, peakVol = 0.24) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer();
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.0;
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(3600, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.002, now);
    g.gain.exponentialRampToValueAtTime(peakVol, now + dur * 0.88);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.06);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.08);
  }

  // Called once per animation frame with current slice time
  public tickMusic(t: number, isPlaying: boolean) {
    if (!isPlaying || !this.musicEnabled || this.muted || !this.ctx || !this.musicGain) {
      this.setDroneLevel(0);
      return;
    }
    const ctx = this.ctx;

    // Rising tension shimmer leading out of the silence drop into Shot 5
    if (t >= SILENCE_DROP_END - 0.36 && t < SILENCE_DROP_END + 0.1 && !this.riserFired) {
      this.riserFired = true;
      this.playRiser(0.38, 0.26);
    }
    // Second climax riser leading into the final 10-second panic beat!
    if (t >= 18.45 && t < 18.95 && !this.climaxRiserFired) {
      this.climaxRiserFired = true;
      this.playRiser(0.55, 0.28);
    }

    // Dramatic drop window: ominous low chord drone (audible on phone!)
    if (t >= SILENCE_DROP_START && t < SILENCE_DROP_END) {
      if (!this.dropEntered) {
        this.dropEntered = true;
        this.playTapeStopSweep();
      }
      this.musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      this.setDroneLevel(0.11);
      return;
    }

    this.setDroneLevel(0);
    const targetGain = t < SILENCE_DROP_START ? this.MUSIC_SETUP_GAIN : this.MUSIC_SUSPENSE_GAIN;
    this.musicGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);

    if (t < SILENCE_DROP_START) {
      // ── SETUP GROOVE: Upbeat, cheeky teen-mystery storytime pop @ 118 BPM (16ths/8ths) ──
      const stepDur = 60 / 118 / 2; // 8th note (~0.254s)
      const step = Math.floor(t / stepDur);
      const key = `setup-${step}`;
      if (key === this.lastBeatKey) return;
      this.lastBeatKey = key;

      const bar = Math.floor(step / 8) % 4;
      const inBar = step % 8;

      // Chord progression: Am -> F -> C -> G (catchy, playful, energetic!)
      const chords: number[][] = [
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [261.63, 329.63, 392.0], // C
        [196.0, 246.94, 293.66], // G
      ];
      const bassRoots = [110.0, 87.31, 130.81, 98.0];
      const melody: number[][] = [
        [440.0, 0, 523.25, 493.88, 440.0, 0, 392.0, 440.0],
        [349.23, 0, 440.0, 523.25, 440.0, 392.0, 0, 349.23],
        [523.25, 0, 392.0, 523.25, 659.25, 0, 587.33, 523.25],
        [392.0, 0, 493.88, 587.33, 493.88, 0, 440.0, 392.0],
      ];

      // Kick on 1 & 5 (+ light bounce pickup on 6)
      if (inBar === 0 || inBar === 4 || inBar === 6) {
        this.playKick(inBar === 6 ? 0.34 : 0.62);
      }
      // Crisp snare/clap on 2 & 4 (steps 2 & 6)
      if (inBar === 2 || inBar === 6) {
        this.playSnap(0.28);
      }
      // Light bouncing shaker/hi-hat every 8th
      this.playHat(inBar % 2 === 1 ? 0.16 : 0.1, 0.055);

      // Punchy chord stab on beat 1 & offbeat syncopation on step 3
      if (inBar === 0 || inBar === 3) {
        this.playChordStab(chords[bar], inBar === 0 ? 0.18 : 0.11, inBar === 0 ? 0.32 : 0.18);
      }

      // Bouncy bassline with upper harmonic so phones hear it clearly!
      if (inBar === 0 || inBar === 3 || inBar === 4 || inBar === 6) {
        const mult = inBar === 6 ? 1.5 : 1;
        this.playBass(bassRoots[bar] * mult, 0.44, 0.24, 520);
      }

      // Catchy marimba pluck melody
      const note = melody[bar][inBar];
      if (note > 0) {
        this.playPluck(note, inBar % 2 === 0 ? 0.34 : 0.24, 0.2);
      }
    } else {
      // ── SUSPENSE THRILLER GROOVE: Driving 108 BPM heartbeat mystery! ──
      const stepDur = 60 / 108 / 2; // 8th note (~0.277s)
      const step = Math.floor((t - SILENCE_DROP_END) / stepDur);
      const key = `susp-${step}`;
      if (key === this.lastBeatKey) return;
      this.lastBeatKey = key;

      const bar = Math.floor(step / 8) % 4;
      const inBar = step % 8;
      const isUrgent = t >= 15.4;

      // Dark minor thriller progression: Am -> F -> Dm -> E
      const arp: number[][] = [
        [220.0, 261.63, 329.63, 440.0],
        [174.61, 220.0, 261.63, 349.23],
        [146.83, 220.0, 293.66, 349.23],
        [164.81, 207.65, 246.94, 329.63],
      ];
      const bassRoots = [110.0, 87.31, 73.42, 82.41];

      // Driving heartbeat kick (double-thump feel!)
      if (inBar === 0 || inBar === 4 || (isUrgent && (inBar === 2 || inBar === 6))) {
        this.playKick(isUrgent ? 0.72 : 0.58);
      }
      if (inBar === 1 || inBar === 5) {
        this.playKick(0.32);
      }

      // Suspense ticking clock hi-hat every 8th (sharper in final seconds!)
      this.playHat(isUrgent ? 0.22 : 0.14, isUrgent ? 0.04 : 0.032);
      if (inBar === 4 && isUrgent) {
        this.playSnap(0.24);
      }

      // Driving synth ostinato pulse (audible rich sawtooth through resonant LP)
      const freq = arp[bar][inBar % 4] * (isUrgent && inBar >= 4 ? 2 : 1);
      this.playSuspensePulse(freq, isUrgent ? 0.24 : 0.19, 0.2);

      // Punchy bass pulse on beats
      if (inBar % 2 === 0) {
        this.playBass(bassRoots[bar], 0.42, 0.26, isUrgent ? 420 : 280);
      }

      // High eerie bell ping on climax hits
      if (inBar === 0 || (isUrgent && inBar === 6)) {
        this.playMinorBell(bar === 3 ? 659.25 : 622.25, isUrgent ? 0.18 : 0.12);
      }
    }
  }

  private playKick(vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  private playSnap(vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer();
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    src.stop(now + 0.1);
  }

  private playHat(vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer();
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    src.stop(now + dur + 0.015);
  }

  private playChordStab(freqs: number[], vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1800, now);
    lp.frequency.exponentialRampToValueAtTime(700, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    lp.connect(g);
    g.connect(this.musicGain);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(lp);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }
  }

  private playPluck(freq: number, vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    // Subtle mallet overtone for bright toy-marimba snap
    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(vol * 0.25, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.45);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  private playBass(freq: number, vol: number, dur: number, cutoff = 420) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playSuspensePulse(freq: number, vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.Q.value = 3.2;
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private playMinorBell(freq: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  private getNoiseBuffer(): AudioBuffer {
    const ctx = this.ensureContext();
    if (!this.noiseBuffer) {
      const len = ctx.sampleRate * 0.6;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  public playSfx(kind: SfxKind, vol = 0.5) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!this.sfxGain) return;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.connect(this.sfxGain);

    if (kind === 'whoosh') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(320, now);
      bp.frequency.exponentialRampToValueAtTime(1800, now + 0.11);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.58, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(bp);
      bp.connect(g);
      src.start(now);
      src.stop(now + 0.26);
      return;
    }

    if (kind === 'pop') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.075);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.62, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (kind === 'click' || kind === 'tick') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'click' ? 1200 : 1950, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'click' ? 540 : 940, now + 0.035);
      g.gain.setValueAtTime(vol * 0.52, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.055);
      return;
    }

    if (kind === 'stamp') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
      g.gain.setValueAtTime(vol * 1.0, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.27);

      const slap = ctx.createBufferSource();
      slap.buffer = this.getNoiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1250, now);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(vol * 0.72, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      slap.connect(hp);
      hp.connect(sg);
      sg.connect(this.sfxGain);
      slap.start(now);
      slap.stop(now + 0.12);
      return;
    }

    if (kind === 'thump' || kind === 'heartbeat') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'heartbeat' ? 98 : 122, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + (kind === 'heartbeat' ? 0.18 : 0.42));
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.9, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'heartbeat' ? 0.22 : 0.48));
      osc.connect(g);
      osc.start(now);
      osc.stop(now + 0.52);
      return;
    }

    if (kind === 'shutter') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1900, now);
      g.gain.setValueAtTime(vol * 0.75, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(hp);
      hp.connect(g);
      src.start(now);
      src.stop(now + 0.12);
      return;
    }

    if (kind === 'ping') {
      [880, 1318.5].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const pg = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.065);
        pg.gain.setValueAtTime(0.001, now + idx * 0.065);
        pg.gain.linearRampToValueAtTime(vol * 0.48, now + idx * 0.065 + 0.008);
        pg.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.28);
        osc.connect(pg);
        pg.connect(this.sfxGain!);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.3);
      });
      return;
    }

    if (kind === 'latch') {
      [0, 0.055].forEach((off, idx) => {
        const osc = ctx.createOscillator();
        const lg = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(idx === 0 ? 520 : 340, now + off);
        lg.gain.setValueAtTime(vol * 0.32, now + off);
        lg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.05);
        osc.connect(lg);
        lg.connect(this.sfxGain!);
        osc.start(now + off);
        osc.stop(now + off + 0.06);
      });
      return;
    }

    if (kind === 'slash') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, now);
      bp.frequency.exponentialRampToValueAtTime(480, now + 0.14);
      g.gain.setValueAtTime(vol * 0.62, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(g);
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  public dispose() {
    this.stopVoice();
    for (const o of [this.droneOscA, this.droneOscB]) {
      if (o) {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // already stopped
        }
      }
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneGain = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const sliceAudio = new SliceAudioEngine();
