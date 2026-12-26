import type { GameMode, Season } from '../shared/types';

export interface AudioSettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const STORAGE_KEY = 'rancho_dorado_audio_v2';

const DEFAULT_SETTINGS: AudioSettings = {
  musicVolume: 0.35,
  sfxVolume: 0.7,
  muted: false,
};

interface SeasonHarmony {
  /** Acordes en frecuencias Hz (cada acorde es una tríada/séptima cálida) */
  chords: number[][];
  /** Escala pentatónica/diatónica para la melodía plucked */
  scale: number[];
  /** Tempo en ms por beat */
  beatMs: number;
  /** Frecuencia central del filtro de brisa */
  breezeFreq: number;
}

const SEASON_HARMONIES: Record<Season, SeasonHarmony> = {
  primavera: {
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ],
    scale: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
    beatMs: 650,
    breezeFreq: 750,
  },
  verano: {
    chords: [
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0], // A6
    ],
    scale: [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66],
    beatMs: 600,
    breezeFreq: 900,
  },
  otono: {
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [261.63, 329.63, 392.0, 440.0], // C6
      [196.0, 246.94, 293.66, 329.63], // G6
    ],
    scale: [440.0, 493.88, 523.25, 659.25, 783.99, 880.0],
    beatMs: 740,
    breezeFreq: 520,
  },
  invierno: {
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 261.63, 329.63, 392.0], // C/G
    ],
    scale: [523.25, 659.25, 698.46, 783.99, 987.77, 1046.5],
    beatMs: 820,
    breezeFreq: 420,
  },
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function loadStoredSettings(): AudioSettings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? clamp01(parsed.musicVolume)
          : DEFAULT_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? clamp01(parsed.sfxVolume)
          : DEFAULT_SETTINGS.sfxVolume,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveStoredSettings(settings: AudioSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignorar errores de cuota o modo privado.
  }
}

// Pulse, scale degree sequence and offbeat accompaniment for each table.
const SCORES: Record<Exclude<GameMode,"duel"|"boom">, [number, number[], number]> = {
  classic: [1,[0,2,4,2,1,3,2,0],0],
  quick: [.81,[4,2,5,4,2,0,1,3],2],
  sprint: [.69,[0,0,2,4,5,3,2,1],3],
  coop: [1.12,[2,1,0,3,4,3,1,0],1],
  teams: [.94,[0,4,2,5,4,1,3,2],2],
  solo_bots: [1.04,[0,1,2,4,3,2,1,2],0],
  online: [.91,[2,3,4,1,0,3,5,4],1],
  fiesta: [.78,[4,5,3,2,4,1,2,0],3],
  daily: [.98,[5,4,1,2,3,0,2,1],1],
};

export class AudioEngine {
  mode: GameMode = 'classic';
  city = false;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private breezeGain: GainNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;

  private settings: AudioSettings = loadStoredSettings();
  private season: Season = 'primavera';
  private loopTimer: number | null = null;
  private nextBeatTime = 0;
  private beatIndex = 0;
  private unlocked = false;

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  setMusicVolume(v: number): void {
    this.settings.musicVolume = clamp01(v);
    saveStoredSettings(this.settings);
    this.syncGains();
  }

  setSfxVolume(v: number): void {
    this.settings.sfxVolume = clamp01(v);
    saveStoredSettings(this.settings);
    this.syncGains();
  }

  setMuted(m: boolean): void {
    this.settings.muted = Boolean(m);
    saveStoredSettings(this.settings);
    this.syncGains();
  }

  toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  setSeason(s: Season): void {
    if (!SEASON_HARMONIES[s]) return;
    this.season = s;
    if (this.breezeFilter && this.ctx) {
      try {
        this.breezeFilter.frequency.setTargetAtTime(
          SEASON_HARMONIES[s].breezeFreq,
          this.ctx.currentTime,
          0.6,
        );
      } catch {
        // Ignorar si el contexto no está activo.
      }
    }
  }

  /**
   * Desbloquea el AudioContext de forma segura tras la primera interacción del usuario.
   * Nunca lanza errores si el navegador bloquea Autoplay o no soporta WebAudio.
   */
  unlock(): void {
    if(typeof navigator!=='undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      const AudioCtx =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext
          : undefined;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.syncGains();
        this.startBreeze();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {
          // Navegador puede bloquear si aún no hay gesto válido.
        });
      }

      if (!this.unlocked) {
        this.unlocked = true;
        this.startMusicLoop();
      }
    } catch {
      // Silencioso si WebAudio falla.
    }
  }

  private ensureReady(): AudioContext | null {
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxGain) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    try {
      const now = this.ctx.currentTime;
      const master = this.settings.muted ? 0 : 1;
      this.masterGain.gain.setTargetAtTime(master, now, 0.04);
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.55, now, 0.06);
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.7, now, 0.04);
    } catch {
      // Ignorar.
    }
  }

  private startBreeze(): void {
    if (!this.ctx || !this.musicGain || this.breezeSource) return;
    try {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Ruido rosa/suave para simular brisa rural.
        last = (last + 0.03 * white) / 1.03;
        data[i] = last * 1.4;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = SEASON_HARMONIES[this.season].breezeFreq;
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.06;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      source.start();

      this.breezeSource = source;
      this.breezeFilter = filter;
      this.breezeGain = gain;
    } catch {
      // Ignorar si falla la creación de ruido ambiente.
    }
  }

  private startMusicLoop(): void {
    if (this.loopTimer !== null || !this.ctx) return;
    this.nextBeatTime = this.ctx.currentTime + 0.1;
    this.loopTimer = window.setInterval(() => this.scheduleAhead(), 180);
  }

  private tune=0;
  private scheduleAhead(): void {
    if (!this.ctx || !this.musicGain) return;
    if (this.ctx.state !== 'running') return;

    const harmony = SEASON_HARMONIES[this.season];
    const beatSec = harmony.beatMs * SCORES[this.mode==='duel'?'sprint':this.mode==='boom'?'quick':this.mode][0] / 1000;
    const lookahead = 0.45;

    if (this.nextBeatTime < this.ctx.currentTime - 0.5) {
      this.nextBeatTime = this.ctx.currentTime + 0.05;
    }

    while (this.nextBeatTime < this.ctx.currentTime + lookahead) {
      this.scheduleBeat(this.beatIndex, this.nextBeatTime, beatSec, harmony);
      this.nextBeatTime += beatSec;
      this.beatIndex = (this.beatIndex + 1) % 32;
      if(!this.beatIndex) this.tune=(this.tune+1)%3;
    }
  }

  private scheduleBeat(
    beat: number,
    time: number,
    beatSec: number,
    harmony: SeasonHarmony,
  ): void {
    const chordIdx = Math.floor(beat / 4) % harmony.chords.length;
    const chord = harmony.chords[chordIdx];
    const sub = beat % 4;

    // Piano eléctrico cálido en el primer beat del compás
    if (sub === 0) {
      for (let i = 0; i < chord.length; i++) {
        this.playWarmRhodes(chord[i] * 0.5, time + i * 0.035, beatSec * 3.8, 0.048);
      }
    }

    // Arpegio de guitarra acústica pluck suave
    const pluckNote = chord[sub % chord.length];
    this.playGuitarPluck(pluckNote, time, beatSec * 1.6, 0.072);

    const [, motif, syncopation] = SCORES[this.mode==='duel'?'sprint':this.mode==='boom'?'quick':this.mode];
    if (this.city && sub % 2 === 1)
      this.playGuitarPluck(chord[0]*.5, time + beatSec*.32, beatSec*.7, .053);
    if (sub === syncopation) {
      this.playGuitarPluck(chord[(sub + 1) % chord.length] * 1.5, time + beatSec * 0.5, beatSec * 1.1, 0.042);
    }

    // Melodía original pastoral (flauta dulce / ocarina en fraseo de 32 tiempos)
    const melodyPattern: (number | null)[] = [
      0, null, 2, 3, 4, null, 2, null,
      3, null, 2, 1, 0, null, null, null,
      2, null, 4, 5, 4, null, 3, 2,
      1, null, 2, 0, 0, null, null, null,
    ];
    const melodies = [
      melodyPattern,
      [4,2,null,1, 3,4,2,null, 5,null,4,1, 2,null,null,3,
       0,2,4,null, 6,5,null,3, 4,1,null,2, 0,null,null,null],
      [null,3,5,4, 1,null,3,2, null,0,4,6, 5,null,3,null,
       null,2,1,3, 4,null,6,4, 2,3,null,1, 0,null,0,null],
    ];
    const deg = beat < 8 ? motif[beat] : melodies[this.tune][beat];
    if (deg !== null) {
      const freq = harmony.scale[deg % harmony.scale.length];
      this.playPastoralFlute(freq, time + 0.02, beatSec * 1.55, 0.036);
    }

    // Pajarito muy sutil ocasional (más frecuente en primavera/verano)
    const birdChance = this.season === 'primavera' ? 0.12 : this.season === 'verano' ? 0.08 : 0.03;
    if (sub === 3 && Math.random() < birdChance) {
      this.playBirdChirp(time + Math.random() * 0.25);
    }
  }

  private playPastoralFlute(freq: number, time: number, duration: number, peak: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.linearRampToValueAtTime(freq * 1.003, time + duration * 0.5);
    osc.frequency.linearRampToValueAtTime(freq, time + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.09);
    gain.gain.exponentialRampToValueAtTime(peak * 0.72, time + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + duration + 0.06);
  }

  private playWarmRhodes(freq: number, time: number, duration: number, peak: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  private playGuitarPluck(freq: number, time: number, duration: number, peak: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playBirdChirp(time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const base = 2400 + Math.random() * 800;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, time);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, time + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.96, time + 0.13);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.018, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private sfxTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
  ): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    } catch {
      // Ignorar errores de audio.
    }
  }

  playError() {
    this.sfxTone(293,196,.12,'triangle',.14);
    this.sfxTone(185,112,.16,'triangle',.12,.1);
  }

  playClick(): void {
    this.sfxTone(540, 380, 0.055, 'triangle', 0.14);
  }

  playDice(): void {
    for (let i = 0; i < 6; i++) {
      const freq = 220 + Math.random() * 260;
      this.sfxTone(freq, freq * 0.72, 0.045, 'square', 0.055, i * 0.055);
    }
    this.sfxTone(190, 140, 0.09, 'triangle', 0.14, 0.36);
  }

  playStep(): void {
    this.sfxTone(300, 170, 0.065, 'triangle', 0.13);
  }

  playCoinGain(): void {
    this.sfxTone(880, 880, 0.09, 'sine', 0.16, 0);
    this.sfxTone(1174.66, 1174.66, 0.16, 'sine', 0.18, 0.075);
  }

  playCoinLoss(): void {
    this.sfxTone(392, 293.66, 0.12, 'triangle', 0.16, 0);
    this.sfxTone(293.66, 220, 0.18, 'triangle', 0.14, 0.1);
  }

  playBuy(): void {
    this.sfxTone(523.25, 523.25, 0.09, 'triangle', 0.16, 0);
    this.sfxTone(659.25, 659.25, 0.09, 'triangle', 0.16, 0.07);
    this.sfxTone(783.99, 783.99, 0.2, 'sine', 0.2, 0.14);
  }

  playBuild(): void {
    this.sfxTone(180, 95, 0.07, 'square', 0.1, 0);
    this.sfxTone(210, 110, 0.07, 'square', 0.1, 0.11);
    this.sfxTone(659.25, 880, 0.16, 'triangle', 0.16, 0.22);
  }

  playRent(): void {
    this.sfxTone(440, 349.23, 0.12, 'sine', 0.15, 0);
    this.sfxTone(349.23, 293.66, 0.16, 'triangle', 0.14, 0.09);
  }

  playStartCelebration(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.sfxTone(n, n * 1.01, 0.18, 'triangle', 0.18, idx * 0.075);
    });
  }

  playAchievement(): void {
    const notes = [659.25, 783.99, 987.77, 1318.5];
    notes.forEach((n, idx) => {
      this.sfxTone(n, n, 0.24, 'sine', 0.18, idx * 0.085);
    });
  }

  playCard(): void {
    this.sfxTone(620, 980, 0.09, 'triangle', 0.12, 0);
    this.sfxTone(820, 560, 0.08, 'sine', 0.1, 0.06);
  }

  playJail(): void {
    this.sfxTone(220, 140, 0.16, 'sawtooth', 0.09, 0);
    this.sfxTone(165, 110, 0.26, 'sawtooth', 0.09, 0.16);
  }

  playWin(): void {
    const fanfare = [523.25, 659.25, 783.99, 659.25, 1046.5, 1318.5];
    const times = [0, 0.09, 0.18, 0.27, 0.36, 0.48];
    fanfare.forEach((freq, i) => {
      this.sfxTone(freq, freq, i === fanfare.length - 1 ? 0.5 : 0.18, 'triangle', 0.2, times[i]);
    });
  }

  dispose(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    try {
      this.breezeSource?.stop();
      this.breezeGain?.disconnect();
      this.ctx?.close().catch(() => {});
    } catch {
      // Ignorar.
    }
    this.ctx = null;
    this.breezeSource = null;
  }
}

export const audio = new AudioEngine();
