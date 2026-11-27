import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_HAZARDS, cityBalloonPosition, citySteamLobes, citySteamState } from '../src/city-hazards.ts';
import { modulesCatalog, type ModuleId } from '../src/equipment.ts';
import { CHARGE_MS, FlightModel, START_X, wingRefillSeconds, type FlightRanks } from '../src/flight-model.ts';
import type { UpgradeTrack } from '../src/pilot.ts';
import { scoreLanding, STAGE_ONE, STAGE_TWO, STAGE_THREE, WORLD_UNITS_PER_METRE, type Stage } from '../src/stage.ts';
import { gatesForStage } from '../src/winter-gates.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const midRig = { spring: 2, wing: 2, bounce: 2, magnet: 2 };
const maxRig = { spring: 3, wing: 3, bounce: 3, magnet: 3 };
const maxBonuses = { spring: true, wing: true, bounce: true, magnet: true };
const allModules = modulesCatalog.map(({ id }) => id);
const midpoint = (gate: { gapTop: number; gapBottom: number }) => (gate.gapTop + gate.gapBottom) / 2;
const cityGate = gatesForStage(STAGE_THREE)[0];
const routeEndX = START_X + (STAGE_THREE.destinationMetres + STAGE_THREE.zoneRadius) * WORLD_UNITS_PER_METRE;

function launch(seed = 2, ranks: FlightRanks = starter, stage: Stage = STAGE_THREE,
  bonuses: Partial<Record<UpgradeTrack, boolean>> = {}, modules: readonly ModuleId[] = []) {
  const model = new FlightModel(seed);
  model.reset(ranks, 0, seed, stage, bonuses, modules);
  assert.equal(model.beginCharge(), true);
  model.updateCharge(CHARGE_MS);
  assert.equal(model.releaseCharge(), true);
  return model;
}

function advanceFor(model: FlightModel, ms: number) {
  for (let left = ms; left > 0; left -= 10) model.step(Math.min(10, left));
}

function followGates(model: FlightModel, fps: number, altitudeMargin: number,
  { lookaheadMetres = 24, useLanding = true } = {}) {
  const gates = gatesForStage(model.stage);
  let passed = 0;
  let clips = 0;
  let taps = 0;
  let landings = 0;
  const cruisingThreshold = 165;
  while (model.phase === 'flying' && model.t < 125) {
    const gate = gates[passed];
    const canSeeGate = gate && gate.x - model.x <= lookaheadMetres * WORLD_UNITS_PER_METRE;
    const threshold = canSeeGate ? midpoint(gate) + altitudeMargin : cruisingThreshold;
    if (useLanding && model.aimForBullseye && model.land()) landings++;
    if (model.vy >= 0 && model.y >= threshold && model.useFlap()) taps++;
    const events = model.step(1000 / fps);
    if (events.includes('gate')) clips++;
    if (gate && model.x >= gate.x) passed++;
    if (model.stage === STAGE_THREE) {
      assert.equal(model.reindeer.length, 0);
      assert.equal(model.drops.length, 0);
      assert.ok(!events.includes('snowball') && !events.includes('poop'));
      if (model.descending || model.x > routeEndX) {
        assert.ok(!events.includes('balloon') && !events.includes('steam') && !events.includes('gate'));
      }
      if (model.x > routeEndX) assert.equal(model.snapshot().wingReserve, 0);
    }
  }
  assert.equal(model.phase, 'landed');
  const landing = model.snapshot().landing;
  assert.ok(landing);
  return { passed, clips, taps, landings, landing };
}

test('the midnight route has a distinct course, optional supplies, and a 1750m arrival', () => {
  assert.equal(gatesForStage(STAGE_ONE).length, 0);
  const gates = gatesForStage(STAGE_THREE);
  const winterGates = gatesForStage(STAGE_TWO);
  assert.ok(gates.length > winterGates.length);
  assert.ok(Math.min(...gates.map(({ gapBottom, gapTop }) => gapBottom - gapTop)) <
    Math.min(...winterGates.map(({ gapBottom, gapTop }) => gapBottom - gapTop)));
  assert.deepEqual(STAGE_THREE.landmarks.map(({ id, metres }) => [id, metres]), [
    ['workshop', 0], ['hudson', 580], ['river', 1200], ['square', 1750],
  ]);
  assert.equal(scoreLanding(1750, STAGE_THREE).score, 1000);
  assert.equal(scoreLanding(1785, STAGE_THREE).score, 1);

  const approachX = START_X + STAGE_THREE.approachMetres * WORLD_UNITS_PER_METRE;
  for (const seed of [1, 2, 49, 123]) {
    const model = launch(seed);
    model.extendField(20000);
    assert.equal(model.bales.length, 7);
    assert.equal(model.feathers.length, 6);
    assert.equal(model.rings.length, 8);
    assert.ok(gates.every(gate => gate.x < approachX));
    assert.ok(model.bales.every(bale => bale.x + 38 * bale.stretch < approachX));
    assert.ok([...model.feathers, ...model.rings].every(pickup => pickup.x < approachX));
    assert.ok(model.stamps.every(stamp => stamp.x <= routeEndX));
    assert.ok(model.rings.every(ring => [...model.stamps, ...model.feathers]
      .every(pickup => Math.abs(ring.x - pickup.x) >= 60 - 1e-8)));
  }
});

test('reactive flaps can deliver at three frame rates with mid-tier or fully upgraded gear', () => {
  for (const fps of [20, 60, 120]) {
    for (const seed of [1, 2, 49, 123]) {
      for (const [ranks, bonuses, modules, lookaheadMetres] of [
        [midRig, {}, [], 24],
        [maxRig, maxBonuses, allModules, 36],
      ] as const) {
        const model = launch(seed, ranks, STAGE_THREE, bonuses, modules);
        assert.equal(model.snapshot().wingReserveCapacity, 9 + ranks.wing);
        assert.equal(model.setThrottle(1), true);
        const result = followGates(model, fps, 16, { lookaheadMetres });
        const context = `${fps}fps, seed ${seed}, wing ${ranks.wing}`;
        assert.equal(result.passed, gatesForStage(STAGE_THREE).length, context);
        assert.ok(result.taps > 15, context);
        assert.equal(result.landings, 1, context);
        assert.ok(result.landing.bullseye, context);
      }
    }
  }
});

test('the same low line clips more lights and delivers less often in Midnight than in December', () => {
  let winterDeliveries = 0;
  let midnightDeliveries = 0;
  let winterClips = 0;
  let midnightClips = 0;
  for (const fps of [20, 60, 120]) {
    for (const seed of [1, 2, 49, 123]) {
      // The same late flap input on both routes leaves the pilot near the lower edge.
      const winterModel = launch(seed, maxRig, STAGE_TWO, maxBonuses, allModules);
      const midnightModel = launch(seed, maxRig, STAGE_THREE, maxBonuses, allModules);
      winterModel.setThrottle(1);
      midnightModel.setThrottle(1);
      const winter = followGates(winterModel, fps, 48);
      const midnight = followGates(midnightModel, fps, 48);
      winterDeliveries += Number(winter.landing.hit);
      midnightDeliveries += Number(midnight.landing.hit);
      winterClips += winter.clips;
      midnightClips += midnight.clips;
    }
  }
  assert.ok(midnightDeliveries < winterDeliveries);
  assert.ok(midnightClips > winterClips);
});

test('a midnight signal refills four reserve charges once and clips spend one ready flap even during a tuck', () => {
  for (const hit of [false, true]) {
    const model = launch();
    for (let i = 0; i < 5; i++) {
      model.x = START_X;
      model.y = 135;
      assert.equal(model.useFlap(), true);
      advanceFor(model, wingRefillSeconds(0) * 1000 + 10);
    }
    const before = model.snapshot();
    assert.equal(before.wingReserve, before.wingReserveCapacity - 5);
    assert.equal(model.useFlap(), true);
    model.x = cityGate.x - 2;
    model.y = hit ? cityGate.gapTop - 20 : midpoint(cityGate);
    model.vy = 0;
    if (hit) assert.equal(model.dodge(), true);
    assert.ok(model.step(20).includes(hit ? 'gate' : 'gate-clear'));
    assert.equal(model.snapshot().wingReserve, before.wingReserve + (hit ? 0 : 4));
    assert.equal(model.snapshot().flaps, hit ? before.flaps - 2 : before.flaps);
    assert.ok(!model.step(20).some(event => event === 'gate' || event === 'gate-clear'));
  }
});

test('balloons take a ready flap and reserve charge, slow once, and can be dodged', () => {
  const balloon = CITY_HAZARDS.find(hazard => hazard.kind === 'balloon')!;
  for (const dodge of [false, true]) {
    const model = launch();
    const tip = cityBalloonPosition(balloon, model.t);
    model.x = tip.x - 1;
    model.y = tip.y;
    model.vy = 0;
    const before = model.snapshot();
    if (dodge) assert.equal(model.dodge(), true);
    assert.equal(model.step(20).includes('balloon'), !dodge);
    assert.equal(model.snapshot().flaps, before.flaps - Number(!dodge));
    assert.equal(model.snapshot().wingReserve, before.wingReserve - Number(!dodge));
    const x = model.x;
    assert.ok(!model.step(20).includes('balloon'));
    assert.ok(Math.abs(model.x - x - 133.5 * 0.02 * (dodge ? 1 : 0.76)) < 1e-8);
  }
});

test('a pressurized steam plume lifts even a tucked pilot, while its visible warning is safe', () => {
  const vent = CITY_HAZARDS.find(hazard => hazard.kind === 'steam')!;
  const lobe = citySteamLobes(vent)[2];
  for (const active of [false, true]) {
    const model = launch();
    const mode = active ? 'live' : 'warning';
    model.t = Array.from({ length: 401 }, (_, i) => i / 100)
      .find(time => citySteamState(vent, time).mode === mode && citySteamState(vent, time).progress > 0.3)!;
    model.x = vent.x + lobe.x - 1;
    model.y = lobe.y;
    model.vy = 0;
    assert.equal(model.dodge(), true);
    assert.equal(model.step(20).includes('steam'), active);
    assert.equal(model.snapshot().flaps, model.capacity);
    assert.ok(active ? model.vy < 0 : model.vy > 0);
    assert.ok(!model.step(20).includes('steam'));
  }
});

test('an unassisted coast misses short and skipping the approach misses long', () => {
  const coast = launch();
  while (coast.phase === 'flying' && coast.t < 15) coast.step(50);
  assert.equal(coast.phase, 'landed');
  assert.ok(coast.metres < 100);
  assert.ok(!coast.snapshot().landing?.hit);

  const overshoot = launch(2, maxRig, STAGE_THREE, maxBonuses, allModules);
  assert.equal(overshoot.setThrottle(1), true);
  const result = followGates(overshoot, 60, 16, { lookaheadMetres: 36, useLanding: false });
  assert.equal(result.landings, 0);
  assert.ok(overshoot.x > routeEndX);
  assert.ok(!result.landing.hit);
  assert.equal(overshoot.snapshot().wingRecovery, 0);
});
