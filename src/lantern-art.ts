import { WINTER_GATES } from './winter-gates';

const ink = '#2a2138';
const frost = '#d7eaeb';
const brass = '#edbd7c';
const lit = '#fff1b3';
const silhouettes = new Map<string, Path2D>();

function shape(data: string) {
  let path = silhouettes.get(data);
  if (!path) {
    path = new Path2D(data);
    silhouettes.set(data, path);
  }
  return path;
}

function fill(ctx: CanvasRenderingContext2D, data: string, color: string | CanvasGradient, edge?: string) {
  const path = shape(data);
  ctx.fillStyle = color;
  ctx.fill(path);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.2;
    ctx.stroke(path);
  }
}

function stroke(ctx: CanvasRenderingContext2D, path: string | Path2D, color: string, weight: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke(typeof path === 'string' ? shape(path) : path);
}

function glow(ctx: CanvasRenderingContext2D, y: number, radius: number) {
  const halo = ctx.createRadialGradient(0, y, 1, 0, y, radius);
  halo.addColorStop(0, '#ffb44b66');
  halo.addColorStop(0.46, '#ffae3433');
  halo.addColorStop(1, '#ffae3400');
  ctx.fillStyle = halo;
  ctx.fillRect(-radius, y - radius, radius * 2, radius * 2);
}

function postBalloon(ctx: CanvasRenderingContext2D, sway: number) {
  const bridle = new Path2D();
  bridle.moveTo(-7 + sway, -33);
  bridle.lineTo(-16, -11);
  bridle.moveTo(7 + sway, -33);
  bridle.lineTo(16, -11);
  bridle.moveTo(sway, -33);
  bridle.lineTo(0, -11);
  stroke(ctx, bridle, ink, 2.5);
  stroke(ctx, bridle, '#e7bb8d', 0.8);

  ctx.save();
  ctx.translate(sway, -52);
  const silk = ctx.createLinearGradient(-25, -16, 18, 20);
  silk.addColorStop(0, '#e49779');
  silk.addColorStop(0.42, '#b64d58');
  silk.addColorStop(1, '#632b4f');
  fill(ctx, 'M-7 17 C-10 13 -26 7 -27 -7 C-27 -18 -15 -24 -1 -24 C15 -25 28 -18 27 -7 C26 7 10 13 7 17Z', silk, ink);
  const panel = ctx.createLinearGradient(-10, -20, 12, 13);
  panel.addColorStop(0, '#fae2a7');
  panel.addColorStop(0.47, '#e9ae73');
  panel.addColorStop(1, '#c46a62');
  fill(ctx, 'M-5 17 C-10 10 -17 0 -16 -10 C-15 -19 -9 -24 -2 -24 C5 -24 13 -20 14 -11 C16 1 8 11 5 17Z', panel);
  stroke(ctx, 'M-7 15 C-16 9 -22 1 -22 -9 Q-23 -16 -14 -20 M8 14 C17 9 23 1 22 -9 Q21 -16 14 -20', '#ffe1a080', 0.8);
  stroke(ctx, 'M-18 -15 Q-13 -21 -4 -22 M-23 -8 L-21 -12', '#ffe7baab', 1.2);
  fill(ctx, 'M-9 -12 H9 Q11 -12 11 -10 V0 Q11 2 9 2 H-9 Q-11 2 -11 0 V-10 Q-11 -12 -9 -12Z', '#883c4d', '#773748');
  stroke(ctx, 'M-8 -10 L0 -4 L8 -10 M-8 -1 L-4 -5 M8 -1 L4 -5', '#ffe9b6', 1.25);
  fill(ctx, 'M-8 15 H8 L7 20 H-7Z', '#a16a59', ink);
  stroke(ctx, 'M-6 16 H6', brass, 1);
  ctx.restore();
}

function groundPost(ctx: CanvasRenderingContext2D, height: number) {
  ctx.save();
  ctx.translate(0, height);
  fill(ctx, 'M-37 4 Q-24 -6 1 -4 Q28 -3 37 4 Q22 9 0 8 Q-26 8 -37 4Z', '#16354e47');
  fill(ctx, 'M-24 2 Q-21 -3 -13 -4 Q-8 -9 -1 -7 Q7 -10 12 -4 Q20 -4 23 1Z', frost);
  stroke(ctx, 'M-19 2 Q1 -1 21 2', '#8fb2c3', 1.1);
  ctx.restore();

  ctx.save();
  ctx.translate(0, 14);
  // The timber varies in height while the lanterns and their clearance stay at world scale.
  ctx.scale(1, (height - 16) / 72);
  fill(ctx, 'M-12 0 H-5 L-8 71 L-19 72Z M4 0 H11 L18 72 L8 71Z', '#664352', ink);
  fill(ctx, 'M-9 0 H-6 L-10 70 H-16Z M5 0 H8 L13 70 H10Z', '#a5736d');
  fill(ctx, 'M-10 10 L11 28 L11 34 L-11 15Z M10 31 L-14 52 L-14 58 L11 37Z M-13 54 L14 64 L15 69 L-14 59Z', '#7d515b', ink);
  stroke(ctx, 'M-11 19 L-15 67 M8 18 L13 66 M-11 56 L13 66', '#bc8a75', 1);
  stroke(ctx, 'M-17 69 Q-13 66 -9 70 M8 70 Q12 66 17 70', frost, 2.2);
  ctx.restore();
}

function lanternRail(ctx: CanvasRenderingContext2D, ceiling: boolean) {
  // Mirror the rail as a broad, bright boundary on each side of the open lane.
  ctx.scale(1, ceiling ? -1 : 1);
  glow(ctx, 7, 28);
  fill(ctx, 'M-22 5 Q-22 2 -19 1 H19 Q22 2 22 5 L18 13 L13 16 H-13 L-18 13Z', '#644052', ink);
  fill(ctx, 'M-15 5 H-7 L-8 10 L-11 13 H-13Z M-4 5 H4 L4 10 L0 14 L-4 10Z M7 5 H15 L13 13 H11 L8 10Z', '#ec9a52');
  stroke(ctx, 'M-13 6 L-12 10 M0 6 V11 M13 6 L12 10', lit, 2.4);
  stroke(ctx, 'M-19 3 H19', brass, 2.7);
  stroke(ctx, 'M-17 1.2 H17', lit, 1.5);
  stroke(ctx, 'M-18 8 L-15 12 M18 8 L15 12', '#bd8c73', 0.8);
  fill(ctx, 'M-21 3 Q-24 4 -22 7 Q-19 8 -19 5Z M21 3 Q24 4 22 7 Q19 8 19 5Z', '#d6a575');
}

export function paintLanternGates(
  ctx: CanvasRenderingContext2D,
  cameraX: number,
  width: number,
  ground: number,
  time: number,
  reducedMotion: boolean,
) {
  for (const gate of WINTER_GATES) {
    const x = gate.x - cameraX;
    if (x < -39) continue;
    if (x > width + 39) break;

    ctx.save();
    ctx.translate(x, gate.gapTop);
    postBalloon(ctx, reducedMotion ? 0 : Math.sin(time * 1.55 + gate.x * 0.017) * 3.5);
    lanternRail(ctx, true);
    ctx.restore();

    ctx.save();
    ctx.translate(x, gate.gapBottom);
    groundPost(ctx, ground - gate.gapBottom);
    lanternRail(ctx, false);
    ctx.restore();
  }
}
