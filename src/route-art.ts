import { START_X } from './flight-model';
import { STAGE_ONE, WORLD_UNITS_PER_METRE } from './stage';

type LandmarkId = (typeof STAGE_ONE.landmarks)[number]['id'];

const atlas = typeof Image === 'undefined' ? undefined : new Image();
if (atlas) atlas.src = `${import.meta.env.BASE_URL}art/route/landmarks.webp`;

// Source rectangles in the painted atlas, followed by world height and base offsets.
const landmarks = {
  orchard: { source: [0, 58, 354, 274], height: 101, base: 8, offset: 0 },
  mill: { source: [355, 40, 359, 295], height: 114, base: 17, offset: 0 },
  picnic: { source: [717, 32, 369, 303], height: 131, base: 24, offset: 32 },
} satisfies Record<Exclude<LandmarkId, 'post'>, {
  source: [number, number, number, number];
  height: number;
  base: number;
  offset: number;
}>;

export const COTTAGE_DOOR_OFFSET = 43;
export const COTTAGE_DOOR_RISE = 55;
export const LAWN_X = START_X + STAGE_ONE.destinationMetres * WORLD_UNITS_PER_METRE;

export function paintMeadow(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, ground: number, cameraX: number, sky: number,
) {
  // Keep the painting proportional while giving the sky the available room.
  const imageHeight = (ground + 44) * (ground - sky) / ground;
  const tileWidth = imageHeight * (image.naturalWidth / image.naturalHeight);
  const offset = (tileWidth - width) / 2 + cameraX * 0.29;
  let tile = Math.floor(offset / tileWidth);
  let left = tile * tileWidth - offset;

  for (; left < width; tile++, left += tileWidth) {
    const mirrored = tile % 2 !== 0;
    ctx.save();
    ctx.translate(mirrored ? left + tileWidth : left, 0);
    if (mirrored) ctx.scale(-1, 1);
    // Fractional translations can leave an antialiased seam between mirrored tiles.
    ctx.drawImage(image, -0.65, sky, tileWidth + 1.3, imageHeight);
    ctx.restore();
  }
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function brush(ctx: CanvasRenderingContext2D, shape: Path2D, color: string, weight: number) {
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.stroke(shape);
}

const pole = 'M0 0 V-36';
const poleHighlight = 'M-.8 -2 V-35';
const banner = 'M1 -35 Q16 -39 34 -31 L26 -27 L31 -20 Q16 -28 1 -23Z';
const bannerSeam = 'M4 -34 Q18 -36 31 -31 M4 -25 Q18 -30 28 -22';

let flagPaths: { pole: Path2D; highlight: Path2D; banner: Path2D; seam: Path2D } | undefined;

function stake(ctx: CanvasRenderingContext2D, x: number, y: number, isCenter: boolean) {
  flagPaths ??= {
    pole: new Path2D(pole),
    highlight: new Path2D(poleHighlight),
    banner: new Path2D(banner),
    seam: new Path2D(bannerSeam),
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(isCenter ? 1 : 0.77, isCenter ? 1 : 0.62);
  oval(ctx, 3, 0.5, 7, 2, '#253d286b');
  brush(ctx, flagPaths.pole, '#694330', 3.5);
  brush(ctx, flagPaths.highlight, '#efc378', 1.2);
  oval(ctx, 0, -36.8, 3.8, 4, '#83522f');
  oval(ctx, -0.7, -37.6, 2.2, 2.2, '#ffe6a0');
  if (isCenter) {
    ctx.fillStyle = '#a9432d';
    ctx.fill(flagPaths.banner);
    brush(ctx, flagPaths.banner, '#773629', 0.9);
    brush(ctx, flagPaths.seam, '#e5a16c', 0.75);
    oval(ctx, 15.5, -30, 4.5, 3.4, '#ffdf9a');
    oval(ctx, 15.5, -30, 2.1, 1.5, '#a9432d');
  } else {
    ctx.fillStyle = '#ffdf9a';
    ctx.fillRect(-2.4, -23, 4.8, 6.5);
  }
  ctx.restore();
}

let doorway: Path2D | undefined;

function paintLandmark(
  ctx: CanvasRenderingContext2D, id: Exclude<LandmarkId, 'post'>, centre: number, width: number, ground: number,
) {
  if (!atlas?.complete || !atlas.naturalWidth) return false;
  const { source, height, base, offset } = landmarks[id];
  const [left, top, cropWidth, cropHeight] = source;
  const spriteWidth = height * cropWidth / cropHeight;
  const x = centre + offset - spriteWidth / 2;
  if (x > width || x + spriteWidth < 0) return false;
  ctx.drawImage(atlas, left, top, cropWidth, cropHeight, x, ground - base - height, spriteWidth, height);
  return true;
}

export function paintGrannyCottage(ctx: CanvasRenderingContext2D, centre: number, width: number, ground: number) {
  return paintLandmark(ctx, 'picnic', centre, width, ground);
}

export function paintRouteLandmarks(
  ctx: CanvasRenderingContext2D, cameraX: number, width: number, ground: number, doorOpen: number,
) {
  if (!atlas?.complete || !atlas.naturalWidth) return;
  for (const { id, metres } of STAGE_ONE.landmarks) {
    if (id === 'post') continue;
    const centre = START_X + metres * WORLD_UNITS_PER_METRE - cameraX;
    if (!paintLandmark(ctx, id, centre, width, ground)) continue;
    if (id !== 'picnic' || doorOpen <= 0) continue;

    // This opening follows the jamb and threshold in the painted atlas.
    doorway ??= new Path2D('M-8.3 -33 L7.3 -33 L8 .3 L-8.3 1Z');
    ctx.save();
    ctx.translate(LAWN_X + COTTAGE_DOOR_OFFSET - cameraX, ground - COTTAGE_DOOR_RISE);
    ctx.clip(doorway);
    const room = ctx.createLinearGradient(0, -33, 0, 0);
    room.addColorStop(0, '#221d25');
    room.addColorStop(1, '#634238');
    ctx.fillStyle = room;
    ctx.fillRect(-8.5, -34, 16.7 * doorOpen, 36);
    ctx.restore();
  }
}

export function paintLandingLawn(
  ctx: CanvasRenderingContext2D, cameraX: number, width: number, ground: number, celebrating: boolean, lawnX = LAWN_X,
) {
  const x = lawnX - cameraX;
  const edge = STAGE_ONE.zoneRadius * WORLD_UNITS_PER_METRE;
  const center = STAGE_ONE.bullRadius * WORLD_UNITS_PER_METRE;
  if (x - edge > width + 12 || x + edge < -12) return;

  ctx.save();
  // Horizontal ring tips sit on the same world coordinates as the scoring boundaries.
  ctx.translate(x, ground + 2);
  const turf = ctx.createLinearGradient(0, -21, 0, 22);
  turf.addColorStop(0, '#9a9956');
  turf.addColorStop(0.44, '#657647');
  turf.addColorStop(1, '#4c5c37');
  oval(ctx, 0, 1, edge + 3, 22, '#65462e83');
  oval(ctx, 0, 0, edge, 21, turf);
  oval(ctx, 0, 0, edge - 3, 17.6, '#eac787');
  oval(ctx, 0, 0, edge - 6, 15.4, '#657b4d');
  // The inner rings lead toward the small scored bullseye.
  oval(ctx, 0, 0, edge * 0.60, 12.2, '#eed18f');
  oval(ctx, 0, 0, edge * 0.56, 10.5, '#ab5c3d');
  oval(ctx, 0, 0, edge * 0.31, 8.2, '#eed18f');
  oval(ctx, 0, 0, edge * 0.27, 6.4, '#876840');
  oval(ctx, 0, 0, center, 6, '#ffdf91');
  oval(ctx, 0, 0, center * 0.68, 3.8, '#a2402b');

  // Seed heads mark the apron edges without obscuring the target circles.
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 18; i++) {
    const dx = ((i % 9) - 4) * edge * 0.207;
    const dy = (i < 9 ? -1 : 1) * (18.4 - (dx / edge) ** 2 * 12);
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + (i % 3 ? -1.4 : 2), dy - 2);
    ctx.strokeStyle = i % 3 ? '#c6b47099' : '#d8ca8ca6';
    ctx.stroke();
  }
  stake(ctx, -edge, 0, false);
  stake(ctx, edge, 0, false);
  if (!celebrating) stake(ctx, 0, -0.5, true);
  ctx.restore();
}
