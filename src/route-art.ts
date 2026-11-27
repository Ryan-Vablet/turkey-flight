import { START_X } from './flight-model';
import { STAGE_ONE, WORLD_UNITS_PER_METRE } from './stage';

import { COTTAGE_SILL_HEIGHT, paintCottage } from './cottage-art';
import { paintAppleOrchard, paintOldMill } from './orchard-mill-art';

const cottageBankHeight = 25;
export const COTTAGE_DOOR_OFFSET = 94;
export const COTTAGE_DOOR_RISE = cottageBankHeight + COTTAGE_SILL_HEIGHT;
export const LAWN_X = START_X + STAGE_ONE.destinationMetres * WORLD_UNITS_PER_METRE;

const meadowWidth = 2172;
const meadowHeight = 724;
const meadowTiles = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function mendMeadow(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number,
  width: number, height: number, sampleX: number, sampleWidth: number,
) {
  const patch = document.createElement('canvas');
  patch.width = width;
  patch.height = height;
  const mender = patch.getContext('2d');
  if (!mender) return;
  const sx = image.naturalWidth / meadowWidth;
  const sy = image.naturalHeight / meadowHeight;
  mender.drawImage(image, sampleX * sx, y * sy, sampleWidth * sx, height * sy, 0, 0, width, height);

  // Feather the borrowed hills into the adjacent painted terrain on both axes.
  const fadeX = mender.createLinearGradient(0, 0, width, 0);
  const fadeY = mender.createLinearGradient(0, 0, 0, height);
  mender.globalCompositeOperation = 'destination-in';
  for (const [fade, edge] of [[fadeX, 16 / width], [fadeY, 10 / height]] as const) {
    fade.addColorStop(0, '#0000');
    fade.addColorStop(edge, '#000');
    fade.addColorStop(1 - edge, '#000');
    fade.addColorStop(1, '#0000');
    mender.fillStyle = fade;
    mender.fillRect(0, 0, width, height);
  }
  ctx.drawImage(patch, x, y);
}

function meadowTile(image: HTMLImageElement) {
  const cached = meadowTiles.get(image);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = meadowWidth;
  canvas.height = meadowHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0, meadowWidth, meadowHeight);
  mendMeadow(ctx, image, 370, 535, 102, 67, 463, 111);
  mendMeadow(ctx, image, 1133, 511, 217, 104, 1040, 111);

  // Keep the two distant buildings planted at the scale of the hills and fence lines.
  const fill = (data: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(data));
  };
  oval(ctx, 424, 584, 26, 2.8, '#82754440');
  fill('M403 582L403 570L416 558L428 567L443 566L445 582Z', '#c8b285');
  fill('M428 568L443 566L445 582L429 583Z', '#ad9870');
  fill('M399 572L415 556L432 569L444 566L447 569L430 572L415 560L403 573Z', '#90765d');
  fill('M409 570h3v4h-3zM420 570h4v5h-4zM415 575h4v8h-4z', '#998468');
  oval(ctx, 1220, 601, 56, 4.2, '#8a754045');
  fill('M1173 597L1174 577L1187 561L1208 554L1228 564L1242 579L1264 580L1272 588L1272 596Z', '#b47c57');
  fill('M1228 565L1250 570L1264 580L1272 589L1241 586L1242 579Z', '#877659');
  fill('M1239 583L1269 585L1272 596L1242 598Z', '#9c7052');
  fill('M1169 578L1185 559L1207 552L1229 563L1245 579L1240 581L1226 567L1207 557L1188 563L1174 580Z', '#956a56');
  fill('M1174 597L1243 595L1243 599L1172 601Z', '#c29469');
  fill('M1197 580L1219 579L1219 598L1197 598Z', '#d1ac7d');
  fill('M1200 583L1216 582L1216 596L1200 596Z', '#aa7152');
  fill('M1201 583L1216 593L1216 596L1200 585Z M1214 582L1216 583L1200 597L1200 594Z M1204 563h7v6h-7z', '#e0b789');
  fill('M1182 582h6v6h-6z M1226 580h6v6h-6z', '#cfaa7c');
  meadowTiles.set(image, canvas);
  return canvas;
}

let fieldEdge: Path2D | undefined;
let rails: Path2D | undefined;
let hedge: Path2D | undefined;
function paintFieldBoundary(ctx: CanvasRenderingContext2D, cameraX: number, width: number, ground: number) {
  const spacing = 354;
  const scroll = cameraX * .58;
  fieldEdge ??= new Path2D('M-1 5Q33 5 64 1Q112 -5 154 -3Q195 -1 223 3Q258 8 288 6Q332 4 355 5V23H-1Z');
  rails ??= new Path2D('M48 -3L135 -9M48 1L135 -5M50 3l-1 -10m29 6 -1 -8m28 6v-9m29 7 1 -10');
  hedge ??= new Path2D('M0 0q0 -3 5 -4q1 -5 7 -4q2 -5 8 -2q5 -5 10 0q5 -1 7 3q5 -2 8 2q5 -1 8 3q-12 4 -25 3Q12 2 0 0Z');
  ctx.save();
  ctx.lineCap = 'round';
  for (let tile = Math.floor(scroll / spacing); tile * spacing - scroll < width; tile++) {
    ctx.save();
    ctx.translate(tile * spacing - scroll, ground - 10);
    if (tile % 2) { ctx.translate(spacing, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = '#c5a263';
    ctx.fill(fieldEdge);
    ctx.strokeStyle = '#9d7a52';
    ctx.lineWidth = 1.6;
    ctx.stroke(rails);
    ctx.translate(tile % 3 ? 147 : 212, tile % 3 ? -3 : 3);
    ctx.fillStyle = tile % 3 ? '#a39159' : '#b38c52';
    ctx.fill(hedge);
    ctx.restore();
  }
  ctx.restore();
}

export function paintMeadow(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, ground: number, cameraX: number, sky: number,
) {
  // Keep the painting proportional while giving the sky the available room.
  const imageHeight = (ground + 44) * (ground - sky) / ground;
  const tileWidth = imageHeight * (image.naturalWidth / image.naturalHeight);
  const terrain = meadowTile(image);
  const offset = (tileWidth - width) / 2 + cameraX * 0.29;
  let tile = Math.floor(offset / tileWidth);
  let left = tile * tileWidth - offset;

  for (; left < width; tile++, left += tileWidth) {
    const mirrored = tile % 2 !== 0;
    ctx.save();
    ctx.translate(mirrored ? left + tileWidth : left, 0);
    if (mirrored) ctx.scale(-1, 1);
    // Fractional translations can leave an antialiased seam between mirrored tiles.
    ctx.drawImage(terrain, -0.65, sky, tileWidth + 1.3, imageHeight);
    ctx.restore();
  }
  paintFieldBoundary(ctx, cameraX, width, ground);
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

// A shallow bank rises out of the field. Its ends meet the foreground soil line.
let bankShape: Path2D | undefined;
function paintBank(ctx: CanvasRenderingContext2D, halfWidth: number, rise: number) {
  bankShape ??= new Path2D('M-125 24Q-104 16 -92 11Q-75 5 -57 -1Q-32 -9 -10 -8Q11 -9 28 -5Q48 -8 73 3Q92 9 107 17L125 24Z');
  ctx.save();
  ctx.scale(halfWidth / 125, rise / 24);
  const grass = ctx.createLinearGradient(0, -8, 0, 24);
  grass.addColorStop(0, '#a6a05d');
  grass.addColorStop(.52, '#b5a66a');
  grass.addColorStop(1, '#c5a16c');
  ctx.fillStyle = grass;
  ctx.fill(bankShape);
  ctx.restore();
}

export function paintGrannyCottage(
  ctx: CanvasRenderingContext2D, centre: number, width: number, ground: number, doorOpen = 0,
) {
  const doorX = centre + COTTAGE_DOOR_OFFSET;
  if (doorX + 134 < 0 || doorX - 134 > width) return;
  ctx.save();
  ctx.translate(doorX, ground - cottageBankHeight);
  paintBank(ctx, 134, cottageBankHeight + 1);
  paintCottage(ctx, doorOpen);
  ctx.restore();
}

export function paintRouteLandmarks(
  ctx: CanvasRenderingContext2D, cameraX: number, width: number, ground: number, doorOpen: number,
) {
  for (const { id, metres } of STAGE_ONE.landmarks) {
    if (id === 'post') continue;
    const centre = START_X + metres * WORLD_UNITS_PER_METRE - cameraX;
    if (id === 'picnic') {
      paintGrannyCottage(ctx, centre, width, ground, doorOpen);
    } else if (centre + 116 >= 0 && centre - 116 <= width) {
      ctx.save();
      ctx.translate(centre, ground - 8);
      paintBank(ctx, 116, 9);
      if (id === 'orchard') paintAppleOrchard(ctx);
      else paintOldMill(ctx);
      ctx.restore();
    }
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
