import { paintDrumstick, paintFloatingDrumstick } from './drumstick-art';
import {
  RING_OPENING, START_X, ringCenterY, type FieldFeather, type FieldRing, type FieldStamp,
  type FlightEffect, type FlightPhase, type FlightPoint, type HayBale,
} from './flight-model';
import { paintLandingLawn, paintMeadow, paintRouteLandmarks } from './route-art';
import { CELEBRATION_SECONDS } from './celebration';
import { cottageDoorOpen, facingCottage, paintGranny, turkeyDance } from './picnic-art';
import {
  JOURNEY_CHECKPOINT_METRES, STAGE_THREE, WORLD_UNITS_PER_METRE, endsInTimesSquare, type Stage,
} from './stage';
import { type Reindeer, type WinterDrop } from './winter-traffic';
import { paintWinterTraffic } from './reindeer-art';
import { paintLanternGates } from './lantern-art';
import { paintCityHazards } from './city-hazard-art';
import { blendMidnightWorld, paintMidnightWorld, paintRooftopPad, paintSignalGates } from './midnight-art';
import type { ScarfId } from './pilot';
import { canvasPainter, paintTurkey } from './scarf-art';
import {
  paintDecemberLauncher, paintSnowCushion, paintWinterLandscape, paintWinterLandmarks, paintWorkshopWelcome,
  WORKSHOP_DOOR_OFFSET,
} from './winter-art';

interface FarmView {
  stage: Stage;
  scarf?: ScarfId;
  width: number;
  height: number;
  sky: number;
  ground: number;
  cameraX: number;
  x: number;
  y: number;
  vy: number;
  phase: FlightPhase;
  charge: number;
  flap: number;
  t: number;
  bales: readonly HayBale[];
  stamps: readonly FieldStamp[];
  feathers?: readonly FieldFeather[];
  rings: readonly FieldRing[];
  boostRemaining: number;
  effects: readonly FlightEffect[];
  reindeer: readonly Reindeer[];
  drops: readonly WinterDrop[];
  dodgeRemaining: number;
  preview: readonly FlightPoint[];
  bestX: number;
  reducedMotion: boolean;
  descending?: boolean;
  celebrationTime: number | null;
  ambientTime?: number;
}

const paths = new Map<string, Path2D>();
const strawByBale = new Map<number, Path2D[]>();
const ringWidth = 23;
const ringHeight = RING_OPENING + 4.5;
const launchLeafColors = ['#db9651', '#e8bd6c', '#bf6751'];
const journeyCityOffset = JOURNEY_CHECKPOINT_METRES * WORLD_UNITS_PER_METRE;
const workshopX = START_X + journeyCityOffset;
const valleyTransitionWidth = 155 * WORLD_UNITS_PER_METRE;

function smoothstep(value: number) {
  const fraction = Math.max(0, Math.min(1, value));
  return fraction * fraction * (3 - 2 * fraction);
}

function fixedPath(data: string) {
  let shape = paths.get(data);
  if (!shape) {
    shape = new Path2D(data);
    paths.set(data, shape);
  }
  return shape;
}

export function paintFarm(
  ctx: CanvasRenderingContext2D, view: FarmView, meadow?: HTMLImageElement,
  winterPanorama?: HTMLImageElement, midnightPanorama?: HTMLImageElement,
) {
  const { width, height, sky, ground, cameraX, x, y, vy, phase, flap, t, charge,
    bales, stamps, feathers = [], rings, boostRemaining, effects, preview, bestX, reducedMotion, descending = false,
    celebrationTime, stage, reindeer, drops, dodgeRemaining, scarf = 'airmail' } = view;
  const journey = stage.id === 'full-journey';
  const winter = stage.id === 'stage-two' || journey;
  const midnight = stage.id === 'stage-three';
  const midnightFinale = endsInTimesSquare(stage);
  const winterAt = (worldX: number) => winter && (!journey || worldX < workshopX);
  const cityView = journey
    ? { ...view, stage: STAGE_THREE, x: x - journeyCityOffset, cameraX: cameraX - journeyCityOffset, journeyLeg: true }
    : midnight ? view : null;
  const celebrating = celebrationTime !== null;
  const targetX = START_X + stage.destinationMetres * WORLD_UNITS_PER_METRE;
  const inFlight = phase === 'flying';
  const ducking = inFlight && dodgeRemaining > 0;
  const picnicTime = celebrationTime === null || midnightFinale ? null : reducedMotion ? CELEBRATION_SECONDS : celebrationTime;
  const dance = picnicTime === null ? null : turkeyDance(picnicTime);
  const facing = midnightFinale && celebrating ? x > targetX ? -1 : 1
    : !dance ? 1 : winter ? x > targetX + WORKSHOP_DOOR_OFFSET ? -1 : 1 : facingCottage(x);
  const ink = '#512b37';
  const tau = Math.PI * 2;
  const { path, ellipse, line, gradient } = canvasPainter(ctx);
  function seeded(n: number) {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }
  function launchGust(sx: number) {
    const progress = t / .58;
    const spread = 1 - (1 - progress) ** 2;
    const force = .58 + charge * .42;
    const lift = Math.sin(progress * Math.PI);
    ctx.save();
    ctx.translate(sx, ground - 8);
    ctx.globalAlpha = Math.min(1, progress * 18) * (1 - progress ** 1.6);

    // Two curls of displaced air open out from under the board.
    const curl = fixedPath('M4 -4 C-4 1 -15 1 -22 -5 C-26 -9 -23 -13 -19 -11');
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * (29 + 21 * spread * force), -4 - lift * 4);
      ctx.scale(-side * (.5 + spread * .95) * force, .65 + lift * .42);
      line(curl, midnight ? '#577489' : '#aa7049', 3.1);
      line(curl, midnight ? '#e7f5f5' : '#ffe8ae', 1.8);
      ctx.restore();
    }

    // Granny's launchpad is still in autumn. Santa's is packed with snow.
    const leaf = fixedPath('M-5 0 Q-2 -4.5 4 -.8 L6 -.4 Q1 4.3 -5 0Z');
    const count = 3 + Math.round(charge * 3);
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const drift = (24 + seeded(i + 31) * 38) * spread * force;
      const up = (14 + seeded(i + 54) * 33) * lift * force;
      ctx.save();
      ctx.translate(side * (17 + drift), -up - 2 + progress * 6);
      ctx.rotate(side * (.45 + spread * (2.1 + i * .35)));
      if (midnight) {
        ellipse(0, 0, 3.2 - i * .18, 2.1, '#c8e1e8');
        ellipse(-.35, -.8, 1.7, 1.1, '#fffae3');
      } else {
        path(leaf, launchLeafColors[i % launchLeafColors.length], '#855a3c', .85);
        line(fixedPath('M-3.5 .3 L2.4 -.3'), '#f4d999', .8);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function tree(sx: number, sy: number, scale: number, color: string, light: string) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    line(fixedPath('M0 4 Q2 -9 -1 -27 M1 -13 L-8 -27 M0 -16 L8 -32'), '#8d5454', 3);
    path(fixedPath('M-11 -16 C-23 -15 -26 -30 -18 -35 C-22 -43 -14 -51 -8 -51 C-6 -61 6 -66 12 -54 C22 -55 26 -45 23 -38 C33 -29 26 -17 16 -19 C8 -12 -2 -13 -11 -16Z'), color);
    path(fixedPath('M-17 -33 C-21 -40 -12 -48 -7 -47 C-5 -55 3 -60 9 -52 C13 -45 8 -36 2 -36 C-2 -26 -12 -26 -17 -33Z'), light);
    ctx.restore();
  }
  function barn(sx: number, sy: number) {
    ctx.save();
    ctx.translate(sx, sy);
    ellipse(4, 2, 45, 5, '#b78159');
    path(fixedPath('M-35 -38 L-7 -65 L17 -61 L48 -40 L38 -35Z'), '#74505d');
    path(fixedPath('M15 -47 L43 -39 L43 0 L15 0Z'), '#a35450');
    path(fixedPath('M-30 -41 L-7 -63 L17 -43 L17 0 L-30 0Z'), '#bd695b');
    line(fixedPath('M-34 -39 L-8 -65 L19 -42 M17 -42 L46 -38'), '#8e5361', 3);
    line(fixedPath('M-24 -36 V-3 M-18 -40 V-3 M-12 -46 V-3 M-5 -48 V-3 M2 -43 V-3 M9 -38 V-3 M26 -33 V-4 M34 -32 V-4'), '#ab5b57', 1);
    path(fixedPath('M-22 0 V-22 H9 V0Z'), '#844750');
    line(fixedPath('M-22 0 V-22 H9 V0 M-20 -20 L7 -1 M7 -20 L-20 -1'), '#e9b889', 2);
    path(fixedPath('M-12 -35 V-44 H-2 V-35Z M28 -24 V-33 H36 V-24Z'), '#f6cb93');
    ctx.restore();
  }
  function hills(step: number, phaseShift: number, y0: number, a1: number, a2: number, color: string) {
    const delta = cameraX * step;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let sx = 0; sx <= width + 12; sx += 12) {
      const u = sx + delta + phaseShift;
      ctx.lineTo(sx, y0 + Math.sin(u / 118) * a1 + Math.sin(u / 251) * a2);
    }
    ctx.lineTo(width + 12, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function hay(sx: number, bale: HayBale) {
    const { x: worldX, stretch } = bale;
    ctx.save();
    ctx.translate(sx, ground);
    ctx.scale(stretch, 1);
    ellipse(0, 2, 35, 6, '#86594455');
    path(fixedPath('M-32 -25 Q-33 -30 -24 -30 H25 Q32 -30 32 -24 V-5 Q32 0 24 0 H-25 Q-32 0 -32 -6Z'), gradient(0,-30,0,0,[[0,'#ffd78b'],[0.57,'#e9a550'],[1,'#c17b3d']]), '#a56240', 1);
    path(fixedPath('M-31 -25 Q-27 -29 -22 -29 H25 Q30 -29 32 -25 Q20 -20 10 -21 L-24 -21Z'), '#ffe1a0');
    ctx.save();
    ctx.clip(fixedPath('M-31 -28 H31 V0 H-31Z'));
    let straw = strawByBale.get(worldX);
    if (!straw) {
      straw = Array.from({ length: 35 }, (_, i) => {
        const xx = -33 + 64 * seeded(i + worldX);
        const yy = -28 + 26 * seeded(i * 2 + worldX + 21);
        const mark = new Path2D();
        mark.moveTo(xx, yy);
        mark.lineTo(xx + 2 + 7 * seeded(i + 40), yy - 1.3);
        return mark;
      });
      strawByBale.set(worldX, straw);
    }
    straw.forEach((mark, i) => line(mark, i % 3 ? '#aa6d3e77' : '#ffe3a5ba', 0.7));
    ctx.restore();
    line(fixedPath('M-16 -29 Q-20 -16 -17 -1 M17 -29 Q14 -12 17 -1'), '#986243', 1.8);
    line(fixedPath('M-15 -28 Q-18 -16 -16 -5 M18 -28 Q16 -12 18 -4'), '#f9c483', 0.75);
    ctx.restore();
  }

  function glint(x: number, y: number, size: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    path(fixedPath('M0 -1 Q.12 -.13 .76 0 Q.13 .12 0 1 Q-.12 .13 -.76 0 Q-.13 -.12 0 -1Z'), color);
    ctx.restore();
  }

  function feather(sx: number, sy: number, winter: boolean) {
    ctx.save();
    ctx.translate(sx, sy);
    if (winter) ctx.scale(.75, .75);
    const outline = fixedPath('M-10 10 C-18 0 -11 -10 -1 -15 Q9 -20 18 -17 Q18 -7 12 1 L6 4 L9 4 Q1 13 -10 10Z');
    const vane = gradient(-10, 8, 12, -15, winter
      ? [[0, '#205563'], [0.52, '#498282'], [0.8, '#91b8ab'], [1, '#d7e9df']]
      : [[0, '#225d55'], [0.51, '#4f8879'], [0.72, '#81ad92'], [1, '#ffe4a4']]);
    const quill = winter ? '#d7eddf' : '#ffefc2';
    ctx.translate(1.3, 2.4);
    path(outline, '#53463772');
    ctx.translate(-1.3, -2.4);
    line(outline, winter ? '#d7e9df' : '#fff0c2', 3.3);
    path(outline, vane, '#264e49', 1.25);
    line(fixedPath('M-17 16 Q-6 8 10 -10'), '#264e49', 3);
    line(fixedPath('M-17 16 Q-6 8 10 -10 M-6 7 L-8 0 M-1 2 L-2 -7 M4 -3 L5 -10 M-2 4 L6 3'), quill, 1.25);
    if (winter) ctx.globalAlpha = .58;
    glint(-12, -12, winter ? 2.6 : 4, winter ? '#d7e9df' : '#fff0ba');
    ctx.restore();
  }

  function ringArc(x: number, y: number, rx: number, ry: number, start: number, end: number) {
    const arc = new Path2D();
    arc.ellipse(x, y, rx, ry, 0, start, end);
    return arc;
  }

  function ringCrown() {
    ctx.save();
    ctx.translate(0, -ringHeight - 2);
    for (const direction of [-1, 1]) {
      ctx.save();
      ctx.scale(direction, 1);
      path(fixedPath('M3 1 Q8 -6 17 -6 L31 -7 Q28 -2 22 -1 L27 -1 Q23 4 17 4 L20 5 Q13 9 5 6Z'),
        gradient(0, -7, 0, 9, [[0, '#fff0bf'], [0.45, '#e9ba6f'], [1, '#ad7150']]), '#6e452c', 1.3);
      line(fixedPath('M8 1 Q15 -3 26 -4 M9 4 Q14 2 22 1'), '#a16a42', 1);
      line(fixedPath('M10 -1 Q17 -5 27 -5'), '#fff3c7', 0.85);
      ctx.restore();
    }
    path(fixedPath('M-8 -7 H8 L12 -2 V5 L8 9 H-8 L-12 5 V-2Z'), '#b97f42', '#633b2c', 1.2);
    path(fixedPath('M-7 -5 H7 L9 -2 V4 L7 6 H-7 L-9 4 V-2Z'), '#28594f', '#f9d08a', 1);
    line(fixedPath('M-4 -2 L-1 1 L-4 4 M1 -2 L4 1 L1 4'), '#fff0bf', 1.4);
    ctx.restore();
  }

  function expressRing(item: FieldRing, near: boolean) {
    const sx = item.x - cameraX;
    if (sx < -40 || sx > width + 40) return;
    const sy = ringCenterY(item, t);
    if (sy < sky - ringHeight - 12) return;
    const start = near ? Math.PI / 2 : -Math.PI / 2;
    const end = start + Math.PI;
    ctx.save();
    ctx.translate(sx, sy);
    // The mail slot stays clear. Its left edge is the gate's lip in front of the pilot.
    line(ringArc(3.9, 2.5, ringWidth, ringHeight, start, end), '#684131', 8.8);
    line(ringArc(2.8, 1.4, ringWidth, ringHeight, start, end), '#a46d40', 7.3);
    const rim = ringArc(0, 0, ringWidth, ringHeight, start, end);
    line(rim, '#65412f', 9);
    ctx.strokeStyle = gradient(0, -ringHeight, 0, ringHeight,
      [[0, '#ffecab'], [0.35, '#c58242'], [0.62, '#eec885'], [1, '#a87343']]);
    ctx.lineWidth = 6.7;
    ctx.stroke(rim);
    line(ringArc(0, 0, ringWidth, ringHeight, start + 0.12, end - 0.12), near ? '#38675c' : '#28554d', 2.9);
    line(ringArc(0, 0, ringWidth + 2.7, ringHeight + 2.7, start + 0.28, start + 1.22),
      near ? '#f2c887' : '#fff0b5', 1.05);
    if (near) {
      ringCrown();
      ellipse(0, ringHeight, 4.5, 4.5, '#aa6d41');
      ellipse(0, ringHeight - 0.4, 3, 3, '#eed096');
      ellipse(-0.6, ringHeight - 0.9, 1.1, 1.1, '#fff0be');
      const sparkle = reducedMotion ? 0.3 : (0.5 + 0.5 * Math.sin(t * 2.3 + item.phase)) ** 4;
      ctx.globalAlpha = 0.22 + sparkle * 0.78;
      glint(-18, -ringHeight * 0.68, 5.3, '#fffae1');
    }
    ctx.restore();
  }

  function releaseRing(progress: number) {
    const advance = reducedMotion ? 0 : 1 - (1 - progress) ** 3;
    const rx = ringWidth + 16 * advance;
    const ry = ringHeight + 15 * advance;
    for (const start of [-0.56, 1.02, 2.28, 3.78]) {
      const sweep = 0.64 - advance * 0.22;
      const arc = ringArc(-10 * advance, 0, rx, ry, start - advance * 0.28, start + sweep);
      line(arc, '#326c62', 4.2);
      line(arc, '#fff0bd', 2.1);
      glint(Math.cos(start) * rx - 10 * advance, Math.sin(start) * ry, 4.1, '#ffe09a');
    }
  }

  function expressWake(sx: number, sy: number) {
    ctx.save();
    ctx.translate(sx, sy);
    const fade = smoothstep(boostRemaining / 0.26);
    for (let i = 0; i < 5; i++) {
      if (reducedMotion && i >= 2) break;
      const progress = reducedMotion ? 0.2 : (t * 2.3 + i * 0.237) % 1;
      const rear = -33 - progress * 55;
      const tail = 35 + i * 7;
      const row = -28 + i * 12;
      const stream = new Path2D();
      stream.moveTo(rear - tail, row + 8 + i * 1.2);
      stream.bezierCurveTo(rear - tail * 0.7, row + i * 1.2, rear - tail * 0.2, row + 6, rear, row);
      ctx.globalAlpha = fade * (reducedMotion ? 0.55 : Math.sin(progress * Math.PI) ** 0.7);
      line(stream, '#427a72', 3.8);
      line(stream, '#fff1bf', 1.8);
    }
    ctx.restore();
  }

  function eatLeg(age: number) {
    if (age >= 0.42) return;
    ctx.save();
    if (reducedMotion) {
      ctx.translate(65, -25);
      ctx.scale(0.8, 0.8);
      ctx.globalAlpha = 1 - smoothstep((age - 0.25) / 0.17);
      paintDrumstick(ctx, biteValue);
    } else {
      const take = smoothstep(age / 0.22);
      const bitten = age >= 0.22;
      const followThrough = smoothstep((age - 0.22) / 0.18);
      ctx.translate(78 - take * 24 - followThrough * 8, -13 - take * 13 + followThrough * 4);
      ctx.rotate(0.38 * (1 - take) + followThrough * 0.6);
      const size = 1 - followThrough * 0.64;
      ctx.scale(size, size);
      ctx.globalAlpha = 1 - followThrough;
      paintDrumstick(ctx, biteValue, bitten);
    }
    ctx.restore();
    if (!reducedMotion && age >= 0.22) {
      const scatter = (age - 0.22) / 0.2;
      ctx.save();
      ctx.globalAlpha = (1 - scatter) ** 1.5;
      for (let i = 0; i < 4; i++) {
        const dx = 4 + (12 + 14 * seeded(i + 2)) * scatter;
        const dy = (i - 2) * (2 + 7 * scatter) + scatter ** 2 * 12;
        glint(53 + dx, -27 + dy, 2.9 - i * 0.25, i % 2 ? '#ffdb98' : '#aa5831');
      }
      ctx.restore();
    }
  }

  function impact(effect: FlightEffect) {
    const age = t - effect.time;
    const sx = effect.x - cameraX;
    if (sx < -40 || sx > width + 40) return;
    const pickup = effect.kind === 'pickup' || effect.kind === 'feather';
    const featherPickup = effect.kind === 'feather';
    const winter = winterAt(effect.x);
    const winterFeather = winter && featherPickup;
    const spark = winterFeather ? '#d7e9df' : '#fff1a8';
    const progress = Math.min(1, age / 0.5);
    ctx.save();
    ctx.translate(sx, effect.y);
    ctx.globalAlpha = (1 - progress) ** 2;
    if (winterFeather) ctx.scale(.75, .75);
    if (effect.kind === 'ring') {
      releaseRing(progress);
      ctx.restore();
      return;
    }
    if (effect.kind === 'gate') {
      path(fixedPath('M-16 0 L-5 -5 L-8 -15 L0 -9 L8 -18 L9 -7 L23 -3 L12 3 L17 13 L5 10 L0 18 L-5 8 L-16 10 L-10 3Z'),
        '#ef9d60', '#64364d', 1.7);
      path(fixedPath('M-8 0 L-2 -3 L1 -10 L5 -3 L13 0 L5 4 L1 10 L-2 5Z'), '#fff2bb');
      if (!reducedMotion) {
        const spread = 14 + progress * 36;
        glint(-spread * .8, -spread * .6, 4, '#ffe8aa');
        glint(spread, -spread * .36, 3.6, '#ffd092');
        glint(spread * .72, spread * .52, 3, '#fff2c4');
      }
      ctx.restore();
      return;
    }
    if (effect.kind === 'balloon') {
      path(fixedPath('M-14 1L-7-5L-7-12L0-9L8-18L9-7L19-5L12 2L18 9L7 8L2 16L-4 8L-15 10L-8 4Z'),
        '#e0a079', '#593453', 1.6);
      glint(0, -1, 9, '#fff4c7');
      if (!reducedMotion) {
        const scatter = 15 + progress * 25;
        glint(-scatter, -scatter * .43, 4, '#f6b4c2');
        glint(scatter, scatter * .5, 3.7, '#ffeabb');
      }
      ctx.restore();
      return;
    }
    if (effect.kind === 'steam') {
      ctx.scale(reducedMotion ? 1 : 1 + progress * .5, reducedMotion ? 1 : 1 + progress * .35);
      path(fixedPath('M-22 7Q-30-3-18-8Q-16-20-5-14Q4-19 8-12Q21-15 23-4Q33 2 25 12Q20 16 12 11Q4 18-4 12Q-16 18-22 7Z'),
        '#e2edf0', '#789dac', 1.2);
      line(fixedPath('M-19 1Q-14-7-7-5M2-7Q11-11 15-5Q19-5 21-1M-8 7Q0 11 6 6'), '#fafff5', 1.65);
      ctx.restore();
      return;
    }
    if (effect.kind === 'snowball' || effect.kind === 'poop') {
      const icy = effect.kind === 'snowball';
      const size = reducedMotion ? 1 : 1 + progress * .65;
      ctx.scale(size, size);
      if (icy) {
        path(fixedPath('M0 -20 L6 -8 L15 -15 L14 -5 L24 -2 L14 4 L20 13 L8 12 L2 22 L-4 11 L-16 16 L-11 5 L-24 0 L-11 -5 L-16 -15 L-6 -10Z'),
          '#d3f7f5', '#689bb8', 1.3);
        line(fixedPath('M-11 0 H11 M-5 -9 L5 9 M5 -9 L-5 9'), '#fdfbea', 2);
      } else {
        path(fixedPath('M-4 -10 Q3 -10 8 -15 Q13 -13 9 -7 Q24 -9 17 -1 Q15 4 9 4 Q16 12 7 13 Q3 10 -1 8 Q-10 17 -14 7 Q-25 7 -20 0 Q-16 -2 -11 -3 Q-17 -12 -12 -13 Q-8 -14 -4 -10Z'),
          '#9b6546', '#412b37', 1.7);
        line(fixedPath('M-8 -5 Q0 -7 7 -3 M-10 3 Q-4 4 0 1'), '#e3ad6d', 1.15);
      }
      if (!reducedMotion) {
        for (let i = 0; i < 6; i++) {
          const angle = i * tau / 6;
          const radius = 17 + progress * (13 + i * 2);
          const dx = Math.cos(angle) * radius;
          const dy = Math.sin(angle) * radius;
          if (icy) glint(dx, dy, 4, '#f4ffff');
          else ellipse(dx, dy, 2.4, 1.8, '#a36749');
        }
      }
      ctx.restore();
      return;
    }
    if (pickup) {
      const radius = 14 + (reducedMotion ? 0 : 20 * progress);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius, 0, 0, tau);
      ctx.strokeStyle = featherPickup ? '#325e53' : '#a9652f';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      glint(0, 0, 7, winterFeather ? '#d7e9df' : '#ffefab');
    }
    if (!reducedMotion) {
      const particles = winterFeather ? 4 : 7;
      for (let i = 0; i < particles; i++) {
        const speed = 13 + seeded(i + effect.x) * 37;
        const angle = i * (pickup ? tau / particles : Math.PI / 6);
        const spread = 8 + 2 * progress * speed;
        const dx = Math.cos(angle) * spread;
        const dy = -Math.sin(angle) * spread * (pickup ? 1 : .52);
        if (pickup) glint(dx, dy, 2 + seeded(i) * 2, i % 2 ? spark : featherPickup ? '#518775' : '#ce8235');
        else line('M' + dx + ' ' + dy + ' l' + (dx > 0 ? '6' : '-6') + ' -3', winter ? '#eaf7f1' : '#fce4a2', 1.6);
      }
    }
    if (!pickup) {
      ellipse(0, -1, 18, 3.2, winter ? '#a1c4d6' : '#f7ce80');
      line(fixedPath('M-12 -1 Q0 -7 13 -1'), winter ? '#f3fbf4' : '#fff0b8', 1.5);
    }
    ctx.restore();
  }

  function paintScenery() {
    ctx.fillStyle = gradient(0, sky, 0, ground, [[0,'#838fba'],[0.42,'#bba9c0'],[0.79,'#f3c3a9'],[1,'#f8d89c']]);
    ctx.fillRect(0, sky, width, height - sky);
    const sunX = width * 0.73 - 22 * Math.sin(cameraX * 0.0007);
    const sun = ctx.createRadialGradient(sunX, 109, 24, sunX, 109, 77);
    sun.addColorStop(0, '#ffe8b6b0');
    sun.addColorStop(1, '#ffe8b600');
    ellipse(sunX, 109, 75, 75, sun);
    ellipse(sunX, 109, 28, 28, '#ffedbb');
    line('M' + (sunX - 24) + ' 124 h48 M' + (sunX - 19) + ' 130 h38', '#f9d3aa', 1);

    const cloudOffset = (cameraX * 0.025) % (width + 140);
    for (let i = -1; i < 4; i++) {
      const cx = 45 + i * (width + 140) / 2 - cloudOffset;
      const cy = i % 2 ? 63 : 90;
      ctx.save();
      ctx.translate(cx, cy);
      path(fixedPath('M-72 3 Q-54 -4 -32 -3 Q-21 -9 -4 -7 Q17 -6 28 0 Q60 0 82 5 Q35 8 -26 7Z'), '#f2d7d86e');
      path(fixedPath('M-44 15 Q-10 10 8 14 Q23 14 34 16 Q-1 18 -44 15Z'), '#f6dfd65a');
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) {
      const birdX = width * .42 + i * 13 - (cameraX * 0.04) % 78;
      const birdY = 106 + i * 4;
      line('M' + birdX + ' ' + birdY + ' q3 -2 6 2 q3 -4 6 -3', '#775a76', 1.3);
    }

    hills(0.12, 21, ground - 101, 13, 13, '#a88a9f');
    hills(0.18, 225, ground - 83, 16, 12, '#b997a3');
    hills(0.29, 41, ground - 65, 12, 12, '#cf9a80');

    const distant = cameraX * 0.34;
    for (let i = Math.floor((distant - 90) / 55); i < (distant + width + 85) / 55; i++) {
      const sx = i * 55 + seeded(i + 54) * 28 - distant;
      const sy = ground - 49 + Math.sin((i * 55 + 60) / 110) * 10;
      const colors = ['#bd7e69','#b66e62','#c7926a','#a97170'];
      tree(sx, sy, 0.38 + seeded(i + 3) * 0.32, colors[((i % 4) + 4) % 4], '#dcab7b');
    }
    const barnX = 285 + (cameraX * -0.38) % 690;
    [barnX, barnX + 690].forEach(sx => {
      if (sx > -50 && sx < width + 50) barn(sx, ground - 44);
    });
    hills(0.49, 37, ground - 32, 12, 10, '#d8a261');
    hills(0.64, 200, ground - 20, 10, 6, '#e5b876');

    for (let i = 0; i < 5; i++) {
      const drift = (cameraX * (0.50 + i * 0.06)) % 170;
      const row = ground - 26 + i * 6;
      ctx.beginPath();
      for (let sx = -drift - 170; sx < width + 80; sx += 170) {
        ctx.moveTo(sx + 12, row + 7);
        ctx.quadraticCurveTo(sx + 60, row - 5, sx + 140, row - 4);
      }
      ctx.strokeStyle = i % 2 ? '#bc83555c' : '#f5cf8bb8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    const foreground = cameraX * 0.73;
    for (let i = Math.floor((foreground - 90) / 290); i < (foreground + width + 90) / 290; i++) {
      const sx = 190 + 290 * i + seeded(i + 8) * 50 - foreground;
      const colors = ['#b9584d','#b97947','#a65a5a'];
      const lights = ['#e98b54','#eab265','#d77861'];
      const k = ((i % 3) + 3) % 3;
      tree(sx, ground - 6, 0.93 + seeded(i + 7) * 0.30, colors[k], lights[k]);
      tree(sx + 33, ground - 6, 0.55 + seeded(i + 10) * 0.18, '#bd744c', '#e0a561');
    }
  }

  function autumnWorld() {
    if (meadow) paintMeadow(ctx, meadow, width, ground, cameraX, sky);
    else paintScenery();
    paintRouteLandmarks(ctx, cameraX, width, ground, picnicTime === null ? 0 : cottageDoorOpen(picnicTime));

    ctx.fillStyle = gradient(0, ground, 0, height, [[0,'#b77b47'],[0.35,'#ad7047'],[1,'#8f5145']]);
    ctx.fillRect(0, ground, width, height - ground);
    line('M0 ' + ground + ' H' + width, '#f5cf88', 2);
    const soilDepth = height - ground;
    for (let i = Math.floor((cameraX - 9) / 17); i < (cameraX + width) / 17 + 1; i++) {
      const sx = i * 17 - cameraX + seeded(i + 6) * 9;
      for (let row = 0; row < soilDepth / 80; row++) {
        const yy = ground + 9 + row * 80 + seeded(i + 74 + row * 37) * 79;
        const mark = 6 + 15 * seeded(i + 40 + row * 91);
        if (yy < height) line('M' + sx + ' ' + yy + ' q' + mark / 2 + ' -1 ' + mark + ' 0', '#efc18d45', 1.3);
      }
      if (i % 3 !== 0) {
        line('M' + sx + ' ' + ground + ' l-3 -4 m3 4 l2 -5', '#f9d495', 1);
      }
    }
    paintLandingLawn(ctx, cameraX, width, ground, dance !== null);
  }

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (winter) {
    const valleyMix = journey ? smoothstep((x - workshopX) / valleyTransitionWidth) : 0;
    const winterView = { ...view, celebrationTime: picnicTime };
    if (valleyMix < 1) paintWinterLandscape(ctx, winterView, winterPanorama, meadow);
    if (cityView) blendMidnightWorld(ctx, cityView, view.ambientTime ?? t, valleyMix, midnightPanorama);
    if (valleyMix < 1) paintWinterLandmarks(ctx, winterView);
  } else if (cityView) {
    paintMidnightWorld(ctx, cityView, view.ambientTime ?? t, midnightPanorama);
  } else autumnWorld();

  if (!celebrating && bestX > 0 && bestX - cameraX > -25 && bestX - cameraX < width + 25) {
    ctx.save();
    ctx.translate(bestX - cameraX, ground);
    ellipse(0, 2, 7, 2, '#75474788');
    line(fixedPath('M0 0 V-77'), '#643849', 2);
    path(fixedPath('M1 -76 Q12 -79 23 -73 L18 -65 Q9 -71 1 -67Z'), '#a54c59', '#793c50', 1);
    line(fixedPath('M9 -72 L14 -71'), '#f4c78d', 1.5);
    ellipse(0, -78, 2.2, 2.2, '#f7d38f');
    ctx.restore();
  }
  bales.forEach(bale => {
    const sx = bale.x - cameraX;
    const edge = (winter || midnight ? 43 : 38) * bale.stretch;
    if (sx > -edge && sx < width + edge) {
      if (winterAt(bale.x)) paintSnowCushion(ctx, sx, ground, bale);
      else if (cityView) paintRooftopPad(ctx, sx, ground, bale);
      else hay(sx, bale);
    }
  });

  if (winter && !celebrating) {
    paintLanternGates(ctx, cameraX, width, ground, t, reducedMotion);
    paintWinterTraffic(ctx, reindeer, drops, cameraX, width, t, reducedMotion);
  }
  if (cityView && !celebrating) {
    paintSignalGates(ctx, cityView);
    if (phase !== 'landed') paintCityHazards(ctx, { cameraX: cityView.cameraX, width, ground, t, reducedMotion });
  }

  preview.forEach((point, i) => {
    const radius = 3.15 - i * 0.41;
    // Trace the leading edge of the pilot so the held pose stays clear.
    const tipX = point.x - cameraX + 47;
    const tipY = point.y - 36;
    ellipse(tipX, tipY + 1, radius, radius, '#a66c3899');
    ellipse(tipX, tipY, radius - 0.45, radius - 0.45, '#fff3c3');
  });
  if (!celebrating) {
    for (const item of stamps) {
      const sx = item.x - cameraX;
      if (!item.collected && sx > -28 && sx < width + 28) {
        paintFloatingDrumstick(ctx, sx, item, view.ambientTime ?? t, reducedMotion);
      }
    }
    for (const item of feathers) {
      const sx = item.x - cameraX;
      if (!item.collected && sx > -22 && sx < width + 22) feather(sx, item.y, winterAt(item.x));
    }
    for (const item of rings) {
      if (!item.collected) expressRing(item, false);
    }
  }
  const isHazardHit = (effect: FlightEffect) => effect.kind === 'poop' || effect.kind === 'snowball'
    || effect.kind === 'gate' || effect.kind === 'balloon' || effect.kind === 'steam';
  effects.forEach(effect => { if (!isHazardHit(effect)) impact(effect); });

  const charging = phase === 'charging';
  const recoil = inFlight && !reducedMotion ? Math.exp(-t * 9) : 0;
  const compression = charging ? charge : 0;
  const launcherX = START_X - cameraX;
  if (inFlight && !reducedMotion && t < .58 && launcherX > -100) launchGust(launcherX);
  if ((winter || midnight) && launcherX > -75 && launcherX < width + 75) {
    paintDecemberLauncher(ctx, launcherX, ground, compression, recoil, t, reducedMotion);
  } else if (!winter && !midnight && launcherX > -75 && launcherX < width + 65) {
    ctx.save();
    ctx.translate(launcherX, ground);
    ellipse(-12, 3, 50, 7, '#6d473e55');
    path(fixedPath('M-61 -5 L-59 1 L44 1 L47 -4 L43 -8 H-57Z'), '#86503d', '#673c3a', 1.5);
    path(fixedPath('M-23 -6 L-7 -31 L13 -6Z'), '#b1774e', '#77483c', 2);
    path(fixedPath('M-19 -7 L-6 -27 L0 -7Z'), '#dba06c');
    line(fixedPath('M-44 -12 Q-29 -36 -13 -12 Q-3 -3 10 -9'), '#80504e', 3);
    const springHeight = 20 - compression * (reducedMotion ? 6 : 11) + recoil * (5 + charge * 5);
    ctx.save();
    ctx.translate(26, -7);
    ctx.scale(1, springHeight / 20);
    const coil = fixedPath('M-6 0 L6 -2 L-6 -6 L6 -9 L-6 -12 L6 -15 L-6 -18 L5 -20');
    line(coil, '#6a4739', 3.3);
    line(coil, '#f5be67', 1.55);
    ctx.restore();
    ctx.save();
    ctx.translate(-7, -24 + compression * 4 - recoil * 3);
    ctx.rotate(charging ? -0.08 + compression * (reducedMotion ? 0.08 : 0.24)
      : inFlight && t < 0.52 ? -0.08 - recoil * 0.37 + 0.065 * Math.sin(t * 37) * recoil
      : -0.08);
    path(fixedPath('M-49 -2 L41 -6 L45 -2 L42 3 L-48 5Z'), '#af744e', '#683e39', 1.7);
    line(fixedPath('M-44 -1 L39 -4'), '#f6cc84', 2);
    line(fixedPath('M-39 2 L-17 1 M24 0 L36 -1'), '#895340', 1);
    path(fixedPath('M-14 -2 L-11 -8 L23 -9 L26 -6 L25 -4Z'), '#d3975d', '#85523d', 1.2);
    if (charging) {
      line('M-42 -1 L' + (-42 + 79 * compression) + ' ' + (-1 - 3 * compression),
        compression >= 1 ? '#fff3bc' : '#ffdd8f', 2.4);
    }
    ctx.restore();
    ellipse(-7, -22, 3.2, 3.2, '#75474a');
    ellipse(-8, -23, 1.1, 1.1, '#e6c087');
    ctx.restore();
  }

  const turkeyX = x - cameraX + (dance?.slide ?? 0) * facing;
  const turkeyY = dance ? ground - 22 - dance.hop : y;
  const altitude = Math.max(0, ground - turkeyY - 18);
  ellipse(turkeyX + 3, ground + 2, Math.max(12, 27 - altitude * .05), 5, 'rgba(94,54,60,' + Math.max(.075, .24 - altitude * .001) + ')');
  if (inFlight && boostRemaining > 0) expressWake(turkeyX, y);
  if (inFlight && !reducedMotion && t < .55) {
    ctx.save();
    ctx.translate(turkeyX, y);
    // The wake opens beneath the tail, then breaks away as the spring unloads.
    ctx.globalAlpha = Math.min(1, t / .045) * (1 - smoothstep((t - .16) / .39)) * (.68 + .28 * charge);
    ctx.scale(.82 + charge * .18 + t * .22, 1);
    const edge = midnight ? '#8fb6c2' : '#c58d51';
    path(fixedPath('M-32 12 Q-49 27 -82 33 Q-56 33 -39 23 Q-32 19 -32 12Z'), '#fff2c9', edge, .9);
    path(fixedPath('M-45 10 Q-59 19 -75 21 Q-58 22 -48 16Z'), '#fff7df', edge, .7);
    line(fixedPath('M-41 27 Q-49 33 -62 36'), midnight ? '#e0f4ff' : '#fff1b9', 1.85);
    ctx.restore();
  }
  let bounceSquash = 0;
  let biteAge = Infinity;
  let biteValue: FieldStamp['value'] = 1;
  for (const effect of effects) {
    if (!reducedMotion && effect.kind === 'bounce') bounceSquash = Math.max(0, 1 - (t - effect.time) * 8);
    if (effect.kind === 'pickup' || effect.kind === 'ring') {
      biteAge = t - effect.time;
      biteValue = effect.value ?? 1;
    }
  }
  ctx.save();
  ctx.translate(turkeyX, turkeyY + compression * (reducedMotion ? 3 : 10) + (ducking ? 4 : 0));
  ctx.scale(facing, 1);
  if (!reducedMotion) {
    ctx.scale(1 + compression * .075 + bounceSquash * .10 - recoil * .065,
      1 - compression * .19 - bounceSquash * .21 + recoil * .14);
  }
  const watching = midnightFinale && celebrating && !reducedMotion ? -.10 * smoothstep(celebrationTime / .6) : 0;
  ctx.rotate(dance?.tilt ?? (inFlight ? (descending ? 0.38 : Math.max(-0.29, Math.min(0.34, vy * 0.0011))) - flap * .06 : watching));
  if (ducking) ctx.scale(1.10, .63);
  paintTurkey(ctx, {
    scarf, inFlight, descending, ducking, flap, dance, reducedMotion, biteAge, eatLeg,
  });
  ctx.restore();
  if (picnicTime !== null) {
    if (winter) paintWorkshopWelcome(ctx, x, cameraX, ground, targetX, picnicTime);
    else paintGranny(ctx, x, cameraX, ground, picnicTime);
  } else if (!celebrating) {
    effects.forEach(effect => { if (isHazardHit(effect)) impact(effect); });
    for (const item of rings) {
      if (!item.collected) expressRing(item, true);
    }
  }
  ctx.restore();
}
