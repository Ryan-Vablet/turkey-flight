import type { Reindeer, WinterDrop } from './winter-traffic';

const ink = '#332336';
const paths = new Map<string, Path2D>();

function path(shape: string) {
  let result = paths.get(shape);
  if (!result) {
    result = new Path2D(shape);
    paths.set(shape, result);
  }
  return result;
}

function fill(ctx: CanvasRenderingContext2D, shape: string, color: string | CanvasGradient, edge?: string, weight = 1.5) {
  const outline = path(shape);
  ctx.fillStyle = color;
  ctx.fill(outline);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = weight;
    ctx.stroke(outline);
  }
}

function line(ctx: CanvasRenderingContext2D, shape: string, color: string, weight: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke(path(shape));
}

function spot(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function shade(ctx: CanvasRenderingContext2D, top: number, bottom: number, light: string, dark: string) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  return gradient;
}

function leg(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, hind: boolean, near: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const fur = near ? '#ae6541' : '#77464a';
  if (hind) {
    fill(ctx, 'M-5 -4 Q3 -7 7 1 L9 6 Q10 8 7 10 L-2 15 L-6 11 L3 6 Q-3 6 -5 -4Z', fur, ink);
    fill(ctx, 'M-6 10 L-1 14 L-4 18 Q-6 19 -10 16 Q-11 14 -6 10Z', '#382a3b', ink, 1);
    line(ctx, 'M-9 15 L-6 13', '#957182', .8);
  } else {
    fill(ctx, 'M-4 -5 Q3 -6 5 -1 L7 9 L16 12 L14 17 L3 15 Q1 15 0 12Z', fur, ink);
    fill(ctx, 'M14 11 L19 12 Q20 14 18 17 L14 18 L13 16Z', '#382a3b', ink, 1);
    line(ctx, 'M17 13 L16 15', '#957182', .8);
  }
  ctx.restore();
}

function antlers(ctx: CanvasRenderingContext2D) {
  const farAntler = 'M21 -20 C24 -28 20 -34 18 -41 M21 -31 Q28 -35 27 -41';
  const nearAntler = 'M16 -21 C10 -28 8 -36 11 -43 M10 -34 Q2 -35 1 -41 M9 -37 Q14 -39 14 -46';
  line(ctx, farAntler, ink, 4.5);
  line(ctx, farAntler, '#be8f77', 2.45);
  line(ctx, nearAntler, ink, 4.8);
  line(ctx, nearAntler, '#ebc39a', 2.8);
  line(ctx, 'M10 -37 Q9 -40 11 -43 M4 -36 L1 -40', '#fff2cc', 1.05);
}

function harness(ctx: CanvasRenderingContext2D, rudolph: boolean) {
  const leather = rudolph ? shade(ctx, -15, 9, '#c55243', '#822d48') : shade(ctx, -15, 9, '#449486', '#265162');
  fill(ctx, 'M-5 -13 Q-1 -15 3 -15 Q2 -2 10 12 L4 14 Q-4 5 -5 -13Z', leather, ink, 1.35);
  fill(ctx, 'M6 -17 L11 -21 Q14 -11 26 -6 L24 0 Q10 -5 6 -17Z', leather, ink, 1.35);
  line(ctx, 'M-2 -11 Q-2 0 5 11 M9 -17 Q13 -8 23 -4', rudolph ? '#f5a077' : '#b4d9aa', .9);
  fill(ctx, 'M17 -5 Q21 -6 23 -3 L24 0 L26 2 Q21 5 16 2 L17 0Z', shade(ctx, -5, 5, '#fff0aa', '#bf722a'), ink, 1.15);
  line(ctx, 'M18 2 Q21 3 24 1', '#a66537', .9);
  spot(ctx, 21, 4, 1.15, 1.15, '#d48f43');
  fill(ctx, 'M0 0 Q2 -1 4 0 L5 4 Q3 6 1 5Z', '#e5ad5d', ink, .85);
  line(ctx, 'M1 1 L3 1.5', '#fff2bf', .85);
}

function nose(ctx: CanvasRenderingContext2D, rudolph: boolean) {
  if (rudolph) {
    const halo = ctx.createRadialGradient(38, -13, 2, 38, -13, 17);
    halo.addColorStop(0, '#ff7a54bd');
    halo.addColorStop(.4, '#ff503475');
    halo.addColorStop(1, '#ff374200');
    spot(ctx, 38, -13, 17, 17, halo);
    fill(ctx, 'M31 -14 C31 -22 42 -22 45 -16 Q48 -10 41 -7 C35 -6 31 -9 31 -14Z',
      shade(ctx, -21, -7, '#ff9476', '#d81943'), '#691f38', 1.45);
    spot(ctx, 36.5, -16.8, 2.8, 1.9, '#fff1ca');
    spot(ctx, 40, -17, .95, .8, '#ffbf99');
  } else {
    fill(ctx, 'M35 -16 Q40 -19 42 -15 Q44 -11 39 -10 Q35 -10 35 -16Z', '#382a3d', ink, 1);
    spot(ctx, 39, -15.4, 1.5, .8, '#c1a0a4');
  }
}

function paintDeer(ctx: CanvasRenderingContext2D, deer: Reindeer, t: number, reducedMotion: boolean) {
  const stride = reducedMotion ? 0 : Math.sin(t * 10 + deer.phase);
  const offset = reducedMotion ? 0 : Math.cos(t * 10 + deer.phase);
  ctx.scale(deer.direction, 1);
  ctx.rotate(stride * .028 - deer.warning * .067);

  antlers(ctx);
  leg(ctx, -17, 5, -.39 - stride * .34, true, false);
  leg(ctx, 11, 4, -.27 + offset * .33, false, false);
  fill(ctx, 'M-25 1 Q-35 3 -38 -5 Q-31 -9 -22 -5Z', '#ca8454', ink, 1.45);
  fill(ctx, 'M-36 -5 Q-31 -6 -28 -5 L-29 0 Q-34 0 -36 -5Z', '#f0cfaa');

  const fur = shade(ctx, -25, 16, deer.rudolph ? '#eba765' : '#d39264', deer.rudolph ? '#974a41' : '#844950');
  fill(ctx, 'M-27 -5 C-21 -15 -7 -12 2 -13 Q9 -17 10 -22 C14 -30 28 -28 32 -22 L34 -18 Q42 -17 42 -12 C40 -7 30 -5 26 -8 Q24 6 14 12 C0 18 -21 16 -27 10 Q-34 4 -27 -5Z', fur, ink, 1.75);
  fill(ctx, 'M-25 8 C-14 16 7 15 17 9 Q24 3 24 -8 Q33 -5 40 -11 Q40 -17 32 -17 Q23 -16 21 -10 Q18 0 9 4 Q-2 8 -19 7Z',
    shade(ctx, -18, 15, '#fff1cc', '#cf935e'));
  line(ctx, 'M-24 -5 Q-16 -12 -7 -10 M4 -15 Q8 -17 10 -20 M15 -24 Q20 -27 27 -24', '#f5c590', 1.2);

  ctx.save();
  ctx.translate(12, -22);
  ctx.rotate(-.11 + offset * .075);
  fill(ctx, 'M5 -2 C0 -9 -8 -9 -13 -7 Q-10 1 -3 3 Q2 4 5 -2Z', '#c9875a', ink, 1.45);
  fill(ctx, 'M1 -1 Q-6 -7 -10 -6 Q-7 0 -3 1Z', '#e9a099');
  ctx.restore();

  leg(ctx, -17, 7, -.26 + stride * .46, true, true);
  leg(ctx, 10, 7, -.17 - offset * .4, false, true);
  harness(ctx, deer.rudolph);

  spot(ctx, -17.5, -4.7, 1.8, 1.1, '#f6d3a3');
  spot(ctx, -12.8, -5.5, 1.3, .95, '#f6d3a3');
  spot(ctx, -15.4, -1.2, 1.25, .8, '#f6d3a3');
  fill(ctx, 'M21 -18 Q22 -23 27 -22 Q31 -21 30 -17 Q28 -14 22 -15Z', '#fff3d7', '#704334', .95);
  spot(ctx, 27.2, -18.5, 2.05, 2.65, ink);
  spot(ctx, 27.7, -19.55, .8, .9, '#fff7de');
  line(ctx, 'M21 -22 Q24 -25 28 -24 M29 -10 Q33 -8 36 -11', '#633b3d', 1.2);
  spot(ctx, 23.5, -12.5, 2.4, 1.4, deer.rudolph ? '#ed8f76' : '#db9a79');
  nose(ctx, deer.rudolph);
}

function warning(ctx: CanvasRenderingContext2D, progress: number, snowball: boolean) {
  const edge = snowball ? '#dbf6ff' : '#ffe4a0';
  const base = snowball ? '#234e6d' : '#763b2b';
  const diamond = 'M-2 -10 Q0 -12 2 -10 L10 -2 Q12 0 10 2 L2 10 Q0 12 -2 10 L-10 2 Q-12 0 -10 -2Z';
  fill(ctx, diamond, base, ink, 3.7);
  line(ctx, diamond, edge, 1.5 + progress * .55);
  if (snowball) {
    spot(ctx, 0, 0, 4.5, 4.5, edge);
    line(ctx, 'M-2 1 Q0 3 2 1', '#77aaca', .85);
  } else {
    fill(ctx, 'M-4.5 4 Q-7 2 -3.5 .8 Q-5 -1 -2 -2 Q1 -2 1 -4.5 Q5 -3.4 3 -1 Q6 0 4 1.6 Q7 3 4 4Z', edge);
  }
  line(ctx, 'M-4 16 L0 20 L4 16', ink, 3.25);
  line(ctx, 'M-4 16 L0 20 L4 16', edge, 1.25 + progress * .55);
  if (progress > .5) {
    ctx.globalAlpha *= (progress - .5) * 2;
    line(ctx, 'M-4 22 L0 26 L4 22', ink, 3.25);
    line(ctx, 'M-4 22 L0 26 L4 22', edge, 1.5);
  }
}

function snowball(ctx: CanvasRenderingContext2D) {
  fill(ctx, 'M-8 -5 Q-5 -10 0 -9 Q6 -10 8 -5 Q11 -1 8 4 Q6 9 1 9 Q-4 10 -7 6 Q-11 3 -9 -2Z',
    shade(ctx, -8, 10, '#fffbef', '#9ecce3'), '#314769', 1.55);
  fill(ctx, 'M-7 4 Q-3 7 2 4 Q6 2 6 -3 Q10 1 7 4 Q4 10 -2 8Z', '#72a8cc');
  line(ctx, 'M-6 -3 Q-4 -7 -1 -6 M2 -7 L4 -6', '#ffffff', 1.5);
  spot(ctx, -2, 2, 1.6, 1.05, '#80b4d2');
  spot(ctx, 2.8, -1, 1.15, .85, '#a4cde0');
}

function poop(ctx: CanvasRenderingContext2D) {
  fill(ctx, 'M-6 7 C-10 6 -8 2 -5 2 Q-7 -1 -2 -2 Q-3 -4 0 -5 Q2 -6 1 -9 Q7 -8 4 -3 Q8 -2 5 1 C10 2 10 6 6 7 Q1 9 -6 7Z',
    shade(ctx, -8, 8, '#ce875b', '#7c443f'), '#3f2837', 1.5);
  line(ctx, 'M-4 3 Q0 5 5 2 M-2 -1 Q0 0 3 -1', '#663744', 1.15);
  line(ctx, 'M-5 5 Q-3 6 -1 6 M-1 -4 L1 -5', '#efb883', 1.2);
}

export function paintWinterTraffic(
  ctx: CanvasRenderingContext2D,
  reindeer: readonly Reindeer[],
  drops: readonly WinterDrop[],
  cameraX: number,
  width: number,
  t: number,
  reducedMotion: boolean,
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const drop of drops) {
    const x = drop.x - cameraX;
    if (x < -12 || x > width + 12) continue;
    ctx.save();
    ctx.translate(x, drop.y);
    if (drop.kind === 'snowball') {
      if (!reducedMotion) ctx.rotate(drop.rotation);
      snowball(ctx);
    } else {
      if (!reducedMotion) ctx.rotate(Math.sin(drop.rotation * 2) * .18);
      poop(ctx);
    }
    ctx.restore();
  }
  for (const deer of reindeer) {
    const x = deer.x - cameraX;
    if (x < -60 || x > width + 60) continue;
    ctx.save();
    ctx.translate(x, deer.y);
    paintDeer(ctx, deer, t, reducedMotion);
    ctx.restore();
    if (deer.warning > 0) {
      ctx.save();
      ctx.translate(x, deer.y + 31);
      warning(ctx, deer.warning, deer.dropKind === 'snowball');
      ctx.restore();
    }
  }
  ctx.restore();
}
