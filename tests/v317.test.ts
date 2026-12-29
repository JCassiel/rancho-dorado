import { describe, expect, it, vi } from 'vitest';
import { roster } from '../src/shared/board';
import { createDefaultProfile } from '../src/client/progression';
import { renderFriendsHereModalHtml, renderLobby } from '../src/client/ui/lobby';
import { renderPlazaContentHtml } from '../src/client/ui/hubModals';

function createFakeRoot() {
  let html = '';
  const listeners = new Map<string, Array<(e: Event) => void>>();
  return {
    get innerHTML() {
      return html;
    },
    set innerHTML(val: string) {
      html = val;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: (k: string, fn: (e: Event) => void) => {
      const list = listeners.get(k) ?? [];
      list.push(fn);
      listeners.set(k, list);
    },
  } as unknown as HTMLElement;
}

describe('v3.17.0: selección directa desde el menú principal', () => {
  it('renderLobby muestra mapa (1 toque), modo y personaje con Cambiar desde la principal', () => {
    const profile = createDefaultProfile();
    const root = createFakeRoot();
    const chosenAvatar = roster('valle')[0];
    renderLobby(
      root,
      {
        map: 'valle',
        name: 'Cassiel',
        avatar: chosenAvatar.id,
        tab: 'local',
        selectedMode: 'classic',
        shared: false,
        botCount: 3,
        botDifficulty: 'medium',
        joinCode: '',
        busy: false,
        state: null,
        myPlayerId: null,
        connected: true,
        profile,
        muted: false,
      },
      {
        onMapChange: vi.fn(),
        onNameChange: vi.fn(),
        onAvatarChange: vi.fn(),
        onTabChange: vi.fn(),
        onModeChange: vi.fn(),
        onBotCountChange: vi.fn(),
        onBotDifficultyChange: vi.fn(),
        onHouseRulesChange: vi.fn(),
        onStartLocal: vi.fn(),
        onJoinCodeChange: vi.fn(),
        onCreateRoom: vi.fn(),
        onJoinRoom: vi.fn(),
        onSpectateRoom: vi.fn(),
        onStartGame: vi.fn(),
        onRoundsChange: vi.fn(),
        onAddBotOnline: vi.fn(),
        onRemoveBotOnline: vi.fn(),
        onLeaveRoom: vi.fn(),
        onCopyInvite: vi.fn(),
        onShareInvite: vi.fn(),
        onOpenRules: vi.fn(),
        onOpenAchievements: vi.fn(),
        onOpenTutorial: vi.fn(),
        onToggleMute: vi.fn(),
      },
    );

    const html = root.innerHTML;
    expect(html).toContain('data-home-map="valle"');
    expect(html).toContain('data-home-map="mexico"');
    expect(html).toContain('Valle del Agave');
    expect(html).toContain('Barrio del Comal');
    expect(html).toContain('id="btn-open-modes"');
    expect(html).toContain('id="btn-open-characters"');
    expect(html).toContain(chosenAvatar.name);
    expect(html).toContain('Cambiar');
    expect(html).toContain('id="btn-start-local"');
    expect(html).toContain('id="btn-open-friends-here"');
    expect(html).toContain('id="btn-open-plaza"');
  });

  it('renderFriendsHereModalHtml incluye cambio rápido de mapa y personajes por jugador', () => {
    const profile = createDefaultProfile();
    const html = renderFriendsHereModalHtml({
      map: 'mexico',
      humanCount: 2,
      botCount: 1,
      players: [
        { name: 'Ana', avatar: 'chile' },
        { name: 'Luis', avatar: 'bici' },
      ],
      profile,
      selectedMode: 'classic',
    });

    expect(html).toContain('data-fh-map="valle"');
    expect(html).toContain('data-fh-map="mexico"');
    expect(html).toContain('Barrio del Comal');
    expect(html).toContain('data-fh-avatar="0:');
    expect(html).toContain('data-fh-avatar="1:');
  });

  it('renderPlazaContentHtml muestra mapa seleccionable y personaje activo para salas online', () => {
    const profile = createDefaultProfile();
    const html = renderPlazaContentHtml({
      plaza: null,
      profile,
      account: null,
      map: 'mexico',
      avatar: 'chile',
    });

    expect(html).toContain('data-plaza-map="valle"');
    expect(html).toContain('data-plaza-map="mexico"');
    expect(html).toContain('v314-online-setup');
    expect(html).toContain('aria-pressed="true"');
  });
});
