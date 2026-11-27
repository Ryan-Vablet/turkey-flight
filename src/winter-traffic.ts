import { WINTER_GATES } from './winter-gates.ts';

type DropKind = 'snowball' | 'poop';

export interface Reindeer {
  x: number;
  y: number;
  direction: -1 | 1;
  rudolph: boolean;
  warning: number;
  phase: number;
  dropKind: DropKind;
}

export interface WinterDrop {
  x: number;
  y: number;
  kind: DropKind;
  rotation: number;
}

interface Pass extends Reindeer {
  startAt: number;
  startX: number;
  releaseAt: number;
  altitude: number;
  speed: number;
}

interface FallingDrop extends WinterDrop {
  vx: number;
  vy: number;
}

const WARNING_SECONDS = 0.84;
const DROP_GRAVITY = 224;
const TRAFFIC_RANGE = 760;

export class WinterTraffic {
  private passes: Pass[] = [];
  private falling: FallingDrop[] = [];
  private nextPass = 0.4;
  private wave = 0;
  private readonly ground: number;

  get reindeer(): readonly Reindeer[] { return this.passes; }
  get drops(): readonly WinterDrop[] { return this.falling; }

  constructor(ground: number) {
    this.ground = ground;
  }

  reset() {
    this.clear();
    this.nextPass = 0.4;
    this.wave = 0;
  }

  clear() {
    this.passes = [];
    this.falling = [];
  }

  advance(time: number, dt: number, fromX: number, fromY: number, x: number, y: number,
    speed: number, safe: boolean, allowNewPass: boolean): DropKind | undefined {
    let hit: DropKind | undefined;

    for (const drop of this.falling) {
      const relativeX = drop.x - fromX;
      const relativeY = drop.y - fromY;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt + DROP_GRAVITY * dt * dt / 2;
      drop.vy += DROP_GRAVITY * dt;
      drop.rotation += drop.vx * dt / 12;

      const dx = drop.x - x - relativeX;
      const dy = drop.y - y - relativeY;
      const length = dx * dx + dy * dy;
      const closest = length ? Math.min(1, Math.max(0, -(relativeX * dx + relativeY * dy) / length)) : 0;
      const reach = drop.kind === 'snowball' ? 22 : 19;
      if (!safe && !hit && Math.hypot(relativeX + closest * dx, relativeY + closest * dy) < reach) {
        hit = drop.kind;
        drop.y = this.ground;
      }
    }

    this.falling = this.falling.filter(drop => drop.y < this.ground && Math.abs(drop.x - x) < TRAFFIC_RANGE);
    this.passes = this.passes.filter(deer => deer.releaseAt >= time - 2.3 && Math.abs(deer.x - x) < TRAFFIC_RANGE);
    if (allowNewPass && time >= this.nextPass) this.spawn(this.nextPass, x - speed * (time - this.nextPass), speed);

    for (const deer of this.passes) {
      deer.x = deer.startX + deer.speed * (time - deer.startAt);
      deer.y = deer.altitude + Math.sin(time * 4 + deer.phase) * 6;
      if (time >= deer.releaseAt && time - dt < deer.releaseAt) {
        deer.warning = 0;
        const fallingFor = time - deer.releaseAt;
        const vx = deer.direction * 47;
        const launchVY = deer.dropKind === 'snowball' ? 168 : 119;
        const releaseY = deer.altitude + Math.sin(deer.releaseAt * 4 + deer.phase) * 6 + 16;
        this.falling.push({
          x: deer.x + (vx - deer.speed) * fallingFor,
          y: releaseY + launchVY * fallingFor + DROP_GRAVITY * fallingFor ** 2 / 2,
          kind: deer.dropKind,
          rotation: vx * fallingFor / 12,
          vx,
          vy: launchVY + DROP_GRAVITY * fallingFor,
        });
      } else if (time < deer.releaseAt) {
        deer.warning = Math.max(0, 1 - (deer.releaseAt - time) / WARNING_SECONDS);
      }
    }

    return hit;
  }

  private spawn(time: number, x: number, speed: number) {
    const direction = this.wave % 3 === 2 ? 1 : -1;
    const deerSpeed = direction < 0 ? -90 : Math.max(240, speed + 92);
    const dropKind = this.wave % 2 === 0 ? 'snowball' : 'poop';
    const travel = 1.06;
    const fall = dropKind === 'snowball' ? 0.52 : 0.61;
    // Leave the opening readable as the pilot chooses a line through a lantern gate.
    const dropCrossingX = x + speed * (travel + fall);
    if (WINTER_GATES.some(gate => Math.abs(gate.x - dropCrossingX) < 90)) {
      this.nextPass = time + .65;
      return;
    }
    const altitude = 56 + (this.wave % 4) * 5;
    const startX = x + (speed - deerSpeed) * travel + (speed - direction * 47) * fall;
    this.passes.push({
      x: startX,
      y: altitude,
      direction,
      rudolph: this.wave % 5 === 0,
      warning: 0,
      phase: this.wave * 2.4,
      startAt: time,
      startX,
      dropKind,
      releaseAt: time + travel,
      altitude,
      speed: deerSpeed,
    });
    this.nextPass = time + (this.wave === 0 ? 2.25 : 2.9 + (this.wave % 3) * 0.26);
    this.wave++;
  }
}
