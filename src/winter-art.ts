import { START_X, type HayBale } from './flight-model';
import { WORLD_UNITS_PER_METRE, type Stage } from './stage';
import { grannyWelcomeX } from './celebration';
import { LAWN_X, paintGrannyCottage, paintLandingLawn, paintMeadow } from './route-art';

const ink = '#29263f';
const snow = '#edf2df';
const brass = '#f6c37e';
const turn = Math.PI * 2;
const shapes = new Map<string, Path2D>();

export const WORKSHOP_DOOR_OFFSET = 43;

interface WinterView {
  stage: Stage;
  width: number;
  height: number;
  sky: number;
  ground: number;
  cameraX: number;
  x?: number;
  t: number;
  reducedMotion: boolean;
  celebrationTime: number | null;
}

function shape(data: string) {
  let cached = shapes.get(data);
  if (!cached) {
    cached = new Path2D(data);
    shapes.set(data, cached);
  }
  return cached;
}

function fill(ctx: CanvasRenderingContext2D, data: string, color: string | CanvasGradient, border?: string, weight = 1.2) {
  const path = shape(data);
  ctx.fillStyle = color;
  ctx.fill(path);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = weight;
    ctx.stroke(path);
  }
}

function line(ctx: CanvasRenderingContext2D, data: string | Path2D, color: string, weight = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke(typeof data === 'string' ? shape(data) : data);
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, turn);
  ctx.fillStyle = color;
  ctx.fill();
}

function shade(ctx: CanvasRenderingContext2D, top: number, bottom: number, stops: ReadonlyArray<readonly [number, string]>) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color);
  halo.addColorStop(1, '#fff0ca00');
  oval(ctx, x, y, radius, radius, halo);
}

function seeded(n: number) {
  const fraction = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return fraction - Math.floor(fraction);
}

function ease(start: number, end: number, time: number) {
  const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

function tint(warm: number, cold: number, amount: number, alpha = 1) {
  const red = Math.round((warm >> 16) + ((cold >> 16) - (warm >> 16)) * amount);
  const green = Math.round(((warm >> 8) & 255) + (((cold >> 8) & 255) - ((warm >> 8) & 255)) * amount);
  const blue = Math.round((warm & 255) + ((cold & 255) - (warm & 255)) * amount);
  return `rgba(${red},${green},${blue},${alpha})`;
}

function routeMetres(x: number) {
  return (x - START_X) / WORLD_UNITS_PER_METRE;
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  fill(ctx, 'M0 -1 Q.08 -.17 .68 0 Q.1 .12 0 1 Q-.1 .1 -.68 0 Q-.1 -.14 0 -1Z', color);
  ctx.restore();
}

function pine(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, light: string,
  mirrored = false, frost = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirrored ? -size : size, size);
  fill(ctx, 'M-1 -27 L3 -27 L5 1 L-5 1Z', color);
  fill(ctx, 'M0 -92 Q6 -74 13 -71 L8 -69 Q13 -61 20 -58 L13 -57 Q19 -48 27 -44 L19 -42 Q25 -34 35 -30 Q30 -24 23 -27 Q28 -20 38 -16 Q29 -10 15 -13 Q6 -7 -5 -11 Q-24 -7 -38 -15 Q-26 -23 -24 -28 Q-32 -25 -34 -29 Q-22 -38 -19 -44 L-25 -44 Q-13 -54 -13 -58 L-20 -57 Q-9 -65 -7 -70 L-13 -69 Q-4 -79 0 -92Z', color);
  if (light && frost > 0) {
    ctx.globalAlpha *= frost;
    fill(ctx, 'M0 -92 Q5 -76 13 -71 Q2 -68 -1 -75 Q-8 -70 -13 -69 Q-5 -78 0 -92Z M-7 -70 Q-3 -66 7 -67 Q12 -63 20 -58 Q10 -54 1 -60 Q-8 -55 -20 -57 Q-12 -61 -7 -70Z M-15 -53 Q-4 -52 2 -55 Q14 -49 18 -51 Q21 -48 27 -44 Q17 -40 5 -45 Q-7 -40 -25 -44 Q-19 -47 -15 -53Z M-24 -35 Q-12 -35 1 -40 Q14 -32 26 -36 Q30 -33 35 -30 Q27 -24 13 -29 Q4 -27 -1 -30 Q-13 -25 -34 -29 Q-29 -31 -24 -35Z M-27 -22 Q-11 -20 -2 -25 Q8 -21 18 -23 Q23 -22 27 -23 Q33 -18 38 -16 Q28 -12 19 -16 Q6 -11 -5 -15 Q-19 -11 -38 -15 Q-30 -19 -27 -22Z', light);
    line(ctx, 'M-14 -31 Q-7 -32 -3 -33 M6 -15 L13 -17 M-18 -19 L-10 -20 M3 -65 L7 -63', '#eff6e371', 1.3);
  }
  ctx.restore();
}

function deciduous(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, frost: number, night: number, amber: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const bark = tint(0x694e3a, 0x445064, night);
  fill(ctx, 'M-3 1 Q-1 -13 -3 -23 L-10 -40 L-6 -42 L-1 -31 L2 -55 L5 -57 L5 -30 L14 -44 L17 -44 L8 -22 L3 -9 L4 0Z', bark);
  line(ctx, 'M0 -20 Q-9 -29 -16 -32 L-22 -44 M3 -34 L12 -47 L12 -53 M4 -43 L-1 -51 L-3 -58 M9 -27 L19 -34 L24 -44', bark, 2.4);
  ctx.globalAlpha *= 1 - .77 * frost;
  const leaf = tint(amber ? 0xad7348 : 0x9c5750, 0x6d6773, frost);
  fill(ctx, 'M-19 -24 C-27 -25 -31 -38 -24 -43 C-26 -52 -20 -59 -13 -58 C-14 -69 1 -76 10 -67 C19 -68 25 -60 22 -53 C31 -51 34 -40 27 -35 C28 -25 18 -21 11 -25 C5 -18 -8 -19 -12 -27Z', leaf);
  fill(ctx, 'M-22 -40 C-26 -47 -19 -55 -12 -54 C-10 -65 1 -69 10 -64 C14 -58 8 -53 2 -52 C3 -45 -7 -40 -11 -44 C-15 -38 -21 -36 -22 -40Z',
    tint(amber ? 0xe6b273 : 0xc98561, 0xaaa0a3, frost));
  line(ctx, 'M-18 -46 Q-18 -50 -14 -51 M-3 -59 Q.5 -62 5 -61 M18 -48 Q23 -47 25 -43', tint(0xf0c889, 0xd6dedb, frost), 1.35);
  ctx.restore();
}

function woodland(ctx: CanvasRenderingContext2D, view: WinterView, frost: number, snowpack: number, night: number) {
  const { width, ground, cameraX } = view;
  const offset = cameraX * .56;
  const spacing = 69;
  const evergreen = tint(0x63694a, 0x285164, night);
  const light = tint(0xc9d5b4, 0xb3c9d9, snowpack);
  for (let i = Math.floor((offset - 70) / spacing); i < (offset + width + 70) / spacing; i++) {
    const u = i * spacing + seeded(i + 568) * spacing * .85;
    const x = u - offset;
    const growth = ease(50, 238, routeMetres(cameraX + x));
    if (growth <= 0) continue;
    const size = .58 * (.48 + seeded(i + 33) * .78);
    const y = ground - 23 + Math.sin(u / 99) * 6;
    const broadleaf = seeded(i + 94) > .38;
    if (broadleaf && snowpack === 1) continue;
    ctx.save();
    ctx.globalAlpha *= growth * (broadleaf ? 1 - snowpack : .75 + .25 * snowpack);
    if (broadleaf) deciduous(ctx, x, y, size * 1.1, frost, night, i % 2 === 0);
    else pine(ctx, x, y, size, evergreen, light, i % 2 === 0, frost);
    ctx.restore();
  }
}

function aurora(ctx: CanvasRenderingContext2D, view: WinterView) {
  const { width, sky, cameraX, reducedMotion, t } = view;
  const shift = cameraX * .12;
  const drift = reducedMotion ? 0 : Math.sin(t * .35) * 5;
  const baseline = Math.min(99, sky * .11 + 96);
  const wave = (x: number) => 27 * Math.sin((x + shift) / 112) + 15 * Math.sin((x + shift) / 47);

  for (const [offset, lift, color] of [[-10, 62, '#73e3c88f'], [21, 48, '#bbbedc72'], [9, 32, '#92ddc598']] as const) {
    const groundY = baseline + offset + drift;
    const ribbon = new Path2D();
    for (let x = -10; x <= width + 13; x += 7) {
      ribbon.lineTo(x, groundY + wave(x));
    }
    for (let x = width + 13; x >= -16; x -= 7) {
      const y = groundY + wave(x - 22) - lift - 14 * Math.sin((x + shift) / 83);
      ribbon.lineTo(x - 17, y);
    }
    ribbon.closePath();
    ctx.fillStyle = shade(ctx, groundY - lift - 22, groundY + 43,
      [[0, '#78cae400'], [.43, '#89d1d22c'], [.78, color], [1, '#b8e5c100']]);
    ctx.fill(ribbon);
  }
  const threads = new Path2D();
  for (let i = Math.floor(shift / 4); i < (shift + width + 16) / 4; i++) {
    const x = i * 4 - shift;
    const y = baseline + drift + wave(x);
    threads.moveTo(x, y - 6);
    threads.quadraticCurveTo(x - 1, y - 10, x - 9, y - 19 - seeded(i + 41) * 37);
  }
  line(ctx, threads, '#c0ffdb20', .65);
}

function mountains(ctx: CanvasRenderingContext2D, view: WinterView) {
  const { width, height, ground, cameraX } = view;
  const layers = [
    { speed: .15, rise: 95, size: .76, shade: '#566583', ice: '#9198a7', dark: '#646f94' },
    { speed: .25, rise: 63, size: 1.06, shade: '#434d70', ice: '#a3a8be', dark: '#637596' },
  ];
  for (const layer of layers) {
    const offset = cameraX * layer.speed;
    const depth = ground - layer.rise;
    ctx.fillStyle = layer.shade;
    ctx.fillRect(0, depth + 2, width, height - depth);
    for (let i = Math.floor((offset - 166) / 158); i < (offset + width + 170) / 158; i++) {
      ctx.save();
      ctx.translate(i * 158 + seeded(i + 6) * 81 - offset, depth + (seeded(i + 12) - .5) * 14);
      const scale = layer.size * (.75 + seeded(i + 63) * .5);
      ctx.scale((i % 2 ? -1 : 1) * scale, scale);
      fill(ctx, 'M-153 17 L-116 3 L-99 -8 L-75 -15 L-54 -42 L-37 -33 L-26 -45 L-9 -53 L14 -74 L25 -68 L52 -38 L72 -34 L98 -12 L118 -8 L149 18Z', layer.shade);
      fill(ctx, 'M-75 -15 L-54 -42 L-43 -36 L-53 -29 L-49 -26 L-65 -18 L-63 -22Z M-40 -31 L-26 -45 L-9 -53 L14 -74 L25 -68 L52 -38 L34 -44 L28 -51 L23 -51 L20 -58 L15 -55 L11 -45 L8 -51 L1 -41 L-12 -38 L-25 -26 L-23 -34Z', layer.ice);
      fill(ctx, 'M14 -74 L25 -68 L52 -38 L72 -34 L98 -12 L128 -3 L149 18 L46 13 L53 -1 L35 -14 L39 -23 L24 -35 L25 -47 L19 -50 L20 -59Z', layer.dark);
      fill(ctx, 'M-42 -21 L-23 -32 L-18 -29 L-25 -20 L-22 -14 L-49 -11 L-43 -15 L-48 -16Z M-4 -36 L8 -51 L11 -45 L7 -32 L-3 -21 L-9 -21Z', layer.dark);
      line(ctx, 'M-82 -2 L-72 -7 L-59 -8 M-10 -8 L4 -20 M12 -27 L14 -36 M42 -9 L53 -5 L57 0', '#c3c5ce36', 1.15);
      ctx.restore();
    }
  }
}

function drift(ctx: CanvasRenderingContext2D, view: WinterView, speed: number, level: number, amplitude: number, color: string | CanvasGradient) {
  const { width, height, cameraX } = view;
  const offset = cameraX * speed;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + 18; x += 9) {
    const u = x + offset;
    ctx.lineTo(x, level + Math.sin(u / 99) * amplitude + Math.cos(u / 183) * amplitude * .6);
  }
  ctx.lineTo(width + 18, height);
  ctx.fillStyle = color;
  ctx.fill();
}

function pines(ctx: CanvasRenderingContext2D, view: WinterView, speed: number, spacing: number, level: number, sizes: number, color: string, cap = '') {
  const { width, cameraX } = view;
  const offset = cameraX * speed;
  for (let i = Math.floor((offset - 130) / spacing); i < (offset + width + 130) / spacing; i++) {
    const u = i * spacing + seeded(i + 568) * spacing * .85;
    const scale = sizes * (.48 + seeded(i + 33) * .78);
    pine(ctx, u - offset, level + Math.sin(u / 99) * 6, scale, color, cap, i % 2 === 0);
  }
}

function fallbackCottage(ctx: CanvasRenderingContext2D, x: number, ground: number, time: number) {
  ctx.save();
  ctx.translate(x, ground - 13);
  oval(ctx, 17, 3, 79, 13, '#70492e58');
  oval(ctx, -31, 7, 40, 8, '#efc88785');
  deciduous(ctx, 71, 0, 1.47, 0, 0, true);
  deciduous(ctx, -72, 2, 1.02, 0, 0, false);
  fill(ctx, 'M-57 -5 V-62 L-18 -93 L19 -58 L76 -63 V-3 Q29 3 -9 2Z',
    shade(ctx, -93, 0, [[0, '#d19c75'], [.49, '#a1615f'], [1, '#634456']]), ink, 1.9);
  fill(ctx, 'M18 -56 L75 -62 L75 -5 L16 -3Z', '#69475b', ink);
  fill(ctx, 'M-57 -6 V-57 L-19 -86 L18 -56 L16 -5Z', '#ab695d');
  line(ctx, 'M-54 -45 L16 -43 M-54 -35 L16 -32 M-54 -22 L16 -20 M-53 -10 L16 -9 M19 -45 L74 -47 M19 -34 L74 -37 M19 -22 L74 -25 M19 -12 L74 -14', '#603949a0');
  fill(ctx, 'M38 -78 L36 -114 L51 -113 L52 -71Z', '#845b62', ink, 1.4);
  line(ctx, 'M39 -103 L51 -103 M39 -93 L50 -93 M45 -103 L45 -96 M45 -93 L45 -87', '#4c3f57', .85);
  fill(ctx, 'M32 -112 L33 -119 Q44 -123 56 -118 L54 -110 Q43 -109 32 -112Z', '#a66d55', '#673e42', 1.4);
  fill(ctx, 'M-65 -60 Q-47 -71 -25 -100 L-18 -106 L34 -108 L85 -63 L75 -55 L21 -57 L-18 -91 Q-35 -72 -55 -53Z', '#394259', ink, 2);
  fill(ctx, 'M-65 -64 Q-49 -74 -25 -103 Q-21 -111 -15 -108 Q8 -114 35 -112 L83 -68 Q91 -61 82 -59 Q67 -63 55 -61 Q36 -61 25 -61 Q16 -61 10 -70 Q-4 -86 -17 -98 Q-32 -80 -46 -69 Q-58 -58 -65 -61Z',
    shade(ctx, -113, -60, [[0, '#bc7450'], [.48, '#a85c46'], [1, '#774738']]), '#653c45', 1.2);
  line(ctx, 'M-16 -105 Q1 -109 31 -109 M22 -92 Q37 -80 54 -71 M-49 -75 Q-42 -79 -37 -85 M45 -71 Q61 -67 67 -67', '#e7ab708f', 1.25);
  fill(ctx, 'M-16 -72 A7 7 0 1 1 -15.99 -72Z', '#f9d998', '#683e4a', 2.3);
  line(ctx, 'M-23 -65 H-9 M-16 -71 V-57', '#764753', 1);
  amberWindow(ctx, -39, -33, .78);
  amberWindow(ctx, 49, -33, 1);
  fill(ctx, 'M-15 -5 L-14 -35 Q-5 -45 4 -35 V-4Z', '#283e45', '#633c49', 2);
  line(ctx, 'M-10 -5 V-34 M-4 -5 V-37 M1 -5 V-35', '#77aaa6', .8);
  oval(ctx, -.5, -18, 1.45, 1.55, brass);
  fill(ctx, 'M-18 -4 L7 -4 L11 2 L-22 2Z', '#c99b6b', '#826245', 1.1);
  line(ctx, 'M-2 -30 V-34', brass, .9);
  for (let i = 0; i < 6; i++) {
    const smokeAge = ((time * 8 + i * 8) % 55) / 55;
    oval(ctx, 44 + 28 * smokeAge + Math.sin(i) * 4 - 4, -120 - 51 * smokeAge,
      3 + smokeAge * 12, 1.7 + smokeAge * 6, `rgba(228,223,233,${(1 - smokeAge) * .17})`);
  }
  ctx.restore();
}

function amberWindow(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  glow(ctx, 0, 3, 26, '#ffc879aa');
  fill(ctx, 'M-10 13 V-3 Q-10 -12 0 -12 Q10 -12 10 -3 V13Z', shade(ctx, -12, 13, [[0, '#fff4be'], [.54, '#ffcd82'], [1, '#dc806a']]), '#634150', 2.5);
  line(ctx, 'M0 -11 V12 M-9 1 H9', '#8b544b', 1.65);
  line(ctx, 'M-8 -1 Q-9 -4 -6 -7 M2 -9 Q6 -9 7 -5', '#fff6d6', 1);
  line(ctx, 'M-13 13 H13', '#412e47', 3.8);
  line(ctx, 'M-12 12 H12', snow, 1.75);
  ctx.restore();
}

function wreath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  oval(ctx, 0, 0, 9, 9.5, '#285159');
  oval(ctx, 0, 0, 4.3, 4.5, '#522e40');
  line(ctx, 'M-8 4 l-1 -3 m3 5 l-2 -5 m1 -5 l-1 3 m3 -5 l-1 4 m3 -7 l-2 4 m6 -3 l2 4 m2 -4 l2 4 m0 7 l3 -2 m-4 5 l3 -2', '#88b484', 1.8);
  fill(ctx, 'M0 5 Q-8 1 -5 9 Q-3 10 0 7 Q3 10 5 9 Q8 1 0 5Z', '#c46059', '#633950', .8);
  oval(ctx, -.5, 5.8, 1.5, 1.5, '#ed9682');
  ctx.restore();
}

function guidepost(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, footing = '#e1eee5') {
  ctx.save();
  ctx.translate(x, y);
  const half = Math.max(35, label.length * 2.85 + 6);
  line(ctx, 'M0 2 L2 -46', '#443343', 5);
  line(ctx, 'M-.8 0 L1 -45', '#9b7461', 1.3);
  ctx.beginPath();
  ctx.moveTo(-half, -39);
  ctx.quadraticCurveTo(0, -43, half - 6, -39);
  ctx.lineTo(half + 3, -30);
  ctx.lineTo(half - 6, -21);
  ctx.quadraticCurveTo(0, -24, -half, -20);
  ctx.closePath();
  ctx.fillStyle = '#2a5054';
  ctx.fill();
  ctx.strokeStyle = '#eab980';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffedc1';
  ctx.font = '700 11px Barlow, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, -2, -31, half * 1.75);
  oval(ctx, 0, 2, 14, 3.2, footing);
  ctx.restore();
}

function lantern(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  glow(ctx, 5, -34, 25, '#ffc67c95');
  oval(ctx, 0, 1, 8, 2.7, '#7a88a5a0');
  line(ctx, 'M-5 0 V-47 Q-5 -55 3 -54 Q7 -54 7 -48 V-45', '#313745', 2.8);
  line(ctx, 'M-6 0 V-46 Q-6 -53 0 -53', '#bc8e6c', 1);
  fill(ctx, 'M0 -40 H14 L12 -27 H2Z', shade(ctx, -43, -26, [[0, '#fff0b2'], [1, '#f2a772']]), '#5e4655', 1.25);
  fill(ctx, 'M0 -41 Q2 -46 7 -47 Q12 -46 14 -41Z', '#c29668', '#584655', 1.15);
  line(ctx, 'M7 -41 V-27 M0 -26 H14', '#87575d', 1);
  oval(ctx, 3.4, -37.3, 1.1, 1.8, '#fff3bc');
  ctx.restore();
}

function bell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, swing: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(swing);
  line(ctx, 'M0 -2 V4', '#e4b983', 1.45);
  oval(ctx, .9, 15, 2.2, 2.4, '#936446');
  fill(ctx, 'M-8 14 Q-5 10 -5 7 Q-4 1 0 2 Q6 2 5 7 Q6 11 9 14 Q0 17 -8 14Z',
    shade(ctx, 0, 15, [[0, '#ffdf9e'], [.58, '#e2a75e'], [1, '#b87645']]), '#593d49', 1.05);
  line(ctx, 'M-5 13 Q2 15 6 13 M-3 10 Q-3 5 -.4 4', '#fff1bf', .9);
  ctx.restore();
}

function bellPass(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, name: string) {
  ctx.save();
  ctx.translate(x, y);
  oval(ctx, 0, 2, 103, 11, '#405b7761');
  fill(ctx, 'M-72 1 L-70 -32 L-82 -46 L-58 -60 L-51 -72 L-31 -68 L-19 -49 L-18 3Z M25 3 L20 -45 L29 -60 L55 -56 L68 -38 L78 2Z',
    shade(ctx, -60, 3, [[0, '#718397'], [1, '#394661']]), '#3c435d', 1.3);
  fill(ctx, 'M-82 -46 L-58 -60 L-51 -72 L-31 -68 L-22 -55 L-36 -56 L-41 -50 L-54 -55 L-64 -49Z M21 -46 L29 -60 L55 -56 L67 -40 L52 -42 L43 -49 L30 -46Z', '#dfe8da');
  fill(ctx, 'M-60 -48 L-48 -53 L-41 -41 L-48 -26 L-41 -16 L-46 1 L-58 1 L-58 -21 L-64 -31Z M38 -45 L47 -38 L47 -26 L56 -20 L54 -1 L40 -1 L43 -14 L34 -28Z', '#55627e');
  line(ctx, 'M-33 -7 L-29 -31 L-20 -47 M-20 -46 Q3 -60 24 -44 L32 -7', '#333544', 6);
  line(ctx, 'M-35 -10 L-31 -29 L-21 -47 Q3 -63 25 -46 L33 -9', '#a68169', 2);
  line(ctx, 'M-20 -49 Q3 -64 24 -47', '#e9eddd', 3.4);
  bell(ctx, -9, -53, .86, Math.sin(time * 2.2) * .15);
  bell(ctx, 8, -55, .97, Math.sin(time * 2.2 + .8) * .15);
  bell(ctx, 22, -48, .64, Math.sin(time * 2.2 + 1.5) * .17);
  line(ctx, 'M-73 -2 Q-57 -7 -44 -2 M21 1 Q45 -8 75 0', snow, 3.5);
  guidepost(ctx, 104, 6, name);
  lantern(ctx, 71, 4, .7);
  ctx.restore();
}

function gift(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  fill(ctx, 'M-12 -15 L-12 -1 L8 1 L13 -4 L14 -17 L-7 -20Z', color, '#4c3d54', 1.35);
  fill(ctx, 'M8 -12 L14 -17 L13 -4 L8 1Z', '#3d2b4f50');
  fill(ctx, 'M-12 -16 L-7 -20 L14 -17 L8 -12Z', '#ffe9c930');
  fill(ctx, 'M-3 -14 V0 L1 .5 V-13 L7 -18 L2 -19Z', '#f4bb78', '#995d57', .65);
  fill(ctx, 'M2 -16 C-13 -17 -10 -25 -7 -24 Q-2 -24 2 -18 Q6 -28 10 -26 Q17 -22 2 -16Z', '#f4c780', '#995d57', .9);
  line(ctx, 'M-7 -22 Q-4 -22 0 -18 M7 -24 L3 -18', '#fff0bd', .85);
  ctx.restore();
}

function workshop(ctx: CanvasRenderingContext2D, x: number, ground: number, time: number | null, label: string) {
  ctx.save();
  ctx.translate(x, ground - 20);
  oval(ctx, 24, 12, 146, 20, '#5c70884a');
  oval(ctx, 34, 15, 102, 11, '#f2d6b0ad');
  pine(ctx, 104, 6, 1.17, '#254350', '#b7d7ca', true);
  pine(ctx, 132, 11, .76, '#395968', '#d1e2d7');
  pine(ctx, -107, 9, .87, '#264b55', '#bedbd1', true);
  fill(ctx, 'M-90 -1 V-68 L-60 -93 L-37 -71 H74 L99 -51 L101 -1Z',
    shade(ctx, -94, 0, [[0, '#bd7a62'], [.46, '#9c4f54'], [1, '#623f55']]), ink, 2.3);
  fill(ctx, 'M74 -61 L98 -54 L101 -1 H74Z', '#684251', ink, 1.4);
  line(ctx, 'M-86 -53 H-42 M-84 -40 H-29 M-88 -27 H-18 M-88 -14 H-17 M18 -53 H78 M19 -40 H79 M19 -28 H79 M17 -15 H80 M81 -41 L96 -38 M81 -25 L96 -22 M81 -12 L98 -9', '#603649', 1.3);
  fill(ctx, 'M-96 -58 L-66 -97 L-14 -92 L13 -67 L75 -75 L105 -53 L102 -46 L81 -50 L-36 -45Z', '#363b59', ink, 2.1);
  fill(ctx, 'M-98 -61 L-73 -95 Q-68 -104 -61 -101 L-10 -96 L17 -72 L73 -79 Q80 -78 86 -73 L108 -54 Q110 -49 103 -49 Q90 -51 81 -56 L-35 -52Z',
    shade(ctx, -102, -49, [[0,'#fbf1d4'], [.52, '#dceae0'], [1, '#9eb7bc']]), '#4f6980', 1.4);
  line(ctx, 'M-92 -64 L-76 -87 M-64 -98 L-17 -94 M60 -76 Q77 -82 85 -71 L103 -55', '#fff6df', 1.6);
  for (const [wx, size] of [[-67, .86], [37, .95], [64, .98]]) amberWindow(ctx, wx, -29, size);
  fill(ctx, 'M-27 -5 L-27 -87 L0 -111 L27 -84 L27 -5Z',
    shade(ctx, -107, 0, [[0, '#b86d5d'], [.45, '#984954'], [1, '#654251']]), '#4a334d', 2);
  fill(ctx, 'M-35 -82 Q-14 -91 0 -126 Q14 -94 35 -82 Q31 -74 22 -78 Q6 -85 0 -106 Q-12 -81 -26 -77Z',
    shade(ctx, -124, -75, [[0, '#fff0cf'], [.4, '#e4ede2'], [1, '#a8c1c6']]), '#506983', 1.55);
  line(ctx, 'M-26 -82 Q-10 -96 0 -122 Q11 -97 27 -83', '#fff2dc', 1.5);
  fill(ctx, 'M-47 -68 L-30 -65 L29 -65 L47 -69 L43 -50 L-43 -50Z', '#294b51', '#e5b27b', 1.55);
  ctx.font = '700 9px Barlow, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff0bd';
  ctx.fillText(label.toUpperCase(), 0, -58.3, 84);
  wreath(ctx, 0, -85, .79);
  const open = time === null ? 0 : ease(.08, .53, time);
  const opening = 'M-14 -7 V-37 A14 14 0 0 1 14 -37 V-7Z';
  if (open > 0) glow(ctx, 0, -25, 46, '#ffcd7496');
  fill(ctx, opening, '#f4b96f', '#4e303e', 3.4);
  ctx.save();
  ctx.clip(shape(opening));
  fill(ctx, 'M-15 -7 V-47 H15 V-7Z', shade(ctx, -49, -7, [[0, '#fcd578'], [.68, '#fbd3a5'], [1, '#ba7259']]));
  ctx.translate(-open * 12, 0);
  ctx.scale(1 - open * .62, 1);
  fill(ctx, opening, '#2e5053', '#333444', 1.5);
  line(ctx, 'M-10 -9 V-40 M-4 -9 V-48 M3 -9 V-48 M9 -9 V-42', '#88a39b', .85);
  line(ctx, 'M-13 -16 Q0 -18 13 -16', '#c29675', 1.3);
  oval(ctx, 8, -24, 1.55, 1.55, brass);
  ctx.restore();
  fill(ctx, 'M-16 -7 H16 L22 4 H-22Z', '#b5c3be', '#6d7e94', 1.2);
  line(ctx, 'M-18 -3 H18 M-20 3 H20', snow, 1.6);
  line(ctx, 'M-90 -50 Q-67 -45 -31 -49 M31 -49 Q62 -45 89 -52', '#435760', 1);
  for (const [i, bx] of [-86, -77, -67, -58, -49, -39, 34, 44, 54, 64, 74, 84, 91].entries()) {
    const by = -47.5 - ((bx / 49) ** 2) * 1.9;
    const bulb = ['#f8cf83', '#f2a191', '#a2dbb3'][i % 3];
    glow(ctx, bx, by, 7, bulb + '99');
    oval(ctx, bx, by, 1.5, 2.3, bulb);
  }
  gift(ctx, 45, 3, .92, '#ab555e');
  gift(ctx, 61, 6, 1.03, '#447572');
  gift(ctx, 51, -13, .57, '#a68d4e');
  gift(ctx, -39, 5, .78, '#477e78');
  lantern(ctx, -41, 7, .72);
  lantern(ctx, 79, 6, .72);
  ctx.restore();
}

function candyCane(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, direction: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction * scale, scale);
  const cane = 'M0 0 L0 -29 Q0 -37 7 -37 Q14 -37 14 -30';
  oval(ctx, 2, 1, 8.6, 2.5, '#52647e5e');
  line(ctx, cane, '#733c53', 6.8);
  line(ctx, cane, '#fff0da', 4.6);
  ctx.setLineDash([3.25, 4.6]);
  ctx.lineDashOffset = 2;
  line(ctx, cane, '#c7565b', 4.7);
  ctx.setLineDash([]);
  line(ctx, 'M-1.1 -29 Q-1.2 -36 4 -37', '#fff7db', 1.1);
  ctx.restore();
}

function runway(ctx: CanvasRenderingContext2D, x: number, ground: number, width: number, radius: number, bull: number, celebrating: boolean) {
  if (x + radius + 55 < 0 || x - radius - 55 > width) return;
  ctx.save();
  ctx.translate(x, ground);
  oval(ctx, 0, 1, radius + 22, 17.5, '#b7d5d5');
  oval(ctx, 0, 0, radius + 8, 14.3, '#f6eedc');
  ctx.beginPath();
  ctx.ellipse(0, 0, radius + 1, 13.6, 0, 0, turn);
  ctx.strokeStyle = '#b96770';
  ctx.lineWidth = 1.65;
  ctx.setLineDash([8, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  oval(ctx, 0, 0, bull * 2.15, 12.2, '#ca7880');
  oval(ctx, 0, 0, bull * 1.68, 9.8, '#fff0d7');
  oval(ctx, 0, 0, bull, 7.4, '#b95565');
  oval(ctx, 0, 0, bull * .53, 4.25, '#fce7bb');
  oval(ctx, 0, 0, bull * .23, 2.25, '#9f495f');
  for (const direction of [-1, 1]) {
    candyCane(ctx, direction * (radius - 2), -1, 1.11, -direction);
    candyCane(ctx, direction * (radius * .69), -3, .63, -direction);
    candyCane(ctx, direction * (radius * .43), -3, .47, -direction);
    ctx.save();
    ctx.scale(direction, 1);
    line(ctx, 'M93 -4 L82 0 L93 4 M106 -4 L95 0 L106 4', '#b7626c', 2.45);
    ctx.restore();
  }
  if (!celebrating) {
    ctx.translate(0, -5.5);
    line(ctx, 'M0 0 V-46', '#684658', 2.75);
    line(ctx, 'M-.7 -4 V-45', '#f3c181', .8);
    fill(ctx, 'M1 -44 Q16 -50 35 -42 L27 -36 L31 -30 Q14 -38 1 -31Z', '#9b4358', '#633b54', 1.3);
    line(ctx, 'M4 -43 Q16 -46 29 -41 M4 -34 Q12 -39 26 -34', '#e28f89', .8);
    sparkle(ctx, 15, -39.8, 4.15, '#fff2be');
    oval(ctx, 0, -47, 2.85, 2.85, brass);
  }
  ctx.restore();
}

function paintedBackdrop(ctx: CanvasRenderingContext2D, view: WinterView, art: HTMLImageElement) {
  const { width, sky, ground, cameraX, stage } = view;
  const skyHeight = ground + 4 - sky;
  const aspect = art.naturalWidth / art.naturalHeight;
  const tileWidth = Math.max(skyHeight * aspect, width * 1.10);
  const tileHeight = tileWidth / aspect;
  const tileTop = sky - (tileHeight - skyHeight) * .13;
  const backScroll = Math.max(0, Math.min(1, cameraX / (stage.destinationMetres * WORLD_UNITS_PER_METRE)));
  // Pan within one painting so the moon approaches with the terrain without repeating.
  const offset = tileWidth - width - width * .06 * (1 - backScroll);
  ctx.drawImage(art, -offset, tileTop, tileWidth, tileHeight);
}

function illustratedBackdrop(ctx: CanvasRenderingContext2D, view: WinterView) {
  const { width, height, sky, ground, cameraX } = view;
  ctx.fillStyle = shade(ctx, sky, ground, [[0, '#11192e'], [.34, '#263953'], [.68, '#465474'], [.91, '#a192a9'], [1, '#e1b4ba']]);
  ctx.fillRect(0, sky, width, height - sky);
  const moonX = width * .74 - 18 * Math.sin(cameraX / 2700);
  const moonY = Math.min(107, Math.max(32, 80 + sky * .28));
  aurora(ctx, view);
  glow(ctx, moonX, moonY, 78, '#e6dad18d');
  oval(ctx, moonX, moonY, 24, 24, shade(ctx, moonY - 24, moonY + 24, [[0, '#ffedcc'], [1, '#d6d9c8']]));
  oval(ctx, moonX + 9, moonY - 7, 7.5, 5.2, '#a2b3bc3b');
  oval(ctx, moonX - 4, moonY + 5, 11.1, 5.2, '#a6a6aa31');
  oval(ctx, moonX - 13, moonY - 5, 4.4, 4, '#b2b7b144');
  oval(ctx, moonX + 5, moonY + 16, 4.2, 1.8, '#9aafb73d');
  const starOffset = cameraX * .06;
  for (let i = Math.floor((starOffset - 12) / 10); i < (starOffset + width + 12) / 10; i++) {
    const x = i * 10 + seeded(i + 151) * 9 - starOffset;
    const y = 146 - seeded(i + 26) * (146 - sky);
    if (Math.hypot(x - moonX, y - moonY) < 28) continue;
    const bright = seeded(i + 13);
    if (bright > .9) sparkle(ctx, x, y, 1.6 + seeded(i + 65) * 2.35, '#fff4d2d4');
    else oval(ctx, x, y, .48 + bright * .67, .46 + bright * .52, '#f4ebda92');
  }
  mountains(ctx, view);
  pines(ctx, view, .32, 23, ground - 52, .5, '#4e657e');
  drift(ctx, view, .33, ground - 56, 12, '#657e93');
  pines(ctx, view, .43, 38, ground - 43, .59, '#426478', '#95afb7');
  drift(ctx, view, .45, ground - 39, 8, '#a6bcc6');
}

function harvestBackdrop(ctx: CanvasRenderingContext2D, view: WinterView) {
  const { width, height, sky, ground, cameraX } = view;
  ctx.fillStyle = shade(ctx, sky, ground, [[0, '#838fba'], [.43, '#d8b2c0'], [.76, '#efb593'], [1, '#f6d394']]);
  ctx.fillRect(0, sky, width, height - sky);
  const sunX = width * .72 - 24 * Math.sin(cameraX * .0007);
  const sunY = sky + (ground - sky) * .55;
  glow(ctx, sunX, sunY, 115, '#ffedbfb0');
  drift(ctx, view, .12, ground - 67, 24, '#b28c9d');
  drift(ctx, view, .18, ground - 54, 17, '#c59693');
  drift(ctx, view, .32, ground - 35, 12, '#ca9c76');
  drift(ctx, view, .43, ground - 14, 7, '#e6b779');
}

function changingSky(ctx: CanvasRenderingContext2D, view: WinterView, night: number, panorama?: HTMLImageElement, meadow?: HTMLImageElement) {
  if (night < 1) {
    // December starts at the last lawn's parallax position in the harvest painting.
    const autumn = { ...view, cameraX: view.cameraX + LAWN_X - START_X };
    if (meadow?.complete && meadow.naturalWidth > 0) {
      paintMeadow(ctx, meadow, autumn.width, autumn.ground, autumn.cameraX, autumn.sky);
    } else harvestBackdrop(ctx, autumn);
  }
  if (night > 0) {
    ctx.save();
    ctx.globalAlpha *= night;
    if (panorama?.complete && panorama.naturalWidth > 0) paintedBackdrop(ctx, view, panorama);
    else illustratedBackdrop(ctx, view);
    ctx.restore();
  }
  if (night > 0 && night < 1) {
    const { width, ground, sky } = view;
    ctx.save();
    ctx.globalAlpha *= 4 * night * (1 - night);
    ctx.fillStyle = shade(ctx, sky, ground, [[0, '#34285330'], [.47, '#1c264e00'], [.83, '#efbc8533'], [1, '#deb58a19']]);
    ctx.fillRect(0, sky, width, ground - sky);
    ctx.restore();
  }
}

function seasonalField(ctx: CanvasRenderingContext2D, view: WinterView, frost: number, snowpack: number) {
  const { width, height, ground, cameraX } = view;
  const lower = Math.max(ground + 1, height);
  const chill = frost * .62 + snowpack * .38;
  const field = shade(ctx, ground - 16 * frost, lower, [[0, tint(0xb77b47, 0xe4e9eb, chill)],
    [.19, tint(0xb57a47, 0xd6e2e9, chill)], [.55, tint(0xa66947, 0xb1c8da, chill)], [1, tint(0x8f5145, 0x809fb8, chill)]]);
  if (frost > 0) {
    ctx.save();
    ctx.globalAlpha *= frost;
    drift(ctx, view, .58, ground - 20, 9, tint(0xbaaa84, 0xbdc9db, snowpack));
    ctx.restore();
  }
  drift(ctx, view, .81, ground - 5 * frost, 4.6 * frost, field);
  const groundStrokes = new Path2D();
  const crustStrokes = new Path2D();
  const frostPatches = new Path2D();
  const stems = new Path2D();
  for (let i = Math.floor((cameraX - 40) / 17); i < (cameraX + width + 25) / 17; i++) {
    const x = i * 17 + seeded(i) * 13 - cameraX;
    const y = ground + seeded(i + 46) * (lower - ground + 15) - 11;
    const length = 8 + seeded(i + 18) * 28;
    groundStrokes.moveTo(x, y);
    groundStrokes.quadraticCurveTo(x + length * .55, y - 2.5, x + length, y - .4);
    crustStrokes.moveTo(x - 13, y + 6);
    crustStrokes.quadraticCurveTo(x - 3, y + 3.5, x + length * .55, y + 4.5);
    if (frost > 0 && snowpack < 1 && i % 4 === 0) {
      const centreY = ground + 3 + seeded(i + 219) * 24;
      const spread = 14 + seeded(i + 33) * 26;
      frostPatches.moveTo(x - spread, centreY);
      frostPatches.bezierCurveTo(x - spread * .5, centreY - 7, x + spread * .6, centreY - 6, x + spread, centreY - 4);
      frostPatches.quadraticCurveTo(x + spread * .91, centreY, x + spread * .43, centreY + 2);
      frostPatches.quadraticCurveTo(x - spread * .74, centreY + 3, x - spread, centreY);
    }
    if (seeded(i + 124) > snowpack && i % 3 !== 0) {
      const root = ground + 2 + seeded(i + 765) * 9;
      const blade = 2 + seeded(i + 286) * (5 - 3 * frost);
      stems.moveTo(x, root);
      stems.lineTo(x - 3, root - blade);
      stems.moveTo(x + 1, root);
      stems.lineTo(x + 3, root - blade - 1);
    }
  }
  line(ctx, groundStrokes, tint(0xda9c71, 0x49748f, chill, .33), 1.25);
  if (frost > 0) {
    ctx.save();
    ctx.globalAlpha *= frost;
    ctx.fillStyle = `rgba(230,234,215,${.68 * (1 - snowpack)})`;
    ctx.fill(frostPatches);
    line(ctx, crustStrokes, '#f8f6e576', 1.6);
    ctx.restore();
  }
  if (snowpack < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - snowpack;
    line(ctx, stems, tint(0xf2c385, 0xdbe3d6, frost), 1);
    ctx.restore();
  }
}

export function paintWinterWorld(
  ctx: CanvasRenderingContext2D, view: WinterView, panorama?: HTMLImageElement, meadow?: HTMLImageElement,
) {
  const { width, ground, cameraX, t, reducedMotion, celebrationTime, stage } = view;
  const time = reducedMotion ? 0 : t;
  const metres = routeMetres(view.x ?? cameraX + START_X);
  const night = ease(82, 825, metres);
  const frost = ease(72, 510, metres);
  const snowpack = ease(300, 820, metres);
  changingSky(ctx, view, night, panorama, meadow);
  woodland(ctx, view, frost, snowpack, night);
  seasonalField(ctx, view, frost, snowpack);
  for (const { id, name, metres } of stage.landmarks) {
    const worldX = START_X + metres * WORLD_UNITS_PER_METRE;
    const centre = worldX - cameraX;
    if (id === 'cottage' && centre + 270 > 0 && centre - 125 < width) {
      if (centre + 125 > 0 && !paintGrannyCottage(ctx, centre, width, ground)) {
        fallbackCottage(ctx, centre + 32, ground, time);
      }
      paintLandingLawn(ctx, cameraX, width, ground, true, worldX);
      guidepost(ctx, centre + 202, ground - 8, name, '#cca172');
      lantern(ctx, centre - 56, ground - 7, .68);
    } else if (id === 'firs' && centre > -180 && centre < width + 180) {
      for (const [dx, dy, scale] of [[-95, -9, .66], [-62, -12, 1.15], [-31, -17, .92], [2, -17, 1.38], [33, -7, .76], [77, -14, 1.16], [99, -9, .61]]) {
        oval(ctx, centre + dx, ground + dy, 23 * scale, 5 * scale, '#53768d44');
        if (dx === -62 || dx === 33) deciduous(ctx, centre + dx, ground + dy, scale, .55, night, dx < 0);
        else pine(ctx, centre + dx, ground + dy, scale, '#314d4e', '#cee0cf', dx % 2 === 0, .73);
      }
      guidepost(ctx, centre + 54, ground - 5, name, '#becbc2');
      lantern(ctx, centre - 75, ground - 7, .7);
    } else if (id === 'pass' && centre > -155 && centre < width + 155) {
      bellPass(ctx, centre, ground - 9, time, name);
    } else if (id === 'workshop') {
      const door = centre + WORKSHOP_DOOR_OFFSET;
      if (door > -188 && door < width + 188) workshop(ctx, door, ground, celebrationTime, name);
      runway(ctx, centre, ground, width, stage.zoneRadius * WORLD_UNITS_PER_METRE,
        stage.bullRadius * WORLD_UNITS_PER_METRE, celebrationTime !== null);
    }
  }
}

export function paintSnowCushion(ctx: CanvasRenderingContext2D, x: number, ground: number, bale: HayBale) {
  const chill = ease(52, 615, routeMetres(bale.x));
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(bale.stretch, 1);
  oval(ctx, 0, 2, 38, 5.6, chill < .5 ? '#704e3f75' : '#526e8d6b');
  fill(ctx, 'M-35 -6 Q-37 -12 -28 -18 Q-29 -27 -18 -28 Q-5 -34 9 -28 Q23 -32 27 -22 Q34 -22 37 -14 Q40 -7 34 -2 Q18 2 5 0 Q-21 3 -35 -6Z',
    shade(ctx, -30, 0, [[0, tint(0xfbe2a0, 0xffffe5, chill)], [.54, tint(0xdca56a, 0xe4f0df, chill)],
      [.75, tint(0xc08453, 0xbad5d6, chill)], [1, tint(0x9a5c43, 0x859fb9, chill)]]), tint(0x8d563e, 0x65819c, chill), 1.05);
  fill(ctx, 'M-34 -8 Q-28 -9 -24 -13 Q-5 -13 5 -20 Q14 -24 23 -21 Q28 -16 35 -16 Q38 -10 34 -4 Q17 .4 -4 -3 Q-20 2 -34 -8Z',
    tint(0xbb804f, 0xb1cbd4, chill));
  line(ctx, 'M-23 -20 Q-15 -27 -4 -25 M2 -27 Q11 -28 16 -25 M-31 -13 L-26 -16 M12 -8 Q24 -11 29 -15', tint(0xffdba2, 0xfff4dc, chill), 1.3);
  if (chill < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - chill;
    line(ctx, 'M-29 -8 Q-21 -15 -15 -14 M-32 -9 Q-27 -11 -23 -12 M-9 -3 Q-2 -8 7 -11 M-8 -8 Q0 -14 10 -16 M10 -1 Q18 -6 26 -7 M21 -5 L30 -11', '#ffe6acaa', .85);
    ctx.restore();
  }
  // The ribbon keeps the rebound cache recognizable through the change in terrain.
  fill(ctx, 'M-15 -28 Q-19 -19 -17 -1 L-13 0 Q-13 -18 -10 -29Z M15 -28 Q20 -16 15 0 L19 -1 Q24 -13 20 -29Z', '#a75b6a', '#874c61', .55);
  line(ctx, 'M-14 -27 Q-17 -18 -16 -4 M17 -25 Q21 -15 17 -4', '#f4a996', .62);
  if (chill > .5) sparkle(ctx, 5.5, -24.6, 3.8, '#fffbe5');
  ctx.restore();
}

export function paintDecemberLauncher(
  ctx: CanvasRenderingContext2D, x: number, ground: number, compression: number,
  recoil: number, time: number, reducedMotion: boolean,
) {
  ctx.save();
  ctx.translate(x, ground);
  oval(ctx, -5, 3, 63, 9, '#74493572');
  fill(ctx, 'M-61 -12 Q-70 -11 -68 -4 Q-66 3 -54 3 L56 2 Q62 1 66 -5 L59 -8 L-56 -5 Q-63 -5 -61 -12Z',
    shade(ctx, -11, 3, [[0, '#fae0a2'], [.5, '#b67c4f'], [1, '#78495a']]), '#4a3b53', 1.65);
  line(ctx, 'M-66 -7 Q-69 -1 -56 -.5 L53 -1 Q60 -1 63 -5', '#f8d69b', 1.6);
  fill(ctx, 'M-50 -5 L-39 -18 L-23 -17 L-20 -5Z M6 -5 L16 -19 H37 L46 -5Z', '#2c5558', '#383e53', 1.6);
  line(ctx, 'M-46 -5 L-36 -16 H-27 M14 -7 L21 -17 H34', '#7ea093', 1.15);
  fill(ctx, 'M-24 -6 L-19 -21 L-9 -33 L5 -17 L7 -6Z', shade(ctx, -31, -6, [[0, '#6d9c87'], [1, '#305761']]), '#334354', 1.6);
  line(ctx, 'M-20 -9 L-17 -21 L-10 -29 L1 -14', '#9eb4a0', 1.15);
  const coil = 'M-8 0 L7 -3 L-8 -7 L7 -11 L-8 -15 L7 -19 L-8 -23 L5 -25';
  for (const sx of [18, 33]) {
    ctx.save();
    ctx.translate(sx, -7);
    ctx.scale(1, 1 - compression * (reducedMotion ? .23 : .42));
    line(ctx, coil, '#3f3646', 3.45);
    line(ctx, coil, '#e9b471', 1.65);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(-7, -27 + compression * 5 - recoil * 3);
  ctx.rotate(-.12 + compression * (reducedMotion ? .09 : .27) - recoil * (.33 - .055 * Math.sin(time * 37)));
  fill(ctx, 'M-52 -3 L21 -7 L50 -9 L53 -6 L49 1 L-51 5Z',
    shade(ctx, -8, 6, [[0, '#bf6367'], [1, '#863e53']]), '#493952', 1.8);
  fill(ctx, 'M-53 -7 Q-41 -10 -25 -9 L24 -13 L51 -14 L55 -12 L52 -8 L33 -6 L-50 -.5Z', '#e6c1a0', '#593e52', 1.5);
  fill(ctx, 'M-54 -7 Q-47 -11 -39 -10 L-28 -10 L-36 -5 L-52 -4Z M-21 -10 L-9 -11 L-16 -6 L-29 -5Z M-.5 -12 L12 -13 L4 -7 L-6 -7Z M21 -13 L33 -14 L25 -8 L14 -8Z M42 -14 L52 -15 L55 -12 L51 -10 L34 -9Z', '#ad555d');
  line(ctx, 'M-52 -8 L51 -14', '#fff3d4', 1.45);
  if (compression > 0) {
    ctx.beginPath();
    ctx.moveTo(-47, 1.5);
    ctx.lineTo(-47 + 91 * compression, 1.5 - 5 * compression);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffdf9d';
    ctx.stroke();
  }
  ctx.restore();
  oval(ctx, -8, -25, 4.3, 4.2, '#654d55');
  oval(ctx, -8.8, -25.5, 2.35, 2.2, '#f6cb88');
  bell(ctx, -47, -22, .62, recoil * .55 * Math.sin(time * 27));
  line(ctx, 'M-63 -2 Q-58 -1 -49 -1 M34 -1 Q47 -2 56 -3', '#f1c993', 1.17);
  ctx.restore();
}

export function paintWorkshopWelcome(
  ctx: CanvasRenderingContext2D, turkeyX: number, cameraX: number,
  ground: number, targetX: number, time: number,
) {
  if (time < .2) return;
  const door = targetX + WORKSHOP_DOOR_OFFSET;
  const destination = grannyWelcomeX(turkeyX, door);
  const side = destination > turkeyX ? -1 : 1;
  const walk = ease(.25, 2.3, time);
  const depth = ease(.25, 1.03, time);
  const step = Math.sin((time - .22) * 14) * Math.sin(Math.PI * walk) * 4;
  const x = door + (destination - door) * walk - cameraX;
  const y = ground - 26 * (1 - depth);
  const scale = .53 + depth * .47;
  const wave = ease(1.67, 2.18, time) * (1 - ease(2.67, 3.37, time));
  ctx.save();
  ctx.globalAlpha *= ease(.2, .46, time);
  if (depth < .08) {
    ctx.beginPath();
    ctx.rect(door - cameraX - 14, ground - 72, 28, 47);
    ctx.clip();
  }
  oval(ctx, x + 3, y + .8, 23 * scale, 5.2 * scale, '#47637b6a');
  ctx.translate(x, y);
  ctx.scale(side * scale, scale);
  for (const [foot, boot] of [[-1, '#3d3548'], [1, '#4b3748']] as const) {
    ctx.save();
    ctx.translate(foot * (8 + step), -Math.max(0, foot * step) * .6);
    fill(ctx, 'M-4 -14 L4 -14 L4 -5 Q11 -4 10.5 0 Q1 2 -6 0Z', boot, ink, 1.4);
    line(ctx, 'M5 -3 L8 -2', '#a57465', .95);
    ctx.restore();
  }
  ctx.translate(0, -Math.abs(step) * .5);
  fill(ctx, 'M-11 -48 Q-24 -42 -24 -15 Q-16 -8 14 -10 Q23 -21 16 -39 Q12 -48 -11 -48Z',
    shade(ctx, -48, -10, [[0, '#d06c64'], [.54, '#b84f58'], [1, '#7a4057']]), ink, 1.6);
  fill(ctx, 'M-23 -18 Q-10 -15 -1 -18 Q8 -15 18 -19 L19 -12 Q4 -4 -23 -11Z', '#f6dcc2', '#a58382', 1);
  fill(ctx, 'M-22 -23 Q-2 -19 20 -25 L20 -20 Q0 -12 -23 -18Z', '#4e3344', ink, 1);
  fill(ctx, 'M4 -23 L13 -24 L14 -17 L5 -16Z', '#eabb78', '#70505b', 1);
  fill(ctx, 'M6 -22 L11 -22 L11.5 -19 L6.5 -18Z', '#4c3847');
  line(ctx, 'M5 -26 Q3 -16 1 -12 M-18 -27 Q-18 -20 -20 -17', '#f3d8bb', 2.2);
  fill(ctx, 'M-15 -53 Q-15 -64 -3 -68 Q11 -68 16 -57 Q18 -48 14 -43 Q10 -35 -1 -35 Q-12 -38 -15 -53Z',
    shade(ctx, -66, -36, [[0, '#ffd0a2'], [1, '#dd9376']]), '#633f50', 1.45);
  fill(ctx, 'M-16 -55 Q-24 -37 -11 -30 Q-4 -24 7 -29 Q18 -34 18 -49 Q8 -43 3 -47 Q-1 -51 -5 -46 Q-10 -46 -12 -54Z',
    shade(ctx, -50, -30, [[0, '#fff6d9'], [1, '#c6b2ad']]), '#8e716f', 1.35);
  fill(ctx, 'M2 -43 Q9 -43 12 -47 Q8 -41 4 -39 Q1 -38 -1 -42Z', '#824d55');
  fill(ctx, 'M-7 -47 Q-3 -52 2 -48 Q8 -52 13 -49 Q12 -44 4 -44 Q-1 -42 -7 -47Z', '#fff2d3');
  line(ctx, 'M-12 -47 Q-14 -39 -7 -35 M3 -33 Q9 -35 12 -40', '#fff3d6', 1.15);
  oval(ctx, 7, -51.5, 4.25, 2.9, '#e78778');
  oval(ctx, -5, -51, 3, 2, '#d98b78');
  line(ctx, 'M-5 -55 Q-.5 -59 3 -55 M10 -57 Q13 -59 15 -56', '#5b404e', 1.05);
  fill(ctx, 'M-16 -57 Q-20 -62 -16 -72 Q-11 -82 -2 -80 Q7 -80 10 -68 L12 -61Z', '#bc525b', '#663b51', 1.4);
  line(ctx, 'M-17 -63 Q-19 -75 -9 -77', '#eb8d7d', 1.4);
  fill(ctx, 'M-17 -63 Q-3 -68 11 -65 Q16 -64 15 -59 Q14 -54 7 -58 Q-6 -60 -14 -56 Q-19 -55 -20 -59Z', '#fff0d1', '#9e7b77', 1.05);
  oval(ctx, -17, -72, 4.8, 4.8, '#f6e6c9');
  ctx.save();
  ctx.translate(11, -33);
  ctx.rotate(-.32 - wave * .85);
  fill(ctx, 'M-2 -4 Q6 -8 17 -4 L21 -.5 L18 4 Q10 5 0 4Z', '#b65a60', '#653d50', 1.2);
  fill(ctx, 'M15 -5 L20 -4 L21 4 L16 5Z', '#f4d7bd', '#a67e79', .8);
  fill(ctx, 'M19 -3 Q21 -10 24 -7 Q23 -5 23 -3 Q31 -6 29 .2 Q27 5 21 4Z', '#416d68', '#3b4654', 1.2);
  ctx.restore();
  ctx.restore();
  const shine = ease(2.2, 2.8, time);
  if (shine > 0) {
    ctx.save();
    ctx.globalAlpha *= shine;
    sparkle(ctx, x - side * 19, y - 84, 4.5, '#fff2c2');
    sparkle(ctx, x + side * 35, y - 63, 5.9, '#fff2c2');
    sparkle(ctx, x + side * 28, y - 78, 3, '#ffdab0');
    ctx.restore();
  }
}
