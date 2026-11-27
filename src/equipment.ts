import type { Pilot, UpgradeTrack } from './pilot.ts';

export type ModuleId =
  | 'quick-wind' | 'hot-release' | 'surge-gear' | 'express-gear'
  | 'long-tuck' | 'feather-comb' | 'quick-tuck' | 'lift-stitch'
  | 'wide-treads' | 'flare-tabs' | 'bellows-heels' | 'landing-silk'
  | 'silver-assay' | 'parcel-hook' | 'gold-foil' | 'ring-receipt';

interface EquipmentModule {
  id: ModuleId;
  track: UpgradeTrack;
  name: string;
  effect: string;
  price: number;
  rank: 2 | 3;
  requires?: ModuleId;
}

export const modulesCatalog: readonly EquipmentModule[] = [
  { id: 'quick-wind', track: 'spring', name: 'Quick Wind', effect: 'Charge the launcher 25% faster.', price: 65, rank: 2 },
  { id: 'hot-release', track: 'spring', name: 'Hot Release', effect: 'Launch 8% faster at 90% charge or higher.', price: 80, rank: 2 },
  { id: 'surge-gear', track: 'spring', name: 'Surge Gear', effect: 'Surge adds 32% forward speed.', price: 145, rank: 3, requires: 'quick-wind' },
  { id: 'express-gear', track: 'spring', name: 'Express Gear', effect: 'Express rings boost speed to 2.2×.', price: 170, rank: 3, requires: 'hot-release' },

  { id: 'long-tuck', track: 'wing', name: 'Long Tuck', effect: 'Ducks and dives last 0.16 seconds longer.', price: 65, rank: 2 },
  { id: 'feather-comb', track: 'wing', name: 'Feather Comb', effect: 'Catch loose feathers 1.7 m farther away.', price: 75, rank: 2 },
  { id: 'quick-tuck', track: 'wing', name: 'Quick Tuck', effect: 'Ducks and dives recharge 0.45 seconds sooner.', price: 150, rank: 3, requires: 'long-tuck' },
  { id: 'lift-stitch', track: 'wing', name: 'Lift Stitch', effect: 'Refilling a flap with a feather gives a small upward kick.', price: 165, rank: 3, requires: 'feather-comb' },

  { id: 'wide-treads', track: 'bounce', name: 'Wide Treads', effect: 'Increases your bale and snowdrift catch width by 15%.', price: 70, rank: 2 },
  { id: 'flare-tabs', track: 'bounce', name: 'Flare Tabs', effect: 'Cuts guided landing error by up to 15%.', price: 80, rank: 2 },
  { id: 'bellows-heels', track: 'bounce', name: 'Bellows Heels', effect: 'Rebound 8% faster off bales and snowdrifts.', price: 160, rank: 3, requires: 'wide-treads' },
  { id: 'landing-silk', track: 'bounce', name: 'Landing Silk', effect: 'Cuts guided landing error by up to 30% with Flare Tabs.', price: 160, rank: 3, requires: 'flare-tabs' },

  { id: 'silver-assay', track: 'magnet', name: 'Silver Assay', effect: 'Cranberry drumsticks pay 1 extra stamp.', price: 80, rank: 2 },
  { id: 'parcel-hook', track: 'magnet', name: 'Parcel Hook', effect: 'Catch cranberry and honey-gold drumsticks 2 m farther away.', price: 85, rank: 2 },
  { id: 'gold-foil', track: 'magnet', name: 'Gold Foil', effect: 'Honey-gold drumsticks pay 2 extra stamps.', price: 170, rank: 3, requires: 'silver-assay' },
  { id: 'ring-receipt', track: 'magnet', name: 'Ring Receipt', effect: 'The first express ring of each flight pays 2 extra stamps.', price: 180, rank: 3, requires: 'parcel-hook' },
];

type EquipmentPilot = Pick<Pilot, 'ranks' | 'stamps' | 'modules'>;

function moduleState(pilot: EquipmentPilot, part: EquipmentModule): 'owned' | 'ready' | 'locked' {
  if (pilot.modules.includes(part.id)) return 'owned';
  const rankMet = pilot.ranks[part.track] >= part.rank;
  const parentMet = !part.requires || pilot.modules.includes(part.requires);
  return rankMet && parentMet ? 'ready' : 'locked';
}

export function getModuleState(pilot: EquipmentPilot, id: ModuleId): 'owned' | 'ready' | 'locked' {
  const part = modulesCatalog.find(entry => entry.id === id);
  return part ? moduleState(pilot, part) : 'locked';
}

export function installModule(pilot: EquipmentPilot, id: ModuleId): boolean {
  const part = modulesCatalog.find(entry => entry.id === id);
  if (!part || moduleState(pilot, part) !== 'ready' || pilot.stamps < part.price) return false;
  pilot.stamps -= part.price;
  pilot.modules.push(part.id);
  return true;
}
