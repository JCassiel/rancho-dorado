import type { GameState, GameMode, WeatherType, Season } from '../shared/types';

export type Scene = {
  mood: 'menu' | 'walk' | 'offer' | 'auction' | 'debt' | 'jail' | 'finale' | 'win' | 'loss';
  city: boolean;
  mode: GameMode;
  zone: number;
  weather: WeatherType;
  season: Season;
};

export function menu(mode: GameMode, city: boolean): Scene {
  return { mood: 'menu', city, mode, zone: 0, weather: 'sol', season: 'primavera' };
}

export function sceneFor(state: GameState, id: string | null): Scene {
  const scene = menu(state.config.mode, state.config.map === 'mexico');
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
  const mood =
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
                : 'walk';
  // Each stretch between stations/corners shares its colour group's arrangement.
  return {
    ...scene,
    mood,
    zone: Math.floor((active?.position ?? 0) / 5),
    season: state.season,
    weather: state.weather,
  };
}

export type Voice =
  | 'guitar'
  | 'vihuela'
  | 'bass'
  | 'violin'
  | 'brass'
  | 'accordion'
  | 'piano'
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

export function bar(scene: Scene, index: number) {
  const { mood, city, zone, weather, mode } = scene;
  const dark = mood === 'debt' || mood === 'loss' || mood === 'jail';
  const urgent = mood === 'auction' || mood === 'debt' || mood === 'finale';
  const quiet = mood === 'offer' || mood === 'loss' || mood === 'jail' || weather === 'niebla';
  const festive = mood === 'win' || mode === 'fiesta' || mood === 'finale';
  const pulse =
    20 /
    ((city ? 86 : 76) +
      (urgent ? 14 : quiet ? -9 : mode === 'duel' || mode === 'sprint' ? 10 : festive ? 7 : 0) +
      { primavera: 0, verano: 3, otono: -2, invierno: -4 }[scene.season]);
  const phrase = Math.floor(index / 8);
  const beat = index % 8;
  const verse = dark ? [2, 4, 2, 5, 3, 4, 5, 2] : verses[phrase % verses.length];
  const chord = chords[verse[beat]];
  const notes: Note[] = [];
  function add(at: number, voice: Voice, midi: number, length: number, level: number) {
    const safeMidi = voice === 'brush' ? 0 : Math.max(29, Math.min(79, midi));
    notes.push({ at: at * pulse, voice, midi: safeMidi, length: length * pulse, level });
  }
  add(0, 'bass', chord[0], 2.6, 0.25);
  if (!quiet && mood !== 'menu') add(3, 'bass', chord[0] + 7, 1.7, 0.17);
  const picked = quiet || mood === 'menu' || (!city && zone % 2 === 0 && !urgent);
  if (picked) {
    [1, 2, 3, 2, 1].forEach((s, i) => add(i + 0.04, 'guitar', chord[s], 3, 0.105));
  } else {
    for (const t of city ? [1, 2.6, 4, 5] : [1, 2, 4, 5]) {
      for (let s = 1; s <= 3; s++)
        add(
          t + (t % 2 ? s : 4 - s) * 0.048,
          'vihuela',
          chord[s],
          t % 2 ? 1.3 : 0.72,
          t % 2 ? 0.078 : 0.049,
        );
    }
  }
  if (!quiet && (city || urgent || festive || zone === 3)) {
    for (const t of urgent ? [0, 1, 2, 3, 4, 5] : [0, 2, 3, 5])
      add(t, 'brush', 0, 0.35, t % 3 ? 0.04 : 0.085);
  }
  const answer = beat % 4 >= 2;
  const solo =
    mood === 'win'
      ? 'brass'
      : mood === 'jail'
        ? 'accordion'
        : dark || weather === 'atardecer'
          ? 'violin'
          : answer
            ? city
              ? 'accordion'
              : 'guitar'
            : colours[(zone + (phrase % 2)) % colours.length];
  const high = (zone >= 4 || city || phrase % 3 === 1) && !dark;
  const pattern = calls[(phrase * 7 + zone + beat * 3) % calls.length];
  // Opening call from the plaza. Echo its contour in the relative minor.
  if (beat === 0 && phrase % 4 === 0 && !quiet) {
    const call = dark ? [64, 69, 72, 71, 69] : [67, 72, 76, 74, 72];
    const offsets = [0, 0.75, 1.5, 3, 3.5, 5.7];
    call.forEach((pitch, i) =>
      add(offsets[i], solo, pitch, (offsets[i + 1] - offsets[i]) * 0.92, i === 2 ? 0.19 : 0.15),
    );
  } else if (beat === 7) add(0, solo, dark ? 69 : 72, 4, 0.16);
  else if (beat !== 3 && (!quiet || beat % 2 === 0)) {
    // Occasional breath bar on odd phrases keeps long sessions airy and organic.
    const restBar = !urgent && !festive && beat === 5 && phrase % 5 === 2;
    if (!restBar) {
      pattern.forEach(([t, s], i) => {
        const string = answer ? 4 - s : s;
        const end = pattern[i + 1]?.[0] ?? 5.85;
        add(t, solo, chord[string] + (high || answer ? 12 : 0), (end - t) * 0.91, i ? 0.135 : 0.18);
      });
    }
  }
  if (beat === 3 || (festive && beat === 7)) {
    [3, 2, 1].forEach((s, i) =>
      add(1 + i * 1.4, city ? 'piano' : 'violin', chord[s] + 12, 1.35, 0.12),
    );
  }
  return { seconds: pulse * 6, notes: notes.sort((a, b) => a.at - b.at) };
}
