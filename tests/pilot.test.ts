import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import {
  canStartTour, getRouteBests, getRouteRecord, isRouteComplete, isRouteUnlocked, loadPilot, ownsScarf, recordFlight,
  resetPilot, savePilot, startNewTour, wearScarf,
} from '../src/pilot.ts';
import { FULL_JOURNEY, scoreLanding, STAGE_ONE, STAGE_THREE, STAGE_TWO } from '../src/stage.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const noBonuses = { spring: false, wing: false, bounce: false, magnet: false };
const noRouteBests = { flightSeconds: null, flapsUsed: null };
const noJourneyProgress = { fullJourneyBest: 0, fullJourneyBestScore: 0, fullJourneyCompleted: false };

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
    stageThreeBest: 0, stageThreeBestScore: 0, routeBests: {}, routesCompleted: 0,
    ...noJourneyProgress,
    selectedRoute: 'stage-one', stamps: 9, ranks: { ...starter, wing: 2 }, bonuses: noBonuses, sound: true,
    modules: [], scarves: [], scarf: 'airmail', tours: 0 });
  assert.ok(!store.has('gravy-county.pilot.v1'));
  pilot.stamps -= 3;
  pilot.stageOneBestScore = 746;
  savePilot(pilot);
  assert.equal(loadPilot().stamps, 6);
  assert.equal(loadPilot().stageOneBestScore, 746);
  // Profiles written before the December route keep their first delivery and equipment.
  store.set('gravy-county.pilot.v2', JSON.stringify({
    best: 375, stageOneBestScore: 988, selectedRoute: 'stage-three', stamps: 17, ranks: pilot.ranks,
  }));
  const december = loadPilot();
  assert.equal(december.selectedRoute, 'stage-two');
  assert.equal(isRouteComplete(december, 'stage-one'), true);
  assert.equal(isRouteUnlocked(december, 'stage-three'), false);
  assert.equal(december.stageTwoBestScore, 0);
  assert.deepEqual(getRouteRecord(december, 'stage-three'), { distance: 0, score: 0 });
  assert.deepEqual(getRouteBests(december, 'stage-one'), noRouteBests);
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

test('each successful landing unlocks only the next route', t => {
  mockStorage(t);
  const pilot = loadPilot();
  assert.equal(pilot.selectedRoute, 'stage-one');
  assert.equal(isRouteUnlocked(pilot, 'stage-one'), true);
  assert.equal(isRouteComplete(pilot, 'stage-one'), false);
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), false);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), false);

  recordFlight(pilot, 'stage-two', STAGE_TWO.destinationMetres, 1000);
  recordFlight(pilot, 'stage-one', 1200, Math.round(scoreLanding(1200, STAGE_ONE).score));
  assert.equal(getRouteRecord(pilot, 'stage-one').distance, 1200);
  assert.equal(isRouteComplete(pilot, 'stage-one'), false);
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), false);

  const edge = STAGE_ONE.destinationMetres + STAGE_ONE.zoneRadius;
  recordFlight(pilot, 'stage-one', edge, -1);
  recordFlight(pilot, 'stage-one', edge, 1001);
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), false);
  recordFlight(pilot, 'stage-one', edge, Math.round(scoreLanding(edge, STAGE_ONE).score));
  assert.equal(getRouteRecord(pilot, 'stage-one').score, 1);
  assert.equal(isRouteComplete(pilot, 'stage-one'), true);
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), true);
  assert.equal(isRouteComplete(pilot, 'stage-two'), false);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), false);

  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000);
  recordFlight(pilot, 'stage-two', 1600, 0);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), false);
  recordFlight(pilot, 'stage-two', STAGE_TWO.destinationMetres, 1000);
  assert.equal(isRouteComplete(pilot, 'stage-two'), true);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), true);
  assert.equal(isRouteComplete(pilot, 'stage-three'), false);
  pilot.selectedRoute = 'stage-three';
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});

test('successful landings set independent route bests across replays and reloads', t => {
  mockStorage(t);
  const pilot = loadPilot();

  recordFlight(pilot, 'stage-two', STAGE_TWO.destinationMetres, 1000, { flightSeconds: 1, flapsUsed: 0 });
  recordFlight(pilot, 'stage-one', 1200, 0, { flightSeconds: 1, flapsUsed: 0 });
  assert.deepEqual(getRouteBests(pilot, 'stage-one'), noRouteBests);
  assert.deepEqual(getRouteBests(pilot, 'stage-two'), noRouteBests);

  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000, { flightSeconds: 8.25, flapsUsed: 3 });
  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000, { flightSeconds: 7.125, flapsUsed: 4 });
  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000, { flightSeconds: 10.5, flapsUsed: 0 });
  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000, { flightSeconds: 7.125, flapsUsed: 1 });
  recordFlight(pilot, 'stage-one', 1200, 0, { flightSeconds: 4, flapsUsed: 0 });
  recordFlight(pilot, 'stage-two', STAGE_TWO.destinationMetres, 1000, { flightSeconds: 11.8, flapsUsed: 2 });
  assert.ok(savePilot(pilot));
  const reloaded = loadPilot();
  assert.deepEqual(getRouteBests(reloaded, 'stage-one'), { flightSeconds: 7.125, flapsUsed: 0 });
  assert.deepEqual(getRouteBests(reloaded, 'stage-two'), { flightSeconds: 11.8, flapsUsed: 2 });
  assert.deepEqual(getRouteBests(reloaded, 'stage-three'), noRouteBests);
  assert.deepEqual(reloaded, pilot);
});

test('missing and invalid metrics leave their bests unknown', t => {
  const store = mockStorage(t);
  const pilot = loadPilot();
  const metres = STAGE_ONE.destinationMetres;
  recordFlight(pilot, 'stage-one', metres, 1000);
  recordFlight(pilot, 'stage-one', metres, 1000, { flightSeconds: 0, flapsUsed: -1 });
  recordFlight(pilot, 'stage-one', metres, 1000, { flightSeconds: Infinity, flapsUsed: 0.5 });
  recordFlight(pilot, 'stage-one', metres, 1001, { flightSeconds: 3, flapsUsed: 0 });
  assert.deepEqual(getRouteBests(pilot, 'stage-one'), noRouteBests);

  recordFlight(pilot, 'stage-one', metres, 1000, { flightSeconds: 5.25 });
  recordFlight(pilot, 'stage-one', metres, 1000, { flightSeconds: -3, flapsUsed: 2 });
  assert.deepEqual(getRouteBests(pilot, 'stage-one'), { flightSeconds: 5.25, flapsUsed: 2 });

  store.set('gravy-county.pilot.v2', JSON.stringify({
    routesCompleted: 0,
    stageOneBestScore: 1000,
    routeBests: {
      'stage-one': { flightSeconds: '5', flapsUsed: 0 },
      'stage-two': { flightSeconds: 9.8, flapsUsed: Number.MAX_SAFE_INTEGER + 1 },
      'stage-three': 'invalid',
    },
  }));
  const reloaded = loadPilot();
  assert.deepEqual(getRouteBests(reloaded, 'stage-one'), { flightSeconds: null, flapsUsed: 0 });
  assert.deepEqual(getRouteBests(reloaded, 'stage-two'), { flightSeconds: 9.8, flapsUsed: null });
  assert.deepEqual(getRouteBests(reloaded, 'stage-three'), noRouteBests);
  assert.equal(isRouteUnlocked(reloaded, 'stage-two'), false);
});

test('migration keeps out-of-order career records without unlocking later stages', t => {
  const store = mockStorage(t);
  store.set('gravy-county.pilot.v2', JSON.stringify({
    stageOneBestScore: 0, stageTwoBest: 1330, stageTwoBestScore: 700,
    stageThreeBest: 1760, stageThreeBestScore: 838, selectedRoute: 'stage-three',
  }));
  const pilot = loadPilot();
  assert.equal(pilot.selectedRoute, 'stage-one');
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), false);
  assert.equal(isRouteComplete(pilot, 'stage-three'), false);
  assert.deepEqual(getRouteRecord(pilot, 'stage-two'), { distance: 1330, score: 700 });
  assert.deepEqual(getRouteRecord(pilot, 'stage-three'), { distance: 1760, score: 838 });
  recordFlight(pilot, 'stage-one', 410, 1);
  assert.equal(isRouteUnlocked(pilot, 'stage-two'), true);
  assert.equal(isRouteComplete(pilot, 'stage-two'), false);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), false);
  recordFlight(pilot, 'stage-two', 1335, 1);
  assert.equal(isRouteUnlocked(pilot, 'stage-three'), true);
  assert.equal(isRouteComplete(pilot, 'stage-three'), false);
  assert.equal(getRouteRecord(pilot, 'stage-two').score, 700);
});

test('invalid stored progress cannot turn career records into completions', t => {
  const store = mockStorage(t);
  for (const routesCompleted of [null, -1, 1.5, 4, '2']) {
    store.set('gravy-county.pilot.v2', JSON.stringify({
      routesCompleted, stageOneBestScore: 988, stageTwoBestScore: 997, selectedRoute: 'stage-three',
    }));
    const pilot = loadPilot();
    assert.equal(pilot.selectedRoute, 'stage-one');
    assert.equal(isRouteUnlocked(pilot, 'stage-two'), false);
    assert.equal(isRouteUnlocked(pilot, 'stage-three'), false);
    assert.equal(getRouteRecord(pilot, 'stage-two').score, 997);
  }
  store.set('gravy-county.pilot.v2', JSON.stringify({ stageOneBestScore: 1001, selectedRoute: 'stage-two' }));
  assert.equal(isRouteUnlocked(loadPilot(), 'stage-two'), false);
});

test('the third route tracks independent bests and persists its selection and records', t => {
  const priorProgress = {
    best: 375, stageOneBestScore: 988, stageTwoBest: 650, stageTwoBestScore: 997, selectedRoute: 'stage-two',
    stamps: 17, ranks: { ...starter, spring: 2 }, bonuses: { ...noBonuses, spring: true },
    modules: ['quick-wind'], sound: true, scarves: ['aurora'], scarf: 'aurora', tours: 2,
  };
  mockStorage(t, new Map([['gravy-county.pilot.v2', JSON.stringify(priorProgress)]]));
  const pilot = loadPilot();
  assert.deepEqual(pilot, {
    ...priorProgress, ...noJourneyProgress, stageThreeBest: 0, stageThreeBestScore: 0, routeBests: {}, routesCompleted: 2,
  });

  recordFlight(pilot, 'stage-three', 860, 972);
  recordFlight(pilot, 'stage-three', 815, 990);
  recordFlight(pilot, 'stage-three', 905, 983);
  assert.equal(isRouteComplete(pilot, 'stage-three'), true);
  assert.equal(pilot.selectedRoute, 'stage-two');
  assert.deepEqual(getRouteRecord(pilot, 'stage-one'), { distance: 375, score: 988 });
  assert.deepEqual(getRouteRecord(pilot, 'stage-two'), { distance: 650, score: 997 });
  assert.deepEqual(getRouteRecord(pilot, 'stage-three'), { distance: 905, score: 990 });

  pilot.selectedRoute = 'stage-three';
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), {
    ...priorProgress, ...noJourneyProgress, selectedRoute: 'stage-three', stageThreeBest: 905, stageThreeBestScore: 990,
    routeBests: {}, routesCompleted: 3,
  });
});

test('the Full Journey unlocks only after a successful third-stage landing in the current tour', t => {
  const store = mockStorage(t);
  const olderSave = {
    stageOneBestScore: 912, stageTwoBestScore: 945, stageThreeBestScore: 980, selectedRoute: 'stage-three',
  };
  store.set('gravy-county.pilot.v2', JSON.stringify(olderSave));
  const migrated = loadPilot();
  assert.equal(migrated.selectedRoute, 'stage-three');
  assert.equal(isRouteUnlocked(migrated, 'full-journey'), true);
  assert.equal(isRouteComplete(migrated, 'full-journey'), false);
  assert.equal(migrated.routesCompleted, 3);
  assert.deepEqual(loadPilot(), migrated);

  store.set('gravy-county.pilot.v2', JSON.stringify({ ...olderSave, routesCompleted: 3 }));
  assert.deepEqual(loadPilot(), migrated);

  store.set('gravy-county.pilot.v2', JSON.stringify({
    ...olderSave, routesCompleted: 2, selectedRoute: 'full-journey', fullJourneyCompleted: true,
  }));
  const pilot = loadPilot();
  assert.equal(pilot.selectedRoute, 'stage-three');
  assert.equal(isRouteUnlocked(pilot, 'full-journey'), false);
  assert.equal(isRouteComplete(pilot, 'full-journey'), false);
  recordFlight(pilot, 'full-journey', FULL_JOURNEY.destinationMetres, 1000, { flightSeconds: 30, flapsUsed: 0 });
  assert.deepEqual(getRouteRecord(pilot, 'full-journey'), { distance: 0, score: 0 });
  assert.deepEqual(getRouteBests(pilot, 'full-journey'), noRouteBests);
  recordFlight(pilot, 'stage-three', STAGE_THREE.destinationMetres + STAGE_THREE.zoneRadius + 1, 0);
  assert.equal(isRouteUnlocked(pilot, 'full-journey'), false);
  recordFlight(pilot, 'stage-three', STAGE_THREE.destinationMetres, 1000);
  assert.equal(isRouteUnlocked(pilot, 'full-journey'), true);
  assert.equal(isRouteComplete(pilot, 'full-journey'), false);
});

test('the Full Journey saves independent career bests and records delivery only at its final landing zone', t => {
  mockStorage(t);
  const pilot = loadPilot();
  recordFlight(pilot, 'stage-one', STAGE_ONE.destinationMetres, 1000);
  recordFlight(pilot, 'stage-two', STAGE_TWO.destinationMetres, 1000);
  recordFlight(pilot, 'stage-three', STAGE_THREE.destinationMetres, 1000, { flightSeconds: 18, flapsUsed: 3 });
  pilot.selectedRoute = 'full-journey';
  const metres = FULL_JOURNEY.destinationMetres;
  const overshoot = metres + FULL_JOURNEY.zoneRadius + 1;

  recordFlight(pilot, 'full-journey', STAGE_TWO.destinationMetres, 1000, { flightSeconds: 8, flapsUsed: 0 });
  recordFlight(pilot, 'full-journey', overshoot, 0, { flightSeconds: 10, flapsUsed: 0 });
  assert.equal(isRouteComplete(pilot, 'full-journey'), false);
  assert.deepEqual(getRouteRecord(pilot, 'full-journey'), { distance: overshoot, score: 0 });
  assert.deepEqual(getRouteBests(pilot, 'full-journey'), noRouteBests);

  recordFlight(pilot, 'full-journey', metres, 1000, { flightSeconds: 31, flapsUsed: 7 });
  recordFlight(pilot, 'full-journey', metres + 1, 971, { flightSeconds: 27.5, flapsUsed: 8 });
  recordFlight(pilot, 'full-journey', metres + 2, 943, { flightSeconds: 32, flapsUsed: 6 });
  assert.equal(pilot.routesCompleted, 3);
  assert.ok(savePilot(pilot));
  const reloaded = loadPilot();
  assert.deepEqual(reloaded, pilot);
  assert.equal(reloaded.selectedRoute, 'full-journey');
  assert.equal(isRouteComplete(reloaded, 'full-journey'), true);
  assert.deepEqual(getRouteRecord(reloaded, 'full-journey'), { distance: overshoot, score: 1000 });
  assert.deepEqual(getRouteBests(reloaded, 'full-journey'), { flightSeconds: 27.5, flapsUsed: 6 });
  assert.deepEqual(getRouteBests(reloaded, 'stage-three'), { flightSeconds: 18, flapsUsed: 3 });

  resetPilot(reloaded);
  assert.ok(savePilot(reloaded));
  const reset = loadPilot();
  assert.equal(reset.selectedRoute, 'stage-one');
  assert.equal(isRouteUnlocked(reset, 'full-journey'), false);
  assert.equal(isRouteComplete(reset, 'full-journey'), false);
  assert.deepEqual(getRouteRecord(reset, 'full-journey'), { distance: overshoot, score: 1000 });
  assert.deepEqual(getRouteBests(reset, 'full-journey'), { flightSeconds: 27.5, flapsUsed: 6 });
  resetPilot(reset, true);
  assert.deepEqual(getRouteRecord(reset, 'full-journey'), { distance: 0, score: 0 });
  assert.deepEqual(getRouteBests(reset, 'full-journey'), noRouteBests);
  assert.ok(savePilot(reset));
  assert.deepEqual(loadPilot(), reset);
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
  recordFlight(pilot, 'stage-one', 410, 1);
  recordFlight(pilot, 'stage-two', 1335, 1, { flightSeconds: 10, flapsUsed: 4 });
  recordFlight(pilot, 'stage-three', 1785, 1, { flightSeconds: 12, flapsUsed: 3 });
  recordFlight(pilot, 'full-journey', FULL_JOURNEY.destinationMetres, 1000, { flightSeconds: 29, flapsUsed: 5 });
  Object.assign(pilot, {
    best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
    stageThreeBest: 880, stageThreeBestScore: 987, selectedRoute: 'full-journey',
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
  assert.equal(isRouteComplete(pilot, 'full-journey'), true);
  assert.ok(startNewTour(pilot));
  assert.deepEqual(pilot, {
    ...unfinished, stamps: 0, tours: 3, ranks: starter, bonuses: noBonuses, modules: [], routesCompleted: 0,
    selectedRoute: 'stage-one', fullJourneyCompleted: false,
  });
  assert.equal(startNewTour(pilot), false);
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
  assert.equal(isRouteUnlocked(loadPilot(), 'stage-two'), false);
  assert.deepEqual(getRouteBests(loadPilot(), 'stage-two'), { flightSeconds: 10, flapsUsed: 4 });
  assert.deepEqual(getRouteBests(loadPilot(), 'stage-three'), { flightSeconds: 12, flapsUsed: 3 });
  assert.equal(isRouteUnlocked(loadPilot(), 'full-journey'), false);
  assert.equal(isRouteComplete(loadPilot(), 'full-journey'), false);
  assert.deepEqual(getRouteRecord(loadPilot(), 'full-journey'), { distance: FULL_JOURNEY.destinationMetres, score: 1000 });
  assert.deepEqual(getRouteBests(loadPilot(), 'full-journey'), { flightSeconds: 29, flapsUsed: 5 });
});

test('resetting the game keeps lifetime bests unless explicitly cleared', t => {
  const progress = {
    best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
    stageThreeBest: 880, stageThreeBestScore: 987, selectedRoute: 'stage-three', stamps: 350, sound: true, tours: 2,
    ranks: { spring: 3, wing: 3, bounce: 2, magnet: 2 },
    bonuses: { spring: true, wing: true, bounce: true, magnet: true },
    modules: ['quick-wind', 'surge-gear'], scarves: ['harvest', 'express'], scarf: 'express',
    routeBests: { 'stage-one': { flightSeconds: 5.2, flapsUsed: 0 }, 'stage-three': { flightSeconds: 11.9, flapsUsed: 4 } },
  };
  const store = mockStorage(t, new Map([
    ['gravy-county.pilot.v1', JSON.stringify({ best: 127, capacity: 4, kernels: 9 })],
    ['gravy-county.pilot.v2', JSON.stringify(progress)],
  ]));
  const pilot = loadPilot();
  assert.deepEqual(pilot, { ...progress, ...noJourneyProgress, routesCompleted: 3 });
  resetPilot(pilot);
  const freshJourney = {
    ...noJourneyProgress,
    selectedRoute: 'stage-one', stamps: 0, sound: true, tours: 0, routesCompleted: 0,
    ranks: starter, bonuses: noBonuses, modules: [], scarves: [], scarf: 'airmail',
  };
  assert.deepEqual(pilot, {
    ...freshJourney, best: 510, stageOneBestScore: 937, stageTwoBest: 740, stageTwoBestScore: 969,
    stageThreeBest: 880, stageThreeBestScore: 987, routeBests: progress.routeBests,
  });
  assert.deepEqual(loadPilot(), { ...progress, ...noJourneyProgress, routesCompleted: 3 });
  assert.ok(savePilot(pilot));
  assert.ok(store.has('gravy-county.pilot.v1'));
  assert.deepEqual(loadPilot(), pilot);
  assert.equal(isRouteUnlocked(loadPilot(), 'stage-two'), false);
  resetPilot(pilot, true);
  assert.deepEqual(pilot, {
    ...freshJourney, best: 0, stageOneBestScore: 0, stageTwoBest: 0, stageTwoBestScore: 0,
    stageThreeBest: 0, stageThreeBestScore: 0, routeBests: {},
  });
  assert.ok(savePilot(pilot));
  assert.deepEqual(loadPilot(), pilot);
});
