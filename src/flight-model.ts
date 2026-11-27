import { JOURNEY_CHECKPOINT_METRES, scoreLanding, STAGE_ONE, STAGE_TWO, STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE, type LandingResult, type Stage } from './stage.ts';
import { cityHazardContact } from './city-hazards.ts';
import { gateCrossing, gatesForStage } from './winter-gates.ts';
import { WinterTraffic } from './winter-traffic.ts';
import type { ModuleId } from './equipment.ts';
import type { UpgradeTrack } from './pilot.ts';

export type FlightPhase = 'ready' | 'charging' | 'flying' | 'landed';
export type FlightEvent = 'launch' | 'flap' | StepEvent;
export type FlightThrottle = -1 | 0 | 1;

export interface FlightRanks {
  spring: number;
  wing: number;
  bounce: number;
  magnet: number;
}

export interface FlightSnapshot {
  phase: FlightPhase;
  metres: number;
  flaps: number;
  flapsUsed: number;
  flightSeconds: number;
  capacity: number;
  wingRecovery: number;
  wingReserve: number;
  wingReserveCapacity: number;
  throttle: FlightThrottle;
  bounces: number;
  charge: number;
  stamps: number;
  boostRemaining: number;
  dodgeCooldown: number;
  canLand: boolean;
  aimForBullseye: boolean;
  descending: boolean;
  landing: LandingResult | null;
}

interface FieldPickup {
  x: number;
  y: number;
  collected: boolean;
}

export type FieldFeather = FieldPickup;

export interface FieldStamp extends FieldPickup {
  value: 1 | 3 | 5;
}

export interface FieldRing extends FieldPickup {
  phase: number;
}

export interface FlightEffect {
  value?: FieldStamp['value'];
  x: number;
  y: number;
  time: number;
  kind: 'bounce' | 'pickup' | 'feather' | 'ring' | 'snowball' | 'poop' | 'gate' | 'balloon' | 'steam';
}

export interface HayBale {
  x: number;
  stretch: number;
}

export interface FlightPoint {
  x: number;
  y: number;
}

interface LandingGlide {
  startTime: number;
  endTime: number;
  start: FlightPoint;
  turn: FlightPoint;
  flare: FlightPoint;
  touchdown: FlightPoint;
}

export const START_X = STAGE_X_ORIGIN;
export const GROUND = 270;
export const CHARGE_MS = 1300;
export const FLIGHT_PACE = 1.5;
export const RING_OPENING = 24;
export const RING_STAMPS = 3;
export const RING_BOOST_SECONDS = 2.4;
export const AFTERBURNER_SECONDS = 0.9;
export const RING_SPEED_MULTIPLIER = 2;

const CEILING = 35;
const FOOT = 19;
// Scaling velocity linearly and acceleration quadratically keeps the launch and bounce arcs on the hay route.
const GRAVITY = 70 * FLIGHT_PACE ** 2;
const BALE_REACH = 38;
const BALE_TOP = GROUND - 30;
// The wider gap after the third bale gives pilots a reason to use their wings.
const FIRST_BALES = [349, 576, 863, 1126, 1305];
const BALE_GAPS = [242, 308, 196, 268, 330];
const FIRST_BALE = FIRST_BALES[0];
const FLAP_LIFT = 108;
const STARTING_WING_REFILL_SECONDS = 1.45;
const WING_RANK_REFILL_REDUCTION = 0.1;
const WINGBEAT_COOLDOWN = 0.12;
const BASE_WING_RESERVE = 9;
const GATE_RESERVE_REFILL = 4;
const GATE_KNOCKDOWN = 58;
const GATE_FALL_SPEED = 118;
const GATE_SLOW_SECONDS = 0.42;
const THROTTLE_ADJUSTMENT = 0.22;
const IMPACT_SPEED_MULTIPLIER = 0.76;
const SNOWBALL_SECONDS = 0.78;
const BALLOON_SLOW_SECONDS = 0.62;
const STEAM_LIFT = 128;
const HIT_GRACE_SECONDS = 1.1;
const DODGE_SECONDS = 0.38;
const DODGE_RECOVERY_SECONDS = 1.8;
const BASE_FLAPS = 4;
const BASE_PICKUP_REACH = 22;
const LONG_ROUTE_OPENING_METRES = 90;
const LONG_ROUTE_EXTRA_STAMP_SPACING = 26;
const EFFECT_LIFETIME = 0.5;
const RING_EFFECT_LIFETIME = 0.68;
const RING_PICKUP_CLEARANCE = 60;
const RING_SLOTS = [
  { start: 40, end: 76, height: 104 },
  { start: 132, end: 168, height: 73 },
  { start: 234, end: 275, height: 73 },
] as const;
interface ObstacleCourse {
  bounceWidth: number;
  bounceMetres: readonly number[];
  feathers: readonly { metres: number; y: number }[];
  ringSlots: readonly { start: number; end: number; height: number }[];
}

const OBSTACLE_COURSES: Record<'stage-two' | 'stage-three', ObstacleCourse> = {
  'stage-two': {
    bounceWidth: 0.62,
    bounceMetres: [38, 294, 521, 802, 1094],
    feathers: [
      { metres: 158, y: 106 }, { metres: 437, y: 184 },
      { metres: 713, y: 108 }, { metres: 995, y: 157 },
    ],
    ringSlots: [
      { start: 113, end: 140, height: 89 },
      { start: 248, end: 273, height: 124 },
      { start: 364, end: 389, height: 108 },
      { start: 573, end: 601, height: 87 },
      { start: 776, end: 798, height: 132 },
      { start: 950, end: 977, height: 97 },
      { start: 1124, end: 1149, height: 115 },
    ],
  },
  'stage-three': {
    bounceWidth: 0.78,
    bounceMetres: [42, 355, 660, 912, 1218, 1480, 1644],
    feathers: [
      { metres: 133, y: 150 }, { metres: 448, y: 173 }, { metres: 748, y: 92 },
      { metres: 1056, y: 170 }, { metres: 1350, y: 115 }, { metres: 1625, y: 97 },
    ],
    ringSlots: [
      { start: 222, end: 249, height: 127 },
      { start: 525, end: 551, height: 112 },
      { start: 625, end: 647, height: 93 },
      { start: 830, end: 853, height: 144 },
      { start: 1137, end: 1157, height: 137 },
      { start: 1243, end: 1267, height: 123 },
      { start: 1434, end: 1459, height: 114 },
      { start: 1526, end: 1549, height: 104 },
    ],
  },
};
const winterLeg = { course: OBSTACLE_COURSES['stage-two'], offsetMetres: 0 };
const cityLeg = { course: OBSTACLE_COURSES['stage-three'], offsetMetres: 0 };
const COURSE_LEGS: Record<Stage['id'], readonly { course: ObstacleCourse; offsetMetres: number }[]> = {
  'stage-one': [],
  'stage-two': [winterLeg],
  'stage-three': [cityLeg],
  'full-journey': [winterLeg, { ...cityLeg, offsetMetres: JOURNEY_CHECKPOINT_METRES }],
};
const JOURNEY_CITY_OFFSET = JOURNEY_CHECKPOINT_METRES * WORLD_UNITS_PER_METRE;
const BALE_APPROACH_CLEARANCE = 16;
const TOUCHDOWN_Y = GROUND - FOOT;

type StepEvent = FlightEffect['kind'] | 'land' | 'double-feather' | 'bounce-flap' | 'stamp-bonus' | 'ring-receipt' | 'gate-clear';

function worldX(metres: number) {
  return START_X + metres * WORLD_UNITS_PER_METRE;
}

export function ringCenterY(ring: FieldRing, t: number) {
  return ring.y + 20 * Math.sin(t * FLIGHT_PACE * 2.4 + ring.phase);
}

export function wingRefillSeconds(wingRank: number) {
  return STARTING_WING_REFILL_SECONDS - WING_RANK_REFILL_REDUCTION * wingRank;
}

function fieldRandom(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let bits = Math.imul(seed ^ (seed >>> 15), seed | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

export class FlightModel {
  phase: FlightPhase = 'ready';
  x = START_X;
  y = GROUND - 48;
  vy = 0;
  t = 0;
  flap = 0;
  charge = 0;
  bales: HayBale[] = [];
  stamps: FieldStamp[] = [];
  feathers: FieldFeather[] = [];
  rings: FieldRing[] = [];
  effects: FlightEffect[] = [];
  stage: Stage = STAGE_ONE;
  private ranks: FlightRanks = { spring: 0, wing: 0, bounce: 0, magnet: 0 };
  private landing: LandingResult | null = null;
  private glide: LandingGlide | null = null;
  private touchdownTime: number | null = null;
  private vx = 0;
  private throttle: FlightThrottle = 0;
  private flaps = BASE_FLAPS;
  private flapsUsed = 0;
  private wingReserve = 0;
  private wingRecoverySeconds = 0;
  private wingRecoveryAllowedAt = 0;
  private nextWingbeatAt = 0;
  private best = 0;
  private bounces = 0;
  private stampCount = 0;
  private drumsticksCollected = 0;
  private bonuses: Partial<Record<UpgradeTrack, boolean>> = {};
  private modules: Set<ModuleId>;
  private boostUntil = 0;
  private slowUntil = 0;
  private hitGraceUntil = 0;
  private dodgeUntil = 0;
  private dodgeRecoveryUntil = 0;
  private winterTraffic = new WinterTraffic(GROUND);
  private nextBale = 0;
  private lastBaleX = 0;
  private baleGap = 0;
  private pickups: (FieldStamp | FieldFeather)[] = [];
  private lastPickupX = 0;
  private nextPickup = 0;
  private random = fieldRandom(0);

  constructor(seed?: number, modules: readonly ModuleId[] = []) {
    this.modules = new Set(modules);
    this.prepareRun(seed);
  }

  get metres() {
    return Math.round((this.x - START_X) / WORLD_UNITS_PER_METRE);
  }

  get bestX() {
    return this.best ? worldX(this.best) : 0;
  }

  get capacity() {
    return BASE_FLAPS + this.ranks.wing;
  }

  get pickupReach() {
    return BASE_PICKUP_REACH + 16 * this.ranks.magnet;
  }

  private get rareStampReach() {
    return this.pickupReach + (this.modules.has('parcel-hook') ? 14 : 0);
  }

  private get featherReach() {
    return BASE_PICKUP_REACH + (this.modules.has('feather-comb') ? 12 : 0);
  }

  private get maxPickupReach() {
    return Math.max(this.rareStampReach, this.featherReach);
  }

  get boostRemaining() {
    return Math.max(0, this.boostUntil - this.t);
  }

  get dodgeRemaining() { return Math.max(0, this.dodgeUntil - this.t); }

  get dodgeCooldown() { return Math.max(0, this.dodgeRecoveryUntil - this.t); }

  get reindeer() { return this.winterTraffic.reindeer; }

  get drops() { return this.winterTraffic.drops; }

  get descending() {
    return this.glide !== null;
  }

  get landedAt() {
    return this.touchdownTime;
  }

  get canLand() {
    return this.phase === 'flying' && !this.descending &&
      this.x >= this.approachX && this.x <= worldX(this.stage.approachEndMetres);
  }

  get aimForBullseye() {
    return this.canLand && scoreLanding((this.guidedTouchdownX - START_X) / WORLD_UNITS_PER_METRE, this.stage).bullseye;
  }

  private get guidedTouchdownX() {
    const metres = (this.x - START_X) / WORLD_UNITS_PER_METRE;
    const aimError = metres - this.stage.approachAimMetres;
    const guidance = 1 - (this.modules.has('flare-tabs') ? 0.15 : 0) - (this.modules.has('landing-silk') ? 0.15 : 0);
    const target = worldX(this.stage.destinationMetres + aimError * 0.8 * guidance);
    return Math.max(this.x, target);
  }

  private get obstacleLegs() { return COURSE_LEGS[this.stage.id]; }

  private get throttleSpeed() {
    const gearBonus = this.throttle === 1 && this.modules.has('surge-gear') ? 0.10 : 0;
    return this.vx * (1 + THROTTLE_ADJUSTMENT * this.throttle + gearBonus);
  }

  private get ringSpeedMultiplier() {
    return RING_SPEED_MULTIPLIER + (this.modules.has('express-gear') ? 0.2 : 0);
  }

  private get baleWidthMultiplier() { return this.modules.has('wide-treads') ? 1.15 : 1; }

  private get approachX() { return worldX(this.stage.approachMetres); }

  private get routeEndX() { return worldX(this.stage.destinationMetres + this.stage.zoneRadius); }

  private get wingReserveCapacity() { return BASE_WING_RESERVE + this.ranks.wing; }

  private get springMultiplier() {
    return 1 + 0.12 * this.ranks.spring;
  }

  private get bounceMultiplier() {
    return (1 + 0.12 * this.ranks.bounce) * (this.modules.has('bellows-heels') ? 1.08 : 1);
  }

  private get reboundSpacing() {
    const hotSpacing = this.modules.has('hot-release') ? 1.06 : 1;
    return this.springMultiplier * this.bounceMultiplier * hotSpacing;
  }

  snapshot(): FlightSnapshot {
    const wingReserve = this.x <= this.routeEndX ? this.wingReserve : 0;
    return {
      phase: this.phase,
      metres: this.metres,
      flaps: this.flaps,
      flapsUsed: this.flapsUsed,
      flightSeconds: this.touchdownTime ?? this.t,
      capacity: this.capacity,
      wingRecovery: wingReserve ? this.wingRecoverySeconds / wingRefillSeconds(this.ranks.wing) : 0,
      wingReserve,
      wingReserveCapacity: this.wingReserveCapacity,
      throttle: this.throttle,
      bounces: this.bounces,
      charge: this.charge,
      stamps: this.stampCount,
      boostRemaining: this.boostRemaining,
      dodgeCooldown: this.dodgeCooldown,
      canLand: this.canLand,
      aimForBullseye: this.aimForBullseye,
      descending: this.descending,
      landing: this.landing,
    };
  }

  reset(ranks: FlightRanks, best: number, seed?: number, stage: Stage = STAGE_ONE,
    bonuses: Partial<Record<UpgradeTrack, boolean>> = {}, modules: readonly ModuleId[] = []) {
    this.ranks = { ...ranks };
    this.best = best;
    this.stage = stage;
    this.bonuses = { ...bonuses };
    this.modules = new Set(modules);
    this.prepareRun(seed);
  }

  beginCharge() {
    if (this.phase !== 'ready') return false;
    this.phase = 'charging';
    return true;
  }

  updateCharge(heldMs: number) {
    if (this.phase !== 'charging') return false;
    const rate = this.modules.has('quick-wind') ? 1.25 : 1;
    const next = Math.min(1, Math.max(0, heldMs * rate / CHARGE_MS));
    if (next === this.charge) return false;
    this.charge = next;
    return true;
  }

  cancelCharge() {
    if (this.phase !== 'charging') return false;
    this.phase = 'ready';
    this.charge = 0;
    return true;
  }

  releaseCharge() {
    if (this.phase !== 'charging') return false;

    const velocity = this.launchVelocity();
    this.vx = velocity.x;
    this.vy = velocity.y;
    this.phase = 'flying';
    return true;
  }

  launchPreview(): FlightPoint[] {
    if (this.phase !== 'charging') return [];
    const velocity = this.launchVelocity();
    return [0.18, 0.34, 0.50, 0.66, 0.82].map(seconds => ({
      x: this.x + velocity.x * seconds,
      y: this.y + velocity.y * seconds + GRAVITY * seconds * seconds / 2,
    }));
  }

  private launchVelocity(): FlightPoint {
    // Keep the original trajectory at 65%. Above that point the board puts
    // proportionally more energy into forward speed to stay on the bale route.
    const power = this.charge - 0.65;
    const horizontal = 82 + power * (power < 0 ? 25 : 20);
    const lift = 108 + power * (power < 0 ? 46 : 10);
    const hotRelease = this.charge >= 0.9 && this.modules.has('hot-release') ? 1.08 : 1;
    return {
      x: horizontal * FLIGHT_PACE * this.springMultiplier * hotRelease,
      y: -lift * FLIGHT_PACE,
    };
  }

  useFlap() {
    if (this.phase !== 'flying' || this.descending) return false;
    // Repeated input interrupts the coast even when all flight charges are spent.
    this.wingRecoverySeconds = 0;
    if (!this.flaps || this.t < this.nextWingbeatAt) return false;
    this.nextWingbeatAt = this.t + WINGBEAT_COOLDOWN;
    this.flaps--;
    this.flapsUsed++;
    this.vy = -FLAP_LIFT;
    this.flap = 1;
    return true;
  }

  setThrottle(direction: FlightThrottle) {
    if (this.phase !== 'flying' || this.descending || this.throttle === direction) return false;
    this.throttle = direction;
    return true;
  }

  dodge() {
    if (this.phase !== 'flying' || this.descending || this.x >= this.approachX || this.dodgeCooldown > 0) return false;
    this.dodgeUntil = this.t + DODGE_SECONDS + (this.modules.has('long-tuck') ? 0.16 : 0);
    this.dodgeRecoveryUntil = this.t + DODGE_RECOVERY_SECONDS - (this.modules.has('quick-tuck') ? 0.45 : 0);
    const diveSpeed = Math.min(148, Math.max(58, (TOUCHDOWN_Y - this.y) * 0.86));
    this.vy = Math.max(diveSpeed, this.vy + 40);
    this.flap = 0;
    return true;
  }

  land() {
    if (!this.canLand) return false;

    const touchdownX = this.guidedTouchdownX;
    const dx = touchdownX - this.x;
    const dy = TOUCHDOWN_Y - this.y;
    const duration = Math.min(1.45, 0.7 + 0.0045 * Math.hypot(dx, dy));
    const speed = this.throttleSpeed * (this.boostRemaining > 0 ? this.ringSpeedMultiplier : 1);

    this.glide = {
      startTime: this.t,
      endTime: this.t + duration,
      start: { x: this.x, y: this.y },
      turn: {
        x: Math.min(touchdownX, this.x + speed * duration / 3),
        y: Math.max(CEILING, Math.min(this.y + dy * 0.5, this.y + this.vy * duration / 3)),
      },
      flare: { x: touchdownX, y: TOUCHDOWN_Y - dy * 0.15 },
      touchdown: { x: touchdownX, y: TOUCHDOWN_Y },
    };
    this.flap = 0;
    this.throttle = 0;
    this.wingRecoverySeconds = 0;
    this.clearHazards();
    return true;
  }

  extendField(throughX: number) {
    const stretch = this.reboundSpacing;
    const baleLimit = Math.min(throughX, this.approachX);
    const longRoute = this.obstacleLegs.length > 0;
    while (!longRoute && this.lastBaleX < baleLimit) {
      this.lastBaleX += BALE_GAPS[this.baleGap] * stretch;
      this.baleGap = (this.baleGap + 1) % BALE_GAPS.length;
      this.addBale(this.lastBaleX, stretch);
    }

    const roll = this.random;
    const openingHigherValueChance = longRoute ? 0.23 : 0.20;
    const pickupLimit = Math.min(throughX, this.routeEndX);
    while (this.lastPickupX < pickupLimit) {
      // Leave the opening pickups within reach while making the longer route less crowded.
      const pastLongRouteOpening = longRoute && this.lastPickupX >= worldX(LONG_ROUTE_OPENING_METRES);
      const gap = 124 + roll() * 74 + (roll() < 0.24 ? 110 : 0);
      const x = this.lastPickupX + gap + (pastLongRouteOpening ? LONG_ROUTE_EXTRA_STAMP_SPACING : 0);
      this.lastPickupX = x;
      if (x > this.routeEndX) break;
      const kind = roll();
      const height = roll();
      const lastFeather = this.feathers[this.feathers.length - 1];
      if (!longRoute && kind < 0.18 && x >= START_X + 230 && (!lastFeather || x - lastFeather.x >= 430)) {
        const feather = { x, y: 136 + height * 82, collected: false };
        this.feathers.push(feather);
        this.pickups.push(feather);
      } else {
        const rarity = roll();
        const fiveStampChance = pastLongRouteOpening ? 0.025 : 0.045;
        const higherValueChance = pastLongRouteOpening ? 0.16 : openingHigherValueChance;
        const value = rarity < fiveStampChance ? 5 : rarity < higherValueChance ? 3 : 1;
        const stamp: FieldStamp = { x, y: 90 + height * 142, value, collected: false };
        this.stamps.push(stamp);
        this.pickups.push(stamp);
      }
    }
  }

  step(elapsedMs: number): StepEvent[] {
    const dt = Math.min(0.05, Math.max(0, elapsedMs / 1000));
    const events: StepEvent[] = [];
    if (!dt || (this.phase !== 'flying' && this.phase !== 'landed')) return events;

    const end = this.t + dt;
    if (this.effects.length) {
      this.effects = this.effects.filter(effect => end - effect.time <
        (effect.kind === 'ring' ? RING_EFFECT_LIFETIME : EFFECT_LIFETIME));
    }

    if (this.phase === 'flying') {
      this.flap = Math.max(0, this.flap - dt * 2.8);
      const collisionReach = Math.max(BALE_REACH * this.reboundSpacing * this.baleWidthMultiplier, this.maxPickupReach);
      this.extendField(this.x + this.throttleSpeed * this.ringSpeedMultiplier * dt + collisionReach);
    }

    if (this.glide) this.advanceGlide(this.glide, end, events);

    while (this.phase === 'flying' && this.t < end) {
      const boosted = this.boostRemaining > 0;
      const slowed = this.slowUntil > this.t;
      const speed = this.throttleSpeed * (boosted ? this.ringSpeedMultiplier : 1) * (slowed ? IMPACT_SPEED_MULTIPLIER : 1);
      const segmentEnd = Math.min(end, boosted ? this.boostUntil : end, slowed ? this.slowUntil : end);
      const available = segmentEnd - this.t;
      const touchdown = this.impactTime(TOUCHDOWN_Y);
      const flightTime = Math.min(available, touchdown);
      const ring = this.crossedRing(flightTime, speed);
      const travel = ring?.time ?? flightTime;

      const baleHeight = BALE_TOP - FOOT;
      const contact = this.y <= baleHeight ? this.impactTime(baleHeight) : Infinity;
      if (contact <= travel && this.baleAt(this.x + speed * contact)) {
        this.advance(contact, speed, events);
        this.y = baleHeight;
        this.vy = -91 * FLIGHT_PACE * this.bounceMultiplier;
        this.nextBale++;
        this.bounces++;
        this.effects.push({ x: this.x, y: BALE_TOP, kind: 'bounce', time: this.t });
        events.push('bounce');
        if (this.bonuses.bounce && this.bounces % 3 === 0 && this.flaps < this.capacity) {
          this.restoreFlap();
          events.push('bounce-flap');
        }
        continue;
      }

      this.advance(travel, speed, events);
      if (travel === available) this.t = segmentEnd;
      if (ring) {
        this.x = ring.pickup.x;
        this.collectRing(ring.pickup, events);
      } else if (touchdown <= available) {
        this.touchDown(events);
      }
    }

    this.t = end;
    return events;
  }

  private advanceGlide(glide: LandingGlide, end: number, events: StepEvent[]) {
    const { startTime, endTime, start, turn, flare, touchdown } = glide;
    const previousX = this.x;
    const previousY = this.y;
    const arrived = end >= endTime;
    const duration = endTime - startTime;
    const progress = arrived ? 1 : (end - startTime) / duration;
    const remaining = 1 - progress;
    const startWeight = remaining ** 3;
    const turnWeight = 3 * remaining ** 2 * progress;
    const flareWeight = 3 * remaining * progress ** 2;
    const touchdownWeight = progress ** 3;

    this.x = start.x + turnWeight * (turn.x - start.x) + flareWeight * (flare.x - start.x)
      + touchdownWeight * (touchdown.x - start.x);
    this.y = startWeight * start.y + turnWeight * turn.y + flareWeight * flare.y + touchdownWeight * touchdown.y;
    this.vy = 3 * (
      remaining ** 2 * (turn.y - start.y) +
      2 * remaining * progress * (flare.y - turn.y) +
      progress ** 2 * (touchdown.y - flare.y)
    ) / duration;
    this.t = Math.min(end, endTime);
    this.collectPickups(previousX, previousY, events);
    if (arrived) this.touchDown(events);
  }

  private touchDown(events: StepEvent[]) {
    this.y = TOUCHDOWN_Y;
    this.vy = 0;
    this.phase = 'landed';
    this.glide = null;
    this.boostUntil = 0;
    this.throttle = 0;
    this.wingRecoverySeconds = 0;
    this.touchdownTime = this.t;
    this.clearHazards();
    this.landing = scoreLanding((this.x - START_X) / WORLD_UNITS_PER_METRE, this.stage);
    this.best = Math.max(this.best, this.metres);
    events.push('land');
  }

  private crossedRing(dt: number, speed: number) {
    const endX = this.x + speed * dt;
    for (const pickup of this.rings) {
      if (pickup.x > endX) break;
      if (pickup.collected || pickup.x <= this.x) continue;
      const time = Math.min(dt, (pickup.x - this.x) / speed);
      const y = Math.max(CEILING, this.y + this.vy * time + GRAVITY * time * time / 2);
      if (Math.abs(y - ringCenterY(pickup, this.t + time)) < RING_OPENING) return { pickup, time };
    }
  }

  private collectRing(pickup: FieldRing, events: StepEvent[]) {
    const receipt = this.modules.has('ring-receipt') && !this.rings.some(ring => ring.collected);
    pickup.collected = true;
    this.stampCount += RING_STAMPS + (receipt ? 2 : 0);
    this.flaps++;
    if (this.flaps >= this.capacity) this.wingRecoverySeconds = 0;
    this.boostUntil = this.t + RING_BOOST_SECONDS + (this.bonuses.spring ? AFTERBURNER_SECONDS : 0);
    this.effects.push({ x: pickup.x, y: ringCenterY(pickup, this.t), kind: 'ring', time: this.t });
    events.push('ring');
    if (receipt) events.push('ring-receipt');
  }

  private impactTime(height: number) {
    return (Math.sqrt(this.vy ** 2 + 2 * GRAVITY * (height - this.y)) - this.vy) / GRAVITY;
  }

  private baleAt(x: number) {
    let bale = this.bales[this.nextBale];
    while (bale && bale.x + BALE_REACH * bale.stretch < x) {
      bale = this.bales[++this.nextBale];
    }
    return bale && bale.x - BALE_REACH * bale.stretch <= x;
  }

  private advance(dt: number, speed: number, events: StepEvent[]) {
    if (dt <= 0) return;
    const previousX = this.x;
    const previousY = this.y;

    this.x += speed * dt;

    this.y += this.vy * dt + GRAVITY * dt * dt / 2;
    this.vy += GRAVITY * dt;
    if (this.y < CEILING) {
      this.y = CEILING;
      this.vy = Math.max(0, this.vy);
    }
    this.t += dt;
    if (this.x <= this.routeEndX && this.wingReserve > 0 &&
      this.flaps < this.capacity && this.t > this.wingRecoveryAllowedAt) {
      const refillSeconds = wingRefillSeconds(this.ranks.wing);
      this.wingRecoverySeconds += Math.min(dt, this.t - this.wingRecoveryAllowedAt);
      if (this.wingRecoverySeconds >= refillSeconds) {
        this.wingReserve--;
        this.wingRecoverySeconds = this.wingReserve ? this.wingRecoverySeconds - refillSeconds : 0;
        this.restoreFlap();
      }
    }
    this.collectPickups(previousX, previousY, events);
    const { id } = this.stage;
    if (id === 'stage-one') return;
    if (this.x < this.approachX) {
      const gate = gateCrossing(previousX, previousY, this.x, this.y, gatesForStage(this.stage));
      if (gate?.hit) {
        this.vy = Math.max(this.vy + GATE_KNOCKDOWN, GATE_FALL_SPEED);
        this.flaps = Math.max(0, this.flaps - 1);
        this.wingRecoverySeconds = 0;
        this.wingRecoveryAllowedAt = this.t + GATE_SLOW_SECONDS;
        this.slowUntil = Math.max(this.slowUntil, this.t + GATE_SLOW_SECONDS);
        this.effects.push({ x: gate.x, y: gate.y, kind: 'gate', time: this.t });
        events.push('gate');
      } else if (gate && (this.wingReserve < this.wingReserveCapacity || this.flaps < this.capacity)) {
        this.restoreFlap();
        this.wingReserve = Math.min(this.wingReserveCapacity, this.wingReserve + GATE_RESERVE_REFILL);
        events.push('gate-clear');
      }
      if (id !== 'stage-three' && this.x < worldX(STAGE_TWO.approachMetres)) {
        this.advanceWinterTraffic(dt, previousX, previousY, speed, events);
        return;
      }
      if (this.reindeer.length || this.drops.length) this.winterTraffic.clear();
      const cityOffset = id === 'full-journey' ? JOURNEY_CITY_OFFSET : 0;
      if (id === 'stage-three' || (id === 'full-journey' && this.x >= START_X + cityOffset)) {
        this.advanceCityHazards(previousX, previousY, this.t - dt, cityOffset, events);
      }
    } else if (this.reindeer.length || this.drops.length || this.slowUntil || this.dodgeRecoveryUntil) {
      this.clearHazards();
    }
  }

  private advanceWinterTraffic(dt: number, previousX: number, previousY: number, speed: number, events: StepEvent[]) {
    const protectedFlight = this.dodgeRemaining > 0 || this.t < this.hitGraceUntil;
    const allowNewPass = this.x < worldX(STAGE_TWO.approachMetres) - 470;
    const kind = this.winterTraffic.advance(this.t, dt, previousX, previousY, this.x, this.y, speed, protectedFlight, allowNewPass);
    if (!kind) return;

    this.hitGraceUntil = this.t + HIT_GRACE_SECONDS;
    if (kind === 'snowball') this.slowUntil = this.t + SNOWBALL_SECONDS;
    else this.flaps = Math.max(0, this.flaps - 1);
    this.effects.push({ x: this.x, y: this.y, kind, time: this.t });
    events.push(kind);
  }

  private advanceCityHazards(previousX: number, previousY: number, previousTime: number, offset: number, events: StepEvent[]) {
    if (previousTime < this.hitGraceUntil) return;
    const kind = cityHazardContact(previousX - offset, previousY, this.x - offset, this.y, previousTime, this.t);
    if (!kind || (kind === 'balloon' && this.dodgeRemaining > 0)) return;

    if (kind === 'balloon') {
      this.flaps = Math.max(0, this.flaps - 1);
      this.wingReserve = Math.max(0, this.wingReserve - 1);
      this.wingRecoverySeconds = 0;
      this.slowUntil = Math.max(this.slowUntil, this.t + BALLOON_SLOW_SECONDS);
    } else {
      this.vy = Math.min(this.vy, -STEAM_LIFT);
    }
    this.hitGraceUntil = this.t + HIT_GRACE_SECONDS;
    this.effects.push({ x: this.x, y: this.y, kind, time: this.t });
    events.push(kind);
  }

  private clearHazards() {
    this.winterTraffic.clear();
    this.slowUntil = 0;
    this.dodgeUntil = 0;
    this.dodgeRecoveryUntil = 0;
  }

  private collectPickups(previousX: number, previousY: number, events: StepEvent[]) {
    const stampReach = this.pickupReach;
    const rareReach = this.rareStampReach;
    const featherReach = this.featherReach;
    const reach = this.maxPickupReach;
    while (this.nextPickup < this.pickups.length && this.pickups[this.nextPickup].x < previousX - reach) {
      this.nextPickup++;
    }
    const dx = this.x - previousX;
    const dy = this.y - previousY;
    const segmentLengthSquared = dx * dx + dy * dy;

    for (let i = this.nextPickup; i < this.pickups.length; i++) {
      const pickup = this.pickups[i];
      if (pickup.x > this.x + reach) break;
      if (pickup.collected) continue;
      const isStamp = 'value' in pickup;
      if (!isStamp && (this.descending || this.flaps >= this.capacity)) continue;

      const along = Math.max(0, Math.min(1, ((pickup.x - previousX) * dx + (pickup.y - previousY) * dy) / segmentLengthSquared));
      const distance = Math.hypot(previousX + along * dx - pickup.x, previousY + along * dy - pickup.y);
      const pickupReach = isStamp ? (pickup.value > 1 ? rareReach : stampReach) : featherReach;
      if (distance > pickupReach) continue;

      pickup.collected = true;
      const kind = isStamp ? 'pickup' : 'feather';
      this.effects.push({ x: pickup.x, y: pickup.y, kind, time: this.t, value: isStamp ? pickup.value : undefined });
      if (isStamp) {
        const silverBonus = pickup.value === 3 && this.modules.has('silver-assay') ? 1 : 0;
        const goldBonus = pickup.value === 5 && this.modules.has('gold-foil') ? 2 : 0;
        this.stampCount += pickup.value + silverBonus + goldBonus;
        this.drumsticksCollected++;
        events.push('pickup');
        if (this.bonuses.magnet && this.drumsticksCollected % 5 === 0) {
          this.stampCount += 3;
          events.push('stamp-bonus');
        }
      } else {
        this.restoreFlap();
        if (this.modules.has('lift-stitch')) this.vy -= 28;
        if (this.bonuses.wing && this.flaps < this.capacity) {
          this.restoreFlap();
          events.push('double-feather');
        } else events.push('feather');
      }
    }
  }

  private restoreFlap() {
    if (this.flaps < this.capacity) this.flaps++;
    if (this.flaps >= this.capacity) this.wingRecoverySeconds = 0;
  }

  private rigX(x: number) {
    // Post-bounce travel scales with both forward speed and rebound airtime.
    // Split the first bale's shift so it catches both regular and hot launches.
    const firstBaleShift = x >= FIRST_BALE && this.modules.has('hot-release') ? 1.035 : 1;
    return START_X + (Math.min(x, FIRST_BALE) - START_X) * this.springMultiplier * firstBaleShift
      + Math.max(0, x - FIRST_BALE) * this.reboundSpacing;
  }

  private addBale(x: number, stretch: number) {
    if (x >= this.approachX) return;
    stretch *= this.baleWidthMultiplier;
    const halfWidth = BALE_REACH * stretch;
    // Keep the final approach bounce available without leaving hay in the glide's path.
    x = Math.min(x, this.approachX - halfWidth - BALE_APPROACH_CLEARANCE);
    this.bales.push({ x, stretch });
  }

  private placeRings(seed: number) {
    const roll = fieldRandom(seed ^ 0x72494E47);
    const slots = this.obstacleLegs.length ? this.obstacleLegs.flatMap(({ course, offsetMetres }) => (
      course.ringSlots.map(({ start, end, height }) => ({ start: start + offsetMetres, end: end + offsetMetres, height }))
    )) : RING_SLOTS;
    const lastSlot = slots[slots.length - 1];
    this.extendField(worldX(lastSlot.end) + RING_PICKUP_CLEARANCE);
    this.rings = [];

    for (const { start, end, height } of slots) {
      const minX = START_X + start * WORLD_UNITS_PER_METRE;
      const maxX = START_X + end * WORLD_UNITS_PER_METRE;
      const target = minX + (maxX - minX) * (0.25 + 0.5 * roll());
      const y = height + 37 * roll() - 9 * this.ranks.bounce;
      const phase = Math.PI * 2 * roll();
      // Use gaps in the seeded scatter without moving existing pickups.
      let bestX = Infinity;
      for (let i = 1; i < this.pickups.length; i++) {
        const left = Math.max(minX, this.pickups[i - 1].x + RING_PICKUP_CLEARANCE);
        const right = Math.min(maxX, this.pickups[i].x - RING_PICKUP_CLEARANCE);
        if (left > right) continue;
        const candidate = Math.min(right, Math.max(left, target));
        if (Math.abs(candidate - target) < Math.abs(bestX - target)) bestX = candidate;
      }
      if (Number.isFinite(bestX)) this.rings.push({ x: bestX, y, phase, collected: false });
    }
  }

  private prepareRun(seed = Math.floor(Math.random() * 2 ** 32)) {
    this.phase = 'ready';
    this.x = START_X;
    this.y = GROUND - 48;
    this.vx = 0;
    this.throttle = 0;
    this.vy = 0;
    this.t = 0;
    this.flap = 0;
    this.charge = 0;
    this.glide = null;
    this.touchdownTime = null;
    this.landing = null;
    this.bales = [];
    this.baleGap = 0;
    const legs = this.obstacleLegs;
    if (legs.length) {
      for (const { course, offsetMetres } of legs) {
        for (const [index, metres] of course.bounceMetres.entries()) {
          const x = worldX(metres);
          const position = (index ? x : this.rigX(x)) + offsetMetres * WORLD_UNITS_PER_METRE;
          const stretch = (index ? this.reboundSpacing : this.springMultiplier) * course.bounceWidth;
          this.addBale(position, stretch);
        }
      }
    } else {
      for (const [index, x] of FIRST_BALES.entries()) {
        this.lastBaleX = this.rigX(x);
        this.addBale(this.lastBaleX, index === 0 ? this.springMultiplier : this.reboundSpacing);
      }
    }
    this.random = fieldRandom(seed);
    const firstStamp: FieldStamp = {
      x: this.rigX(145 + this.random() * 7),
      y: 168 + this.random() * 10,
      value: 1,
      collected: false,
    };
    this.stamps = [firstStamp];
    this.feathers = [];
    this.pickups = [firstStamp];
    this.lastPickupX = firstStamp.x;
    this.effects.length = 0;
    this.nextBale = 0;
    this.nextPickup = 0;
    this.flaps = this.capacity;
    this.flapsUsed = 0;
    this.wingReserve = this.wingReserveCapacity;
    this.wingRecoverySeconds = 0;
    this.wingRecoveryAllowedAt = 0;
    this.nextWingbeatAt = 0;
    this.bounces = 0;
    this.stampCount = 0;
    this.drumsticksCollected = 0;
    this.boostUntil = 0;
    this.winterTraffic.reset();
    this.slowUntil = 0;
    this.hitGraceUntil = 0;
    this.dodgeUntil = 0;
    this.dodgeRecoveryUntil = 0;
    if (legs.length) {
      this.extendField(worldX(this.stage.approachMetres));
      this.feathers = legs.flatMap(({ course, offsetMetres }) => (
        course.feathers.map(({ metres, y }) => ({ x: worldX(metres + offsetMetres), y, collected: false }))
      ));
      this.stamps = this.stamps.filter(stamp => this.feathers.every(feather => Math.abs(stamp.x - feather.x) >= RING_PICKUP_CLEARANCE));
      this.pickups = [...this.stamps, ...this.feathers].sort((a, b) => a.x - b.x);
    }
    this.placeRings(seed);
  }
}
