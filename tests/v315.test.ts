import { describe, expect, it, vi } from 'vitest';
import { AVATARS, getAvatarGender, roster, TILES } from '../src/shared/board';
import { createTileTexture, getSpecialTileTheme } from '../src/client/scene3d/textures';
import { createDefaultProfile } from '../src/client/progression';
import { renderCharactersModalHtml, renderFriendsHereModalHtml } from '../src/client/ui/lobby';
import { pxPortrait } from '../src/client/ui/pixelArt';

describe('v3.15.0 — Casillas especiales diferenciadas y selector de personajes', () => {
  it('asigna tema especial propio a toda casilla no normal y conserva propiedades normales', () => {
    for (const tile of TILES) {
      const theme = getSpecialTileTheme(tile);
      if (tile.type === 'property') {
        expect(theme, `La propiedad ${tile.name} no debe usar tema especial`).toBeNull();
      } else {
        expect(theme, `La casilla especial ${tile.name} (${tile.type}) debe tener tema propio`).not.toBeNull();
        expect(theme!.label.length).toBeGreaterThan(2);
        expect(theme!.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(theme!.border).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it('renderiza texturas sin errores para los 40 espacios y muestra etiqueta clara en especiales', () => {
    const drawnText: string[] = [];
    const context = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      save() {},
      restore() {},
      scale() {},
      translate() {},
      rotate() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      bezierCurveTo() {},
      arc() {},
      fill() {},
      stroke() {},
      fillRect() {},
      strokeRect() {},
      setLineDash() {},
      measureText: (t: string) => ({
        width: t.length * 8,
        actualBoundingBoxLeft: t.length * 4,
        actualBoundingBoxRight: t.length * 4,
        actualBoundingBoxAscent: 10,
        actualBoundingBoxDescent: 4,
      }),
      fillText(label: string) {
        drawnText.push(label);
      },
    };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
    try {
      for (const tile of TILES) {
        drawnText.length = 0;
        const tex = createTileTexture(tile, {
          ownerName: null,
          ownerColor: null,
          ownerSymbol: null,
          level: 0,
          mortgaged: false,
          colorblind: false,
          orientation: 'vertical',
        });
        tex.dispose();
        const theme = getSpecialTileTheme(tile);
        if (theme) {
          expect(drawnText).toContain(theme.label);
        }
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('agrega 6 personajes originales con género, ventajas y retratos únicos', () => {
    const newIds = ['valeria', 'mateo_brasa', 'ximena_luz', 'diego_rueda', 'camila_son', 'hector_cafe'] as const;
    for (const id of newIds) {
      const def = AVATARS.find((a) => a.id === id);
      expect(def, `Falta el personaje ${id}`).toBeDefined();
      expect(['hombre', 'mujer']).toContain(getAvatarGender(def!));
      expect(def!.perk).toBeTruthy();
      expect(pxPortrait(def!.id, 48)).toContain('<svg');
    }

    const valleRoster = roster('valle');
    const mexicoRoster = roster('mexico');
    expect(valleRoster.some((a) => getAvatarGender(a) === 'mujer')).toBe(true);
    expect(valleRoster.some((a) => getAvatarGender(a) === 'hombre')).toBe(true);
    expect(mexicoRoster.some((a) => getAvatarGender(a) === 'mujer')).toBe(true);
    expect(mexicoRoster.some((a) => getAvatarGender(a) === 'hombre')).toBe(true);

    const names = AVATARS.map((a) => a.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('renderiza selector separado por Hombre/Mujer y panel comparativo lado a lado', () => {
    const profile = createDefaultProfile();
    const html = renderCharactersModalHtml({
      map: 'valle',
      name: 'Cassiel',
      avatar: 'fox',
      profile,
      genderFilter: 'all',
      compareIds: ['valeria', 'mateo_brasa'],
    });
    expect(html).toContain('data-gender-tab="mujer"');
    expect(html).toContain('data-gender-tab="hombre"');
    expect(html).toContain('char-compare-panel');
    expect(html).toContain('Valeria Astral');
    expect(html).toContain('Mateo Brasa');

    const fhHtml = renderFriendsHereModalHtml({
      map: 'valle',
      humanCount: 2,
      botCount: 0,
      players: [
        { name: 'Ana', avatar: 'valeria' },
        { name: 'Luis', avatar: 'mateo_brasa' },
      ],
      profile,
      selectedMode: 'classic',
      genderFilter: 'all',
    });
    expect(fhHtml).toContain('data-fh-gender-tab="mujer"');
    expect(fhHtml).toContain('data-fh-gender-tab="hombre"');
    expect(fhHtml).toContain('valeria');
    expect(fhHtml).toContain('mateo_brasa');
  });
});
