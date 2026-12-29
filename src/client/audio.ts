import { bar, menu, type Scene, type Voice, type Note } from './score';

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export function volume(n: number) {
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}

// Relative amplitudes of the fundamental and upper partials.
const spectra = {
  guitar: [1, 0.48, 0.23, 0.12, 0.06, 0.045],
  bass: [1, 0.62, 0.21, 0.08],
  vihuela: [1, 0.8, 0.36, 0.32, 0.18, 0.14, 0.08],
  piano: [1, 0.41, 0.12, 0.17, 0.02, 0.05],
  accordion: [1, 0.48, 0.13, 0.24, 0.08, 0.13],
  brass: [0.75, 1, 0.72, 0.54, 0.32, 0.15, 0.09],
  violin: [1, 0.57, 0.46, 0.21, 0.34, 0.19, 0.12, 0.14, 0.05],
  marimba: [1, 0.22, 0.42, 0.14, 0.06],
  harp: [1, 0.52, 0.22, 0.11, 0.05],
  bell: [1, 0.28, 0.55, 0.18, 0.32, 0.1],
  tololoche: [1, 0.72, 0.28, 0.12, 0.05],
  jarana: [1, 0.85, 0.48, 0.36, 0.22, 0.14, 0.08],
  trompeta: [0.8, 1, 0.78, 0.62, 0.38, 0.22, 0.12],
  flauta: [1, 0.34, 0.11, 0.04, 0.02],
};

export class AudioEngine {
  private settings: AudioSettings = {
    masterVolume: 0.85,
    musicVolume: 0.45,
    sfxVolume: 0.7,
    muted: false,
  };
  private ctx: AudioContext | null = null;
  private masterGain!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private layers!: GainNode[];
  private layer = 0;
  private waves = new Map<Voice, PeriodicWave>();
  private noise!: AudioBuffer;
  private wind!: AudioBufferSourceNode;
  private air!: BiquadFilterNode;
  private breeze!: GainNode;
  private timer?: number;
  private scene = menu('classic', false);
  private playing?: Scene;
  private next = 0;
  private index = 0;
  private queue: Note[] = [];
  private active = new Set<AudioScheduledSourceNode>();

  getSettings() {
    return { ...this.settings };
  }
  setMasterVolume(v: number) {
    this.settings.masterVolume = volume(v);
    this.syncGains();
  }
  setMusicVolume(v: number) {
    this.settings.musicVolume = volume(v);
    this.syncGains();
  }
  setSfxVolume(v: number) {
    this.settings.sfxVolume = volume(v);
    this.syncGains();
  }
  setMuted(m: boolean) {
    this.settings.muted = Boolean(m);
    this.syncGains();
  }
  toggleMute() {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  getScene(): Scene {
    return this.scene;
  }

  setScene(scene: Scene) {
    if (scene.mood !== this.scene.mood) {
      if (scene.mood === 'debt') this.playError();
      if (scene.mood === 'auction') {
        this.sfxTone(330, 330, 0.14, 'triangle', 0.14);
        this.sfxTone(494, 494, 0.23, 'triangle', 0.15, 0.1);
      }
      if (this.scene.mood === 'debt' && scene.mood === 'walk') this.playCoinGain();
    }
    this.scene = scene;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.musicTheme = scene.themeId;
      document.documentElement.dataset.musicMood = scene.mood;
    }
  }

  private syncGains(initial = false) {
    if (!this.ctx) return;
    const s = this.settings;
    const mix = (node: GainNode, value: number) => {
      if (initial) node.gain.value = value;
      else node.gain.setTargetAtTime(value, this.ctx!.currentTime, 0.025);
    };
    mix(this.masterGain, s.muted ? 0 : s.masterVolume);
    mix(this.musicGain, s.musicVolume * 0.86);
    mix(this.sfxGain, s.sfxVolume * 0.53);
  }

  private visibility = () => {
    const c = this.ctx;
    if (!c) return;
    if (document.hidden) {
      window.clearInterval(this.timer);
      this.timer = undefined;
      c.suspend().catch(() => {});
    } else this.unlock();
  };

  unlock() {
    if (
      typeof window === 'undefined' ||
      document.hidden ||
      (navigator.userActivation && !navigator.userActivation.hasBeenActive)
    )
      return;
    try {
      if (!this.ctx) {
        const Context =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) return;
        this.init(new Context());
        document.addEventListener('visibilitychange', this.visibility);
      }
      if (this.ctx?.state !== 'running') this.ctx?.resume().catch(() => {});
      if (this.timer === undefined) this.timer = window.setInterval(() => this.schedule(), 40);
    } catch {
      this.dispose();
    }
  }

  private init(c: AudioContext) {
    this.ctx = c;
    this.masterGain = c.createGain();
    this.musicGain = c.createGain();
    this.sfxGain = c.createGain();
    this.syncGains(true);
    this.layers = [c.createGain(), c.createGain()];
    this.layers.forEach((layer) => layer.connect(this.musicGain));
    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    const eq = c.createBiquadFilter();
    eq.type = 'highpass';
    eq.frequency.value = 42;
    const compressor = c.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 9;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.24;
    const ceiling = c.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(i / 512 - 1));
    this.masterGain.connect(eq).connect(compressor).connect(ceiling).connect(c.destination);

    // Short stereo courtyard reflections, with no feedback path.
    const room = c.createConvolver();
    const impulse = c.createBuffer(2, Math.floor(c.sampleRate * 0.86), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = Math.floor(0.018 * c.sampleRate); i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
    }
    room.buffer = impulse;
    const wet = c.createGain();
    wet.gain.value = 0.19;
    this.musicGain.connect(room).connect(wet).connect(this.masterGain);
    for (const [name, partials] of Object.entries(spectra)) {
      this.waves.set(
        name as Voice,
        c.createPeriodicWave(
          new Float32Array(partials.length + 1),
          new Float32Array([0, ...partials]),
        ),
      );
    }
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = c.createBufferSource();
    this.wind.buffer = this.noise;
    this.wind.loop = true;
    this.air = c.createBiquadFilter();
    this.air.type = 'bandpass';
    this.breeze = c.createGain();
    this.breeze.gain.value = 0;
    this.wind.connect(this.air).connect(this.breeze).connect(this.sfxGain);
    this.wind.start();
  }

  private schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const now = c.currentTime;
    const horizon = now + 0.18;
    if (this.next < now) {
      this.queue = [];
      this.next = now + 0.02;
    }
    while (this.queue.length && this.queue[0].at < horizon) {
      const note = this.queue.shift()!;
      if (note.at >= now) this.sound(note);
    }
    if (this.next >= horizon) return;
    const s = this.scene;
    const t = this.next;
    const prev = this.playing;
    if (
      !prev ||
      prev.mood !== s.mood ||
      prev.themeId !== s.themeId ||
      prev.city !== s.city ||
      prev.zone !== s.zone ||
      prev.weather !== s.weather
    ) {
      this.layer = 1 - this.layer;
      this.layers.forEach((node, i) => {
        node.gain.setValueAtTime(i === this.layer ? 0.24 : 1, t);
        node.gain.linearRampToValueAtTime(i === this.layer ? 1 : 0, t + 0.55);
      });
      const rain = s.weather === 'lluvia';
      this.air.frequency.setTargetAtTime(rain ? 2500 : s.weather === 'niebla' ? 420 : 900, t, 0.4);
      this.breeze.gain.setTargetAtTime(rain ? 0.052 : s.city ? 0.008 : 0.023, t, 0.42);
      if (s.mood !== prev?.mood && ['win', 'loss', 'debt', 'menu'].includes(s.mood)) this.index = 0;
    }
    this.playing = s;
    const measure = bar(s, this.index++);
    this.next += measure.seconds;
    for (const n of measure.notes) {
      const note = { ...n, at: t + n.at };
      if (note.at < horizon) this.sound(note);
      else this.queue.push(note);
    }
  }

  private run(source: AudioScheduledSourceNode, start: number, end: number) {
    this.active.add(source);
    source.onended = () => {
      this.active.delete(source);
      source.disconnect();
    };
    source.start(start);
    source.stop(end + 0.015);
  }

  private sound({ voice, midi, at, length, level }: Note) {
    const c = this.ctx!;
    if (this.active.size >= 40 || this.settings.muted || !this.settings.musicVolume) return;
    const env = c.createGain();
    const filter = c.createBiquadFilter();
    const end = at + length;
    const held = ['brass', 'trompeta', 'flauta', 'violin', 'accordion'].includes(voice);
    const attack = held ? Math.min(0.052, length * 0.3) : voice === 'marimba' || voice === 'bell' ? 0.003 : 0.005;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    if (held) {
      env.gain.linearRampToValueAtTime(level * 0.8, end - length * 0.24);
    } else if (voice === 'marimba') {
      env.gain.exponentialRampToValueAtTime(level * 0.16, at + Math.min(0.2, length * 0.55));
    } else if (voice === 'bell') {
      env.gain.exponentialRampToValueAtTime(level * 0.32, at + length * 0.45);
    } else if (voice === 'harp') {
      env.gain.exponentialRampToValueAtTime(level * 0.28, at + length * 0.62);
    } else {
      // Keep the wood resonance audible after the pick transient.
      env.gain.exponentialRampToValueAtTime(
        level * (voice === 'bass' || voice === 'tololoche' ? 0.38 : 0.19),
        at + length * 0.66,
      );
    }
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    filter.connect(env).connect(this.layers[this.layer]);
    if (voice === 'brush') {
      const src = c.createBufferSource();
      src.buffer = this.noise;
      filter.type = 'bandpass';
      filter.frequency.value = 4400 + Math.random() * 950;
      this.run(src, at, end);
      return;
    }
    const hz = 440 * 2 ** ((midi - 69) / 12);
    const osc = c.createOscillator();
    osc.setPeriodicWave(this.waves.get(voice)!);
    osc.frequency.value = hz;
    osc.detune.setValueAtTime(held ? (voice === 'trompeta' ? -18 : -12) : 5, at);
    osc.detune.linearRampToValueAtTime(0, at + attack);
    filter.frequency.setValueAtTime(held ? (voice === 'flauta' ? 2400 : 1250) : hz * 9, at);
    filter.frequency.exponentialRampToValueAtTime(held ? (voice === 'trompeta' ? 3800 : 3100) : hz * 1.7, held ? at + attack : end);
    if (held && length > 0.26) {
      const vibrato = c.createOscillator();
      const depth = c.createGain();
      vibrato.frequency.value = voice === 'accordion' ? 4 : voice === 'flauta' ? 4.8 : 5.6;
      depth.gain.setValueAtTime(0, at + 0.08);
      depth.gain.linearRampToValueAtTime(voice === 'violin' ? 16 : voice === 'trompeta' ? 11 : 7, at + 0.24);
      vibrato.connect(depth).connect(osc.detune);
      this.run(vibrato, at, end);
    }
    osc.connect(filter);
    this.run(osc, at, end);
  }
  private sfxTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    if (
      !ctx ||
      document.hidden ||
      this.settings.muted ||
      !this.settings.sfxVolume ||
      this.active.size >= 48
    )
      return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.detune.value = Math.random() * 16 - 8;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      this.run(osc, now, now + duration);
    } catch {
      // Ignorar errores de audio.
    }
  }

  playError() {
    this.sfxTone(293, 196, 0.12, 'triangle', 0.14);
    this.sfxTone(185, 112, 0.16, 'triangle', 0.12, 0.1);
  }

  playClick(): void {
    this.sfxTone(540, 380, 0.055, 'triangle', 0.14);
  }

  playDice(): void {
    for (let i = 0; i < 6; i++) {
      const freq = 220 + Math.random() * 260;
      this.sfxTone(freq, freq * 0.72, 0.045, 'triangle', 0.055, i * 0.055);
    }
    this.sfxTone(190, 140, 0.09, 'triangle', 0.14, 0.36);
  }

  playStep(): void {
    this.sfxTone(225 + Math.random() * 80, 130, 0.065, 'triangle', 0.13);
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
    this.sfxTone(180, 95, 0.07, 'triangle', 0.1, 0);
    this.sfxTone(210, 110, 0.07, 'triangle', 0.1, 0.11);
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

  playJailEscape(): void {
    this.sfxTone(392, 494, 0.11, 'triangle', 0.16, 0);
    this.sfxTone(523.25, 659.25, 0.14, 'triangle', 0.18, 0.09);
    this.sfxTone(783.99, 783.99, 0.22, 'sine', 0.17, 0.18);
  }

  playJackpot(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((hz, i) => this.sfxTone(hz, hz * 1.01, 0.22, 'sine', 0.18, i * 0.065));
  }

  playEmote(): void {
    this.sfxTone(620, 740, 0.07, 'sine', 0.11, 0);
    this.sfxTone(780, 920, 0.08, 'sine', 0.09, 0.055);
  }

  playWin(): void {
    const fanfare = [523.25, 659.25, 783.99, 659.25, 1046.5, 1318.5];
    const times = [0, 0.09, 0.18, 0.27, 0.36, 0.48];
    fanfare.forEach((freq, i) => {
      this.sfxTone(freq, freq, i === fanfare.length - 1 ? 0.5 : 0.18, 'triangle', 0.2, times[i]);
    });
  }

  playLoss() {
    [440, 330, 261.63, 220].forEach((hz, i) =>
      this.sfxTone(hz, hz, 0.45, 'triangle', 0.17, i * 0.19),
    );
  }

  playTurnStart(): void {
    this.sfxTone(523.25, 659.25, 0.08, 'sine', 0.12, 0);
    this.sfxTone(783.99, 783.99, 0.12, 'sine', 0.11, 0.07);
  }

  playDiceLand(): void {
    this.sfxTone(165, 110, 0.055, 'triangle', 0.09);
  }

  playDoubles(): void {
    this.sfxTone(587.33, 783.99, 0.09, 'triangle', 0.15, 0);
    this.sfxTone(880, 1174.66, 0.16, 'sine', 0.16, 0.08);
  }

  playBid(): void {
    this.sfxTone(466.16, 554.37, 0.07, 'triangle', 0.13);
  }

  playAuctionWin(): void {
    this.sfxTone(260, 180, 0.06, 'triangle', 0.14, 0);
    this.sfxTone(523.25, 659.25, 0.12, 'triangle', 0.16, 0.09);
    this.sfxTone(783.99, 1046.5, 0.2, 'sine', 0.17, 0.17);
  }

  playMortgage(): void {
    this.sfxTone(320, 240, 0.1, 'triangle', 0.13, 0);
    this.sfxTone(220, 165, 0.12, 'triangle', 0.12, 0.08);
  }

  playUnmortgage(): void {
    this.sfxTone(392, 523.25, 0.1, 'triangle', 0.14, 0);
    this.sfxTone(659.25, 783.99, 0.14, 'sine', 0.15, 0.08);
  }

  playTradeAlert(): void {
    this.sfxTone(659.25, 659.25, 0.08, 'sine', 0.12, 0);
    this.sfxTone(880, 880, 0.14, 'sine', 0.14, 0.09);
  }

  playTradeComplete(): void {
    this.sfxTone(523.25, 523.25, 0.08, 'triangle', 0.14, 0);
    this.sfxTone(659.25, 659.25, 0.08, 'triangle', 0.14, 0.065);
    this.sfxTone(1046.5, 1046.5, 0.19, 'sine', 0.16, 0.13);
  }

  playMonopoly(): void {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((hz, i) => this.sfxTone(hz, hz, 0.18, 'triangle', 0.17, i * 0.06));
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.clearInterval(this.timer);
      document.removeEventListener('visibilitychange', this.visibility);
    }
    this.timer = undefined;
    this.wind?.disconnect();
    this.waves.clear();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.active.clear();
    this.queue = [];
    this.playing = undefined;
    this.next = 0;
  }
}
export const audio = new AudioEngine();
