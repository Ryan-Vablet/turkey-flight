import assert from 'node:assert/strict';
import test from 'node:test';
import { CITY_HAZARDS, cityBalloonPosition, cityHazardContact, citySteamLobes, citySteamState } from '../src/city-hazards.ts';
import { STAGE_THREE, STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE } from '../src/stage.ts';
import { gatesForStage } from '../src/winter-gates.ts';

test('the city obstacles leave open distance around signal gates and the runway', () => {
  const gates = gatesForStage(STAGE_THREE);
  const routeStart = STAGE_X_ORIGIN + 100 * WORLD_UNITS_PER_METRE;
  const routeEnd = STAGE_X_ORIGIN + (STAGE_THREE.destinationMetres - 100) * WORLD_UNITS_PER_METRE;
  for (const { x } of CITY_HAZARDS) {
    assert.ok(x - 63 > routeStart && x + 63 < routeEnd);
    assert.ok(gates.every(gate => Math.abs(gate.x - x) > 120));
  }
});

test('the balloon envelope moves with its tether and catches fast crossings', () => {
  for (const balloon of CITY_HAZARDS.filter(hazard => hazard.kind === 'balloon')) {
    const t = 1 + balloon.phase;
    const { x, y } = cityBalloonPosition(balloon, t);
    const next = cityBalloonPosition(balloon, t + 1);
    assert.notEqual(x, next.x);
    assert.notEqual(y, next.y);
    assert.equal(cityHazardContact(x - 110, y, x + 110, y, t - 0.025, t + 0.025), 'balloon');
    const high = y - balloon.radius - 8;
    const low = y + balloon.radius + 8;
    assert.equal(cityHazardContact(x - 110, high, x + 110, high, t - 0.025, t + 0.025), null);
    assert.equal(cityHazardContact(x - 110, low, x + 110, low, t - 0.025, t + 0.025), null);
    // The space between the star's lower two points remains open.
    const notch = y + balloon.radius * 0.75;
    assert.equal(cityHazardContact(x, notch, x, notch, t, t), null);
  }
});

test('steam contact matches the painted hot lobes and the pressure gauge phase', () => {
  for (const vent of CITY_HAZARDS.filter(hazard => hazard.kind === 'steam')) {
    const at = (phase: number) => 8 + phase - vent.phase;
    const [center] = citySteamLobes(vent);
    const check = (y: number, start: number, end: number) => cityHazardContact(
      vent.x - 100, y, vent.x + 100, y, at(start), at(end),
    );
    assert.equal(citySteamState(vent, at(1)).mode, 'quiet');
    assert.equal(check(center.y, 1, 1.05), null);
    const warning = citySteamState(vent, at(2.8));
    assert.equal(warning.mode, 'warning');
    assert.ok(warning.progress > 0.8 && warning.progress < 1);
    assert.equal(check(center.y, 2.8, 2.9), null);
    assert.equal(citySteamState(vent, at(3.4)).mode, 'live');
    for (const lobe of citySteamLobes(vent)) {
      assert.equal(check(lobe.y, 3.4, 3.45), 'steam');
    }
    assert.equal(check(vent.outletY - vent.height - 1, 3.4, 3.45), null);
    assert.equal(citySteamState(vent, at(4.1)).mode, 'quiet');
    assert.equal(check(center.y, 4.1, 4.15), null);
  }
});

test('a swept steam crossing only hits the part of the path after release', () => {
  const vent = CITY_HAZARDS.find(hazard => hazard.kind === 'steam')!;
  const x = vent.x;
  const [center] = citySteamLobes(vent);
  const start = 10.9 - vent.phase;
  const end = 11 - vent.phase;
  assert.equal(citySteamState(vent, start).mode, 'warning');
  assert.equal(citySteamState(vent, end).mode, 'live');
  assert.equal(cityHazardContact(x - 50, center.y, x + 150, center.y, start, end), null);
  assert.equal(cityHazardContact(x - 150, center.y, x + 50, center.y, start, end), 'steam');
});
