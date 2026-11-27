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

export type Stage = typeof STAGE_ONE | typeof STAGE_TWO;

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
