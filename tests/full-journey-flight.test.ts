import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_HAZARDS, cityBalloonPosition } from '../src/city-hazards.ts';
import { modulesCatalog, type ModuleId } from '../src/equipment.ts';
import { CHARGE_MS, FlightModel, START_X, wingRefillSeconds, type FlightRanks } from '../src/flight-model.ts';
import type { UpgradeTrack } from '../src/pilot.ts';
import { FULL_JOURNEY, JOURNEY_CHECKPOINT_METRES, STAGE_TWO, STAGE_THREE, WORLD_UNITS_PER_METRE, type Stage } from '../src/stage.ts';
import { gatesForStage } from '../src/winter-gates.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const cityOffset = JOURNEY_CHECKPOINT_METRES * WORLD_UNITS_PER_METRE;
const checkpointX = START_X + cityOffset;

function launch(seed = 2, ranks: FlightRanks = starter, stage: Stage = FULL_JOURNEY,
  bonuses: Partial<Record<UpgradeTrack, boolean>> = {}, modules: readonly ModuleId[] = []) {
  const model = new FlightModel(seed);
  model.reset(ranks, 0, seed, stage, bonuses, modules);
  assert.equal(model.beginCharge(), true);
  model.updateCharge(CHARGE_MS);
  assert.equal(model.releaseCharge(), true);
  return model;
}

test('the full journey places both courses in a single world', () => {
  const journeyGates = gatesForStage(FULL_JOURNEY);
  const winterGates = gatesForStage(STAGE_TWO);
  const cityGates = gatesForStage(STAGE_THREE);
  assert.deepEqual(journeyGates, [...winterGates, ...cityGates.map(gate => ({ ...gate, x: gate.x + cityOffset }))]);

  const winter = launch(2, starter, STAGE_TWO);
  const city = launch(2, starter, STAGE_THREE);
  const journey = launch();
  for (const kind of ['bales', 'feathers'] as const) {
    assert.deepEqual(journey[kind], [
      ...winter[kind],
      ...city[kind].map(prop => ({ ...prop, x: prop.x + cityOffset })),
    ]);
  }
  assert.deepEqual(journey.rings.filter(ring => ring.x < checkpointX), winter.rings);
  assert.equal(journey.rings.filter(ring => ring.x >= checkpointX).length, city.rings.length);
  assert.ok(journey.stamps.some(stamp => stamp.x < checkpointX));
  assert.ok(journey.stamps.some(stamp => stamp.x > checkpointX));
});

test('the workshop flyover preserves the clock, spent reserve, stamps and active controls', () => {
  const model = launch();
  assert.equal(model.useFlap(), true);
  for (let i = 0; i < (wingRefillSeconds(0) + 0.01) * 100; i++) model.step(10);
  assert.equal(model.snapshot().wingReserve, model.snapshot().wingReserveCapacity - 1);

  model.x = checkpointX - 17;
  model.y = 130;
  model.vy = 0;
  assert.equal(model.setThrottle(1), true);
  model.rings = [{ x: model.x + 1, y: model.y, phase: 0, collected: false }];
  assert.ok(model.step(10).includes('ring'));
  assert.equal(model.dodge(), true);
  assert.ok(model.x < checkpointX);
  assert.equal(model.land(), false);
  const before = model.snapshot();
  const beforeX = model.x;

  assert.deepEqual(model.step(50), []);
  const after = model.snapshot();
  assert.ok(model.x > checkpointX);
  assert.ok(Math.abs(model.x - beforeX - 133.5 * 1.22 * 2 * 0.05) < 1e-8);
  assert.ok(Math.abs(after.flightSeconds - before.flightSeconds - 0.05) < 1e-8);
  assert.ok(Math.abs(before.boostRemaining - after.boostRemaining - 0.05) < 1e-8);
  assert.ok(Math.abs(before.dodgeCooldown - after.dodgeCooldown - 0.05) < 1e-8);
  assert.equal(after.phase, 'flying');
  assert.equal(after.landing, null);
  assert.equal(after.stamps, before.stamps);
  assert.equal(after.flaps, before.flaps);
  assert.equal(after.flapsUsed, before.flapsUsed);
  assert.equal(after.wingReserve, before.wingReserve);
  assert.equal(after.throttle, before.throttle);
  assert.equal(model.land(), false);

  model.y = 250;
  model.vy = 100;
  assert.ok(model.step(20).includes('land'));
  assert.ok(!model.snapshot().landing?.hit);
});

test('city hazards contact the pilot only at their shifted locations', () => {
  const balloon = CITY_HAZARDS.find(hazard => hazard.kind === 'balloon')!;
  const position = cityBalloonPosition(balloon, 0);
  for (const offset of [0, cityOffset]) {
    const model = launch();
    model.x = position.x + offset - 1;
    model.y = position.y;
    model.vy = 0;
    const before = model.snapshot();
    const hit = offset > 0;
    assert.equal(model.step(10).includes('balloon'), hit);
    assert.equal(model.snapshot().flaps, before.flaps - Number(hit));
    assert.equal(model.snapshot().wingReserve, before.wingReserve - Number(hit));
    if (hit) assert.equal(model.effects.find(effect => effect.kind === 'balloon')?.x, model.x);
  }
});

test('mid-tier and fully upgraded pilots can fly both legs and land at Times Square', () => {
  const gates = gatesForStage(FULL_JOURNEY);
  const winterGateCount = gatesForStage(STAGE_TWO).length;
  const rigs = [
    [{ spring: 2, wing: 2, bounce: 2, magnet: 2 }, {}, [], 24, 12],
    [{ spring: 3, wing: 3, bounce: 3, magnet: 3 }, { spring: true, wing: true, bounce: true, magnet: true },
      modulesCatalog.map(({ id }) => id), 36, 16],
  ] as const;

  for (const fps of [20, 60, 120]) {
    for (const seed of [1, 2, 49, 123]) {
      for (const [ranks, bonuses, modules, lookahead, margin] of rigs) {
        const model = launch(seed, ranks, FULL_JOURNEY, bonuses, modules);
        model.setThrottle(1);
        let crossed = 0;
        let landings = 0;
        let winterTraffic = false;
        let flyover = false;
        while (model.phase === 'flying' && model.t < 150) {
          const gate = gates[crossed];
          const nearby = gate && gate.x - model.x <= lookahead * WORLD_UNITS_PER_METRE;
          const threshold = nearby ? (gate.gapTop + gate.gapBottom) / 2 + margin : 165;
          if (model.aimForBullseye && model.land()) landings++;
          if (model.vy >= 0 && model.y >= threshold) model.useFlap();
          model.step(1000 / fps);
          if (gate && model.x >= gate.x) crossed++;
          winterTraffic ||= model.reindeer.length > 0;
          if (!flyover && model.x >= checkpointX) {
            flyover = true;
            assert.equal(crossed, winterGateCount);
            assert.equal(model.phase, 'flying');
            assert.equal(model.canLand, false);
            assert.ok(model.snapshot().stamps > 0);
          }
          if (flyover) {
            assert.equal(model.reindeer.length, 0);
            assert.equal(model.drops.length, 0);
          }
        }

        const context = `${fps} fps, seed ${seed}, wing ${ranks.wing}`;
        assert.ok(winterTraffic && flyover, context);
        assert.equal(crossed, gates.length, context);
        assert.equal(landings, 1, context);
        assert.equal(model.phase, 'landed', context);
        assert.ok(model.snapshot().landing?.bullseye, context);
      }
    }
  }
});
