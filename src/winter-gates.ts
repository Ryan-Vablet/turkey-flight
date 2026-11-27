import { JOURNEY_CHECKPOINT_METRES, STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE, type Stage } from './stage.ts';

export interface LanternGate {
  x: number;
  gapTop: number;
  gapBottom: number;
}

export const PILOT_GATE_CLEARANCE = 11;

// The first opening introduces the lanterns. Frostwood climbs and dips,
// then Bell Pass alternates narrower openings before the clear final approach.
const winterCourse = [
  [92, 78, 211], [199, 46, 155], [312, 124, 234],
  [427, 65, 167], [543, 112, 215], [656, 43, 143],
  [763, 100, 199], [866, 134, 231], [969, 54, 148],
  [1073, 115, 209], [1174, 73, 165],
] as const;

// The Hudson Valley climb gives way to lower river crossings and a rising skyline.
const midnightCourse = [
  [82, 96, 222], [183, 66, 184], [286, 116, 232], [389, 62, 174],
  [492, 110, 220], [594, 71, 176], [697, 42, 140], [797, 95, 190],
  [898, 139, 237], [1001, 94, 186], [1103, 139, 231], [1204, 107, 191],
  [1304, 84, 166], [1400, 57, 135], [1494, 108, 184], [1584, 81, 155],
  [1665, 58, 130],
] as const;

function placeGates(course: readonly (readonly [number, number, number])[]): readonly LanternGate[] {
  return course.map(([metres, gapTop, gapBottom]) => ({
    x: STAGE_X_ORIGIN + metres * WORLD_UNITS_PER_METRE, gapTop, gapBottom,
  }));
}

export const WINTER_GATES = placeGates(winterCourse);
const MIDNIGHT_GATES = placeGates(midnightCourse);
const JOURNEY_GATES = [
  ...WINTER_GATES,
  ...MIDNIGHT_GATES.map(gate => ({ ...gate, x: gate.x + JOURNEY_CHECKPOINT_METRES * WORLD_UNITS_PER_METRE })),
];
const NO_GATES: readonly LanternGate[] = [];

export function gatesForStage(stage: Stage): readonly LanternGate[] {
  switch (stage.id) {
    case 'stage-one': return NO_GATES;
    case 'stage-two': return WINTER_GATES;
    case 'stage-three': return MIDNIGHT_GATES;
    case 'full-journey': return JOURNEY_GATES;
  }
}

export function gateCrossing(fromX: number, fromY: number, toX: number, toY: number, gates = WINTER_GATES) {
  // Count a forward crossing once, including short physics segments split by a ring or bounce.
  for (const gate of gates) {
    if (fromX >= gate.x) continue;
    if (toX < gate.x) break;
    const y = fromY + (toY - fromY) * (gate.x - fromX) / (toX - fromX);
    return { x: gate.x, y, hit: y < gate.gapTop + PILOT_GATE_CLEARANCE || y > gate.gapBottom - PILOT_GATE_CLEARANCE };
  }
  return null;
}
