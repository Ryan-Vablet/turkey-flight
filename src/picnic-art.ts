import { grannyWelcomeX } from './celebration';
import { COTTAGE_DOOR_OFFSET, COTTAGE_DOOR_RISE, LAWN_X } from './route-art';

const cottageDoorX = LAWN_X + COTTAGE_DOOR_OFFSET;
const tau = 2 * Math.PI;

function ease(start: number, end: number, time: number) {
  const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

// Measured against the planted feet. Positive taps extend toward Granny.
interface DancePose {
  slide: number;
  hop: number;
  tilt: number;
  fan: number;
  wing: number;
  nearFoot: number;
  farFoot: number;
  grin: number;
}

const beats: ReadonlyArray<readonly [number, DancePose]> = [
  [0,    { slide: 0, hop: 0, tilt: 0, fan: 0, wing: 0, nearFoot: 0, farFoot: 0, grin: 0 }],
  [0.16, { slide: -3, hop: -3, tilt: .08, fan: -.13, wing: .18, nearFoot: 0, farFoot: 0, grin: .35 }],
  [0.4,  { slide: 3, hop: 3, tilt: -.09, fan: .12, wing: .63, nearFoot: 13, farFoot: 0, grin: .7 }],
  [0.58, { slide: 6, hop: 0, tilt: .08, fan: .08, wing: .25, nearFoot: 8, farFoot: 0, grin: .45 }],
  [0.81, { slide: -5, hop: 5, tilt: -.16, fan: .18, wing: .7, nearFoot: 0, farFoot: -14, grin: .9 }],
  [1.01, { slide: -7, hop: -2, tilt: .13, fan: -.2, wing: .05, nearFoot: 0, farFoot: -6, grin: .5 }],
  [1.24, { slide: 0, hop: 19, tilt: -.14, fan: .28, wing: 1.38, nearFoot: 9, farFoot: -7, grin: 1 }],
  [1.47, { slide: 4, hop: -2, tilt: .09, fan: -.09, wing: .16, nearFoot: 0, farFoot: 0, grin: .56 }],
  [1.71, { slide: 7, hop: 4, tilt: -.11, fan: .2, wing: 1.05, nearFoot: 17, farFoot: 0, grin: .9 }],
  [1.89, { slide: 8, hop: 0, tilt: .09, fan: .05, wing: .58, nearFoot: 11, farFoot: 0, grin: .68 }],
  [2.1,  { slide: 1, hop: -3, tilt: .15, fan: -.16, wing: .03, nearFoot: 0, farFoot: 0, grin: .58 }],
  [2.29, { slide: -3, hop: 15, tilt: -.19, fan: .32, wing: 1.2, nearFoot: 6, farFoot: -10, grin: 1 }],
  [2.52, { slide: 0, hop: -3, tilt: .11, fan: -.08, wing: .32, nearFoot: 0, farFoot: 0, grin: .6 }],
  [2.88, { slide: 0, hop: 0, tilt: -.09, fan: .18, wing: .59, nearFoot: 0, farFoot: 0, grin: .85 }],
];

const proudPose = beats[beats.length - 1][1];

export function turkeyDance(time: number): DancePose {
  const next = beats.findIndex(([at]) => at > time);
  if (next < 1) return proudPose;
  const [start, lower] = beats[next - 1];
  const [end, upper] = beats[next];
  const weight = ease(start, end, time);
  const between = (key: keyof DancePose) => lower[key] + (upper[key] - lower[key]) * weight;
  return {
    slide: between('slide'),
    hop: between('hop'),
    tilt: between('tilt'),
    fan: between('fan'),
    wing: between('wing'),
    nearFoot: between('nearFoot'),
    farFoot: between('farFoot'),
    grin: between('grin'),
  };
}

export function facingCottage(turkeyX: number) {
  return turkeyX > cottageDoorX ? -1 : 1;
}

export function cottageDoorOpen(time: number) {
  return ease(0.02, 0.36, time) * (1 - 0.78 * ease(0.96, 1.52, time));
}

const ink = '#573743';
const shapes = new Map<string, Path2D>();

function shape(data: string) {
  let path = shapes.get(data);
  if (!path) {
    path = new Path2D(data);
    shapes.set(data, path);
  }
  return path;
}

function fill(ctx: CanvasRenderingContext2D, data: string, color: string | CanvasGradient, border?: string, width = 1.35) {
  const path = shape(data);
  ctx.fillStyle = color;
  ctx.fill(path);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

function stroke(ctx: CanvasRenderingContext2D, data: string, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(shape(data));
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function shade(ctx: CanvasRenderingContext2D, top: number, bottom: number, light: string, dark: string) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  return gradient;
}

function paintPie(ctx: CanvasRenderingContext2D, x: number, y: number, offer: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-offer * 0.08);
  oval(ctx, 0, 5, 21, 5.4, '#f3d59b');
  fill(ctx, 'M-21 4 Q0 9 21 4 Q20 10 0 11 Q-20 10 -21 4Z', '#577b72', '#4d4939', 1);
  stroke(ctx, 'M-18 6 Q0 12 18 6', '#b1c1a1', 1);
  fill(ctx, 'M-18 -2 Q0 -5 18 -2 L15 4 C9 9 -10 9 -15 4Z', shade(ctx, -2, 8, '#c37531', '#a9542c'), '#824528', 1.1);
  const crust = 'M-19 -.6 Q-19 -2.7 -16.7 -3 Q-16.8 -5.5 -13 -5 Q-12.8 -7 -9 -6.5 Q-6.4 -8.7 -3.4 -7.5 Q0 -9 3.7 -7.7 Q7.1 -9 9.7 -6.8 Q13.5 -7.5 14.1 -5.1 Q17.5 -5.5 17.4 -3.3 Q20 -2.6 19.2 .1 Q19.2 2.4 16.5 2.8 Q15.7 5.1 12.1 4.9 Q10.4 6.7 7.3 6 Q4.5 7.6 1 6.6 Q-2 7.7 -5 6.3 Q-8.9 7.4 -11.2 5.8 Q-15.1 5.6 -15.9 3.4 Q-19.4 3 -19 -.6Z';
  fill(ctx, crust, shade(ctx, -8, 8, '#ffd78e', '#d99046'), '#91482e', 0.95);
  oval(ctx, 0.2, -0.7, 15.1, 4.8, shade(ctx, -5, 4, '#f3a54c', '#c25428'));
  stroke(ctx, 'M-14 -.5 Q-9 -4.6 4 -4.5 M-12 4 L-10 5.3 M-6 5.2 L-5 6.4 M1 5.2 L1.7 6.8 M7.3 4.8 L7.8 5.9 M13.2 3.4 L13.8 4.4', '#ffe1a1', 1.05);
  fill(ctx, 'M-4 -1 Q-4 -3.5 -1.2 -4 Q-.4 -5.5 1 -7.3 Q1.5 -5.4 3.6 -4 Q5.4 -3 4.1 -1.3 Q.4 .5 -4 -1Z', '#fff2cb', '#e2a56f', 0.65);
  stroke(ctx, 'M-1.2 -2.5 Q2 -2.2 2.4 -4.8', '#edd2a5', 0.95);
  ctx.restore();
}

export function paintGranny(ctx: CanvasRenderingContext2D, turkeyX: number, cameraX: number, ground: number, time: number) {
  if (time < 0.14) return;
  const side = facingCottage(turkeyX);
  const destination = grannyWelcomeX(turkeyX, cottageDoorX);
  const exit = ease(0.14, 0.55, time);
  const walk = ease(0.27, 2.48, time);
  const depth = ease(0.27, 1.48, time);
  const offer = ease(2.19, 2.92, time);
  const distance = destination - cottageDoorX;
  const step = (time - 0.23) * (2.3 + Math.abs(distance) * 0.0035) * tau;
  const stride = ease(0.29, 0.53, time) * (1 - ease(2.22, 2.48, time));
  const left = Math.sin(step) * 7.5 * stride;
  const scale = 0.37 + 0.63 * depth;
  const screenDoor = cottageDoorX - cameraX;
  // Give her room to clear the steps before walking back toward a close landing.
  const around = Math.max(0, side * distance) * .56 * Math.sin(Math.PI * walk);
  const x = screenDoor + distance * walk + around * side - 2 * (1 - exit);
  const y = ground - (COTTAGE_DOOR_RISE + 2) * (1 - depth);
  const look = -side;
  const hands = '#e8a17b';

  ctx.save();
  ctx.globalAlpha *= ease(0.14, 0.32, time);
  if (time < 0.35) {
    ctx.beginPath();
    ctx.rect(screenDoor - 8.3, ground - COTTAGE_DOOR_RISE - 34, 16.2, 34.8);
    ctx.clip();
  }
  if (depth > 0.02) {
    oval(ctx, x + 4 * scale, y + 3, 22 * scale, 4.3 * scale, '#553c3a35');
    oval(ctx, x + 1 * scale, y + 1, 14 * scale, 2.1 * scale, '#553c3a40');
  }
  ctx.translate(x, y);
  ctx.scale(look * scale, scale);

  for (const foot of [-1, 1]) {
    const swing = left * foot;
    ctx.save();
    ctx.translate(foot * 7 + swing, -Math.max(0, swing) * 0.38);
    fill(ctx, 'M-3.3 -14 L3 -14 L3 -4 L-3 -4Z', foot < 0 ? '#b58c69' : '#e0b486', ink, 0.9);
    fill(ctx, 'M-4 -5 L2 -5 Q4.5 -3 7 -3 Q11 -2 9.7 .2 Q2 2.1 -4 .8Z', foot < 0 ? '#543c3d' : '#6b4544', ink, 1.1);
    stroke(ctx, 'M2.7 -3 Q5 -3 7 -2.5', '#af7f62', 0.8);
    ctx.restore();
  }

  ctx.translate(0, -Math.abs(left) * 0.21);
  fill(ctx, 'M-8 -46 Q-11 -35 -14 -24 Q-17 -16 -19 -12 Q-3 -4 15 -11 Q17 -18 13 -30 L9 -49Z', shade(ctx, -47, -8, '#598677', '#345c55'), ink, 1.55);
  stroke(ctx, 'M-15 -13 Q-10 -10 -5 -10 M8 -28 Q12 -20 12 -13', '#91a18a', 1);
  fill(ctx, 'M-7 -37 Q1 -33 8 -38 Q8 -25 12 -15 Q0 -8 -12 -13 Q-8 -24 -7 -37Z', '#f3d7a4', '#ae8364', 1);
  stroke(ctx, 'M-7 -33 Q.5 -31 7 -34 M-8 -16 Q1 -12 9 -17', '#c4916d', 0.9);
  fill(ctx, 'M1 -23 Q4 -22 8 -23 L9 -17 Q4 -15 2 -17Z', '#e8c18d', '#bd8b68', 0.8);
  stroke(ctx, 'M-8 -31 Q-3 -35 6 -33', '#fff1c9', 1.25);
  fill(ctx, 'M-7 -57 Q-18 -57 -17 -48 L-15 -40 Q-12 -34 -5 -38 Q1 -35 10 -38 L12 -54 Q9 -58 -7 -57Z', shade(ctx, -58, -36, '#b65e52', '#8d484b'), ink);
  fill(ctx, 'M-11 -55 Q-6 -52 -3 -49 L-1 -54 L4 -50 Q10 -52 10 -55 Q2 -60 -11 -55Z', '#f9dfac', '#a47157', 0.9);
  oval(ctx, -1, -47, 1.4, 1.4, '#f2cc89');
  fill(ctx, 'M-6 -62 L-5 -54 Q-1 -51 4 -55 L5 -63Z', '#d08465', ink, 0.9);

  fill(ctx, 'M-14 -68 C-21 -69 -24 -78 -19 -82 C-19 -88 -10 -91 -5 -87 C2 -86 2 -77 -1 -73Z', shade(ctx, -90, -66, '#fcdfbe', '#ad938b'), ink, 1.55);
  stroke(ctx, 'M-20 -78 Q-18 -84 -12 -85 M-16 -74 Q-15 -80 -8 -83 M-14 -87 Q-9 -89 -6 -86', '#fff0cd', 1.5);
  fill(ctx, 'M-16 -71 C-18 -80 -9 -86 1 -85 C11 -85 17 -78 16 -70 Q21 -67 17 -64 L13 -63 Q13 -54 4 -54 C-5 -54 -9 -58 -11 -63 Q-17 -63 -16 -71Z', shade(ctx, -84, -54, '#ffc69b', '#e29779'), ink, 1.45);
  fill(ctx, 'M-17 -68 C-22 -76 -16 -83 -11 -85 C-3 -90 9 -87 14 -81 Q17 -77 15 -74 Q11 -78 7 -79 C4 -75 -3 -73 -8 -73 Q-8 -67 -13 -64 Q-15 -64 -17 -68Z', shade(ctx, -88, -64, '#ffe5c5', '#b29790'), ink, 1.25);
  stroke(ctx, 'M-14 -77 Q-7 -84 1 -84 M-13 -73 Q-3 -76 1 -81 M6 -82 Q11 -82 13 -77', '#fff1ce', 1.4);
  oval(ctx, -9, -66.5, 3.7, 3.9, '#eda882');
  stroke(ctx, 'M-10.7 -66 Q-9.8 -69 -7.9 -66', '#af6555', 1);
  oval(ctx, -8.7, -63.6, 1.7, 1.9, '#ffd987');
  oval(ctx, 6.4, -65, 4.6, 2.4, '#d9776c');
  stroke(ctx, 'M-5 -71 L.2 -72 M10 -71.7 L13 -71.4', '#66454a', 1.2);
  stroke(ctx, 'M.1 -71.6 C.1 -76.5 8.4 -76.3 9.6 -73.7 C12.7 -76.2 17 -75.9 17.6 -72.8 C18.4 -69.1 12.6 -66.9 10.8 -71 Q9.9 -68.8 6.3 -68.6 Q1.4 -68.3 .1 -71.6Z', '#835941', 1.15);
  stroke(ctx, 'M2.5 -71.6 Q4.4 -74.7 6.8 -71.5 M12.2 -72.3 Q13.7 -74.2 15.1 -72.4', '#573743', 1.25);
  fill(ctx, 'M2.7 -63 Q8.2 -60.7 13.6 -64 Q12.7 -57.8 7.9 -57.6 Q4 -58 2.7 -63Z', '#783f44', '#683c42', 0.85);
  fill(ctx, 'M4.2 -62.5 Q8.7 -61.2 12.3 -63.1 L11.1 -61 Q7.3 -59.6 5.4 -61Z', '#fff1cd');
  stroke(ctx, 'M9.3 -67 Q12.4 -66.3 13.7 -68', '#b96c58', 0.95);

  // Both hands follow the plate while the elbows stay anchored to the sleeves.
  const raise = 3 - offer * 9;
  const plateX = 20 - offer * 2;
  ctx.beginPath();
  ctx.moveTo(5, -49);
  ctx.quadraticCurveTo(11, -50, 15, -44 + raise * .46);
  ctx.quadraticCurveTo(22, -42 + raise, plateX + 4, -42 + raise);
  ctx.quadraticCurveTo(plateX + 10, -38 + raise, plateX + 4, -36 + raise);
  ctx.quadraticCurveTo(12, -36 + raise, 8, -40);
  ctx.closePath();
  ctx.fillStyle = '#c88063';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = ink;
  ctx.stroke();
  paintPie(ctx, plateX, -44 + raise, offer);
  ctx.beginPath();
  ctx.moveTo(-9, -47);
  ctx.quadraticCurveTo(-4, -43 + raise * .14, 3, -40 + raise * .6);
  ctx.quadraticCurveTo(plateX - 9, -43 + raise, plateX - 5, -39 + raise);
  ctx.quadraticCurveTo(plateX, -34 + raise, plateX - 8, -34 + raise);
  ctx.quadraticCurveTo(0, -34 + raise * .65, -8, -38);
  ctx.quadraticCurveTo(-12, -41, -9, -47);
  ctx.fillStyle = hands;
  ctx.fill();
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.restore();
}
