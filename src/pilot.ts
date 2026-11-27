import { modulesCatalog, type ModuleId } from './equipment.ts';
import { FULL_JOURNEY, scoreLanding } from './stage.ts';

export const upgradeTracks = ['spring', 'wing', 'bounce', 'magnet'] as const;
export type UpgradeTrack = typeof upgradeTracks[number];
const campaignRouteIds = ['stage-one', 'stage-two', 'stage-three'] as const;
const routeIds = [...campaignRouteIds, 'full-journey'] as const;
export type RouteId = typeof routeIds[number];

export const scarfCatalog = [
  { id: 'airmail', name: 'County Teal', price: 0 },
  { id: 'harvest', name: 'Harvest Moon', price: 120 },
  { id: 'aurora', name: 'Northern Lights', price: 240 },
  { id: 'express', name: 'North Pole Express', price: 400 },
] as const;
export type ScarfId = typeof scarfCatalog[number]['id'];
type PaidScarfId = Exclude<ScarfId, 'airmail'>;

interface RouteBests {
  flightSeconds: number | null;
  flapsUsed: number | null;
}

export interface Pilot {
  best: number;
  stageOneBestScore: number;
  stageTwoBest: number;
  stageTwoBestScore: number;
  stageThreeBest: number;
  stageThreeBestScore: number;
  fullJourneyBest: number;
  fullJourneyBestScore: number;
  fullJourneyCompleted: boolean;
  routeBests: Partial<Record<RouteId, RouteBests>>;
  routesCompleted: number;
  selectedRoute: RouteId;
  stamps: number;
  ranks: Record<UpgradeTrack, number>;
  bonuses: Record<UpgradeTrack, boolean>;
  modules: ModuleId[];
  sound: boolean;
  scarves: PaidScarfId[];
  scarf: ScarfId;
  tours: number;
}

const routeRecordKeys = {
  'stage-one': { distance: 'best', score: 'stageOneBestScore' },
  'stage-two': { distance: 'stageTwoBest', score: 'stageTwoBestScore' },
  'stage-three': { distance: 'stageThreeBest', score: 'stageThreeBestScore' },
  'full-journey': { distance: 'fullJourneyBest', score: 'fullJourneyBestScore' },
} as const satisfies Record<RouteId, { distance: keyof Pilot; score: keyof Pilot }>;

export function getRouteRecord(pilot: Pilot, route: RouteId): { distance: number; score: number } {
  const { distance, score } = routeRecordKeys[route];
  return { distance: pilot[distance], score: pilot[score] };
}

export function getRouteBests(pilot: Pilot, route: RouteId): RouteBests {
  const { flightSeconds = null, flapsUsed = null } = pilot.routeBests[route] ?? {};
  return { flightSeconds, flapsUsed };
}

export function isRouteUnlocked(pilot: Pilot, route: RouteId): boolean {
  const index = routeIds.indexOf(route);
  return index >= 0 && index <= pilot.routesCompleted;
}

export function isRouteComplete(pilot: Pilot, route: RouteId): boolean {
  if (!isRouteUnlocked(pilot, route)) return false;
  return route === 'full-journey' ? pilot.fullJourneyCompleted : routeIds.indexOf(route) < pilot.routesCompleted;
}

export function recordFlight(
  pilot: Pilot, route: RouteId, metres: number, points: number, metrics?: Partial<RouteBests>,
): void {
  if (!isRouteUnlocked(pilot, route)) return;
  const { distance, score } = routeRecordKeys[route];
  pilot[distance] = Math.max(pilot[distance], count(metres));
  if (route === 'full-journey' && !scoreLanding(metres, FULL_JOURNEY).hit) return;
  const landingScore = points <= 1000 ? count(points) : 0;
  pilot[score] = Math.max(pilot[score], landingScore);
  if (landingScore === 0) return;
  if (route === 'full-journey') pilot.fullJourneyCompleted = true;
  else if (!isRouteComplete(pilot, route)) pilot.routesCompleted++;

  const { flightSeconds, flapsUsed } = readRouteBests(metrics);
  if (flightSeconds === null && flapsUsed === null) return;
  const bests = getRouteBests(pilot, route);
  if (flightSeconds !== null && (bests.flightSeconds === null || flightSeconds < bests.flightSeconds)) {
    bests.flightSeconds = flightSeconds;
  }
  if (flapsUsed !== null && (bests.flapsUsed === null || flapsUsed < bests.flapsUsed)) {
    bests.flapsUsed = flapsUsed;
  }
  pilot.routeBests[route] = bests;
}

const storageKey = 'gravy-county.pilot.v2';
const legacyKey = 'gravy-county.pilot.v1';
const newRanks = (): Pilot['ranks'] => ({ spring: 0, wing: 0, bounce: 0, magnet: 0 });
const newBonuses = (): Pilot['bonuses'] => ({ spring: false, wing: false, bounce: false, magnet: false });
const fresh = (): Pilot => ({
  best: 0, stageOneBestScore: 0, stageTwoBest: 0, stageTwoBestScore: 0,
  stageThreeBest: 0, stageThreeBestScore: 0, routeBests: {}, routesCompleted: 0,
  fullJourneyBest: 0, fullJourneyBestScore: 0, fullJourneyCompleted: false,
  selectedRoute: 'stage-one', stamps: 0, ranks: newRanks(), bonuses: newBonuses(), modules: [], sound: false,
  scarves: [], scarf: 'airmail', tours: 0,
});

function count(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
}

function readRouteBests(value: unknown): RouteBests {
  const { flightSeconds, flapsUsed } = (value ?? {}) as Partial<RouteBests>;
  return {
    flightSeconds: typeof flightSeconds === 'number' && Number.isFinite(flightSeconds) && flightSeconds > 0
      ? flightSeconds : null,
    flapsUsed: typeof flapsUsed === 'number' && Number.isSafeInteger(flapsUsed) && flapsUsed >= 0
      ? flapsUsed : null,
  };
}

function isPaidScarf(value: unknown): value is PaidScarfId {
  return value !== 'airmail' && scarfCatalog.some(scarf => scarf.id === value);
}

function installedModules(value: unknown, ranks: Pilot['ranks']): ModuleId[] {
  if (!Array.isArray(value)) return [];
  const stored = new Set<unknown>(value);
  const installed = new Set<ModuleId>();
  for (const { id, track, rank, requires } of modulesCatalog) {
    if (stored.has(id) && ranks[track] >= rank && (!requires || installed.has(requires))) {
      installed.add(id);
    }
  }
  return [...installed];
}

export function ownsScarf(pilot: Pilot, id: ScarfId): boolean {
  return id === 'airmail' || pilot.scarves.includes(id);
}

export function wearScarf(pilot: Pilot, id: ScarfId): boolean {
  const scarf = scarfCatalog.find(scarf => scarf.id === id);
  if (!scarf) return false;
  if (scarf.id !== 'airmail' && !ownsScarf(pilot, scarf.id)) {
    if (pilot.stamps < scarf.price) return false;
    pilot.stamps -= scarf.price;
    pilot.scarves.push(scarf.id);
  }
  pilot.scarf = scarf.id;
  return true;
}

export function canStartTour(pilot: Pilot): boolean {
  return upgradeTracks.every(id => pilot.ranks[id] === 3 && pilot.bonuses[id] === true);
}

export function startNewTour(pilot: Pilot): boolean {
  if (!canStartTour(pilot)) return false;
  pilot.ranks = newRanks();
  pilot.bonuses = newBonuses();
  pilot.modules = [];
  pilot.stamps = 0;
  pilot.tours = Math.min(Number.MAX_SAFE_INTEGER, pilot.tours + 1);
  pilot.routesCompleted = 0;
  pilot.fullJourneyCompleted = false;
  pilot.selectedRoute = 'stage-one';
  return true;
}

export function resetPilot(pilot: Pilot, clearBestScores = false): void {
  const {
    best, stageOneBestScore, stageTwoBest, stageTwoBestScore, stageThreeBest, stageThreeBestScore,
    fullJourneyBest, fullJourneyBestScore, routeBests, sound,
  } = pilot;
  const records = clearBestScores ? {} : {
    best, stageOneBestScore, stageTwoBest, stageTwoBestScore, stageThreeBest, stageThreeBestScore,
    fullJourneyBest, fullJourneyBestScore, routeBests,
  };
  Object.assign(pilot, fresh(), records, { sound });
}

function readProfile(key: string): Record<string, unknown> | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved as Record<string, unknown>;
  } catch { /* An unavailable or malformed save can be replaced by a fresh profile. */ }
}

export function loadPilot(): Pilot {
  const saved = readProfile(storageKey);
  if (saved) {
    const storedRanks = saved.ranks as Partial<Record<UpgradeTrack, unknown>> | undefined;
    const storedBonuses = saved.bonuses as Partial<Record<UpgradeTrack, unknown>> | undefined;
    const storedRouteBests = saved.routeBests as Partial<Record<RouteId, unknown>> | undefined;
    const ranks = newRanks();
    const bonuses = newBonuses();
    for (const id of upgradeTracks) {
      ranks[id] = Math.min(3, count(storedRanks?.[id]));
      bonuses[id] = ranks[id] > 0 && storedBonuses?.[id] === true;
    }
    const scarves = Array.isArray(saved.scarves) ? [...new Set(saved.scarves.filter(isPaidScarf))] : [];
    const pilot: Pilot = {
      best: count(saved.best), stageOneBestScore: Math.min(1000, count(saved.stageOneBestScore)),
      stageTwoBest: count(saved.stageTwoBest), stageTwoBestScore: Math.min(1000, count(saved.stageTwoBestScore)),
      stageThreeBest: count(saved.stageThreeBest), stageThreeBestScore: Math.min(1000, count(saved.stageThreeBestScore)),
      fullJourneyBest: count(saved.fullJourneyBest), fullJourneyBestScore: Math.min(1000, count(saved.fullJourneyBestScore)),
      fullJourneyCompleted: false,
      routeBests: {}, routesCompleted: 0, selectedRoute: 'stage-one',
      stamps: count(saved.stamps), ranks, bonuses, modules: installedModules(saved.modules, ranks), sound: saved.sound === true,
      scarves, scarf: scarves.find(id => id === saved.scarf) ?? 'airmail', tours: count(saved.tours),
    };
    for (const route of routeIds) {
      const bests = readRouteBests(storedRouteBests?.[route]);
      if (bests.flightSeconds !== null || bests.flapsUsed !== null) pilot.routeBests[route] = bests;
    }
    const needsProgressMigration = !Object.hasOwn(saved, 'routesCompleted');
    if (needsProgressMigration) {
      for (const route of campaignRouteIds) {
        const score = count(saved[routeRecordKeys[route].score]);
        if (score === 0 || score > 1000) break;
        pilot.routesCompleted++;
      }
    } else {
      const progress = count(saved.routesCompleted);
      if (progress <= campaignRouteIds.length) pilot.routesCompleted = progress;
    }
    pilot.fullJourneyCompleted = isRouteUnlocked(pilot, 'full-journey') && saved.fullJourneyCompleted === true;
    const selectedIndex = routeIds.findIndex(route => route === saved.selectedRoute);
    const preferredIndex = selectedIndex === -1 ? campaignRouteIds.length - 1 : selectedIndex;
    pilot.selectedRoute = routeIds[Math.min(preferredIndex, pilot.routesCompleted)];
    if (needsProgressMigration) savePilot(pilot);
    return pilot;
  }

  const legacy = readProfile(legacyKey);
  if (!legacy) return fresh();

  const pilot: Pilot = {
    ...fresh(),
    best: count(legacy.best),
    stageOneBestScore: 0,
    stamps: count(legacy.kernels),
    ranks: { ...newRanks(), wing: Math.max(0, Math.min(3, count(legacy.capacity, 2) - 2)) },
    sound: typeof legacy.sound === 'boolean' ? legacy.sound : true,
  };
  if (savePilot(pilot)) {
    try { localStorage.removeItem(legacyKey); }
    catch { /* A successful current save takes precedence over the legacy record. */ }
  }
  return pilot;
}

export function savePilot(pilot: Pilot): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(pilot));
    return true;
  } catch {
    // The flight log stays available in memory when browser storage is full or disabled.
    return false;
  }
}
