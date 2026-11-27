import assert from 'node:assert/strict';
import test from 'node:test';
import { modulesCatalog, type ModuleId } from '../src/equipment.ts';
import { CHARGE_MS, FlightModel, START_X, wingRefillSeconds, type FlightRanks } from '../src/flight-model.ts';
import type { UpgradeTrack } from '../src/pilot.ts';
import { scoreLanding, STAGE_ONE, STAGE_TWO, STAGE_THREE, WORLD_UNITS_PER_METRE } from '../src/stage.ts';
import { WINTER_GATES } from '../src/winter-gates.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const firstTier = { spring: 1, wing: 1, bounce: 1, magnet: 0 };
const midRig = { spring: 2, wing: 2, bounce: 2, magnet: 2 };
const maxRig = { spring: 3, wing: 3, bounce: 3, magnet: 3 };
const maxBonuses = { spring: true, wing: true, bounce: true, magnet: true };
const allModules = modulesCatalog.map(({ id }) => id);
const fullSpeed = 133.5;

function launchWinter(seed = 2, ranks: FlightRanks = starter,
  bonuses: Partial<Record<UpgradeTrack, boolean>> = {}, modules: readonly ModuleId[] = []) {
  const model = new FlightModel(seed);
  model.reset(ranks, 0, seed, STAGE_TWO, bonuses, modules);
  model.beginCharge();
  model.updateCharge(CHARGE_MS);
  model.releaseCharge();
  return model;
}

function advanceFor(model: FlightModel, ms: number) {
  for (let left = ms; left > 0; left -= 10) model.step(Math.min(10, left));
}

function closeTo(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, 'Expected ' + actual + ' to be close to ' + expected);
}

test('reactive wingbeats climb, dip and reach the 1300m workshop safely', () => {
  for (const fps of [20, 60, 120]) {
    for (const seed of [1, 2, 49, 123]) {
      for (const [ranks, bonuses, modules, throttle, lookahead, margin, cruiseHeight] of [
        [firstTier, {}, [], 0, 18, 16, 165],
        [midRig, {}, [], 1, 24, 0, 185],
        [maxRig, maxBonuses, allModules, 1, 24, 8, 165],
      ] as const) {
        const model = launchWinter(seed, ranks, bonuses, modules);
        assert.equal(model.snapshot().capacity, 4 + ranks.wing);
        model.setThrottle(throttle);
        let crossed = 0;
        let clears = 0;
        let clips = 0;
        while (model.phase === 'flying' && model.t < 90 && !model.aimForBullseye) {
          const gate = WINTER_GATES[crossed];
          const nearby = gate && gate.x - model.x < lookahead * WORLD_UNITS_PER_METRE;
          const threshold = nearby ? (gate.gapTop + gate.gapBottom) / 2 + margin : cruiseHeight;
          if (model.vy >= 0 && model.y >= threshold) model.useFlap();
          const events = model.step(1000 / fps);
          clears += Number(events.includes('gate-clear'));
          clips += Number(events.includes('gate'));
          if (gate && model.x >= gate.x) crossed++;
        }
        const context = `${fps}fps, seed ${seed}, wing ${ranks.wing}`;
        assert.equal(crossed, WINTER_GATES.length, context);
        assert.ok(model.snapshot().flapsUsed > model.capacity, context);
        assert.ok(clears >= WINTER_GATES.length - 2 && clips <= 1, context);
        assert.equal(model.land(), true);
        assert.equal(model.dodge(), false);
        assert.equal(model.snapshot().wingRecovery, 0);
        while (model.phase === 'flying' && model.t < 90) {
          assert.equal(model.reindeer.length, 0);
          assert.equal(model.drops.length, 0);
          const events = model.step(1000 / fps);
          assert.ok(!events.includes('snowball') && !events.includes('poop') && !events.includes('gate'));
        }
        assert.ok(model.snapshot().landing?.bullseye);
      }
    }
  }
});

test('coasting, spamming and blindly tapping once per second fall short', () => {
  for (const fps of [20, 60, 120]) {
    for (const input of ['coast', 'spam', 'fixed']) {
      const model = launchWinter();
      let nextTap = 2.1;
      while (model.phase === 'flying' && model.t < 90) {
        if (input === 'spam') model.useFlap();
        if (input === 'fixed' && model.t >= nextTap) {
          model.useFlap();
          nextTap++;
        }
        model.step(1000 / fps);
      }
      assert.equal(model.phase, 'landed');
      assert.ok(model.metres < STAGE_TWO.approachMetres);
      assert.ok(!model.snapshot().landing?.hit);
      if (input === 'coast') assert.ok(model.metres < 80 && model.snapshot().bounces <= 1);
    }
  }
});

test('winter keeps the opening reward and limits rich drumsticks along the longer route', () => {
  const openingX = START_X + 90 * WORLD_UNITS_PER_METRE;
  const destinationX = START_X + STAGE_TWO.destinationMetres * WORLD_UNITS_PER_METRE;
  const counts = { 1: 0, 3: 0, 5: 0 };
  for (let seed = 1; seed <= 128; seed++) {
    const model = launchWinter(seed);
    model.extendField(destinationX);
    const laterStamps = model.stamps.filter(stamp => stamp.x >= openingX && stamp.x <= destinationX);
    for (const [index, stamp] of laterStamps.entries()) {
      counts[stamp.value]++;
      if (index) assert.ok(stamp.x - laterStamps[index - 1].x >= 150);
    }

    while (model.phase === 'flying') model.step(1000 / 60);
    assert.equal(model.stamps[0].value, 1);
    assert.equal(model.stamps[0].collected, true);
  }
  const total = counts[1] + counts[3] + counts[5];
  assert.ok(counts[5] / total > 0.015 && counts[5] / total < 0.035);
  assert.ok(counts[3] / total > 0.10 && counts[3] / total < 0.17);
});

test('another flap interrupts a partially recovered reserve charge', () => {
  const model = launchWinter();
  const reserve = model.snapshot().wingReserve;
  const recovery = wingRefillSeconds(0);
  advanceFor(model, 200);
  assert.equal(model.snapshot().wingRecovery, 0);
  model.vy = 240;
  assert.equal(model.useFlap(), true);
  assert.equal(model.vy, -108);
  assert.equal(model.useFlap(), false);
  advanceFor(model, 380);
  assert.equal(model.snapshot().flaps, model.capacity - 1);
  closeTo(model.snapshot().wingRecovery, 0.38 / recovery);
  assert.equal(model.useFlap(), true);
  assert.equal(model.vy, -108);
  advanceFor(model, 600);
  assert.equal(model.snapshot().flaps, model.capacity - 2);
  assert.equal(model.snapshot().wingReserve, reserve);
  closeTo(model.snapshot().wingRecovery, 0.6 / recovery);
  advanceFor(model, 870);
  assert.equal(model.snapshot().flaps, model.capacity - 1);
  assert.equal(model.snapshot().wingReserve, reserve - 1);
  closeTo(model.snapshot().wingRecovery, 0.02 / recovery);
  assert.equal(model.useFlap(), true);
  assert.equal(model.snapshot().wingRecovery, 0);
});

test('even fully equipped winter wings empty quickly under rapid tapping', () => {
  for (const fps of [20, 60, 120]) {
    for (const modules of [[], allModules]) {
      const model = launchWinter(2, maxRig, maxBonuses, modules);
      const reserve = model.snapshot().wingReserve;
      let emptyAt: number | undefined;
      let taps = 0;
      while (model.phase === 'flying' && model.t < 10) {
        if (model.useFlap()) taps++;
        if (model.snapshot().flaps === 0) emptyAt ??= model.t;
        model.step(1000 / fps);
      }
      assert.equal(taps, model.capacity);
      assert.ok(emptyAt !== undefined && emptyAt < 1);
      assert.equal(model.snapshot().wingReserve, reserve);
      assert.equal(model.phase, 'landed');
      assert.ok(model.metres < 100);
    }
  }
});

test('clean lanterns replenish the reserve and a spent wingbeat only once', () => {
  const gate = WINTER_GATES[0];
  for (const hit of [false, true]) {
    const model = launchWinter();
    assert.equal(model.useFlap(), true);
    advanceFor(model, 1460);
    const reserve = model.snapshot().wingReserve;
    assert.ok(reserve < model.snapshot().wingReserveCapacity);
    assert.equal(model.useFlap(), true);
    model.x = gate.x - 2;
    model.y = hit ? gate.gapTop - 12 : (gate.gapTop + gate.gapBottom) / 2;
    model.vy = 0;
    const events = model.step(50);
    assert.ok(events.includes(hit ? 'gate' : 'gate-clear'));
    assert.equal(model.snapshot().flaps, hit ? model.capacity - 2 : model.capacity);
    assert.equal(model.snapshot().wingReserve, hit ? reserve : reserve + 1);
    assert.ok(!model.step(50).some(event => event === 'gate' || event === 'gate-clear'));
  }
});

test('a fully equipped overshoot ends with no winter recovery or pickups beyond the course', () => {
  const model = launchWinter(2, maxRig, maxBonuses, allModules);
  const routeEnd = STAGE_TWO.destinationMetres + STAGE_TWO.zoneRadius;
  const endX = START_X + routeEnd * WORLD_UNITS_PER_METRE;
  model.extendField(endX + 20000);
  assert.ok([...model.stamps, ...model.feathers, ...model.rings].every(pickup => pickup.x <= endX));
  assert.ok(model.bales.every(bale => bale.x < endX));
  let crossed = 0;
  while (model.phase === 'flying' && model.t < 90) {
    const gate = WINTER_GATES[crossed];
    const aim = gate ? (gate.gapTop + gate.gapBottom) / 2 : 148;
    if (model.vy >= 0 && model.y >= aim + 6) model.useFlap();
    const events = model.step(1000 / 60);
    if (gate && model.x >= gate.x) crossed++;
    if (model.x > endX + model.pickupReach + 14) {
      assert.equal(model.snapshot().wingRecovery, 0);
      assert.equal(model.snapshot().wingReserve, 0);
      assert.ok(!events.some(event => event === 'pickup' || event === 'bounce' || event === 'ring'));
    }
  }
  assert.equal(model.phase, 'landed');
  assert.ok(model.metres > routeEnd);
  assert.ok(!model.snapshot().landing?.hit);
});

test('five narrow drifts, four spaced feathers and optional rings span the winter route', () => {
  for (const seed of [1, 2, 49, 123]) {
    const model = launchWinter(seed);
    model.extendField(20000);
    assert.equal(model.bales.length, 5);
    assert.ok(model.bales.every(bale => bale.stretch < 0.75));
    assert.equal(model.rings.length, 7);
    assert.ok(model.rings.at(-1)!.x > START_X + 1100 * WORLD_UNITS_PER_METRE);
    assert.equal(model.feathers.length, 4);
    assert.equal(new Set(model.feathers.map(feather => feather.y)).size, 4);
    for (const [i, feather] of model.feathers.entries()) {
      if (i) assert.ok(feather.x - model.feathers[i - 1].x >= 250 * WORLD_UNITS_PER_METRE);
      assert.ok([...model.stamps, ...model.rings].every(pickup => Math.abs(feather.x - pickup.x) >= 60 - 1e-8));
    }
    const feather = model.feathers[0];
    model.x = feather.x - 7;
    model.y = feather.y;
    model.vy = 0;
    assert.deepEqual(model.step(10), []);
    assert.equal(feather.collected, false);
    assert.equal(model.useFlap(), true);
    assert.deepEqual(model.step(10), ['feather']);
    assert.equal(model.snapshot().flaps, model.capacity);
    assert.equal(model.snapshot().wingRecovery, 0);
    assert.equal(feather.collected, true);
  }
});

test('a lantern clips once at its center even during a dodge, and a remaining charge saves the fall', () => {
  const gate = WINTER_GATES[0];
  for (const fps of [20, 60, 120]) {
    const model = launchWinter();
    model.x = gate.x - 2;
    model.y = gate.gapTop - 12;
    assert.equal(model.setThrottle(-1), true);
    assert.equal(model.dodge(), true);
    let hits = 0;
    while (model.x < gate.x) hits += model.step(1000 / fps).filter(event => event === 'gate').length;
    assert.equal(hits, 1);
    assert.ok(model.dodgeRemaining > 0 && model.vy >= 118);
    assert.equal(model.snapshot().flaps, model.capacity - 1);
    assert.equal(model.snapshot().wingRecovery, 0);
    const x = model.x;
    assert.ok(!model.step(10).includes('gate'));
    closeTo(model.x - x, fullSpeed * 0.78 * 0.76 / 100);
    assert.equal(model.useFlap(), true);
    assert.equal(model.vy, -108);
    assert.ok(!model.step(50).includes('gate'));
    assert.equal(model.phase, 'flying');

    const clear = launchWinter();
    clear.x = gate.x - 2;
    clear.y = (gate.gapTop + gate.gapBottom) / 2;
    assert.ok(!clear.step(50).includes('gate'));
    assert.ok(clear.x > gate.x);
    assert.equal(clear.snapshot().flaps, clear.capacity);
  }
});

test('throttle affects sustained travel with and without boost, then clears on glide, landing and reset', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO, STAGE_THREE]) {
    const model = new FlightModel(2);
    model.reset(starter, 0, 2, stage);
    assert.equal(model.setThrottle(1), false);
    model.beginCharge();
    model.updateCharge(CHARGE_MS);
    model.releaseCharge();
    model.step(20);
    closeTo(model.x - START_X, fullSpeed * 0.02);
    closeTo(model.vy, -167.25 + 157.5 * 0.02);
    model.y = 135;
    model.vy = 0;
    model.rings = [];
    for (const throttle of [-1, 1, 0] as const) {
      assert.equal(model.setThrottle(throttle), true);
      assert.equal(model.snapshot().throttle, throttle);
      const x = model.x;
      model.step(20);
      closeTo(model.x - x, fullSpeed * (1 + 0.22 * throttle) / 50);
    }

    model.rings = [{ x: model.x + 1, y: model.y, phase: 0, collected: false }];
    model.setThrottle(1);
    assert.ok(model.step(20).includes('ring'));
    assert.equal(model.snapshot().flaps, model.capacity + 1);
    const x = model.x;
    model.step(20);
    closeTo(model.x - x, 2 * fullSpeed * 1.22 / 50);

    model.x = START_X + stage.approachMetres * WORLD_UNITS_PER_METRE;
    assert.equal(model.land(), true);
    assert.equal(model.snapshot().throttle, 0);
    assert.equal(model.setThrottle(1), false);
    advanceFor(model, 1500);
    assert.equal(model.phase, 'landed');
    assert.equal(model.snapshot().throttle, 0);

    model.reset(starter, 0, 2, stage);
    model.beginCharge();
    model.releaseCharge();
    model.setThrottle(-1);
    model.y = 250;
    model.vy = 80;
    assert.ok(model.step(20).includes('land'));
    assert.equal(model.snapshot().throttle, 0);

    model.reset(starter, 0, 2, stage);
    model.beginCharge();
    model.releaseCharge();
    model.setThrottle(1);
    model.reset(starter, 0, 2, stage);
    assert.equal(model.snapshot().throttle, 0);
  }
});

test('Rudolph warns before throwing his snowball and a timed dodge lets it pass', () => {
  const coast = launchWinter();
  const duck = launchWinter();
  let warned = false;
  while (coast.t < 1.8) {
    coast.step(10);
    duck.step(10);
    warned ||= duck.reindeer.some(deer => deer.rudolph && deer.dropKind === 'snowball' && deer.warning > 0);
  }
  assert.ok(warned);
  const velocity = duck.vy;
  assert.ok(duck.drops.some(drop => drop.kind === 'snowball'));
  assert.equal(duck.dodge(), true);
  assert.ok(duck.vy > velocity);
  assert.ok(duck.dodgeRemaining > 0 && duck.snapshot().dodgeCooldown > 0);
  assert.equal(duck.dodge(), false);

  let firstHit = false;
  while (coast.t < 2.15) {
    const events = coast.step(10);
    assert.ok(!duck.step(10).includes('snowball'));
    if (!events.includes('snowball')) continue;
    firstHit = true;
    const x = coast.x;
    coast.step(10);
    duck.step(10);
    closeTo(coast.x - x, fullSpeed * 0.76 / 100);
    assert.equal(coast.snapshot().flaps, 4);
  }
  assert.ok(firstHit);
  while (duck.t < 3.65) duck.step(10);
  assert.equal(duck.dodgeCooldown, 0);
  assert.equal(duck.dodgeRemaining, 0);
});

test('a reindeer dropping spends one wing charge', () => {
  const model = launchWinter();
  while (model.phase === 'flying' && model.t < 6) {
    if (model.vy >= 0 && model.y >= 155) model.useFlap();
    const drop = model.drops.find(item => item.kind === 'poop');
    if (drop && model.snapshot().wingRecovery < 0.98) {
      model.x = drop.x;
      model.y = drop.y;
      model.vy = 0;
      const previous = model.snapshot().flaps;
      assert.ok(previous > 0);
      assert.ok(model.step(10).includes('poop'));
      assert.equal(model.snapshot().flaps, previous - 1);
      return;
    }
    model.step(10);
  }
  assert.fail('Expected a reindeer dropping before 6s');
});

test('the winter glide scores at the workshop and a default reset restores the fall route', () => {
  const model = launchWinter();
  const approachX = START_X + STAGE_TWO.approachMetres * WORLD_UNITS_PER_METRE;
  model.x = approachX - 0.01;
  assert.equal(model.canLand, false);
  model.x = approachX;
  assert.equal(model.canLand, true);
  assert.equal(model.dodge(), false);
  assert.equal(model.land(), true);
  advanceFor(model, 1500);
  const landing = model.snapshot().landing;
  assert.ok(landing?.hit && landing.offsetMetres < -30);
  assert.equal(scoreLanding(1300, STAGE_TWO).score, 1000);
  assert.equal(scoreLanding(1300).hit, false);

  model.reset(starter, 0, 2);
  assert.equal(model.stage, STAGE_ONE);
  assert.equal(model.snapshot().capacity, 4);
  assert.equal(model.snapshot().wingReserve, 9);
  assert.equal(model.snapshot().dodgeCooldown, 0);
  assert.equal(model.snapshot().wingRecovery, 0);
  assert.equal(model.reindeer.length, 0);
  assert.equal(model.drops.length, 0);
});
