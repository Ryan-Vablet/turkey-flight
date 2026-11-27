export const WORLD_UNITS_PER_METRE = 7;
export const STAGE_X_ORIGIN = 90;

export const STAGE_ONE = {
  id: 'stage-one',
  name: 'Grandma’s Lawn',
  destinationMetres: 375,
  zoneRadius: 35,
  bullRadius: 5,
  approachMetres: 320,
  approachAimMetres: 362,
  approachEndMetres: 405,
  landmarks: [
    { id: 'post', name: 'Post Office', metres: 0 },
    { id: 'orchard', name: 'Apple Orchard', metres: 125 },
    { id: 'mill', name: 'Old Mill', metres: 255 },
    { id: 'picnic', name: 'Grandma’s Lawn', metres: 375 },
  ],
} as const;

export const STAGE_TWO = {
  id: 'stage-two',
  name: 'Santa’s Workshop',
  destinationMetres: 1300,
  zoneRadius: 35,
  bullRadius: 5,
  approachMetres: 1245,
  approachAimMetres: 1287,
  approachEndMetres: 1330,
  landmarks: [
    { id: 'cottage', name: 'Granny’s Pad', metres: 0 },
    { id: 'firs', name: 'Frostwood', metres: 430 },
    { id: 'pass', name: 'Bell Pass', metres: 890 },
    { id: 'workshop', name: 'Santa’s Workshop', metres: 1300 },
  ],
} as const;

export const STAGE_THREE = {
  id: 'stage-three',
  name: 'Times Square',
  destinationMetres: 1750,
  zoneRadius: 35,
  bullRadius: 5,
  approachMetres: 1695,
  approachAimMetres: 1737,
  approachEndMetres: 1780,
  landmarks: [
    { id: 'workshop', name: 'Santa’s Workshop', metres: 0 },
    { id: 'hudson', name: 'Hudson Valley', metres: 580 },
    { id: 'river', name: 'East River', metres: 1200 },
    { id: 'square', name: 'Times Square', metres: 1750 },
  ],
} as const;

export const JOURNEY_CHECKPOINT_METRES = STAGE_TWO.destinationMetres;

export const FULL_JOURNEY = {
  ...STAGE_THREE,
  id: 'full-journey',
  destinationMetres: JOURNEY_CHECKPOINT_METRES + STAGE_THREE.destinationMetres,
  approachMetres: JOURNEY_CHECKPOINT_METRES + STAGE_THREE.approachMetres,
  approachAimMetres: JOURNEY_CHECKPOINT_METRES + STAGE_THREE.approachAimMetres,
  approachEndMetres: JOURNEY_CHECKPOINT_METRES + STAGE_THREE.approachEndMetres,
  landmarks: [
    ...STAGE_TWO.landmarks,
    ...STAGE_THREE.landmarks.slice(1).map(stop => ({ ...stop, metres: JOURNEY_CHECKPOINT_METRES + stop.metres })),
  ],
} as const;

export type Stage = typeof STAGE_ONE | typeof STAGE_TWO | typeof STAGE_THREE | typeof FULL_JOURNEY;

export function endsInTimesSquare(stage: Stage) {
  return stage.id === 'stage-three' || stage.id === 'full-journey';
}

export interface LandingResult {
  score: number;
  offsetMetres: number;
  hit: boolean;
  bullseye: boolean;
}

export function scoreLanding(metres: number, stage: Stage = STAGE_ONE): LandingResult {
  const offsetMetres = metres - stage.destinationMetres;
  const distance = Math.abs(offsetMetres);
  const hit = distance <= stage.zoneRadius;
  return {
    score: hit ? 1000 - 999 * distance / stage.zoneRadius : 0,
    offsetMetres,
    hit,
    bullseye: distance <= stage.bullRadius,
  };
}
