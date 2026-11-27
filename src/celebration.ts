export const CELEBRATION_SECONDS = 3.6;
export const MIDNIGHT_STRIKE_SECONDS = 3.6;
export const MIDNIGHT_SHOW_SECONDS = 8.5;

export function grannyWelcomeX(turkeyX: number, doorX: number) {
  return turkeyX + (doorX < turkeyX ? -94 : 94);
}
