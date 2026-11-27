import { modulesCatalog, type ModuleId } from './equipment.ts';

export const upgradeTracks = ['spring', 'wing', 'bounce', 'magnet'] as const;
export type UpgradeTrack = typeof upgradeTracks[number];
export type RouteId = 'stage-one' | 'stage-two';

export const scarfCatalog = [
  { id: 'airmail', name: 'County Teal', price: 0 },
  { id: 'harvest', name: 'Harvest Moon', price: 120 },
  { id: 'aurora', name: 'Northern Lights', price: 240 },
  { id: 'express', name: 'North Pole Express', price: 400 },
] as const;
export type ScarfId = typeof scarfCatalog[number]['id'];
type PaidScarfId = Exclude<ScarfId, 'airmail'>;

export interface Pilot {
  best: number;
  stageOneBestScore: number;
  stageTwoBest: number;
  stageTwoBestScore: number;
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

const storageKey = 'gravy-county.pilot.v2';
const legacyKey = 'gravy-county.pilot.v1';
const newRanks = (): Pilot['ranks'] => ({ spring: 0, wing: 0, bounce: 0, magnet: 0 });
const newBonuses = (): Pilot['bonuses'] => ({ spring: false, wing: false, bounce: false, magnet: false });
const fresh = (): Pilot => ({
  best: 0, stageOneBestScore: 0, stageTwoBest: 0, stageTwoBestScore: 0,
  selectedRoute: 'stage-two', stamps: 0, ranks: newRanks(), bonuses: newBonuses(), modules: [], sound: false,
  scarves: [], scarf: 'airmail', tours: 0,
});

function count(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fallback;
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
  pilot.selectedRoute = 'stage-one';
  return true;
}

export function resetPilot(pilot: Pilot, clearBestScores = false): void {
  const { best, stageOneBestScore, stageTwoBest, stageTwoBestScore, sound } = pilot;
  const records = clearBestScores ? {} : { best, stageOneBestScore, stageTwoBest, stageTwoBestScore };
  Object.assign(pilot, fresh(), records, { selectedRoute: 'stage-one', sound });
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
    const ranks = newRanks();
    const bonuses = newBonuses();
    for (const id of upgradeTracks) {
      ranks[id] = Math.min(3, count(storedRanks?.[id]));
      bonuses[id] = ranks[id] > 0 && storedBonuses?.[id] === true;
    }
    const scarves = Array.isArray(saved.scarves) ? [...new Set(saved.scarves.filter(isPaidScarf))] : [];
    return {
      best: count(saved.best), stageOneBestScore: Math.min(1000, count(saved.stageOneBestScore)),
      stageTwoBest: count(saved.stageTwoBest), stageTwoBestScore: Math.min(1000, count(saved.stageTwoBestScore)),
      selectedRoute: saved.selectedRoute === 'stage-one' ? 'stage-one' : 'stage-two',
      stamps: count(saved.stamps), ranks, bonuses, modules: installedModules(saved.modules, ranks), sound: saved.sound === true,
      scarves, scarf: scarves.find(id => id === saved.scarf) ?? 'airmail', tours: count(saved.tours),
    };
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
