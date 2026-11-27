import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHARGE_MS, FlightModel, GROUND, RING_OPENING, RING_STAMPS, START_X,
  ringCenterY, wingRefillSeconds, type FieldRing, type FlightRanks,
} from '../src/flight-model.ts';
import { scoreLanding, STAGE_ONE, STAGE_TWO, STAGE_THREE, WORLD_UNITS_PER_METRE, type Stage } from '../src/stage.ts';

const starter = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
const firstTierRig = { spring: 1, wing: 1, bounce: 1, magnet: 0 };
const starterSpeed = 133.5;
const boostedStarterSpeed = 267;
const flightGravity = 157.5;
const boostSeconds = 2.4;

function launch(charge: number, ranks: FlightRanks = starter, seed = 123, stage: Stage = STAGE_ONE) {
  const model = new FlightModel(seed);
  model.reset(ranks, 0, seed, stage);
  model.beginCharge();
  model.updateCharge(CHARGE_MS * charge);
  model.releaseCharge();
  return model;
}

function coast(charge: number, ranks: FlightRanks = starter, fps = 60) {
  const model = launch(charge, ranks, 2);
  const events = [];
  for (let frame = 0; frame < fps * 45 && model.phase === 'flying'; frame++) {
    events.push(...model.step(1000 / fps));
  }
  const state = model.snapshot();
  assert.equal(state.phase, 'landed');
  assert.equal(events.filter(event => event === 'land').length, 1);
  assert.ok(!events.includes('ring'));
  const collected = model.stamps.filter(stamp => stamp.collected);
  assert.equal(events.filter(event => event === 'pickup').length, collected.length);
  assert.equal(state.stamps, collected.reduce((total, stamp) => total + stamp.value, 0));
  assert.equal(events.filter(event => event === 'bounce').length, state.bounces);
  assert.deepEqual(model.step(1000 / fps), []);
  return state;
}

test('charge can be cancelled or held at full before release', () => {
  const model = new FlightModel();
  assert.equal(model.releaseCharge(), false);
  model.beginCharge();
  model.updateCharge(650);
  assert.equal(model.snapshot().charge, 0.5);
  assert.equal(model.cancelCharge(), true);
  assert.equal(model.snapshot().phase, 'ready');
  assert.equal(model.snapshot().charge, 0);

  model.beginCharge();
  model.updateCharge(1300);
  assert.equal(model.snapshot().charge, 1);
  model.updateCharge(1800);
  assert.equal(model.snapshot().phase, 'charging');
  assert.equal(model.snapshot().charge, 1);
  assert.equal(model.snapshot().metres, 0);
  assert.equal(model.useFlap(), false);
  assert.deepEqual(model.step(50), []);
  assert.equal(model.snapshot().flapsUsed, 0);
  assert.equal(model.snapshot().flightSeconds, 0);
  assert.equal(model.releaseCharge(), true);
  assert.equal(model.releaseCharge(), false);
  assert.equal(model.snapshot().charge, 1);
});

test('the launch guide projects the actual trajectory', () => {
  const model = new FlightModel();
  model.reset({ ...starter, spring: 2 }, 0);
  model.beginCharge();
  model.updateCharge(CHARGE_MS * 0.75);
  const halfway = model.launchPreview()[2];
  model.releaseCharge();
  for (let frame = 0; frame < 30; frame++) model.step(1000 / 60);
  assert.ok(Math.abs(model.x - halfway.x) < 1e-8);
  assert.ok(Math.abs(model.y - halfway.y) < 1e-8);
  assert.deepEqual(model.launchPreview(), []);
});

test('all launch strengths can collect stamps and 65% preserves the original coast', () => {
  const quick = coast(0);
  const medium = coast(0.5);
  const original = coast(0.65);
  const full = coast(1);
  assert.ok([quick, medium, original, full].every(state => state.stamps > 0));
  assert.ok(quick.metres < medium.metres && medium.metres < original.metres && original.metres < full.metres);
  assert.ok(Math.abs(original.metres - 101) <= 1);
  assert.equal(original.bounces, 2);
  assert.equal(original.flapsUsed, 0);
  assert.ok(original.flightSeconds > quick.flightSeconds);
  assert.equal(full.landing?.hit, false);
});

test('each early spring and bounce upgrade extends the unassisted full-charge route', () => {
  for (const fps of [20, 60, 120]) {
    const previousSpring = new Array<number>(3).fill(0);
    for (let spring = 0; spring <= 2; spring++) {
      let previousBounce = 0;
      for (let bounce = 0; bounce <= 2; bounce++) {
        const state = coast(1, { ...starter, spring, bounce }, fps);
        assert.ok(state.metres > previousSpring[bounce] && state.metres > previousBounce);
        assert.equal(state.bounces, 3);
        previousSpring[bounce] = state.metres;
        previousBounce = state.metres;
      }
    }
  }
});

test('each rank applies its stated bonus', () => {
  for (const rank of [0, 1, 2, 3]) {
    const model = launch(1, { spring: rank, wing: rank, bounce: rank, magnet: rank });
    model.step(1000 / 60);
    closeTo((model.x - START_X) * 60, starterSpeed * (1 + 0.12 * rank));
    assert.equal(model.pickupReach, 22 + 16 * rank);
    assert.equal(model.snapshot().capacity, 4 + rank);
    assert.equal(model.snapshot().wingReserveCapacity, 9 + rank);

    while (model.phase === 'flying' && !model.step(1000 / 60).includes('bounce')) {
      // Wait for the first bale before measuring the rebound velocity.
    }
    const rebound = -136.5 * (1 + 0.12 * rank);
    assert.ok(model.vy >= rebound && model.vy - rebound <= flightGravity / 60);
  }
});

test('precision scoring is symmetric, with one point at the edge and a tight bullseye', () => {
  const { destinationMetres: center, zoneRadius: edge, bullRadius: bull } = STAGE_ONE;
  assert.deepEqual(scoreLanding(center), { score: 1000, offsetMetres: 0, hit: true, bullseye: true });
  const distances = [0, 0.05, 0.06, bull, bull + 0.1, edge - 0.1, edge, edge + 0.1];
  for (const [index, distance] of distances.entries()) {
    const short = scoreLanding(center - distance);
    const long = scoreLanding(center + distance);
    assert.equal(short.score, long.score);
    assert.ok(Math.abs(short.offsetMetres + distance) < 1e-10);
    assert.ok(Math.abs(long.offsetMetres - distance) < 1e-10);
    assert.equal(long.hit, distance <= edge);
    assert.equal(long.bullseye, distance <= bull);
    if (index) assert.ok(scoreLanding(center + distances[index - 1]).score > long.score);
  }
  assert.equal(scoreLanding(center + edge).score, 1);
  assert.equal(scoreLanding(center + edge + 0.1).score, 0);
});

function landOnRoute(ranks: FlightRanks, fps: number, {
  flapHeight = 180, flapUntil = Infinity, assistAt, charge = 1, seed = 2,
}: { flapHeight?: number; flapUntil?: number; assistAt?: number; charge?: number; seed?: number } = {}) {
  const model = launch(charge, ranks, seed);
  let assisted = false;
  let landEvents = 0;
  let collectedFeather = false;
  while (model.phase === 'flying' && model.t < 45) {
    assert.equal(model.snapshot().landing, null);
    assert.equal(model.landedAt, null);
    const metres = (model.x - START_X) / WORLD_UNITS_PER_METRE;
    if (assistAt !== undefined && metres >= assistAt && model.land()) assisted = true;
    if (model.metres < flapUntil && model.vy >= 0 && model.y >= flapHeight) model.useFlap();
    const previousTime = model.t;
    const events = model.step(1000 / fps);
    assert.ok(!events.includes('ring'));
    collectedFeather ||= events.includes('feather');
    if (events.includes('land')) {
      assert.ok(model.landedAt! > previousTime && model.landedAt! <= model.t);
      landEvents++;
    }
  }
  assert.equal(model.phase, 'landed');
  assert.equal(landEvents, 1);
  assert.equal(assisted, assistAt !== undefined);
  const landing = model.snapshot().landing;
  assert.ok(landing);
  return { landing, state: model.snapshot(), collectedFeather };
}

test('early upgrades can use the approach, with the best score near the aim marker', () => {
  for (const fps of [20, 60, 120]) {
    const { landing: early } = landOnRoute(firstTierRig, fps, { assistAt: STAGE_ONE.approachMetres });
    const { landing: onTime } = landOnRoute(firstTierRig, fps, { assistAt: STAGE_ONE.approachAimMetres });
    const { landing: late } = landOnRoute(firstTierRig, fps, { assistAt: 403 });
    assert.ok(early.hit && !early.bullseye && early.offsetMetres < -30);
    assert.ok(onTime.bullseye && Math.abs(onTime.offsetMetres) <= 1);
    assert.ok(late.hit && !late.bullseye && late.offsetMetres > 30);
    assert.ok(onTime.score > early.score && onTime.score > late.score);
  }
});

test('free flight can land naturally, miss short or overshoot the wider lawn', () => {
  for (const fps of [20, 60, 120]) {
    const { landing: natural } = landOnRoute(firstTierRig, fps, { flapUntil: 320 });
    const { landing: short } = landOnRoute(firstTierRig, fps, { flapHeight: Infinity });
    const { landing: flyover } = landOnRoute(firstTierRig, fps, { flapUntil: 395 });
    assert.ok(natural.hit && !natural.bullseye && natural.offsetMetres < 0);
    assert.ok(!short.hit && short.offsetMetres < -STAGE_ONE.zoneRadius);
    assert.ok(!flyover.hit && flyover.offsetMetres > STAGE_ONE.zoneRadius);
  }
});

test('precise starter flap timing reaches the lawn while missing bonus pickups', () => {
  for (const fps of [20, 60, 120]) {
    const { landing, state, collectedFeather } = landOnRoute(starter, fps, {
      flapHeight: 223, charge: 0.65, seed: 1, assistAt: STAGE_ONE.approachAimMetres,
    });
    assert.ok(landing.bullseye);
    assert.equal(collectedFeather, false);
    assert.ok(state.flapsUsed > state.capacity && state.wingReserve < state.wingReserveCapacity);
  }
});

test('early wing and rig upgrades make the same flap timing more forgiving on the farm', () => {
  for (const fps of [20, 60, 120]) {
    const stock = landOnRoute(starter, fps, { flapHeight: 205 });
    const upgraded = landOnRoute(firstTierRig, fps, { flapHeight: 205, assistAt: STAGE_ONE.approachAimMetres });
    assert.ok(stock.state.metres > 250 && stock.state.metres < STAGE_ONE.approachMetres);
    assert.equal(stock.landing.hit, false);
    assert.equal(upgraded.landing.bullseye, true);
  }
});

test('both approach boundaries allow a continuous forward glide and exact touchdown', () => {
  const { approachMetres, approachEndMetres } = STAGE_ONE;
  const start = START_X + approachMetres * WORLD_UNITS_PER_METRE;
  const end = START_X + approachEndMetres * WORLD_UNITS_PER_METRE;
  for (const x of [start, end]) {
    let touchdownTime: number | undefined;
    let touchdownX: number | undefined;
    for (const fps of [20, 60, 120]) {
      const model = launch(1);
      for (const outsideApproach of [start - 0.1, end + 0.1]) {
        model.x = outsideApproach;
        assert.equal(model.snapshot().canLand, false);
        assert.equal(model.land(), false);
      }
      model.x = x;
      model.y = 218;
      model.vy = 75;
      assert.equal(model.snapshot().canLand, true);
      assert.equal(model.land(), true);
      assert.equal(model.phase, 'flying');
      assert.deepEqual([model.x, model.y, model.t], [x, 218, 0]);
      assert.equal(model.snapshot().descending, true);
      assert.equal(model.snapshot().canLand, false);
      assert.equal(model.land(), false);
      assert.equal(model.useFlap(), false);
      assert.equal(model.snapshot().flapsUsed, 0);

      let landEvents = 0;
      while (model.phase === 'flying' && model.t < 2) {
        const previousX = model.x;
        const events = model.step(1000 / fps);
        assert.ok(model.x > previousX && model.x - previousX < 11);
        assert.ok(model.y <= GROUND - 19 && !events.includes('bounce'));
        landEvents += events.filter(event => event === 'land').length;
      }
      assert.equal(landEvents, 1);
      assert.ok(model.landedAt! >= 0.7 && model.landedAt! < 1.5);
      assert.equal(model.snapshot().landing?.hit, true);
      assert.equal(model.snapshot().descending, false);
      assert.equal(model.snapshot().canLand, false);
      assert.deepEqual(model.step(1000 / fps), []);
      assert.equal(model.snapshot().flightSeconds, model.landedAt);
      touchdownTime ??= model.landedAt!;
      touchdownX ??= model.x;
      closeTo(model.landedAt!, touchdownTime);
      closeTo(model.x, touchdownX);
      model.reset(starter, 0, 123);
      assert.equal(model.snapshot().landing, null);
      assert.equal(model.landedAt, null);
    }
  }
});

test('the same flap cooldown and reset preserve the per-flight totals on all routes', () => {
  const model = new FlightModel(123);
  for (const stage of [STAGE_ONE, STAGE_TWO, STAGE_THREE]) {
    model.reset(starter, 0, 123, stage);
    assert.equal(model.snapshot().flapsUsed, 0);
    assert.equal(model.snapshot().flightSeconds, 0);
    assert.equal(model.useFlap(), false);
    model.beginCharge();
    model.releaseCharge();
    assert.equal(model.useFlap(), true);
    assert.equal(model.vy, -108);
    assert.equal(model.useFlap(), false);
    for (let frame = 0; frame < 3; frame++) model.step(50);
    closeTo(model.snapshot().flightSeconds, 0.15);
    assert.equal(model.useFlap(), true);
    assert.equal(model.snapshot().flapsUsed, 2);
  }
});

test('wing ranks add ready and reserve charges and shorten the same coast refill on all routes', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO, STAGE_THREE]) {
    for (const [wing, seconds] of [1.45, 1.35, 1.25, 1.15].entries()) {
      closeTo(wingRefillSeconds(wing), seconds);
      const model = launch(1, { ...starter, wing }, 2, stage);
      model.y = 135;
      assert.equal(model.snapshot().flaps, 4 + wing);
      assert.equal(model.snapshot().wingReserve, 9 + wing);
      assert.equal(model.useFlap(), true);
      for (let left = seconds * 1000 - 10; left > 0; left -= 10) model.step(Math.min(10, left));
      assert.equal(model.snapshot().flaps, 3 + wing);
      assert.equal(model.snapshot().wingReserve, 9 + wing);
      closeTo(model.snapshot().wingRecovery, (seconds - 0.01) / seconds);
      model.step(20);
      assert.equal(model.snapshot().flaps, 4 + wing);
      assert.equal(model.snapshot().wingReserve, 8 + wing);
      assert.equal(model.snapshot().wingRecovery, 0);
    }
  }
});

test('coasting stops refilling when every reserve charge has been spent', () => {
  const model = launch(1);
  const startingReserve = model.snapshot().wingReserve;
  for (let spent = 0; spent <= startingReserve; spent++) {
    model.x = START_X;
    model.y = 135;
    assert.equal(model.useFlap(), true);
    for (let frame = 0; frame < 30; frame++) model.step(50);
    assert.equal(model.snapshot().wingReserve, Math.max(0, startingReserve - spent - 1));
    assert.equal(model.snapshot().flaps, model.capacity - Number(spent === startingReserve));
    assert.equal(model.snapshot().wingRecovery, 0);
  }
});

test('every rig keeps the approach and lawn clear of bales, with no supplies past the lawn', () => {
  const start = START_X + STAGE_ONE.approachMetres * WORLD_UNITS_PER_METRE;
  const end = START_X + (STAGE_ONE.destinationMetres + STAGE_ONE.zoneRadius) * WORLD_UNITS_PER_METRE;
  for (let spring = 0; spring <= 3; spring++) {
    for (let bounce = 0; bounce <= 3; bounce++) {
      const model = launch(1, { ...starter, spring, bounce });
      model.extendField(end + 20000);
      for (const { x, stretch } of model.bales) {
        assert.ok(x + 38 * stretch < start);
      }
      assert.ok([...model.stamps, ...model.feathers, ...model.rings].every(pickup => pickup.x <= end));
    }
  }
});

test('seeded pickup scatter is independent of frame rate and camera lookahead', () => {
  const placements = (model: FlightModel) => ({
    stamps: model.stamps.map(({ x, y, value }) => ({ x, y, value })),
    feathers: model.feathers.map(({ x, y }) => ({ x, y })),
  });
  const distantView = launch(1);
  distantView.extendField(15000);
  const shortView = launch(1);
  while (distantView.phase === 'flying') distantView.step(50);
  while (shortView.phase === 'flying') shortView.step(1000 / 120);
  shortView.extendField(15000);
  assert.deepEqual(placements(distantView), placements(shortView));
  const otherSeed = launch(1, starter, 321);
  otherSeed.extendField(15000);
  assert.notDeepEqual(placements(distantView), placements(otherSeed));

  const { stamps, feathers } = placements(shortView);
  const pickups = [...stamps, ...feathers].sort((a, b) => a.x - b.x);
  const gaps = pickups.slice(1).map((pickup, i) => pickup.x - pickups[i].x);
  assert.ok(gaps.every(gap => gap >= 124) && gaps.some(gap => gap > 235));
  assert.ok(feathers.length > 0 && feathers.length < stamps.length / 3);
  const [common, scarce, rare] = [1, 3, 5].map(value => stamps.filter(stamp => stamp.value === value).length);
  assert.ok(common > scarce && scarce > rare && rare > 0);
});

test('feathers stay intact at full capacity and restore only one spent flap', () => {
  for (const wing of [0, 3]) {
    const model = launch(1, { ...starter, wing });
    model.extendField(3000);
    const feather = model.feathers[0];
    assert.ok(feather);
    model.x = feather.x - 8;
    model.y = feather.y;
    model.vy = 0;
    assert.deepEqual(model.step(20), []);
    assert.equal(feather.collected, false);
    const full = model.snapshot();
    assert.equal(model.useFlap(), true);
    assert.deepEqual(model.step(20), ['feather']);
    assert.equal(model.snapshot().flaps, full.capacity);
    assert.equal(model.snapshot().stamps, full.stamps);
    assert.equal(feather.collected, true);
    model.step(50);
    model.step(50);
    assert.equal(model.useFlap(), true);
    assert.deepEqual(model.step(20), []);
    assert.equal(model.snapshot().flaps, full.capacity - 1);
  }
});

test('a five-stamp pickup pays its face value exactly once', () => {
  const model = launch(1);
  model.extendField(15000);
  const stamp = model.stamps.find(pickup => pickup.value === 5);
  assert.ok(stamp);
  model.x = stamp.x - 5;
  model.y = stamp.y;
  model.vy = 0;
  assert.deepEqual(model.step(20), ['pickup']);
  assert.equal(model.effects.find(effect => effect.kind === 'pickup')?.value, stamp.value);
  assert.equal(model.snapshot().stamps, 5);
  assert.deepEqual(model.step(20), []);
  assert.equal(model.snapshot().stamps, 5);
});

function ringAt(x: number, centerY: number, time: number, phase = 0): FieldRing {
  const ring = { x, y: 0, phase, collected: false };
  ring.y = centerY - ringCenterY(ring, time);
  return ring;
}

function closeTo(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `Expected ${actual} to be close to ${expected}`);
}

test('a moving ring requires crossing its open center, even with maximum magnet reach', () => {
  const model = launch(1, { ...starter, magnet: 3 });
  model.x = 0;
  model.y = 100;
  model.vy = 165;
  const crossing = 0.025;
  const heightAtCrossing = model.y + model.vy * crossing + flightGravity * crossing ** 2 / 2;
  const ring = ringAt(starterSpeed * crossing, heightAtCrossing - RING_OPENING + 1, crossing, Math.PI);
  model.rings = [ring];
  assert.deepEqual(model.step(20), []);
  assert.equal(ring.collected, false);
  assert.deepEqual(model.step(30), ['ring']);
  assert.ok(model.y - ringCenterY(ring, model.t) > RING_OPENING);
  assert.equal(ring.collected, true);
  assert.equal(model.effects[0].kind, 'ring');
  closeTo(model.effects[0].time, crossing);
  closeTo(model.effects[0].y, ringCenterY(ring, crossing));

  for (const offset of [RING_OPENING, RING_OPENING + 6]) {
    const miss = launch(1, { ...starter, magnet: 3 });
    miss.x = 0;
    miss.y = 100;
    miss.vy = 165;
    const rim = ringAt(starterSpeed * crossing, heightAtCrossing - offset, crossing, Math.PI);
    miss.rings = [rim];
    assert.deepEqual(miss.step(50), []);
    assert.equal(rim.collected, false);
    assert.equal(miss.snapshot().boostRemaining, 0);
  }
});

test('a ring awards three stamps and one usable flap at full or spent capacity', () => {
  for (const spendFlap of [false, true]) {
    const model = launch(1, { ...starter, wing: 2 });
    model.y = 135;
    if (spendFlap) assert.equal(model.useFlap(), true);
    const before = model.snapshot();
    const ring = ringAt(START_X + 2, 135, 0);
    model.rings = [ring];
    assert.deepEqual(model.step(50), ['ring']);
    assert.equal(model.snapshot().stamps, before.stamps + RING_STAMPS);
    assert.equal(model.snapshot().flaps, before.flaps + 1);
    assert.equal(model.snapshot().flapsUsed, spendFlap ? 1 : 0);
    assert.equal(model.snapshot().capacity, before.capacity);
    for (let i = 0; i < 3; i++) assert.deepEqual(model.step(50), []);
    assert.equal(model.snapshot().stamps, before.stamps + RING_STAMPS);
    for (let i = 0; i <= before.flaps; i++) {
      assert.equal(model.useFlap(), true);
      for (let frame = 0; frame < 3; frame++) model.step(50);
    }
    assert.equal(model.useFlap(), false);
  }
});

test('boost doubles travel for exactly 2.4 seconds before normal speed resumes', () => {
  for (const fps of [20, 60, 120]) {
    const model = launch(1);
    model.y = 180;
    model.vy = -210;
    const crossing = 0.023;
    const expires = crossing + boostSeconds;
    model.rings = [ringAt(START_X + starterSpeed * crossing, model.y, crossing)];

    let ringCount = 0;
    for (let frame = 1; frame <= Math.ceil(expires * fps) + 1; frame++) {
      const previousX = model.x;
      const time = frame / fps;
      const events = model.step(1000 / fps);
      const boostedTime = Math.max(0, Math.min(time - crossing, boostSeconds));
      closeTo(model.t, time);
      closeTo(model.snapshot().flightSeconds, time);
      closeTo(model.x, START_X + starterSpeed * (time - boostedTime) + boostedStarterSpeed * boostedTime);
      closeTo(model.snapshot().boostRemaining, time < crossing ? 0 : Math.max(0, expires - time));

      if (events.includes('ring')) {
        ringCount++;
        const paused = model.snapshot();
        assert.deepEqual(model.step(0), []);
        assert.deepEqual(model.snapshot(), paused);
      }
      if ((frame - 1) / fps >= expires) {
        assert.equal(model.snapshot().boostRemaining, 0);
        closeTo(model.x - previousX, starterSpeed / fps);
      }
    }
    assert.equal(ringCount, 1);
  }
});

test('a second ring refreshes the boost without multiplying its speed again', () => {
  const model = launch(1);
  model.y = 145;
  const firstTime = 0.01;
  const secondTime = 0.03;
  const firstX = START_X + starterSpeed * firstTime;
  const secondX = firstX + boostedStarterSpeed * (secondTime - firstTime);
  model.rings = [ringAt(firstX, model.y, firstTime), ringAt(secondX, model.y, secondTime)];
  assert.deepEqual(model.step(50), ['ring', 'ring']);
  closeTo(model.x, firstX + boostedStarterSpeed * (0.05 - firstTime));
  closeTo(model.boostRemaining, boostSeconds - (0.05 - secondTime));
  assert.equal(model.snapshot().stamps, 2 * RING_STAMPS);
  assert.equal(model.snapshot().flaps, model.capacity + 2);
});

test('boost affects the exact bale contact and clears with a flight reset', () => {
  const model = launch(1);
  const firstBale = model.bales[0];
  const baleEdge = firstBale.x - 38;
  const from = baleEdge - 4.3;
  const crossing = 0.008;
  model.x = from;
  model.y = 219;
  model.vy = 75;
  const ring = ringAt(from + starterSpeed * crossing, model.y, crossing);
  model.rings = [ring];
  assert.deepEqual(model.step(50), ['ring', 'bounce']);
  const contact = (Math.sqrt(75 ** 2 + 2 * flightGravity * 2) - 75) / flightGravity;
  const bounce = model.effects.find(effect => effect.kind === 'bounce');
  assert.ok(bounce);
  closeTo(bounce.time, contact);
  closeTo(bounce.x, ring.x + boostedStarterSpeed * (contact - crossing));
  assert.ok(bounce.x >= baleEdge && from + starterSpeed * contact < baleEdge);
  assert.ok(model.boostRemaining > 0);

  model.reset(starter, 0, 123);
  assert.equal(model.boostRemaining, 0);
  assert.equal(model.snapshot().stamps, 0);
  assert.equal(model.snapshot().flaps, model.capacity);
  assert.ok(model.rings.length > 0 && model.rings.every(ring => !ring.collected));
  assert.deepEqual(model.effects, []);
});

test('touchdown uses boosted travel up to contact and clears the boost', () => {
  const model = launch(1);
  model.y = GROUND - 21;
  model.vy = 90;
  const crossing = 0.008;
  const ring = ringAt(START_X + starterSpeed * crossing, model.y, crossing);
  const pastTouchdown = ringAt(START_X + 6, model.y, 0.04);
  model.rings = [ring, pastTouchdown];
  assert.deepEqual(model.step(50), ['ring', 'land']);
  const contact = (Math.sqrt(90 ** 2 + 2 * flightGravity * 2) - 90) / flightGravity;
  closeTo(model.x, ring.x + boostedStarterSpeed * (contact - crossing));
  closeTo(model.landedAt!, contact);
  closeTo(model.snapshot().flightSeconds, contact);
  assert.equal(model.phase, 'landed');
  assert.equal(model.snapshot().boostRemaining, 0);
  assert.equal(pastTouchdown.collected, false);
  for (let frame = 0; frame < 12; frame++) model.step(50);
  model.step(37);
  assert.equal(model.effects[0]?.kind, 'ring');
  model.step(2);
  assert.deepEqual(model.effects, []);
  closeTo(model.snapshot().flightSeconds, contact);
});

test('rings are seed-stable, sparse and separated from stamps, feathers and the approach', () => {
  const initial = new FlightModel(123);
  const extended = new FlightModel(123);
  extended.extendField(15000);
  assert.deepEqual(initial.rings, extended.rings);
  assert.notDeepEqual(initial.rings, new FlightModel(321).rings);
  for (let seed = 1; seed <= 256; seed++) {
    for (const ranks of [starter, firstTierRig, { spring: 3, wing: 3, bounce: 3, magnet: 3 }]) {
      const model = new FlightModel(seed);
      model.reset(ranks, 0, seed);
      assert.equal(model.rings.length, 3);
      const firstMetres = (model.rings[0].x - START_X) / WORLD_UNITS_PER_METRE;
      assert.ok(firstMetres >= 40 && firstMetres <= 76);
      for (const [i, ring] of model.rings.entries()) {
        const metres = (ring.x - START_X) / WORLD_UNITS_PER_METRE;
        const previous = model.rings[i - 1];
        assert.ok(metres < STAGE_ONE.approachMetres && (!previous || ring.x - previous.x >= 50 * WORLD_UNITS_PER_METRE));
        assert.ok([...model.stamps, ...model.feathers].every(pickup => Math.abs(ring.x - pickup.x) >= 60 - 1e-9));
      }
    }
  }
});

test('normal starter and upgraded routes can use naturally placed rings', () => {
  for (const fps of [20, 60, 120]) {
    const firstRun = launch(0.5, starter, 16);
    const firstEvents = [];
    let expiredInFlight = false;
    while (firstRun.phase === 'flying') {
      firstEvents.push(...firstRun.step(1000 / fps));
      if (firstRun.rings[0].collected && firstRun.boostRemaining === 0 && firstRun.phase === 'flying') {
        expiredInFlight = true;
      }
    }
    assert.equal(firstEvents.filter(event => event === 'ring').length, 1);
    assert.equal(firstRun.rings[0].collected, true);
    assert.equal(expiredInFlight, true);
    assert.equal(firstRun.snapshot().flaps, firstRun.capacity + 1);
    assert.equal(firstRun.metres, 134);

    const upgraded = launch(1, firstTierRig, 1);
    let flapped = false;
    let passes = 0;
    while (upgraded.phase === 'flying') {
      if (passes && !flapped && upgraded.metres >= 92) flapped = upgraded.useFlap();
      passes += upgraded.step(1000 / fps).filter(event => event === 'ring').length;
    }
    assert.equal(passes, 1);
    assert.equal(upgraded.rings[0].collected, true);
    assert.equal(flapped, true);
    assert.ok(upgraded.metres > firstRun.metres + 20);
  }
});
