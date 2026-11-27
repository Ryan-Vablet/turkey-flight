import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARGE_MS, FlightModel, ringCenterY } from '../src/flight-model.ts';
import { STAGE_ONE, STAGE_TWO, STAGE_THREE, type Stage } from '../src/stage.ts';
import type { UpgradeTrack } from '../src/pilot.ts';

const ranks = { spring: 1, wing: 1, bounce: 1, magnet: 1 };

function start(bonus: UpgradeTrack, stage: Stage = STAGE_ONE) {
  const plane = new FlightModel(2);
  plane.reset(ranks, 0, 2, stage, { [bonus]: true });
  plane.beginCharge();
  plane.updateCharge(CHARGE_MS);
  plane.releaseCharge();
  return plane;
}

test('the afterburner extends the actual ring boost on all routes', () => {
  for (const stage of [STAGE_ONE, STAGE_TWO, STAGE_THREE]) {
    const plane = start('spring', stage);
    const ring = plane.rings[0];
    plane.x = ring.x - 1;
    plane.y = ringCenterY(ring, plane.t);
    plane.vy = 0;
    assert.ok(plane.step(20).includes('ring'));
    assert.ok(plane.boostRemaining > 3.27 && plane.boostRemaining <= 3.3);
    assert.equal(plane.snapshot().flaps, plane.capacity + 1);
  }
});

test('Double Stuffing fills up to two empty slots and preserves the cap', () => {
  for (const spent of [1, 2]) {
    const plane = start('wing');
    plane.extendField(5000);
    const feather = plane.feathers[0];
    for (let i = 0; i < spent; i++) {
      assert.equal(plane.useFlap(), true);
      for (let frame = 0; frame < 3; frame++) plane.step(50);
    }
    plane.x = feather.x - 1;
    plane.y = feather.y;
    plane.vy = 0;
    assert.ok(plane.step(20).includes(spent === 2 ? 'double-feather' : 'feather'));
    assert.equal(plane.snapshot().flaps, plane.capacity);
  }
});

test('Gravy Grips restores one spent flap on the third bounce', () => {
  const plane = start('bounce');
  plane.useFlap();
  for (let i = 0; i < 3; i++) {
    plane.x = plane.bales[i].x - 3;
    plane.y = 220;
    plane.vy = 110;
    const events = plane.step(20);
    assert.ok(events.includes('bounce'));
    assert.equal(events.includes('bounce-flap'), i === 2);
    assert.equal(plane.snapshot().flaps, plane.capacity - (i === 2 ? 0 : 1));
  }
});

test('Postmaster’s Punch counts drumstick pickups once and resets the punch card between flights', () => {
  const plane = start('magnet');
  for (const items of [6, 4]) {
    plane.extendField(5000);
    let faceValue = 0;
    for (const [index, stamp] of plane.stamps.slice(0, items).entries()) {
      plane.x = stamp.x - 1;
      plane.y = stamp.y;
      plane.vy = 0;
      faceValue += stamp.value;
      const events = plane.step(20);
      assert.ok(events.includes('pickup'));
      assert.equal(events.includes('stamp-bonus'), index === 4);
      assert.equal(plane.snapshot().stamps, faceValue + (index >= 4 ? 3 : 0));
      assert.ok(!plane.step(5).includes('pickup'));
    }
    plane.reset(ranks, 0, 2, STAGE_ONE, { magnet: true });
    plane.beginCharge();
    plane.releaseCharge();
  }
});
