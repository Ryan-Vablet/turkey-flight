import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { canStartTour, loadPilot, ownsScarf, resetPilot, savePilot, startNewTour, wearScarf } from '../src/pilot.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const noBonuses = { spring: false, wing: false, bounce: false, magnet: false };

function mockStorage(t: TestContext, store = new Map<string, string>()) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}

test('a previous pilot keeps earned flaps and converts their kernel balance once', t => {
  const store = mockStorage(t, new Map([['gravy-county.pilot.v1',
    JSON.stringify({ best: 127, capacity: 4, kernels: 9, sound: true })]]));
  const pilot = loadPilot();
  assert.deepEqual(pilot, { best: 127, stageOneBestScore: 0, stageTwoBest: 0, stageTwoBestScore: 0,
    selectedRoute: 'stage-two', stamps: 9, ranks: { ...starter, wing: 2 }, bonuses: noBonuses, sound: true,
    modules: [], scarves: [], scarf: 'airmail', tours: 0 });
  assert.ok(!store.has('gravy-county.pilot.v1'));
  pilot.stamps -= 3;
  pilot.stageOneBestScore = 746;
  savePilot(pilot);
  assert.equal(loadPilot().stamps, 6);
  assert.equal(loadPilot().stageOneBestScore, 746);
  // Profiles written before the December route keep their first delivery and equipment.
  store.set('gravy-county.pilot.v2', JSON.stringify({best:375, stageOneBestScore:988, stamps:17, ranks:pilot.ranks}));
  const december = loadPilot();
  assert.equal(december.selectedRoute, 'stage-two');
  assert.equal(december.stageTwoBestScore, 0);
  assert.equal(december.stageOneBestScore, 988);
  assert.deepEqual(december.bonuses, noBonuses);
  assert.deepEqual(december.modules, []);
  assert.deepEqual(december.scarves, []);
  assert.equal(december.scarf, 'airmail');
  assert.equal(december.tours, 0);
  december.stageTwoBest = 650;
  december.stageTwoBestScore = 997;
  december.selectedRoute = 'stage-one';
  savePilot(december);
  assert.deepEqual(loadPilot(), december);
});

test('profiles preserve installed bonuses only for branches with a valid rank', t => {
  const store = mockStorage(t);
  assert.deepEqual(loadPilot().bonuses, noBonuses);
  store.set('gravy-county.pilot.v2', JSON.stringify({
    best: 620, stageOneBestScore: 922, stageTwoBest: 850, stageTwoBestScore: 988,
    selectedRoute: 'stage-one', stamps: 23, sound: true,
    ranks: { spring: 1, wing: 3, bounce: 2, magnet: 0 },
    bonuses: { spring: true, wing: 'true', magnet: true, obsolete: true },
  }));
  const pilot = loadPilot();
  assert.deepEqual(pilot.bonuses, { ...noBonuses, spring: true });
  pilot.bonuses.bounce = true;
  pilot.stamps -= 8;
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});

test('saved modules require a sufficient base rank and an installed parent', t => {
  const store = mockStorage(t);
  const profile = { ranks: { ...starter, spring: 3 }, stamps: 17 };
  store.set('gravy-county.pilot.v2', JSON.stringify({
    ...profile, modules: ['surge-gear', 'quick-wind', null, 'unknown', 'quick-wind'],
  }));
  const pilot = loadPilot();
  assert.deepEqual(pilot.modules, ['quick-wind', 'surge-gear']);
  assert.equal(pilot.stamps, 17);
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);

  store.set('gravy-county.pilot.v2', JSON.stringify({ ...profile, modules: ['surge-gear'] }));
  assert.deepEqual(loadPilot().modules, []);

  store.set('gravy-county.pilot.v2', JSON.stringify({
    ...profile, ranks: { ...starter, spring: 2 }, modules: ['quick-wind', 'surge-gear'],
  }));
  assert.deepEqual(loadPilot().modules, ['quick-wind']);
});

test('scarves charge once, equip immediately, and survive reload', t => {
  mockStorage(t);
  const pilot = loadPilot();
  pilot.stamps = 521;
  assert.ok(ownsScarf(pilot, 'airmail'));
  assert.ok(wearScarf(pilot, 'express'));
  assert.equal(pilot.stamps, 121);
  assert.equal(pilot.scarf, 'express');
  assert.ok(wearScarf(pilot, 'harvest'));
  assert.equal(pilot.stamps, 1);
  assert.equal(pilot.scarf, 'harvest');
  const purchased = structuredClone(pilot);
  assert.equal(wearScarf(pilot, 'aurora'), false);
  assert.equal(wearScarf(pilot, 'unknown' as Parameters<typeof wearScarf>[1]), false);
  assert.deepEqual(pilot, purchased);
  assert.ok(wearScarf(pilot, 'airmail'));
  assert.equal(pilot.scarf, 'airmail');
  assert.ok(wearScarf(pilot, 'express'));
  assert.equal(pilot.stamps, 1);
  assert.deepEqual(pilot.scarves, ['express', 'harvest']);
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});

test('invalid saved scarf selections and tours fall back to defaults', t => {
  const store = mockStorage(t);
  store.set('gravy-county.pilot.v2', JSON.stringify({
    scarves: ['harvest', 'airmail', 'harvest', null, 'unknown'],
    scarf: 'aurora',
    tours: -5,
  }));
  const pilot = loadPilot();
  assert.deepEqual(pilot.scarves, ['harvest']);
  assert.equal(pilot.scarf, 'airmail');
  assert.equal(pilot.tours, 0);
});

test('a new tour requires the four base branches and preserves career records after reset', t => {
  mockStorage(t);
  const pilot = loadPilot();
  Object.assign(pilot, {
    best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
    stamps: 350, sound: true, tours: 2,
    ranks: { spring: 3, wing: 3, bounce: 3, magnet: 2 },
    bonuses: { spring: true, wing: true, bounce: true, magnet: true },
  });
  assert.ok(wearScarf(pilot, 'aurora'));
  const unfinished = structuredClone(pilot);
  assert.equal(canStartTour(pilot), false);
  assert.equal(startNewTour(pilot), false);
  assert.deepEqual(pilot, unfinished);
  pilot.ranks.magnet = 3;
  pilot.bonuses.wing = false;
  assert.equal(canStartTour(pilot), false);
  pilot.bonuses.wing = true;
  assert.equal(canStartTour(pilot), true);
  pilot.modules.push('quick-wind');
  assert.ok(startNewTour(pilot));
  assert.deepEqual(pilot, {
    ...unfinished, stamps: 0, tours: 3, ranks: starter, bonuses: noBonuses, modules: [], selectedRoute: 'stage-one',
  });
  assert.equal(startNewTour(pilot), false);
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});

test('resetting the game keeps lifetime bests unless explicitly cleared', t => {
  const progress = {
    best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
    selectedRoute: 'stage-two', stamps: 350, sound: true, tours: 2,
    ranks: { spring: 3, wing: 3, bounce: 2, magnet: 2 },
    bonuses: { spring: true, wing: true, bounce: true, magnet: true },
    modules: ['quick-wind', 'surge-gear'], scarves: ['harvest', 'express'], scarf: 'express',
  };
  const store = mockStorage(t, new Map([
    ['gravy-county.pilot.v1', JSON.stringify({ best: 127, capacity: 4, kernels: 9 })],
    ['gravy-county.pilot.v2', JSON.stringify(progress)],
  ]));
  const pilot = loadPilot();
  assert.deepEqual(pilot, progress);
  resetPilot(pilot);
  const freshJourney = {
    selectedRoute: 'stage-one', stamps: 0, sound: true, tours: 0,
    ranks: starter, bonuses: noBonuses, modules: [], scarves: [], scarf: 'airmail',
  };
  assert.deepEqual(pilot, {
    ...freshJourney, best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
  });
  assert.deepEqual(loadPilot(), progress);
  assert.ok(savePilot(pilot));
  assert.ok(store.has('gravy-county.pilot.v1'));
  assert.deepEqual(loadPilot(), pilot);
  resetPilot(pilot, true);
  assert.deepEqual(pilot, {
    ...freshJourney, best: 0, stageOneBestScore: 0, stageTwoBest: 0, stageTwoBestScore: 0,
  });
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});
