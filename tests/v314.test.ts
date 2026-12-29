import { describe, expect, it } from 'vitest';
import { getWeekKey } from '../src/shared/achievements';
import { filterChatText, sanitizePublicName } from '../src/shared/chatFilter';
import { getSeasonLevel, SEASON_PASS_TIERS, UPCOMING_SUPPORTER_PACKS } from '../src/shared/cosmetics';
import { getLeagueForLevel } from '../src/shared/hubTypes';
import {
  buyCosmeticWithSeeds,
  claimSeasonPassTier,
  createDefaultProfile,
  mergeCloudProfiles,
} from '../src/client/progression';
import { HubService, type HubStorage } from '../src/worker/hub';

function createMemoryStorage(): HubStorage {
  const store = new Map<string, unknown>();
  return {
    async get<T = unknown>(key: string): Promise<T | undefined> {
      const val = store.get(key);
      return val === undefined ? undefined : (structuredClone(val) as T);
    },
    async put<T = unknown>(key: string, value: T): Promise<void> {
      store.set(key, structuredClone(value));
    },
    async delete(key: string): Promise<boolean> {
      return store.delete(key);
    },
    async list<T = unknown>(options?: { prefix?: string }): Promise<Map<string, T>> {
      const out = new Map<string, T>();
      const prefix = options?.prefix ?? '';
      for (const [k, v] of store.entries()) {
        if (k.startsWith(prefix)) out.set(k, structuredClone(v) as T);
      }
      return out;
    },
  };
}

describe('v3.14.0 — Cloud accounts, merge, leaderboard, plaza, cosmetics & season pass', () => {
  it('mergeCloudProfiles never drops the highest value across devices', () => {
    const local = createDefaultProfile();
    local.xp = 600;
    local.seeds = 40;
    local.wins = 3;
    local.seasonXp = 300;
    local.unlockedAchievements = ['first_buy'];
    local.ownedCosmetics = ['flag:gold_pennant'];
    local.collectedProperties = { valle: [1, 3], mexico: [1] };
    local.rivalMemory = { fox: { winsAgainst: 2, lossesAgainst: 1 } };
    local.updatedAt = 1000;

    const remote = createDefaultProfile();
    remote.xp = 450;
    remote.seeds = 95;
    remote.wins = 5;
    remote.seasonXp = 520;
    remote.unlockedAchievements = ['first_win'];
    remote.ownedCosmetics = ['emote:gg'];
    remote.collectedProperties = { valle: [3, 6], mexico: [4] };
    remote.rivalMemory = { fox: { winsAgainst: 1, lossesAgainst: 4 }, cat: { winsAgainst: 2, lossesAgainst: 0 } };
    remote.updatedAt = 2000;

    const merged = mergeCloudProfiles(local, remote);
    expect(merged.xp).toBe(600);
    expect(merged.seeds).toBe(95);
    expect(merged.wins).toBe(5);
    expect(merged.seasonXp).toBe(520);
    expect(merged.unlockedAchievements).toEqual(expect.arrayContaining(['first_buy', 'first_win']));
    expect(merged.ownedCosmetics).toEqual(expect.arrayContaining(['flag:gold_pennant', 'emote:gg']));
    expect(merged.collectedProperties?.valle).toEqual([1, 3, 6]);
    expect(merged.collectedProperties?.mexico).toEqual([1, 4]);
    expect(merged.rivalMemory?.fox).toEqual({ winsAgainst: 2, lossesAgainst: 4 });
    expect(merged.rivalMemory?.cat).toEqual({ winsAgainst: 2, lossesAgainst: 0 });
  });

  it('registers account, recovers with code merging progress, respects privacy, logs out and deletes', async () => {
    const hub = new HubService(createMemoryStorage());
    const p1 = createDefaultProfile();
    p1.xp = 500;
    p1.seeds = 50;
    p1.wins = 2;

    const reg = await hub.registerAccount({
      publicName: 'Cassiel',
      avatar: 'fox',
      optInLeaderboard: false,
      profile: p1,
    });
    expect(reg.recoveryCode).toMatch(/^MB-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(reg.account.friendCode).toMatch(/^MB-[A-Z0-9]{4}$/);

    // Opt-out player should not appear in leaderboard top list
    const hiddenLb = await hub.getLeaderboard({ scope: 'global', metric: 'xp', league: 'all', token: reg.sessionToken });
    expect(hiddenLb.top.length).toBe(0);
    expect(hiddenLb.me?.rank).toBe(0);

    // Recover on another device with higher seeds & wins -> safe merge
    const device2 = createDefaultProfile();
    device2.xp = 200;
    device2.seeds = 120;
    device2.wins = 4;

    const logged = await hub.loginWithRecoveryCode({
      recoveryCode: reg.recoveryCode,
      localProfile: device2,
    });
    expect(logged).not.toBeNull();
    expect(logged!.profile.xp).toBe(500);
    expect(logged!.profile.seeds).toBe(120);
    expect(logged!.profile.wins).toBe(4);

    // Opt-in makes player appear in their league
    await hub.updateSettings(logged!.sessionToken, { optInLeaderboard: true });
    const visibleLb = await hub.getLeaderboard({ scope: 'global', metric: 'xp', league: 'semillero', token: logged!.sessionToken });
    expect(visibleLb.top.length).toBe(1);
    expect(visibleLb.top[0].publicName).toBe('Cassiel');
    expect(visibleLb.me?.rank).toBe(1);

    // Logout invalidates token
    await hub.logout(logged!.sessionToken);
    expect(await hub.getSession(logged!.sessionToken)).toBeNull();

    // Delete requires explicit confirmation
    const denyDelete = await hub.deleteAccount(reg.sessionToken, false);
    expect(denyDelete.ok).toBe(false);
    const okDelete = await hub.deleteAccount(reg.sessionToken, true);
    expect(okDelete.ok).toBe(true);
    expect(await hub.getSession(reg.sessionToken)).toBeNull();
  });

  it('enforces anti-cheat limits, leagues, and weekly reward claim', async () => {
    const hub = new HubService(createMemoryStorage());
    const pA = createDefaultProfile();
    pA.xp = 300;
    const accA = await hub.registerAccount({ publicName: 'JugadorA', avatar: 'fox', optInLeaderboard: true, profile: pA });

    const now = Date.now();
    // Too short match rejected
    const shortRes = await hub.recordMatchComplete(accA.sessionToken, {
      matchId: 'short1',
      mode: 'classic',
      map: 'valle',
      won: true,
      rounds: 0,
      durationSec: 2,
      xpEarned: 100,
      albumCount: 2,
    }, now);
    expect(shortRes.ok).toBe(false);

    // XP capped at 350
    const okRes = await hub.recordMatchComplete(accA.sessionToken, {
      matchId: 'ok1',
      mode: 'classic',
      map: 'valle',
      won: true,
      rounds: 8,
      durationSec: 120,
      xpEarned: 99999,
      albumCount: 4,
    }, now);
    expect(okRes.ok).toBe(true);
    expect(okRes.xpCounted).toBe(350);

    // Duplicate matchId rejected
    const dupRes = await hub.recordMatchComplete(accA.sessionToken, {
      matchId: 'ok1',
      mode: 'classic',
      map: 'valle',
      won: true,
      rounds: 8,
      durationSec: 120,
      xpEarned: 120,
      albumCount: 4,
    }, now + 30_000);
    expect(dupRes.ok).toBe(false);

    // League mapping
    expect(getLeagueForLevel(1).id).toBe('semillero');
    expect(getLeagueForLevel(6).id).toBe('valle');
    expect(getLeagueForLevel(12).id).toBe('hacienda');
    expect(getLeagueForLevel(18).id).toBe('leyenda');

    // Weekly reward claim on next week
    const nextWeekNow = now + 7 * 86_400_000;
    const wkLb = await hub.getLeaderboard({ scope: 'weekly', metric: 'xp', league: 'all', token: accA.sessionToken, now: nextWeekNow });
    expect(wkLb.weekKey).not.toBe(getWeekKey(new Date(now)));
    expect(wkLb.pendingWeeklyReward?.seeds).toBe(80);
    const claim = await hub.claimWeeklyLeaderboardReward(accA.sessionToken, nextWeekNow);
    expect(claim.ok).toBe(true);
    const secondClaim = await hub.claimWeeklyLeaderboardReward(accA.sessionToken, nextWeekNow);
    expect(secondClaim.ok).toBe(false);
  });

  it('supports plaza public rooms, quick match, friend code lookup, and chat filtering', async () => {
    const hub = new HubService(createMemoryStorage());
    const p = createDefaultProfile();
    const acc = await hub.registerAccount({ publicName: 'Elena', avatar: 'cat', optInLeaderboard: true, profile: p });

    expect(await hub.findQuickMatch({ mode: 'duel', map: 'valle' })).toBeNull();

    await hub.upsertPublicRoom({
      code: 'AB12C',
      hostName: 'Elena',
      hostAvatar: 'cat',
      mode: 'duel',
      map: 'valle',
      playersCount: 1,
      maxPlayers: 6,
      phase: 'lobby',
      spectatorCount: 0,
      updatedAt: Date.now(),
    });

    const found = await hub.findQuickMatch({ mode: 'duel', map: 'valle' });
    expect(found?.code).toBe('AB12C');

    await hub.heartbeatPresence({
      sessionId: 's1',
      name: 'Elena',
      avatar: 'cat',
      friendCode: acc.account.friendCode,
      roomCode: 'AB12C',
    });

    const friend = await hub.resolveFriendCode(acc.account.friendCode);
    expect(friend.found).toBe(true);
    expect(friend.roomCode).toBe('AB12C');

    const badChat = filterChatText('Hola pendejo visita https://spam.test aaaaaaaa');
    expect(badChat.flagged).toBe(true);
    expect(badChat.text).toContain('***');
    expect(badChat.text).toContain('[enlace]');
    expect(sanitizePublicName('<b>Elena</b>')).toBe('bElena/b');

    const chatRes = await hub.postPlazaChat({ senderId: 's1', senderName: 'Elena', avatar: 'cat', text: '¡Buena suerte!' });
    expect(chatRes.ok).toBe(true);

    const plaza = await hub.getPlazaSnapshot();
    expect(plaza.publicRooms.length).toBe(1);
    expect(plaza.onlineCount).toBe(1);
    expect(plaza.chat.length).toBe(1);
  });

  it('supports buying cosmetics with seeds and claiming free Season Pass tiers without payments', () => {
    let profile = createDefaultProfile();
    profile.seeds = 30;
    const failBuy = buyCosmeticWithSeeds(profile, 'flag:crown_valley', 140);
    expect(failBuy.ok).toBe(false);

    const okBuy = buyCosmeticWithSeeds(profile, 'flag:gold_pennant', 20);
    expect(okBuy.ok).toBe(true);
    expect(okBuy.profile.seeds).toBe(10);
    expect(okBuy.profile.ownedCosmetics).toContain('flag:gold_pennant');

    profile = { ...okBuy.profile, seasonXp: 650 };
    expect(getSeasonLevel(650).level).toBe(3);

    const tier1 = claimSeasonPassTier(profile, 1);
    expect(tier1.ok).toBe(true);
    expect(tier1.profile.seeds).toBe(30);

    const tier3 = claimSeasonPassTier(tier1.profile, 3);
    expect(tier3.ok).toBe(true);
    expect(tier3.profile.ownedCosmetics).toContain('emote:pinata');

    const tier10 = claimSeasonPassTier(tier3.profile, 10);
    expect(tier10.ok).toBe(false);

    expect(SEASON_PASS_TIERS.length).toBe(10);
    expect(UPCOMING_SUPPORTER_PACKS.every((p) => p.badge === 'Próximamente')).toBe(true);
  });
});
