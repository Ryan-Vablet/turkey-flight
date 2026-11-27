export const CELEBRATION_SECONDS = 3.6;

export function grannyWelcomeX(turkeyX: number, doorX: number) {
  return turkeyX + (doorX < turkeyX ? -94 : 94);
}
