import { STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE } from './stage.ts';

export interface LanternGate {
  x: number;
  gapTop: number;
  gapBottom: number;
}

export const PILOT_GATE_CLEARANCE = 11;

// The first opening introduces the lanterns. Frostwood climbs and dips,
// then Bell Pass alternates narrower openings before the clear final approach.
const course = [
  [92, 78, 211], [199, 46, 155], [312, 124, 234],
  [427, 65, 167], [543, 112, 215], [656, 43, 143],
  [763, 100, 199], [866, 134, 231], [969, 54, 148],
  [1073, 115, 209], [1174, 73, 165],
] as const;

export const WINTER_GATES: readonly LanternGate[] = course.map(([metres, gapTop, gapBottom]) => ({
  x: STAGE_X_ORIGIN + metres * WORLD_UNITS_PER_METRE, gapTop, gapBottom,
}));

export function gateCrossing(fromX: number, fromY: number, toX: number, toY: number) {
  // Count a forward crossing once, including short physics segments split by a ring or bounce.
  for (const gate of WINTER_GATES) {
    if (fromX >= gate.x) continue;
    if (toX < gate.x) break;
    const y = fromY + (toY - fromY) * (gate.x - fromX) / (toX - fromX);
    return { x: gate.x, y, hit: y < gate.gapTop + PILOT_GATE_CLEARANCE || y > gate.gapBottom - PILOT_GATE_CLEARANCE };
  }
  return null;
}
