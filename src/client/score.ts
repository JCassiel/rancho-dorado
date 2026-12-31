import type { GameState, GameMode, WeatherType, Season } from '../shared/types';

export type MenuMusicStep = 'title' | 'mode' | 'character' | 'map' | 'rules' | 'summary';

export type Scene = {
  mood: 'menu' | 'walk' | 'event' | 'offer' | 'auction' | 'debt' | 'jail' | 'finale' | 'win' | 'loss';
  themeId: string;
  themeLabel: string;
  city: boolean;
  costa?: boolean;
  mode: GameMode;
  zone: number;
  weather: WeatherType;
  season: Season;
  myTurn?: boolean;
  menuStep?: MenuMusicStep;
};

const THEME_LABELS: Record<string, string> = {
  valsecito_menu: 'Valsecito del Valle',
  son_del_valle: 'Son del Valle',
  cumbia_del_barrio: 'Cumbia del Comal',
  brisa_del_puerto: 'Brisa del Puerto',
  feria_del_valle: 'Feria del Valle',
  trato_de_plaza: 'Trato en la Plaza',
  pulso_subasta: 'Pulso de Subasta',
  celda_menor: 'Celda en Menor',
  tension_deuda: 'Tensión de Renta',
  recta_final: 'Recta Final',
  diana_victoria: 'Diana de Victoria',
  despedida_suave: 'Despedida Suave',
};

function themeFor(mood: Scene['mood'], city: boolean, costa = false): string {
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
    default: return costa ? 'brisa_del_puerto' : city ? 'cumbia_del_barrio' : 'son_del_valle';
  }
}

export function menu(mode: GameMode, city: boolean, costa = false, menuStep?: MenuMusicStep): Scene {
  const themeId = themeFor('menu', city, costa);
  return {
    mood: 'menu',
    themeId,
    themeLabel: THEME_LABELS[themeId],
    city,
    costa,
    mode,
    zone: 0,
    weather: 'sol',
    season: 'primavera',
    myTurn: false,
    ...(menuStep ? { menuStep } : {}),
  };
}

export function sceneFor(state: GameState, id: string | null): Scene {
  const city = state.config.map === 'mexico';
  const costa = state.config.map === 'costa';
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
  const themeId = themeFor(mood, city, costa);
  // Each stretch between stations/corners shares its colour group's arrangement.
  return {
    ...scene,
    mood,
    costa,
    themeId,
    themeLabel: THEME_LABELS[themeId],
    zone: Math.floor((active?.position ?? 0) / 5),
    season: state.season,
    weather: state.weather,
    myTurn: Boolean(id && active?.id === id),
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

// Gentle, original parlor board-game motifs (eighth-note offsets in 6/8, MIDI, length)
// Natural rests between phrases keep long tabletop matches relaxing and elegant.
const PARLOR_A: Array<Array<[number, number, number]>> = [
  [[0, 67, 1.8], [2, 72, 1.6], [4, 71, 1.4]],
  [[0, 69, 2.2], [3, 67, 2.0]],
  [[0, 64, 1.8], [2, 67, 1.8], [4.2, 69, 1.2]],
  [[0, 67, 3.6]],
  [[0, 69, 1.6], [2, 72, 1.8], [4, 74, 1.4]],
  [[0, 72, 2.0], [3, 71, 1.8]],
  [[0, 67, 1.8], [2.5, 69, 1.5], [4.2, 71, 1.2]],
  [[0, 72, 4.4]],
];

const PARLOR_B: Array<Array<[number, number, number]>> = [
  [[0, 72, 2.0], [2.5, 76, 1.8], [4.5, 74, 1.1]],
  [[0, 71, 2.4], [3, 67, 2.0]],
  [[0, 69, 1.8], [2, 72, 1.8], [4, 71, 1.4]],
  [[0, 69, 3.4]],
  [[0, 67, 1.8], [2, 69, 1.6], [4, 72, 1.5]],
  [[0, 74, 2.2], [3, 72, 1.8]],
  [[0, 71, 1.8], [2.5, 69, 1.6], [4.2, 67, 1.2]],
  [[0, 72, 4.6]],
];

const PARLOR_C: Array<Array<[number, number, number]>> = [
  [[0, 64, 2.0], [3, 67, 2.0]],
  [[0, 71, 1.8], [2.5, 74, 1.8]],
  [[0, 72, 2.2], [3, 69, 2.0]],
  [[0, 67, 3.8]],
  [[0, 65, 2.0], [3, 69, 1.8]],
  [[0, 67, 2.0], [3, 72, 1.8]],
  [[0, 69, 1.8], [2.5, 71, 1.8], [4.5, 74, 1.1]],
  [[0, 72, 4.6]],
];

const MINOR_GENTLE: Array<Array<[number, number, number]>> = [
  [[0, 64, 2.2], [3, 69, 2.0]],
  [[0, 67, 2.4], [3.5, 64, 1.8]],
  [[0, 65, 2.0], [3, 69, 2.0]],
  [[0, 64, 3.6]],
  [[0, 62, 2.0], [3, 65, 2.0]],
  [[0, 64, 2.2], [3, 62, 1.8]],
  [[0, 64, 1.8], [2.5, 67, 1.6], [4.2, 64, 1.2]],
  [[0, 69, 4.4]],
];

// Upbeat, original Mexican-folk / tabletop fiesta menu motifs (6/8 eighth-note offsets, MIDI, length)
const MENU_A: Array<Array<[number, number, number]>> = [
  [[0, 67, 1.0], [1.5, 72, 1.0], [3, 76, 1.2], [4.5, 74, 1.0]],
  [[0, 71, 1.2], [1.5, 74, 1.0], [3, 72, 1.5], [4.8, 67, 0.9]],
  [[0, 69, 1.0], [1.5, 72, 1.0], [3, 74, 1.0], [4.5, 72, 1.1]],
  [[0, 67, 2.2], [3, 71, 1.2], [4.5, 74, 1.0]],
  [[0, 65, 1.0], [1.5, 69, 1.0], [3, 72, 1.2], [4.5, 74, 1.0]],
  [[0, 72, 1.2], [1.5, 74, 1.0], [3, 76, 1.5]],
  [[0, 71, 1.0], [1.5, 67, 1.0], [3, 71, 1.2], [4.5, 74, 1.0]],
  [[0, 72, 3.0], [4, 76, 1.4]],
];

const MENU_B: Array<Array<[number, number, number]>> = [
  [[0, 72, 1.1], [1.5, 76, 1.0], [3, 79, 1.2], [4.5, 76, 1.0]],
  [[0, 74, 1.2], [2, 71, 1.0], [3.5, 74, 1.2]],
  [[0, 69, 1.0], [1.5, 72, 1.0], [3, 76, 1.2], [4.5, 74, 1.0]],
  [[0, 72, 2.0], [3, 69, 1.6]],
  [[0, 67, 1.0], [1.5, 71, 1.0], [3, 74, 1.2], [4.5, 72, 1.0]],
  [[0, 76, 1.2], [2, 74, 1.0], [3.5, 72, 1.4]],
  [[0, 71, 1.0], [1.5, 74, 1.0], [3, 72, 1.0], [4.5, 71, 1.0]],
  [[0, 72, 3.4], [4.2, 67, 1.2]],
];

const MENU_C: Array<Array<[number, number, number]>> = [
  [[0, 64, 1.2], [2, 67, 1.0], [3.5, 72, 1.6]],
  [[0, 71, 1.2], [2, 74, 1.0], [3.5, 71, 1.4]],
  [[0, 72, 1.2], [2, 76, 1.0], [3.5, 72, 1.5]],
  [[0, 67, 2.4], [3.5, 72, 1.4]],
  [[0, 69, 1.2], [2, 72, 1.0], [3.5, 74, 1.4]],
  [[0, 67, 1.2], [2, 71, 1.0], [3.5, 74, 1.5]],
  [[0, 71, 1.0], [1.5, 72, 1.0], [3, 74, 1.2], [4.5, 76, 1.0]],
  [[0, 72, 3.8]],
];

const MENU_BARRIO: Array<Array<[number, number, number]>> = [
  [[0, 72, 0.9], [1.5, 72, 0.9], [3, 76, 1.0], [4.5, 74, 0.9]],
  [[0, 74, 1.0], [2, 71, 0.9], [3.5, 74, 0.9], [5, 71, 0.8]],
  [[0, 72, 0.9], [1.5, 74, 0.9], [3, 76, 1.1], [4.5, 79, 0.9]],
  [[0, 76, 1.4], [2.5, 74, 1.0], [4.2, 72, 1.0]],
  [[0, 69, 0.9], [1.5, 72, 0.9], [3, 74, 1.0], [4.5, 72, 0.9]],
  [[0, 71, 1.0], [2, 74, 0.9], [3.5, 76, 1.1]],
  [[0, 74, 0.9], [1.5, 72, 0.9], [3, 71, 1.0], [4.5, 74, 0.9]],
  [[0, 72, 2.6], [3.5, 76, 0.9], [4.8, 72, 0.9]],
];

const MENU_COSTA: Array<Array<[number, number, number]>> = [
  [[0, 67, 1.1], [1.5, 71, 0.9], [3, 74, 1.1], [4.5, 76, 0.9]],
  [[0, 74, 1.3], [2.5, 71, 0.9], [4, 67, 1.2]],
  [[0, 69, 1.1], [1.5, 72, 0.9], [3, 76, 1.2], [4.5, 74, 0.9]],
  [[0, 72, 1.8], [3, 74, 0.9], [4.5, 72, 1.0]],
  [[0, 65, 1.1], [1.5, 69, 0.9], [3, 72, 1.1], [4.5, 74, 0.9]],
  [[0, 76, 1.2], [2.5, 74, 0.9], [4, 71, 1.2]],
  [[0, 71, 1.0], [1.5, 74, 0.9], [3, 76, 1.1], [4.5, 74, 0.9]],
  [[0, 72, 2.8], [4, 79, 1.2]],
];

function menuBar(scene: Scene, index: number) {
  const { city, costa, season } = scene;
  const step = scene.menuStep ?? 'title';
  const isModePlus = step === 'mode' || step === 'character' || step === 'map' || step === 'rules' || step === 'summary';
  const isCharPlus = step === 'character' || step === 'map' || step === 'rules' || step === 'summary';
  const isMapPlus = step === 'map' || step === 'rules' || step === 'summary';
  const isSummary = step === 'summary';

  const baseBpm = city ? 112 : costa ? 110 : 108;
  const bpm = Math.min(116, baseBpm + { primavera: 0, verano: 2, otono: -2, invierno: -4 }[season]);
  const pulse = 20 / bpm;

  const phrase = Math.floor(index / 8);
  const section = phrase % 4;
  const beat = index % 8;
  const verse = verses[phrase % verses.length];
  const chordIdx = beat === 7 ? 0 : verse[beat];
  const chord = chords[chordIdx];
  const notes: Note[] = [];

  function add(at: number, voice: Voice, midi: number, length: number, level: number) {
    const safeMidi = voice === 'brush' ? 0 : Math.max(29, Math.min(79, midi));
    notes.push({ at: at * pulse, voice, midi: safeMidi, length: length * pulse, level });
  }

  // Layer 1 (title+): lively acoustic bass bounce
  const bassVoice: Voice = city ? 'tololoche' : 'bass';
  add(0, bassVoice, chord[0], 2.2, 0.165);
  add(3, bassVoice, chord[0] + (costa ? 7 : 12), 1.5, 0.115);
  if (isCharPlus) {
    add(4.5, bassVoice, chord[0] + 7, 1.0, 0.088);
  }

  // Layer 2 (title+): bright chord bed tailored by map
  if (isMapPlus && costa) {
    // Coastal breezy harp arpeggios
    chord.slice(1).forEach((n, s) => add(0.4 + s * 0.85, 'harp', n + 12, 1.5, 0.056));
    add(4.5, 'marimba', chord[2] + 12, 0.8, 0.052);
  } else if (isMapPlus && city) {
    // Street cumbia offbeat jarana + accordion accent
    [1.5, 3.0, 4.5].forEach((t, i) => add(t, 'jarana', chord[1 + (i % 3)], 0.72, 0.058));
    if (beat % 2 === 0) add(0.5, 'accordion', chord[2], 1.1, 0.052);
    if (beat % 4 === 3) add(4.2, 'trompeta', chord[1] + 12, 0.75, 0.04);
  } else if (isMapPlus) {
    // Valle son-ranchero vihuela + warm guitar
    [0.5, 2.0, 3.5, 5.0].forEach((t, i) => add(t, 'vihuela', chord[1 + (i % 3)], 0.8, 0.054));
    if (beat % 2 === 1) add(1.5, 'violin', chord[3], 1.3, 0.045);
  } else {
    // Title / mode / character cheerful marimba + harp bounce
    [0.5, 2.0, 3.5].forEach((t, i) => add(t, 'marimba', chord[1 + (i % 3)], 0.85, 0.055));
    add(4.5, 'harp', chord[2] + 12, 1.1, 0.046);
  }

  // Layer 3 (mode+): offbeat strums & crisp shaker groove
  if (isModePlus) {
    const strumVoice: Voice = city ? 'jarana' : costa ? 'harp' : 'guitar';
    add(1.5, strumVoice, chord[1], 0.65, 0.048);
    add(4.5, strumVoice, chord[2], 0.65, 0.048);
    [0, 2, 3, 5].forEach((t) => add(t, 'brush', 0, 0.22, t % 3 === 0 ? 0.038 : 0.022));
  }

  // Layer 4 (character+): playful marimba counter-riff
  if (isCharPlus && beat % 2 === 0) {
    add(1.0, 'marimba', chord[3] + 12, 0.6, 0.046);
    add(2.5, 'marimba', chord[1] + 12, 0.55, 0.042);
    add(5.0, 'marimba', chord[2] + 12, 0.55, 0.046);
  }

  // Summary shimmer
  if (isSummary && beat % 2 === 0) {
    add(0, 'bell', chord[3] + 12, 1.5, 0.052);
    add(3, 'bell', chord[2] + 12, 1.2, 0.038);
  }

  // Lead melody
  const lead: Voice = isMapPlus
    ? (costa ? 'flauta' : city ? 'accordion' : 'violin')
    : section % 2 === 0 ? 'flauta' : 'piano';
  const motifTable = isMapPlus && costa
    ? MENU_COSTA
    : isMapPlus && city
      ? MENU_BARRIO
      : section === 0
        ? MENU_A
        : section === 1
          ? MENU_B
          : section === 2
            ? MENU_C
            : MENU_A;
  const motif = motifTable[beat];
  if (motif) {
    motif.forEach(([t, midi, len], i) => {
      const variation = section === 3 && !isMapPlus && i === 1 && beat < 6 ? 2 : 0;
      const lvl = isSummary ? 0.118 : isMapPlus ? 0.108 : 0.098;
      add(t, lead, midi + variation, len * 0.92, i === 0 ? lvl : lvl * 0.84);
    });
  }

  return { seconds: pulse * 6, notes: notes.sort((a, b) => a.at - b.at) };
}

export function bar(scene: Scene, index: number) {
  if (scene.mood === 'menu') return menuBar(scene, index);
  const { mood, city, zone, weather, mode, myTurn } = scene;
  const dark = mood === 'debt' || mood === 'loss' || mood === 'jail';
  const isAuction = mood === 'auction';
  const isMenu = false;
  const isWin = mood === 'win';
  const isQuiet = mood === 'offer' || mood === 'loss' || mood === 'jail' || weather === 'niebla';
  const isActiveTurn = Boolean(myTurn && !isQuiet && !dark);
  const festive = isWin || mood === 'finale' || mood === 'event';

  const baseBpm = city ? 82 : 76;
  const bpm =
    baseBpm +
    (isAuction ? 8 : mood === 'debt' || mood === 'finale' ? 9 : isWin ? 6 : mood === 'jail' ? -10 : mood === 'offer' || mood === 'loss' ? -8 : isActiveTurn ? 4 : mode === 'duel' ? 4 : 0) +
    { primavera: 0, verano: 2, otono: -2, invierno: -4 }[scene.season];
  const pulse = 20 / bpm;

  const phrase = Math.floor(index / 8);
  const section = phrase % 4; // 32-bar parlor cycle: A - B - C - A'
  const beat = index % 8;
  const verse = dark
    ? [2, 4, 2, 5, 3, 4, 5, 2]
    : mood === 'event'
      ? [0, 3, 1, 0, 2, 3, 4, 0]
      : verses[phrase % verses.length];
  // Guarantee tonic resolution on bar 7 for major (C=36) / minor (A=33)
  const chordIdx = beat === 7 ? (dark ? 2 : 0) : verse[beat];
  const chord = chords[chordIdx];
  const notes: Note[] = [];

  function add(at: number, voice: Voice, midi: number, length: number, level: number) {
    const safeMidi = voice === 'brush' ? 0 : Math.max(29, Math.min(79, midi));
    notes.push({ at: at * pulse, voice, midi: safeMidi, length: length * pulse, level });
  }

  // Layer 1: Warm acoustic bass foundation (always gentle)
  const bassVoice: Voice = mood === 'loss' || mood === 'jail' ? 'bass' : 'tololoche';
  add(0, bassVoice, chord[0], 3.2, mood === 'jail' ? 0.14 : 0.19);
  if (isAuction) {
    add(2, 'bass', chord[0] + 7, 1.4, 0.11);
    add(4, 'bass', chord[0] + 12, 1.2, 0.12);
  } else if (isActiveTurn || mood === 'finale' || (festive && !isMenu)) {
    add(3, bassVoice, chord[0] + (city ? 12 : 7), 1.8, 0.125);
  } else if (mood === 'walk' && beat % 2 === 1) {
    add(3, bassVoice, chord[0] + 7, 1.6, 0.1);
  }

  // Layer 2: Soft parlor piano & harp chord bed
  const chordVoice: Voice = isMenu || mood === 'offer' ? 'harp' : isQuiet ? 'piano' : 'guitar';
  if (isMenu) {
    // Calm rolling harp arpeggio in menu — zero percussion
    chord.slice(1).forEach((n, s) => add(0.5 + s * 1.15, 'harp', n, 2.2, 0.055));
    add(4.2, 'piano', chord[1], 1.6, 0.052);
  } else if (isAuction) {
    // Subtle rhythmic pulse for auction tension (never harsh)
    [0, 1.5, 3, 4.5].forEach((t, i) =>
      add(t, 'piano', chord[1 + (i % 3)], 1.0, i % 2 === 0 ? 0.075 : 0.052),
    );
    add(2.5, 'bell', chord[3] + 12, 0.9, 0.042);
    if (beat % 2 === 0) add(5, 'marimba', chord[2] + 12, 0.7, 0.048);
  } else if (mood === 'jail' || mood === 'debt') {
    // Low hushed minor chords
    add(0.5, 'piano', chord[1], 2.8, 0.062);
    add(2.2, 'piano', chord[2], 2.4, 0.05);
    if (mood === 'debt' && beat % 2 === 1) add(4.5, 'bell', chord[3], 1.1, 0.036);
  } else if (mood === 'offer' || mood === 'event') {
    chord.slice(1).forEach((n, s) => add(0.4 + s * 0.95, 'harp', n, 2.0, 0.058));
    if (isActiveTurn || mood === 'event') {
      [1.5, 4.0].forEach((t, i) => add(t, 'marimba', chord[1 + ((i + beat) % 3)] + 12, 0.85, 0.058));
    }
  } else if (isWin) {
    chord.slice(1).forEach((n, s) => add(0.2 + s * 0.55, 'harp', n + 12, 2.2, 0.068));
    if (beat % 2 === 0) {
      add(0, 'bell', chord[3] + 12, 1.6, 0.062);
      add(3, 'piano', chord[2] + 12, 1.4, 0.07);
      add(1.5, 'trompeta', chord[1] + 12, 1.2, 0.042);
    }
  } else {
    // Walking / calm gameplay: gentle guitar/piano/jarana comping; breezy harp/marimba on costa
    const compVoice: Voice = scene.costa ? 'harp' : city ? 'jarana' : chordVoice;
    chord.slice(1).forEach((n, s) => add(0.5 + s * 0.8, compVoice, n, 1.9, isActiveTurn ? 0.056 : 0.044));
    if (isActiveTurn || city || scene.costa) {
      [1.5, 3.5, 5.0].forEach((t, i) =>
        add(t, 'marimba', chord[1 + ((i + beat) % 3)] + ((city || scene.costa) && i === 1 ? 12 : 0), 0.78, isActiveTurn ? 0.068 : 0.052),
      );
    }
  }

  // Layer 3: Ultra-gentle brush pulse ONLY during active moments (never in menu/jail/loss)
  if (isActiveTurn || isAuction || mood === 'finale') {
    const hits = isAuction ? [0, 3, 4.5] : [0, 3];
    for (const t of hits) {
      add(t, 'brush', 0, 0.28, t === 0 ? 0.036 : 0.024);
    }
  }

  // Layer 4: Lyrical lead melody rotating across sections and resting naturally
  const lead: Voice = isWin
    ? 'flauta'
    : dark
      ? (beat % 2 === 0 ? 'flauta' : 'violin')
      : isMenu
        ? (section % 2 === 0 ? 'piano' : 'flauta')
        : isAuction
          ? 'marimba'
          : mood === 'offer'
            ? 'harp'
            : (['piano', 'flauta', 'marimba', colours[(zone + section) % colours.length] === 'brass' ? 'violin' : colours[(zone + section) % colours.length]] as Voice[])[section];

  const motifTable = dark
    ? MINOR_GENTLE
    : section === 0
      ? PARLOR_A
      : section === 1
        ? PARLOR_B
        : section === 2
          ? PARLOR_C
          : PARLOR_A;
  const motif = motifTable[beat];

  // Rest slightly more during quiet waiting turns so it stays ambient
  const playLead = Boolean(motif) && (!isQuiet || beat % 2 === 0 || isWin || isMenu);
  if (playLead && motif) {
    motif.forEach(([t, midi, len], i) => {
      const variation = section === 3 && !dark && i === 1 && beat < 6 ? 2 : 0;
      const level = isMenu ? 0.088 : isWin ? 0.125 : isActiveTurn ? 0.118 : dark ? 0.075 : 0.082;
      add(t, lead, midi + variation, len * 0.96, i === 0 ? level : level * 0.82);
    });
    if (isActiveTurn && beat % 2 === 0 && motif.length > 0) {
      add(motif[0][0] + 0.5, 'harp', chord[2] + 12, 1.1, 0.048);
    }
  } else if (isActiveTurn && beat % 2 === 1) {
    const pattern = calls[(phrase * 7 + zone + beat * 3) % calls.length];
    pattern.slice(0, 2).forEach(([t, s], i) => {
      add(t, 'harp', chord[s] + 12, 1.4, i ? 0.055 : 0.07);
    });
  }

  return { seconds: pulse * 6, notes: notes.sort((a, b) => a.at - b.at) };
}

