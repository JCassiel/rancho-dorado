import type { GameState, GameMode, WeatherType, Season } from '../shared/types';

export type Scene = {
  mood: 'menu' | 'walk' | 'event' | 'offer' | 'auction' | 'debt' | 'jail' | 'finale' | 'win' | 'loss';
  themeId: string;
  themeLabel: string;
  city: boolean;
  mode: GameMode;
  zone: number;
  weather: WeatherType;
  season: Season;
};

const THEME_LABELS: Record<string, string> = {
  valsecito_menu: 'Valsecito del Valle',
  son_del_valle: 'Son del Valle',
  cumbia_del_barrio: 'Cumbia del Comal',
  feria_del_valle: 'Feria del Valle',
  trato_de_plaza: 'Trato en la Plaza',
  pulso_subasta: 'Pulso de Subasta',
  celda_menor: 'Celda en Menor',
  tension_deuda: 'Tensión de Renta',
  recta_final: 'Recta Final',
  diana_victoria: 'Diana de Victoria',
  despedida_suave: 'Despedida Suave',
};

function themeFor(mood: Scene['mood'], city: boolean): string {
  switch (mood) {
    case 'menu': return 'valsecito_menu';
    case 'event': return 'feria_del_valle';
    case 'offer': return 'trato_de_plaza';
    case 'auction': return 'pulso_subasta';
    case 'jail': return 'celda_menor';
    case 'debt': return 'tension_deuda';
    case 'finale': return 'recta_final';
    case 'win': return 'diana_victoria';
    case 'loss': return 'despedida_suave';
    default: return city ? 'cumbia_del_barrio' : 'son_del_valle';
  }
}

export function menu(mode: GameMode, city: boolean): Scene {
  const themeId = themeFor('menu', city);
  return { mood: 'menu', themeId, themeLabel: THEME_LABELS[themeId], city, mode, zone: 0, weather: 'sol', season: 'primavera' };
}

export function sceneFor(state: GameState, id: string | null): Scene {
  const city = state.config.map === 'mexico';
  const scene = menu(state.config.mode, city);
  if (state.phase === 'lobby') return scene;
  const active = state.players.find((p) => p.id === state.turnOrder[state.currentTurnIndex]);
  const team = state.players.find((p) => p.id === id)?.team;
  const won =
    state.coopWon ||
    (state.config.mode !== 'coop' &&
      ((id && state.winnerId === id) || (team && team === state.winnerTeam)));
  const isFinale =
    state.config.maxRounds !== null &&
    state.config.maxRounds - state.roundNumber <= 2 &&
    state.roundNumber >= 2;
  const mood: Scene['mood'] =
    state.phase === 'finished'
      ? won
        ? 'win'
        : 'loss'
      : state.phase === 'resolving_debt'
        ? 'debt'
        : state.phase === 'auction'
          ? 'auction'
          : active?.inJail && state.phase === 'rolling'
            ? 'jail'
            : state.phase === 'awaiting_buy' || state.pendingTrade
              ? 'offer'
              : isFinale
                ? 'finale'
                : state.activeEvent
                  ? 'event'
                  : 'walk';
  const themeId = themeFor(mood, city);
  // Each stretch between stations/corners shares its colour group's arrangement.
  return {
    ...scene,
    mood,
    themeId,
    themeLabel: THEME_LABELS[themeId],
    zone: Math.floor((active?.position ?? 0) / 5),
    season: state.season,
    weather: state.weather,
  };
}

export type Voice =
  | 'guitar'
  | 'vihuela'
  | 'bass'
  | 'tololoche'
  | 'jarana'
  | 'trompeta'
  | 'flauta'
  | 'violin'
  | 'brass'
  | 'accordion'
  | 'piano'
  | 'marimba'
  | 'harp'
  | 'bell'
  | 'brush';
export type Note = { at: number; voice: Voice; midi: number; length: number; level: number };

// Close inversions keep the top string singing through chord changes.
// First column is the guitarrón root, followed by three upper strings.
const chords = [
  [36, 55, 60, 64],
  [31, 55, 59, 62],
  [33, 57, 60, 64],
  [29, 53, 57, 60],
  [38, 53, 57, 62],
  [40, 56, 59, 64],
  [40, 55, 59, 64],
];
const verses = [
  [0, 1, 2, 6, 3, 4, 1, 0],
  [3, 0, 4, 1, 6, 2, 1, 0],
  [2, 6, 3, 0, 4, 0, 1, 0],
  [0, 3, 6, 2, 4, 1, 1, 0],
  [0, 2, 3, 1, 0, 4, 1, 0],
  [3, 1, 2, 0, 4, 3, 1, 0],
];
const colours: Voice[] = [
  'guitar',
  'violin',
  'brass',
  'piano',
  'accordion',
  'guitar',
  'violin',
  'brass',
];
// Eighth-note offsets in 6/8 and string numbers. Leave space after the call.
const calls = [
  [
    [0, 1],
    [1, 3],
    [2, 2],
    [4, 3],
  ],
  [
    [0, 3],
    [2, 2],
    [3, 1],
  ],
  [
    [1, 1],
    [2, 2],
    [3, 3],
  ],
  [
    [0, 2],
    [1.5, 1],
    [3, 2],
    [4, 3],
  ],
  [
    [0, 3],
    [3, 1],
  ],
  [
    [0, 2],
    [1, 3],
    [3, 2],
    [5, 1],
  ],
  [
    [0, 1],
    [2, 3],
    [4, 2],
  ],
  [
    [1, 2],
    [2.5, 3],
    [4, 1],
  ],
  [
    [0, 3],
    [1, 2],
    [2.5, 1],
    [4.5, 2],
  ],
  [
    [0.5, 2],
    [2, 1],
    [3.5, 3],
  ],
];

// Catchy original motifs (eighth-note offsets in 6/8 and MIDI pitches)
const MAIN_HOOK_MAJOR: Array<Array<[number, number, number]>> = [
  [[0, 72, 1], [1, 76, 1], [2, 79, 1.5], [3.5, 76, 0.8], [4.5, 74, 1.2]],
  [[0, 74, 1.2], [1.5, 71, 0.8], [2.5, 67, 1.5], [4.5, 71, 1]],
  [[0, 72, 1], [1, 74, 1], [2, 76, 1.2], [3.5, 72, 1], [5, 69, 0.8]],
  [[0, 76, 1.5], [2, 77, 1], [3, 79, 1.5], [5, 76, 0.8]],
  [[0, 74, 1], [1.5, 77, 1], [3, 76, 1.5], [4.5, 74, 1.2]],
  [[0, 71, 1], [1, 74, 1], [2.5, 76, 1.2], [4, 74, 1.5]],
  [[0, 72, 1.2], [1.5, 74, 1], [3, 76, 1.2], [4.5, 74, 1]],
  [[0, 72, 4.2]],
];

const B_SECTION_MAJOR: Array<Array<[number, number, number]>> = [
  [[0, 77, 1], [1.5, 76, 1], [3, 74, 1.5], [4.5, 72, 1.2]],
  [[0, 76, 1], [1, 79, 1.5], [3, 76, 1.5], [5, 72, 0.8]],
  [[0, 74, 1.2], [1.5, 76, 1], [3, 77, 1.5], [4.5, 74, 1]],
  [[0, 79, 1.8], [2.5, 76, 1], [4, 74, 1.5]],
  [[0, 77, 1], [1, 74, 1], [2, 72, 1.5], [4, 76, 1.2]],
  [[0, 74, 1.5], [2, 72, 1], [3.5, 71, 1.5]],
  [[0, 71, 1], [1.5, 74, 1], [3, 79, 1.5], [4.5, 76, 1]],
  [[0, 72, 3.8]],
];

const MINOR_HOOK: Array<Array<[number, number, number]>> = [
  [[0, 69, 1.2], [1.5, 72, 1], [3, 76, 1.5], [4.5, 74, 1.2]],
  [[0, 72, 1], [1.5, 71, 1], [3, 69, 2]],
  [[0, 69, 1], [1, 71, 1], [2, 72, 1.2], [3.5, 74, 1], [4.5, 72, 1]],
  [[0, 76, 1.5], [2, 74, 1], [3.5, 71, 1.8]],
  [[0, 72, 1.2], [1.5, 74, 1], [3, 76, 1.2], [4.5, 72, 1]],
  [[0, 71, 1], [1.5, 68, 1], [3, 71, 1.8]],
  [[0, 74, 1], [1.5, 72, 1], [3, 71, 1.2], [4.5, 68, 1]],
  [[0, 69, 4.0]],
];

export function bar(scene: Scene, index: number) {
  const { mood, city, zone, weather, mode } = scene;
  const dark = mood === 'debt' || mood === 'loss' || mood === 'jail';
  const urgent = mood === 'auction' || mood === 'debt' || mood === 'finale';
  const quiet = mood === 'offer' || mood === 'loss' || weather === 'niebla';
  const festive = mood === 'win' || mode === 'fiesta' || mood === 'finale' || mood === 'event';
  const baseBpm = city ? 98 : 88;
  const bpm =
    baseBpm +
    (urgent ? 14 : mood === 'event' ? 9 : mood === 'jail' ? -6 : quiet ? -10 : mood === 'menu' ? 2 : mode === 'duel' || mode === 'sprint' ? 10 : festive ? 7 : 0) +
    { primavera: 0, verano: 4, otono: -3, invierno: -5 }[scene.season];
  const pulse = 20 / bpm;

  const phrase = Math.floor(index / 8);
  const section = phrase % 4; // A - A' - B - C
  const beat = index % 8;
  const verse = dark
    ? [2, 4, 2, 5, 3, 4, 5, 2]
    : mood === 'event'
      ? [0, 3, 1, 0, 2, 3, 4, 0]
      : verses[phrase % verses.length];
  // Guarantee tonic resolution on bar 7 for mayor (C=36) / minor (A=33)
  const chordIdx = beat === 7 ? (dark ? 2 : 0) : verse[beat];
  const chord = chords[chordIdx];
  const notes: Note[] = [];

  function add(at: number, voice: Voice, midi: number, length: number, level: number) {
    const safeMidi = voice === 'brush' ? 0 : Math.max(29, Math.min(79, midi));
    notes.push({ at: at * pulse, voice, midi: safeMidi, length: length * pulse, level });
  }

  // Bouncy tololoche bass line (root + walking fifth/octave)
  const bassVoice: Voice = mood === 'loss' ? 'bass' : 'tololoche';
  add(0, bassVoice, chord[0], 2.2, 0.27);
  if (mood === 'jail') {
    add(2, bassVoice, chord[0] + 7, 1.3, 0.16);
    add(4, bassVoice, chord[0] + 12, 1.2, 0.18);
  } else if (!quiet) {
    add(3, bassVoice, chord[0] + (city ? 12 : 7), 1.5, 0.18);
    if (urgent || festive || section === 2 || (city && beat % 2 === 1)) {
      add(4.5, bassVoice, chord[0] + 7, 0.9, 0.13);
    }
  }

  // Syncopated jarana strum & sparkling marimba accompaniment
  if (mood === 'menu' || mood === 'offer') {
    [0.5, 2, 3.5, 5].forEach((t, i) =>
      add(t, 'marimba', chord[1 + (i % 3)] + (i % 2 ? 12 : 0), 0.72, 0.105),
    );
    [1, 2.5, 4, 5].forEach((t) =>
      chord.slice(1).forEach((n, s) => add(t + s * 0.035, 'jarana', n, 0.78, 0.048)),
    );
  } else if (mood === 'event' || city || mood === 'walk' || mood === 'finale') {
    [0.5, 1.5, 3, 4.5].forEach((t, i) =>
      add(t, 'marimba', chord[1 + ((i + beat) % 3)] + (i % 2 ? 12 : 0), 0.68, 0.105),
    );
    for (const t of [1, 2.5, 4, 5]) {
      for (let s = 1; s <= 3; s++) {
        add(
          t + (t % 2 ? s : 4 - s) * 0.042,
          'jarana',
          chord[s],
          t % 2 ? 1.05 : 0.68,
          t % 2 ? 0.072 : 0.048,
        );
      }
    }
  } else {
    for (const t of [1, 2, 4, 5]) {
      for (let s = 1; s <= 3; s++) {
        add(
          t + (t % 2 ? s : 4 - s) * 0.045,
          'vihuela',
          chord[s],
          t % 2 ? 1.2 : 0.7,
          t % 2 ? 0.068 : 0.045,
        );
      }
    }
  }

  // Lively brush percussion
  if (!quiet) {
    const hits = urgent ? [0, 1, 2, 3, 4, 5] : mood === 'jail' ? [0, 2, 4] : [0, 2, 3, 5];
    for (const t of hits) {
      add(t, 'brush', 0, 0.32, t % 3 ? 0.045 : 0.09);
    }
  }

  // Special accents per phase
  if (mood === 'auction' && beat % 2 === 0) {
    add(0, 'bell', chord[3] + 12, 1.0, 0.08);
    add(3, 'bell', chord[2] + 12, 0.85, 0.065);
    add(1.5, 'trompeta', chord[1] + 12, 0.65, 0.11);
  } else if (mood === 'win' && beat % 2 === 0) {
    add(0.5, 'bell', chord[3] + 12, 1.3, 0.09);
    add(0, 'trompeta', chord[2] + 12, 0.9, 0.14);
  }

  // Lead voice rotation across sections so it never feels like one monotonous loop
  const lead: Voice =
    mood === 'win' || mood === 'finale'
      ? 'trompeta'
      : mood === 'jail'
        ? (beat % 2 === 0 ? 'accordion' : 'flauta')
        : mood === 'menu'
          ? (section % 2 === 0 ? 'marimba' : 'flauta')
          : mood === 'event'
            ? (beat % 4 < 2 ? 'marimba' : 'trompeta')
            : mood === 'offer'
              ? 'harp'
              : dark
                ? 'violin'
                : (['flauta', 'marimba', 'trompeta', colours[(zone + section) % colours.length]] as Voice[])[section];

  const motifTable = dark ? MINOR_HOOK : section === 2 ? B_SECTION_MAJOR : MAIN_HOOK_MAJOR;
  const motif = motifTable[beat];
  const octaveShift = !dark && section === 1 && beat < 7 ? 0 : city && !dark && beat === 4 ? 0 : 0;

  if (motif && (!quiet || beat % 2 === 0)) {
    motif.forEach(([t, midi, len], i) => {
      const variation = section === 3 && !dark && i === 1 && beat < 6 ? 2 : 0;
      add(t, lead, midi + octaveShift + variation, len * 0.92, i === 0 ? 0.185 : 0.145);
    });
  } else {
    const pattern = calls[(phrase * 7 + zone + beat * 3) % calls.length];
    pattern.forEach(([t, s], i) => {
      const end = pattern[i + 1]?.[0] ?? 5.85;
      add(t, lead, chord[s] + (dark ? 0 : 12), (end - t) * 0.9, i ? 0.13 : 0.17);
    });
  }

  // Answer harmony in bar 3 or bar 7 for festive feel
  if (beat === 3 || (festive && beat === 7)) {
    [3, 2, 1].forEach((s, i) =>
      add(1 + i * 1.25, city ? 'marimba' : mood === 'win' ? 'trompeta' : 'flauta', chord[s] + 12, 1.2, 0.115),
    );
  }

  return { seconds: pulse * 6, notes: notes.sort((a, b) => a.at - b.at) };
}
