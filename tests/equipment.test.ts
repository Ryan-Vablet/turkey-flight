import assert from 'node:assert/strict';
import test from 'node:test';
import { getModuleState, installModule, modulesCatalog, type ModuleId } from '../src/equipment.ts';
import { CHARGE_MS, FlightModel, RING_STAMPS, START_X } from '../src/flight-model.ts';
import { upgradeTracks } from '../src/pilot.ts';
import { STAGE_ONE, STAGE_TWO, STAGE_THREE, WORLD_UNITS_PER_METRE, type Stage } from '../src/stage.ts';

const ranks = { spring: 3, wing: 3, bounce: 3, magnet: 3 };
const flightGravity = 157.5;

function closeTo(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `Expected ${actual} to be close to ${expected}`);
}

function prepare(modules: readonly ModuleId[], stage: Stage = STAGE_ONE) {
  const model = new FlightModel(2);
  model.reset(ranks, 0, 2, stage, {}, modules);
  model.beginCharge();
  return model;
}

function launch(modules: readonly ModuleId[], stage: Stage = STAGE_ONE) {
  const model = prepare(modules, stage);
  model.updateCharge(CHARGE_MS);
  model.releaseCharge();
  return model;
}

function advanceFor(model: FlightModel, time: number) {
  for (let left = time; left > 0; left -= 10) model.step(Math.min(left, 10));
}

test('each equipment fork needs the right rank, prerequisite and stamp balance', () => {
  const pilot = { ranks: { spring: 1, wing: 1, bounce: 1, magnet: 1 }, stamps: 1900, modules: [] as ModuleId[] };
  const installedCost = modulesCatalog.reduce((total, part) => total + part.price, 0);
  assert.equal(installedCost, 1900);
  assert.equal(new Set(modulesCatalog.map(part => part.id)).size, 16);

  for (const track of upgradeTracks) {
    const [left, right, leftMaster, rightMaster] = modulesCatalog.filter(part => part.track === track);
    assert.deepEqual([left.rank, right.rank, leftMaster.rank, rightMaster.rank], [2, 2, 3, 3]);
    assert.deepEqual([leftMaster.requires, rightMaster.requires], [left.id, right.id]);
    assert.equal(getModuleState(pilot, left.id), 'locked');
    assert.equal(installModule(pilot, left.id), false);

    pilot.ranks[track] = 2;
    assert.equal(getModuleState(pilot, left.id), 'ready');
    const emptyWallet = { ...pilot, stamps: left.price - 1, modules: [...pilot.modules] };
    assert.equal(installModule(emptyWallet, left.id), false);
    assert.equal(emptyWallet.stamps, left.price - 1);
    assert.deepEqual(emptyWallet.modules, pilot.modules);
    assert.equal(installModule(pilot, left.id), true);
    assert.equal(getModuleState(pilot, left.id), 'owned');
    assert.equal(installModule(pilot, left.id), false);
    assert.equal(getModuleState(pilot, leftMaster.id), 'locked');

    pilot.ranks[track] = 3;
    assert.equal(getModuleState(pilot, rightMaster.id), 'locked');
    assert.equal(installModule(pilot, leftMaster.id), true);
    assert.equal(installModule(pilot, right.id), true);
    assert.equal(installModule(pilot, rightMaster.id), true);
  }
  assert.equal(pilot.stamps, 0);
  assert.equal(pilot.modules.length, 16);
});

test('Quick Wind shortens charging and Hot Release guides and launches at the 90% threshold', () => {
  const quick = prepare(['quick-wind']);
  quick.updateCharge(520);
  assert.equal(quick.charge, 0.5);
  quick.updateCharge(1040);
  assert.equal(quick.charge, 1);

  for (const power of [0.899, 0.9, 1]) {
    const regular = prepare([]);
    const hot = prepare(['hot-release']);
    for (const plane of [regular, hot]) plane.updateCharge(CHARGE_MS * power);
    const regularPoint = regular.launchPreview()[2];
    const hotPoint = hot.launchPreview()[2];
    closeTo(hotPoint.x - START_X, (regularPoint.x - START_X) * (power >= 0.9 ? 1.08 : 1));
    closeTo(hotPoint.y, regularPoint.y);
    hot.releaseCharge();
    advanceFor(hot, 500);
    closeTo(hot.x, hotPoint.x);
    closeTo(hot.y, hotPoint.y);
  }
});

test('Hot Release can still catch hay and reach the farm approach at full charge', () => {
  for (const extraParts of [[], ['wide-treads', 'bellows-heels']] as const) {
    const model = launch(['hot-release', ...extraParts]);
    while (model.phase === 'flying' && !model.canLand && model.t < 30) {
      if (model.vy >= 0 && model.y >= 227) model.useFlap();
      model.step(1000 / 60);
    }
    assert.ok(model.snapshot().bounces > 0);
    assert.equal(model.canLand, true);
  }
});

test('Surge Gear leaves brake and cruise intact and stacks with Express Gear', () => {
  const model = launch(['quick-wind', 'hot-release', 'surge-gear', 'express-gear']);
  const speed = 133.5 * 1.36 * 1.08;
  model.y = 95;
  model.vy = 0;
  model.rings = [];
  for (const [throttle, factor] of [[0, 1], [-1, 0.78], [1, 1.32]] as const) {
    model.setThrottle(throttle);
    const startX = model.x;
    model.step(20);
    closeTo(model.x - startX, speed * factor * 0.02);
  }
  model.rings = [{ x: model.x + 1, y: model.y, phase: 0, collected: false }];
  assert.ok(model.step(20).includes('ring'));
  const boostedX = model.x;
  model.step(20);
  closeTo(model.x - boostedX, speed * 1.32 * 2.2 * 0.02);
});

test('the dodge branch extends protection and unlocks the next dodge sooner on all routes', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO, STAGE_THREE]) {
    const model = launch(['long-tuck', 'quick-tuck'], stage);
    assert.equal(model.dodge(), true);
    closeTo(model.dodgeRemaining, 0.54);
    closeTo(model.dodgeCooldown, 1.35);
    assert.equal(model.dodge(), false);
    assert.equal(model.useFlap(), true);
    advanceFor(model, 530);
    closeTo(model.dodgeRemaining, 0.01);
    assert.equal(model.useFlap(), true);
    advanceFor(model, 810);
    assert.equal(model.dodgeRemaining, 0);
    assert.equal(model.dodge(), false);
    advanceFor(model, 20);
    assert.equal(model.dodge(), true);
  }
});

test('the feather branch extends catch reach and only kicks upward with a refill', () => {
  for (const modules of [[], ['feather-comb'], ['feather-comb', 'lift-stitch']] as const) {
    const model = launch(modules, STAGE_TWO);
    const feather = model.feathers[0];
    model.rings = [];
    model.x = feather.x - 4;
    model.y = feather.y + 30;
    model.vy = 0;
    assert.ok(!model.step(10).includes('feather'));
    closeTo(model.vy, flightGravity * 0.01);

    assert.equal(model.useFlap(), true);
    model.vy = 0;
    const caught = model.step(10).includes('feather');
    assert.equal(caught, modules.length > 0);
    assert.equal(model.snapshot().flaps, model.capacity - (caught ? 0 : 1));
    closeTo(model.vy, flightGravity * 0.01 - (modules.length === 2 ? 28 : 0));
  }
});

test('Wide Treads widen both the art and catch area, and Bellows Heels increase rebound', () => {
  const regular = launch([]);
  const wide = launch(['wide-treads']);
  const firstBale = regular.bales[0];
  closeTo(wide.bales[0].stretch, firstBale.stretch * 1.15);
  for (const model of [regular, wide]) {
    model.x = firstBale.x + 38 * firstBale.stretch * 1.07;
    model.y = 220.9;
    model.vy = 110;
  }
  assert.ok(!regular.step(10).includes('bounce'));
  assert.ok(wide.step(10).includes('bounce'));

  const control = launch(['wide-treads']);
  const bellows = launch(['wide-treads', 'bellows-heels']);
  for (const model of [control, bellows]) {
    model.x = model.bales[0].x;
    model.y = 220.9;
    model.vy = 110;
    assert.ok(model.step(10).includes('bounce'));
  }
  closeTo(bellows.vy - control.vy, -136.5 * 1.36 * 0.08);
});

test('the guided landing branch tightens early and late touchdown placement on both routes', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO]) {
    for (const aimError of [-20, 20]) {
      for (const [modules, scale] of [[[], 1], [['flare-tabs'], 0.85], [['flare-tabs', 'landing-silk'], 0.7]] as const) {
        const model = launch(modules, stage);
        model.x = START_X + (stage.approachAimMetres + aimError) * WORLD_UNITS_PER_METRE;
        assert.equal(model.land(), true);
        advanceFor(model, 1500);
        assert.equal(model.phase, 'landed');
        closeTo(model.snapshot().landing!.offsetMetres, aimError * 0.8 * scale);
      }
    }
  }
});

test('late guided landings stay forward and retain the largest possible error reduction', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO]) {
    for (const metres of [stage.approachEndMetres - 5, stage.approachEndMetres]) {
      let previousScore = 0;
      for (const [modules, scale] of [[[], 1], [['flare-tabs'], 0.85], [['flare-tabs', 'landing-silk'], 0.7]] as const) {
        const model = launch(modules, stage);
        model.x = START_X + metres * WORLD_UNITS_PER_METRE;
        const startX = model.x;
        const startTime = model.t;
        const expected = Math.max(metres - stage.destinationMetres, (metres - stage.approachAimMetres) * 0.8 * scale);
        assert.equal(model.land(), true);
        while (model.phase === 'flying' && model.t - startTime < 1.5) {
          const previousX = model.x;
          model.step(16);
          assert.ok(model.x >= previousX);
        }
        assert.equal(model.phase, 'landed');
        assert.ok(model.landedAt! > startTime && model.landedAt! <= startTime + 1.45);
        const landing = model.snapshot().landing!;
        closeTo(landing.offsetMetres, expected);
        assert.ok(landing.score >= previousScore);
        previousScore = landing.score;
        if (expected === metres - stage.destinationMetres) assert.equal(model.x, startX);
      }
    }
  }
});

test('bullseye timing predicts the actual touchdown at sub-metre resolution', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO]) {
    for (const [modules, scale] of [[[], 1], [['flare-tabs'], 0.85], [['flare-tabs', 'landing-silk'], 0.7]] as const) {
      for (const side of [-1, 1]) {
        const window = stage.bullRadius / (0.8 * scale);
        const roundedSteps: number[] = [];
        for (const inside of [true, false]) {
          const model = launch(modules, stage);
          const metres = stage.approachAimMetres + side * (window + (inside ? -0.01 : 0.01));
          model.x = START_X + metres * WORLD_UNITS_PER_METRE;
          roundedSteps.push(model.metres);
          assert.equal(model.snapshot().aimForBullseye, inside);
          assert.equal(model.land(), true);
          assert.equal(model.aimForBullseye, false);
          advanceFor(model, 1500);
          assert.equal(model.snapshot().landing?.bullseye, inside);
        }
        assert.equal(roundedSteps[0], roundedSteps[1]);
      }
    }
  }
});

test('Parcel Hook extends both sides of the search for rare stamps only, and assay modules raise their payout', () => {
  for (const side of [-1, 1]) {
    for (const [value, payout] of [[1, 0], [3, 4], [5, 7]] as const) {
      const model = launch(['parcel-hook', 'silver-assay', 'gold-foil']);
      const [stamp, ...otherStamps] = model.stamps;
      stamp.value = value;
      for (const other of otherStamps) other.collected = true;
      model.rings = [];
      model.x = stamp.x + side * (model.pickupReach + 8);
      model.y = stamp.y;
      model.vy = 0;
      assert.equal(model.step(10).includes('pickup'), value > 1);
      assert.equal(model.snapshot().stamps, payout);
    }
  }
});

test('Ring Receipt pays once per flight even when two rings arrive in one step', () => {
  const modules = ['parcel-hook', 'ring-receipt'] as const;
  const model = new FlightModel(2);
  for (const installed of [modules, [], modules]) {
    model.reset(ranks, 0, 2, STAGE_ONE, {}, installed);
    model.beginCharge();
    model.updateCharge(CHARGE_MS);
    model.releaseCharge();
    model.y = 95;
    model.vy = 0;
    model.rings = [1, 5].map(dx => ({ x: model.x + dx, y: model.y, phase: 0, collected: false }));
    const events = model.step(25);
    assert.deepEqual(events, installed.length ? ['ring', 'ring-receipt', 'ring'] : ['ring', 'ring']);
    assert.equal(model.snapshot().stamps, 2 * RING_STAMPS + (installed.length ? 2 : 0));
  }
});
