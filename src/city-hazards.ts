import { STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE } from './stage.ts';

export interface CityBalloon {
  kind: 'balloon';
  x: number;
  y: number;
  radius: number;
  phase: number;
  finish: 'gold' | 'copper' | 'ice' | 'rose';
}

export interface CitySteamVent {
  kind: 'steam';
  x: number;
  outletY: number;
  height: number;
  phase: number;
}

type CityHazard = CityBalloon | CitySteamVent;

function routeX(metres: number) { return STAGE_X_ORIGIN + metres * WORLD_UNITS_PER_METRE; }

// Each site leaves enough runway for the next signal. The first balloon has
// open sky on both sides, then the route alternates high and low lines.
export const CITY_HAZARDS: readonly CityHazard[] = [
  { kind: 'balloon', x: routeX(151), y: 117, radius: 37, phase: 0.4, finish: 'gold' },
  { kind: 'balloon', x: routeX(339), y: 170, radius: 39, phase: 2.2, finish: 'copper' },
  { kind: 'balloon', x: routeX(678), y: 148, radius: 40, phase: 4.0, finish: 'ice' },
  { kind: 'steam', x: routeX(863), outletY: 239, height: 110, phase: 0.7 },
  { kind: 'steam', x: routeX(1170), outletY: 229, height: 116, phase: 2.2 },
  { kind: 'balloon', x: routeX(1358), y: 155, radius: 42, phase: 5.9, finish: 'rose' },
  { kind: 'steam', x: routeX(1558), outletY: 230, height: 116, phase: 1.3 },
];

export const BALLOON_OUTLINE = Array.from({ length: 10 }, (_, index) => {
  const angle = -Math.PI / 2 + index * Math.PI / 5;
  const radius = index % 2 ? 0.61 : 1;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
});

const BALLOON_SWAY = 21;
const MAX_HAZARD_REACH = BALLOON_SWAY + 42;

export function cityBalloonPosition(balloon: CityBalloon, time: number) {
  const beat = time * 1.68 + balloon.phase;
  return {
    x: balloon.x + Math.sin(beat) * BALLOON_SWAY,
    y: balloon.y + Math.cos(beat * 1.37) * 10,
  };
}

const STEAM_QUIET = 1.8;
const STEAM_WARNING = 1.15;
const STEAM_LIVE = 1.05;
const STEAM_RELEASE = STEAM_QUIET + STEAM_WARNING;
const STEAM_PERIOD = STEAM_RELEASE + STEAM_LIVE;

function steamCycleStart(vent: CitySteamVent, time: number) {
  return Math.floor((time + vent.phase) / STEAM_PERIOD) * STEAM_PERIOD - vent.phase;
}

export function citySteamState(vent: CitySteamVent, time: number) {
  const cycle = steamCycleStart(vent, time);
  const warning = cycle + STEAM_QUIET;
  const release = cycle + STEAM_RELEASE;
  if (time < warning) return { mode: 'quiet' as const, progress: (time - cycle) / STEAM_QUIET };
  if (time < release) return { mode: 'warning' as const, progress: (time - warning) / STEAM_WARNING };
  if (time < release + STEAM_LIVE) return { mode: 'live' as const, progress: (time - release) / STEAM_LIVE };
  return { mode: 'quiet' as const, progress: 0 };
}

export function citySteamLobes(vent: CitySteamVent) {
  return [
    { x: -2, y: vent.outletY - vent.height * 0.13, rx: 12, ry: vent.height * 0.15 },
    { x: 3, y: vent.outletY - vent.height * 0.34, rx: 17, ry: vent.height * 0.20 },
    { x: -4, y: vent.outletY - vent.height * 0.58, rx: 23, ry: vent.height * 0.22 },
    { x: 3, y: vent.outletY - vent.height * 0.82, rx: 28, ry: vent.height * 0.18 },
  ];
}

function balloonOverlap(x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let inside = false;
  for (let i = 0; i < BALLOON_OUTLINE.length; i++) {
    const a = BALLOON_OUTLINE[i];
    const b = BALLOON_OUTLINE[(i + 1) % BALLOON_OUTLINE.length];
    if ((a.y > y0) !== (b.y > y0) && x0 < a.x + (b.x - a.x) * (y0 - a.y) / (b.y - a.y)) {
      inside = !inside;
    }
    const edgeX = b.x - a.x;
    const edgeY = b.y - a.y;
    const cross = dx * edgeY - dy * edgeX;
    if (!cross) continue;
    const offsetX = a.x - x0;
    const offsetY = a.y - y0;
    const travel = (offsetX * edgeY - offsetY * edgeX) / cross;
    const edge = (offsetX * dy - offsetY * dx) / cross;
    if (travel >= 0 && travel <= 1 && edge >= 0 && edge <= 1) return true;
  }
  return inside;
}

function ellipseOverlap(x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSquared = dx * dx + dy * dy;
  const nearest = lengthSquared ? Math.max(0, Math.min(1, -(x0 * dx + y0 * dy) / lengthSquared)) : 0;
  return (x0 + nearest * dx) ** 2 + (y0 + nearest * dy) ** 2 <= 1;
}

export function cityHazardContact(
  fromX: number, fromY: number, toX: number, toY: number, fromT: number, toT: number,
): CityHazard['kind'] | null {
  const left = Math.min(fromX, toX) - MAX_HAZARD_REACH;
  const right = Math.max(fromX, toX) + MAX_HAZARD_REACH;
  const elapsed = toT - fromT;
  const dx = toX - fromX;
  const dy = toY - fromY;

  for (const hazard of CITY_HAZARDS) {
    if (hazard.x < left) continue;
    if (hazard.x > right) break;

    if (hazard.kind === 'balloon') {
      // Approximate the drift as linear over each physics segment, including a
      // sweep through the material between frames at high airspeed.
      const segments = Math.max(1, Math.ceil(elapsed / 0.05));
      let previous = cityBalloonPosition(hazard, fromT);
      for (let i = 0; i < segments; i++) {
        const start = i / segments;
        const end = (i + 1) / segments;
        const next = cityBalloonPosition(hazard, fromT + elapsed * end);
        const r = hazard.radius;
        if (balloonOverlap(
          (fromX + dx * start - previous.x) / r, (fromY + dy * start - previous.y) / r,
          (fromX + dx * end - next.x) / r, (fromY + dy * end - next.y) / r,
        )) return 'balloon';
        previous = next;
      }
    } else {
      // Clip the flight segment to the active part of the pressure cycle.
      // A fast crossing can enter during the warning and exit after release.
      const release = steamCycleStart(hazard, fromT) + STEAM_RELEASE;
      if (release > toT) continue;
      const lobes = citySteamLobes(hazard);
      for (let start = release; start <= toT; start += STEAM_PERIOD) {
        const end = start + STEAM_LIVE;
        if (fromT >= end) continue;
        const lead = elapsed ? Math.max(0, (start - fromT) / elapsed) : 0;
        const trail = elapsed ? Math.min(1, (end - fromT) / elapsed) : 1;
        for (const { x, y, rx, ry } of lobes) {
          if (ellipseOverlap(
            (fromX + dx * lead - hazard.x - x) / rx, (fromY + dy * lead - y) / ry,
            (fromX + dx * trail - hazard.x - x) / rx, (fromY + dy * trail - y) / ry,
          )) return 'steam';
        }
      }
    }
  }
  return null;
}
