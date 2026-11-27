import { MIDNIGHT_SHOW_SECONDS, MIDNIGHT_STRIKE_SECONDS } from './celebration';
import type { HayBale } from './flight-model';
import { canvasPainter } from './scarf-art';
import { STAGE_X_ORIGIN, WORLD_UNITS_PER_METRE, type Stage } from './stage';
import { gatesForStage } from './winter-gates';
import { paintWinterWorkshop } from './winter-art';

interface MidnightView {
  width: number;
  height: number;
  sky: number;
  ground: number;
  cameraX: number;
  x: number;
  stage: Stage;
  reducedMotion: boolean;
  celebrationTime: number | null;
  journeyLeg?: boolean;
}

const turn = Math.PI * 2;
const gold = '#f3c489';
const ivory = '#fff0c1';
const brass = '#b27d5b';
const ink = '#171e36';
const paths = new Map<string, Path2D>();

function shape(data: string) {
  let path = paths.get(data);
  if (!path) {
    path = new Path2D(data);
    paths.set(data, path);
  }
  return path;
}

function span(ctx: CanvasRenderingContext2D, x: number, y: number, toX: number, toY: number, color: string, weight: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function tile(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, transparent: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, transparent);
  tile(ctx, x - radius, y - radius, radius * 2, radius * 2, light);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.fill(shape('M0 -1 Q.13 -.13 .73 0 Q.13 .13 0 1 Q-.13 .13 -.73 0 Q-.13 -.13 0 -1Z'));
  ctx.restore();
}

function smooth(from: number, to: number, value: number) {
  const f = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return f * f * (3 - 2 * f);
}

function seeded(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function worldAt(metres: number) {
  return STAGE_X_ORIGIN + metres * WORLD_UNITS_PER_METRE;
}

function wrap(n: number, length: number) {
  return ((n % length) + length) % length;
}

function nightSky(ctx: CanvasRenderingContext2D, view: MidnightView, distance: number) {
  const { width, height, sky, ground, cameraX } = view;
  const { ellipse, gradient } = canvasPainter(ctx);
  const atmosphere = gradient(0, sky, 0, ground, [
    [0, '#0c142b'], [.37, '#17213e'], [.67, '#353354'], [.88, '#745472'], [1, '#91697c'],
  ]);
  tile(ctx, 0, sky, width, height - sky, atmosphere);
  const hazeX = width * (.19 + .46 * smooth(480, 1710, distance));
  glow(ctx, hazeX, ground - 86, Math.max(170, width * .43), '#c5858a36', '#c5858a00');

  const drift = cameraX * .039;
  for (let index = Math.floor((drift - 28) / 37); index < (drift + width) / 37 + 1; index++) {
    const x = index * 37 + seeded(index + 157) * 33 - drift;
    const y = sky + (ground - sky) * (.075 + .48 * seeded(index + 13));
    const brighter = seeded(index + 45) > .82;
    if (brighter) star(ctx, x, y, 2.3, '#efd2ae9e');
    else ellipse(x, y, .54 + seeded(index + 23) * .64, .58, '#e1ddf478');
  }

  for (let layer = 0; layer < 3; layer++) {
    const offset = cameraX * (.036 + layer * .021);
    const base = sky + (ground - sky) * (.5 + .10 * layer);
    ctx.beginPath();
    for (let x = -18; x <= width + 40; x += 18) {
      const y = base + Math.sin((x + offset) / 160) * 7 + Math.sin((x + offset + layer * 36) / 43) * 2.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width + 25, base + 23);
    ctx.lineTo(-25, base + 19);
    ctx.closePath();
    ctx.fillStyle = gradient(0, base - 8, 0, base + 26, [
      [0, ['#ab86af14', '#b47d941e', '#da919529'][layer]],
      [1, '#b47d9400'],
    ]);
    ctx.fill();
  }

  const moonX = width * .72 - 21 * Math.sin(cameraX * .00026);
  const moonY = sky + (ground - sky) * .29;
  const visible = 1 - smooth(530, 1050, distance);
  // The winter panorama already carries the moon during the crossfade.
  if (visible > 0 && !view.journeyLeg) {
    ctx.save();
    ctx.globalAlpha = visible;
    glow(ctx, moonX, moonY, 75, '#fbe1a343', '#fbe1a300');
    ctx.translate(moonX, moonY);
    ctx.fillStyle = '#ffe4b7';
    ctx.fill(shape('M6 -24 C-6 -22 -12 -12 -11 -2 C-10 12 4 19 17 15 C8 27 -8 27 -17 19 C-26 11 -27 -5 -19 -16 C-13 -23 -4 -26 6 -24Z'));
    ctx.restore();
  }
}

const midnightClouds = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function cloudLayer(art: HTMLImageElement) {
  const cached = midnightClouds.get(art);
  if (cached) return cached;
  const clouds = document.createElement('canvas');
  clouds.width = art.naturalWidth;
  // The upper 51 percent ends above the tallest painted spire.
  clouds.height = Math.floor(art.naturalHeight * .51);
  const ctx = clouds.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(art, 0, 0, clouds.width, clouds.height, 0, 0, clouds.width, clouds.height);
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, clouds.height);
  fade.addColorStop(0, '#0002');
  fade.addColorStop(.38, '#0009');
  fade.addColorStop(.77, '#000');
  fade.addColorStop(1, '#0000');
  tile(ctx, 0, 0, clouds.width, clouds.height, fade);
  midnightClouds.set(art, clouds);
  return clouds;
}

function paintedHorizon(ctx: CanvasRenderingContext2D, view: MidnightView, distance: number, art?: HTMLImageElement) {
  if (!art?.naturalWidth || !art.naturalHeight) return;
  const { width, sky, ground } = view;
  const opacity = .67 * smooth(290, 760, distance);
  if (opacity <= 0) return;
  const clouds = cloudLayer(art);
  if (!clouds) return;
  const height = (ground - sky) * .86;
  const cloudWidth = Math.max(width * 1.15, height * clouds.width / clouds.height);
  const progress = smooth(270, 1260, distance);
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.drawImage(clouds, (width - cloudWidth) * (.13 + .74 * progress), sky, cloudWidth, height);
  ctx.restore();
}

function ridge(ctx: CanvasRenderingContext2D, width: number, base: number, depth: number, drift: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(-18, base + 89);
  for (let x = -18; x <= width + 24; x += 12) {
    const u = x + drift;
    ctx.lineTo(x, base + (Math.sin(u / 159) + .48 * Math.sin(u / 58) + .20 * Math.sin(u / 23)) * depth);
  }
  ctx.lineTo(width + 24, base + 89);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function valley(ctx: CanvasRenderingContext2D, view: MidnightView, distance: number) {
  const { width, ground, cameraX } = view;
  const amount = 1 - smooth(710, 1110, distance);
  if (amount <= 0) return;
  ctx.save();
  ctx.globalAlpha = amount;
  ridge(ctx, width, ground - 84, 14, cameraX * .11 + 84, '#626180');
  ridge(ctx, width, ground - 68, 12, cameraX * .19 + 258, '#525a77');
  ridge(ctx, width, ground - 51, 11, cameraX * .31 + 94, '#3a4a64');
  ridge(ctx, width, ground - 23, 12, cameraX * .43 + 201, '#293e54');
  const { path, line } = canvasPainter(ctx);
  for (let index = Math.floor((cameraX * .46 - 52) / 51); index < (cameraX * .46 + width + 20) / 51; index++) {
    const backX = index * 51;
    const x = backX - cameraX * .46 + seeded(index) * 22;
    const y = ground - 24 + 7 * Math.sin(backX / 104);
    const size = .38 + .48 * seeded(index + 135);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    path(shape('M-2 3V-6L-19 0L-10-12L-16-11L-6-24L-10-23L0-41L10-23L6-24L16-11L10-12L19 0L2-6V3Z'), '#203749');
    line(shape('M-13 -14L-2-18L5-17M-8-27L-1-38L3-31'), '#aecbd690', 2.2);
    ctx.restore();
  }
  ctx.restore();
}

interface SkylineSpec {
  depth: number;
  base: number;
  pitch: number;
  high: number;
  front: string;
  side: string;
  trim: string;
  lights: readonly string[];
  seed: number;
}

const skylines: readonly SkylineSpec[] = [
  { depth: .18, base: 63, pitch: 37, high: 112, front: '#555473', side: '#444867', trim: '#8b7893', lights: ['#ecc7a18a', '#adc3e391', '#e7b99964'], seed: 473 },
  { depth: .31, base: 42, pitch: 58, high: 136, front: '#354059', side: '#2a344e', trim: '#77728b', lights: ['#ecbf91ba', '#ffd597a9', '#9fb6d1ba', '#bdaec9ac'], seed: 915 },
  { depth: .57, base: 0, pitch: 79, high: 77, front: '#263851', side: '#1c2c43', trim: '#68758c', lights: ['#ffd498', '#b7d1d7', '#eaad96', '#ebc198'], seed: 1248 },
];

function skyline(ctx: CanvasRenderingContext2D, view: MidnightView, spec: SkylineSpec, alpha: number, arrival: number) {
  if (alpha <= 0) return;
  const { width, ground, cameraX } = view;
  const { gradient } = canvasPainter(ctx);
  const start = cameraX * spec.depth;
  const base = ground - spec.base;
  const facade = gradient(0, base - spec.high, 0, base, [
    [0, spec.front], [.8, spec.front], [1, spec.side],
  ]);
  const windows = spec.lights.map(() => new Path2D());
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = Math.floor((start - 100) / spec.pitch); i < (start + width + spec.pitch) / spec.pitch; i++) {
    const key = i + spec.seed;
    const x = i * spec.pitch - start + seeded(key + 8) * 18;
    const w = spec.pitch * (.50 + .37 * seeded(key + 341));
    const h = spec.high * (.28 + .72 * seeded(key + 87)) * (1 + arrival * .28);
    const top = base - h;
    const side = 5 + seeded(key + 705) * 6;
    const roof = Math.floor(seeded(key + 48) * 4);
    const fan = new Path2D();
    fan.moveTo(x + w, top);
    fan.lineTo(x + w + side, top + side * .72);
    fan.lineTo(x + w + side, base);
    fan.lineTo(x + w, base);
    fan.closePath();
    ctx.fillStyle = spec.side;
    ctx.fill(fan);
    tile(ctx, x, top, w, h, facade);
    span(ctx, x, top, x + w, top, spec.trim, .75);
    if (roof > 0) {
      tile(ctx, x + w * .19, top - 9, w * .62, 9, spec.front);
      span(ctx, x + w * .19, top - 9, x + w * .81, top - 9, spec.trim, .8);
    }
    if (roof >= 2 && h > 68) {
      tile(ctx, x + w * .354, top - 20, w * .29, 11, spec.front);
      span(ctx, x + w * .5, top - 18, x + w * .5, top - (roof === 3 ? 39 : 25), spec.trim, 1);
    }
    const columns = Math.max(2, Math.floor(w / (spec.depth > .5 ? 11 : 8)));
    const spacing = (w - 6) / columns;
    for (let col = 0; col < columns; col++) {
      const windowX = x + 5 + col * spacing;
      for (let row = 0; row < Math.floor(h / 12); row++) {
        const windowKey = key + col * 367 + row * 117;
        if (seeded(windowKey * 3 + 7) < .43) continue;
        const colorIndex = Math.floor(seeded(windowKey + 25) * windows.length);
        windows[colorIndex].rect(windowX, top + 5 + row * 12, Math.min(3.7, spacing * .45), 2.5 + seeded(windowKey) * 3.5);
      }
    }
    for (let y = top + 7; y < base - 6; y += 21) {
      span(ctx, x + 2, y, x + w - 2, y, spec.trim + '30', .62);
    }
  }
  windows.forEach((lights, index) => {
    ctx.fillStyle = spec.lights[index];
    ctx.fill(lights);
  });
  ctx.restore();
}

function river(ctx: CanvasRenderingContext2D, view: MidnightView, distance: number) {
  const { width, ground, cameraX } = view;
  const water = smooth(375, 580, distance) * (1 - smooth(1320, 1630, distance));
  if (water <= 0) return;
  const { gradient } = canvasPainter(ctx);
  const shore = ground - 62;
  ctx.save();
  ctx.globalAlpha = water;
  tile(ctx, 0, shore, width, 76, gradient(0, shore, 0, ground, [
    [0, '#534e72'], [.24, '#47465f'], [.64, '#303e58'], [1, '#243a50'],
  ]));
  span(ctx, 0, shore, width, shore, '#c697a55b', 1);
  const drift = cameraX * .24;
  for (let i = Math.floor((drift - 44) / 53); i < (drift + width + 43) / 53; i++) {
    const x = i * 53 - drift + seeded(i + 15) * 26;
    const top = shore + seeded(i + 148) * 11;
    for (let row = 0; row < 5; row++) {
      const r = i * 11 + row;
      const y = top + row * (4 + row * .85);
      const start = x + (seeded(r) - .5) * 14;
      const length = (7 + seeded(r + 62) * 18) * (1 + row * .14);
      span(ctx, start, y, start + length, y, ['#d3a49861', '#8ba4bc61', '#ecb39591'][Math.floor(seeded(r + 120) * 3)], .8 + row * .1);
    }
  }
  ctx.restore();
}

function bridge(ctx: CanvasRenderingContext2D, view: MidnightView, bridgeX: number) {
  const { width, cameraX, ground } = view;
  const x = width * .50 + (bridgeX - cameraX - width * .50) * .68;
  if (x < -345 || x > width + 345) return;
  const { path, line, ellipse, gradient } = canvasPainter(ctx);
  ctx.save();
  ctx.translate(x, ground - 29);
  const lamps = new Path2D();
  const cable = new Path2D();
  const suspensionY = (bx: number) => Math.abs(bx) < 113
    ? -31 - 45 * (bx / 113) ** 2
    : -76 + 58 * ((Math.abs(bx) - 113) / 166) ** .77;
  cable.moveTo(-282, suspensionY(-282));
  for (let bx = -280; bx <= 282; bx += 2) {
    if (bx === -112 || bx === 114) cable.lineTo(bx - 1, -76);
    cable.lineTo(bx, suspensionY(bx));
  }
  for (let i = -28; i <= 28; i++) {
    const bx = i * 10;
    const cableY = suspensionY(bx);
    span(ctx, bx, cableY, bx, -.5, '#b8a2a88c', .9);
    lamps.moveTo(bx + 1.26, cableY);
    lamps.ellipse(bx, cableY, 1.26, 1.26, 0, 0, turn);
  }
  line(cable, '#e3b794', 1.5);
  ctx.fillStyle = '#ffcc96';
  ctx.fill(lamps);
  path(shape('M-289-1H289V9H-289Z'), '#252d46', '#82748b', 1);
  line(shape('M-289 2H289M-289 6H289'), '#c79b78', .9);
  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.translate(direction * 113, 0);
    path(shape('M-17 18V-83H-13V-92H13V-83H17V18H7V-50L0-64L-7-50V18Z'),
      gradient(0, -92, 0, 18, [[0, '#af9297'], [.32, '#76687f'], [1, '#323b55']]), '#35354d', 1.4);
    line(shape('M-10 14V-54L0-72L10-54V14M-16-82H16M-15-75H15M-16-15H-9M9-15H16'), '#d1a48d', 1.1);
    line(shape('M-12-91H12'), ivory, 1.4);
    ellipse(-12, -84, 1.9, 2.2, ivory);
    ellipse(12, -84, 1.9, 2.2, ivory);
    ctx.restore();
  }
  ctx.restore();
}

const burstPalettes = [
  ['#ffdf9d', '#ffc160', '#f9a077'],
  ['#dafbff', '#7edcf1', '#9aabfa'],
  ['#ffe2d4', '#ffa5cd', '#db92fd'],
] as const;

interface Burst {
  x: number;
  y: number;
  size: number;
  age: number;
  seed: number;
  palette: number;
  willow: boolean;
  opacity: number;
  show?: boolean;
}

function fireworksBurst(ctx: CanvasRenderingContext2D, burst: Burst, still: boolean) {
  const { x, y, size, age, seed, palette, willow, opacity, show = false } = burst;
  const duration = willow ? (show ? 3.7 : 3.25) : 2.15;
  const colors = burstPalettes[palette];
  const { ellipse } = canvasPainter(ctx);
  if (age < 0) {
    if (still || age < -.75) return;
    const rise = (age + .75) / .75;
    const tipX = x - (1 - rise) * 19;
    const tipY = y + (1 - rise) ** 1.35 * (107 + size * .32);
    ctx.save();
    ctx.globalAlpha = opacity * Math.sin(rise * Math.PI / 2);
    span(ctx, tipX - 4, tipY + 21, tipX, tipY, colors[1] + '70', 2);
    span(ctx, tipX - 2, tipY + 11, tipX, tipY, colors[0], 1);
    ellipse(tipX, tipY, 1.7, 1.7, '#fff5d7');
    ctx.restore();
    return;
  }
  if (age >= duration) return;
  const fade = smooth(0, .20, age) * (1 - smooth(duration * (show ? .43 : .27), duration, age));
  ctx.save();
  ctx.globalAlpha = fade * opacity * .56;
  const halo = Math.max(8, size * smooth(0, .86, age) * .8);
  glow(ctx, x, y, halo, colors[1] + (show ? '7a' : '24'), colors[1] + '00');
  if (show) {
    const ember = fade * (1 - smooth(.24, .9, age));
    ctx.globalAlpha = opacity * ember * .55;
    glow(ctx, x, y, Math.max(11, halo * .53), colors[0] + 'bd', colors[0] + '00');
    ctx.globalAlpha = opacity * ember * .8;
    star(ctx, x, y, 5 + halo * .075, '#fffae5');
  }
  const count = willow ? (show ? 69 : 45) : show ? 54 : 33;
  const gravity = willow ? 10.7 : 6.3;
  for (let index = 0; index < count; index++) {
    const i = index + seed;
    const angle = index * turn / count + seeded(seed) * turn + (seeded(i * 3 + 9) - .5) * .17;
    const speed = (.57 + seeded(i * 3 + 36) * .57) * size;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed * (willow ? .76 : .91);
    const scatter = (1 - Math.exp(-age * 1.7)) / .88;
    const tx = x + dx * scatter;
    const ty = y + dy * scatter + gravity * age ** 2;
    const tail = Math.min(age, (willow ? (show ? .76 : .4) : show ? .39 : .15) + seeded(i + 14) * .26);
    const before = age - tail;
    const middle = age - tail * .49;
    const backSpread = (1 - Math.exp(-before * 1.7)) / .88;
    const midSpread = (1 - Math.exp(-middle * 1.7)) / .88;
    const bright = .55 + .45 * seeded(i + 811);
    const color = colors[index % colors.length];
    ctx.globalAlpha = fade * opacity * bright * (show ? .76 : .61);
    ctx.strokeStyle = color;
    ctx.lineWidth = .49 + bright * (show ? 1.1 : .74);
    ctx.beginPath();
    ctx.moveTo(x + dx * backSpread, y + dy * backSpread + gravity * before ** 2);
    ctx.quadraticCurveTo(x + dx * midSpread, y + dy * midSpread + gravity * middle ** 2, tx, ty);
    ctx.stroke();
    if (show && index % 3 !== 2) {
      const shimmer = .23 + seeded(i * 13 + 144) * .54;
      ctx.globalAlpha = fade * opacity * shimmer;
      span(ctx, x + dx * midSpread, y + dy * midSpread + gravity * middle ** 2, tx, ty, colors[0], .53);
    }
    ctx.globalAlpha = fade * opacity * bright;
    const bead = .49 + (show ? .87 : .61) * seeded(i * 7 + 1);
    ellipse(tx, ty, bead, bead * .91, index % 3 === 0 ? '#fff6d5' : color);
    if (willow && age > .45 && index % 3 === 0) {
      ctx.globalAlpha *= .60;
      ellipse(x + dx * backSpread, y + dy * backSpread + gravity * before ** 2, .69, .71, colors[0]);
    }
    if (show && index % 3 === 0) {
      const inner = scatter * (.24 + .47 * seeded(i + 982));
      const sparkleX = x + dx * inner + age * (seeded(i + 8) - .5) * 19;
      const sparkleY = y + dy * inner + gravity * age ** 2 * (.60 + seeded(i + 101) * .55);
      ctx.globalAlpha = fade * opacity * bright * .84;
      if (index % 9 === 0) star(ctx, sparkleX, sparkleY, 1.8 + bright, colors[0]);
      else ellipse(sparkleX, sparkleY, .8, 1.03, colors[1]);
    }
  }
  ctx.restore();
}

function saluteFan(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, age: number, side: number, still: boolean) {
  const duration = 2.85;
  if (age < 0 || age >= duration) return;
  const { ellipse } = canvasPainter(ctx);
  const fade = smooth(0, .24, age) * (1 - smooth(1.29, duration, age)) * (still ? .64 : .91);
  ctx.save();
  const scale = Math.min(1, width / 31);
  ctx.translate(x, y);
  ctx.scale(side * scale, scale);
  for (let index = 0; index < 32; index++) {
    const ribbon = Math.floor(index / 4);
    const a = age - (index % 4) * .112 - seeded(index + 876) * .11;
    if (a <= 0) continue;
    const rate = (1 - Math.exp(-a * 1.42));
    const pace = ribbon * .173 + .19;
    const dx = -1 + pace * 61 + seeded(index + 712) * 14;
    const dy = -86 - 51 * Math.sin(pace * 1.63) - seeded(index + 591) * 63;
    const tx = dx * rate;
    const ty = dy * rate + a * a * 16;
    const previous = Math.max(0, a - .48);
    const prior = (1 - Math.exp(-previous * 1.42));
    const material = index % 4 > 1 ? '#ffd18c' : '#fec08b';
    ctx.globalAlpha = fade * (.32 + .57 * seeded(index + 433));
    ctx.beginPath();
    ctx.moveTo(dx * prior, dy * prior + previous * previous * 16);
    ctx.quadraticCurveTo(dx * (rate + prior) / 2, dy * (rate + prior) / 2 + ((previous + a) * .5) ** 2 * 16, tx, ty);
    ctx.strokeStyle = material;
    ctx.lineWidth = index % 4 === 0 ? 1.26 : .91;
    ctx.stroke();
    ellipse(tx, ty, index % 4 === 0 ? 1.32 : .81, .87, ivory);
  }
  ctx.restore();
}

function fireworks(ctx: CanvasRenderingContext2D, view: MidnightView, time: number, target: number) {
  const { width, sky, ground, cameraX, reducedMotion, celebrationTime } = view;
  const span = ground - sky;
  const size = Math.min(98, width * .215, span * .26);
  const first = sky + span * .34;
  const skyline = sky + span * .49;
  if (celebrationTime === null) {
    // The two small distant mortars trade places over a flight and continue during the coast.
    for (let i = 0; i < 3; i++) {
      const offset = (reducedMotion ? .5 : time) + .64 + i * 2.17;
      const cycle = Math.floor(offset / 6.55);
      const center = wrap(.18 + .318 * i + seeded(cycle + 53 * i) * .12 - cameraX * .00019, 1);
      fireworksBurst(ctx, {
        x: width * (.065 + center * .87),
        y: first + (skyline - first) * (i % 2 * .83 + .09 * seeded(cycle + 9)),
        size: size * (.48 + (i % 2) * .24),
        age: reducedMotion ? .82 + i * .22 : wrap(offset, 6.55) - .22,
        seed: cycle * 201 + 43 * i, palette: i, willow: i !== 1, opacity: reducedMotion ? .24 : .56,
      }, reducedMotion);
    }
    return;
  }

  const focus = target - cameraX;
  const wing = Math.min(234, width * .31);
  const crown = sky + span * .255;
  for (const side of [-1, 1]) {
    const x = Math.max(width * .19, Math.min(width * .81, focus + wing * side * .69));
    const y = sky + span * .68;
    saluteFan(ctx, x, y, wing, reducedMotion ? 1.51 : celebrationTime - MIDNIGHT_STRIKE_SECONDS + .16, side, reducedMotion);
    if (!reducedMotion) {
      saluteFan(ctx, x + side * 12, y + 9, wing, celebrationTime - MIDNIGHT_SHOW_SECONDS + 1.82, side, false);
    }
  }
  const display: readonly [number, number, number, number, boolean, number][] = [
    [.58, -.88, first + 10, 2, false, .67],
    [1.37, .92, first + 3, 1, false, .68],
    [2.10, -1.05, skyline - 17, 0, true, .64],
    [2.33, 1.05, skyline - 22, 0, true, .74],
    [MIDNIGHT_STRIKE_SECONDS - .28, -.99, crown + 1, 2, false, .87],
    [MIDNIGHT_STRIKE_SECONDS, 1, crown + 8, 1, false, .95],
    [MIDNIGHT_STRIKE_SECONDS + .12, -.68, first + 4, 0, true, 1.13],
    [MIDNIGHT_STRIKE_SECONDS + .30, .72, first + 16, 0, true, 1.20],
    [MIDNIGHT_STRIKE_SECONDS + .98, -.81, skyline - 25, 1, false, .85],
    [MIDNIGHT_STRIKE_SECONDS + 1.19, .92, skyline - 17, 2, false, .81],
    [MIDNIGHT_STRIKE_SECONDS + 1.51, -.44, crown - 21, 1, false, .67],
    [MIDNIGHT_STRIKE_SECONDS + 1.67, .41, crown - 19, 2, false, .71],
    [MIDNIGHT_STRIKE_SECONDS + 1.73, -1.02, crown + 6, 0, true, 1.18],
    [MIDNIGHT_STRIKE_SECONDS + 2.03, 1.04, crown + 19, 0, true, 1.19],
    [MIDNIGHT_STRIKE_SECONDS + 2.85, -.75, first + 18, 2, false, .89],
    [MIDNIGHT_STRIKE_SECONDS + 3.05, .73, first + 22, 1, false, .91],
    [MIDNIGHT_SHOW_SECONDS - 1.53, 0, Math.max(sky + span * .17, crown - size * .61), 0, false, .91],
    [MIDNIGHT_SHOW_SECONDS - 1.76, -.95, first - 7, 0, true, 1.26],
    [MIDNIGHT_SHOW_SECONDS - 1.68, 1.02, first + 3, 0, true, 1.29],
    [MIDNIGHT_SHOW_SECONDS - .72, -.42, skyline - 1, 1, false, .68],
    [MIDNIGHT_SHOW_SECONDS - .62, .48, skyline + 2, 2, false, .61],
  ];
  for (const [index, [start, side, y, palette, willow, scale]] of display.entries()) {
    if (reducedMotion && (index < 12 || index === 14 || index === 15)) continue;
    fireworksBurst(ctx, {
      x: Math.max(width * .08, Math.min(width * .92, focus + wing * side)),
      y, size: size * scale,
      age: reducedMotion ? .96 + index % 3 * .24 : celebrationTime - start,
      seed: 557 + index * 253,
      palette, willow, opacity: reducedMotion ? .60 : 1,
      show: true,
    }, reducedMotion);
  }
}

function roofDeck(ctx: CanvasRenderingContext2D, view: MidnightView, distance: number) {
  const { width, height, ground, cameraX } = view;
  const { ellipse, gradient } = canvasPainter(ctx);
  const frost = 1 - smooth(90, 730, distance);
  tile(ctx, 0, ground, width, height - ground, gradient(0, ground, 0, Math.max(height, ground + 1), [
    [0, '#343c5c'], [.13, '#253048'], [.61, '#172138'], [1, '#10172c'],
  ]));
  tile(ctx, 0, ground, width, 6, '#626981');
  tile(ctx, 0, ground + 6, width, 4, '#181f39');
  span(ctx, 0, ground + .4, width, ground + .4, frost > .7 ? '#c5d5d9' : '#8d8291', 1.25);
  span(ctx, 0, ground + 11.4, width, ground + 11.4, '#bd956c8a', 1.1);

  const joints = new Path2D();
  const bricks = new Path2D();
  for (let step = Math.floor((cameraX - 10) / 72); step < (cameraX + width + 65) / 72; step++) {
    const x = step * 72 - cameraX;
    joints.moveTo(x, ground + 1);
    joints.lineTo(x + 2, ground + 5);
    const y = ground + 22 + seeded(step + 337) * 10;
    tile(ctx, x + 8, y, 35 + seeded(step + 11) * 26, 1, '#71809a25');
    tile(ctx, x + 8, y + 1, 7, 4, '#40345263');
    if (step % 2 === 0) {
      tile(ctx, x + 19, ground + 12, 16, 3, '#54405b');
      tile(ctx, x + 20, ground + 12, 14, 1.3, '#bf8c698f');
    }
    if (frost > .06) {
      ctx.save();
      ctx.globalAlpha = frost;
      ellipse(x + 19, ground + 1, 5 + seeded(step + 43) * 22, 1.9, '#c4d5d9');
      ellipse(x + 33, ground + 1.45, 7 + seeded(step + 11) * 10, .9, '#e9ebdb');
      ctx.restore();
    }
    for (let row = 0; row < Math.min(6, Math.ceil((height - ground) / 26)); row++) {
      const left = x + (row % 2) * 36;
      const y = ground + 24 + row * 25;
      bricks.moveTo(left, y);
      bricks.lineTo(left, y + 24);
      bricks.moveTo(left, y);
      bricks.lineTo(left + 72, y);
    }
  }
  ctx.strokeStyle = '#9b91a451';
  ctx.lineWidth = .82;
  ctx.stroke(joints);
  ctx.strokeStyle = '#6355753b';
  ctx.lineWidth = .86;
  ctx.stroke(bricks);
}

function landingDeck(ctx: CanvasRenderingContext2D, view: MidnightView, targetX: number) {
  const { ground, width, cameraX, stage, celebrationTime, reducedMotion } = view;
  const center = targetX - cameraX;
  const radius = stage.zoneRadius * WORLD_UNITS_PER_METRE;
  const bull = stage.bullRadius * WORLD_UNITS_PER_METRE;
  if (center + radius + 20 < 0 || center - radius - 20 > width) return;
  const { ellipse, line, path, gradient } = canvasPainter(ctx);
  const atMidnight = celebrationTime !== null && (reducedMotion || celebrationTime >= MIDNIGHT_STRIKE_SECONDS);
  ctx.save();
  ctx.translate(center, ground);
  ellipse(0, 8, radius + 19, 22.5, '#11192c94');
  ellipse(0, 1, radius + 5, 19, '#a27872');
  ellipse(0, -.7, radius + 3, 17.5, gradient(0, -17, 0, 18, [
    [0, '#544853'], [.30, '#413b51'], [.83, '#242d45'], [1, '#594554'],
  ]));
  if (atMidnight) {
    ctx.save();
    const glint = reducedMotion ? .58 : smooth(MIDNIGHT_STRIKE_SECONDS, MIDNIGHT_STRIKE_SECONDS + .44, celebrationTime);
    ctx.globalAlpha = glint;
    ctx.scale(1, .11);
    glow(ctx, 0, -8, Math.min(157, radius * .79), '#facf9041', '#facf9000');
    ctx.restore();
  }
  const edge = new Path2D();
  edge.ellipse(0, 0, radius - 6, 14.6, 0, 0, turn);
  ctx.setLineDash([5, 5]);
  line(edge, '#e9b47e98', 1);
  ctx.setLineDash([]);

  ellipse(0, 0, bull + 16, 13, '#272d46');
  ellipse(0, 0, bull + 10, 12, '#6c5360');
  ellipse(0, 0, bull + 5, 10.8, gold);
  ellipse(0, 0, bull, 9.6, '#6f4561');
  ellipse(0, 0, bull * .72, 7.5, atMidnight ? ivory : '#b87082');
  ellipse(0, 0, bull * .55, 5.8, '#6b455b');
  ellipse(0, 0, bull * .32, 3.4, ivory);
  ellipse(0, 0, bull * .16, 1.8, '#795269');
  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.scale(direction, 1);
    line(shape('M115-5L103 0L115 5M101-4L91 0L101 4M86-3L78 0L86 3'), gold, 1.35);
    for (const fraction of [.26, .58, .88, .98]) {
      const mark = radius * fraction;
      const y = -12.5 * Math.sqrt(1 - fraction * fraction);
      ctx.save();
      ctx.translate(mark, y);
      path(shape('M-12 6L-8 0H8L12 6Z'), '#272b43', '#ad7866', 1);
      span(ctx, -7, .15, 7, .15, atMidnight ? '#fff8d1' : '#f5c887', 2.1);
      glow(ctx, 0, 0, 21, '#ffc07b66', '#ffc07b00');
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}

function marquee(ctx: CanvasRenderingContext2D, x: number, y: number, side: number, caption: string, enamel: string, lamp: string) {
  const { ellipse, path, line, gradient } = canvasPainter(ctx);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  path(shape('M-32 63V-28H28V-34L40-29V63Z'), '#20243e', '#4e425d', 1.1);
  path(shape('M-29-28L28-37V28L-29 35Z'), '#54445b', '#272c44', 1.4);
  path(shape('M-26-25L26-33V25L-26 31Z'), gradient(0, -33, 0, 31, [
    [0, enamel], [.89, '#282942'],
  ]), '#b68173', 1);
  line(shape('M-25-24L25-32V24L-25 30Z'), lamp, 1.1);
  for (let i = 0; i < 7; i++) {
    const xx = -24 + i * 7.9;
    ellipse(xx, -25 - i * 1.09, 1.03, 1.03, '#fff0bb');
    ellipse(xx, 29 - i * .84, .94, .94, '#fff0bb');
  }
  ctx.scale(side, 1);
  ctx.rotate(side * -.11);
  ctx.font = '700 7.4px Barlow, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = lamp;
  ctx.fillText(caption, 0, 15, 48);
  star(ctx, 0, -8, 14.2, lamp);
  star(ctx, -12, -9, 4.1, '#f6e7bc');
  star(ctx, 13, -10, 3.7, '#f6e7bc');
  ctx.restore();
}

function crystal(ctx: CanvasRenderingContext2D, y: number, angle: number, struck: boolean) {
  const { ellipse, path, line } = canvasPainter(ctx);
  ctx.save();
  ctx.translate(0, y);
  glow(ctx, 0, 0, struck ? 62 : 43, struck ? '#ffcc85a0' : '#c1dcff65', '#e5c3d600');
  const surface = ctx.createRadialGradient(-7, -8, 1, 0, 0, 22);
  surface.addColorStop(0, '#fffae1');
  surface.addColorStop(.28, struck ? '#ffe8ad' : '#e0eef4');
  surface.addColorStop(.70, struck ? '#d8a478' : '#8caabe');
  surface.addColorStop(1, '#534867');
  ellipse(0, 0, 21.7, 21.7, '#4c3c61');
  ellipse(0, 0, 20.9, 20.9, surface);
  ctx.save();
  ctx.clip(shape('M0-20.8A20.8 20.8 0 1 0 0 20.8A20.8 20.8 0 1 0 0-20.8Z'));
  ctx.rotate(angle);
  const facets = [struck ? '#fff0bc' : '#b5d4e9', '#fff6e3', '#bcadd1', '#9bc8da', '#eecba6', '#67829c'];
  for (let row = 0; row < 8; row++) {
    const yy = -24 + row * 6.5;
    for (let col = 0; col < 8; col++) {
      const xx = -25 + col * 6.8 - (row % 2) * 3.4;
      const tint = Math.floor(seeded(row * 29 + col * 13) * facets.length);
      ctx.save();
      ctx.translate(xx, yy);
      path(shape('M0 0 L6.8 0 L3.4 6.5Z'), facets[tint] + '92', '#fdf3cd76', .39);
      path(shape('M6.8 0L10.2 6.5H3.4Z'), facets[(tint + 4) % facets.length] + 'b4', '#fdf3cd76', .37);
      ctx.restore();
    }
  }
  ctx.restore();
  line(shape('M-19-5A19.7 19.7 0 0 1 5-19 M-15 12A19.7 19.7 0 0 0 19 3'), '#fff3d1d8', 1.1);
  star(ctx, -9.3, -10, struck ? 9.2 : 6.6, '#fffae4');
  star(ctx, 9, 7.9, 4, struck ? '#fffae4' : '#ffe6b6');
  ctx.restore();
}

function timesSquare(ctx: CanvasRenderingContext2D, view: MidnightView, target: number) {
  const { width, cameraX, sky, ground, celebrationTime, reducedMotion } = view;
  const x = target - cameraX;
  if (x < -370 || x > width + 370) return;
  const { path, line, ellipse, gradient } = canvasPainter(ctx);
  const time = celebrationTime === null ? 0 : reducedMotion ? MIDNIGHT_SHOW_SECONDS : celebrationTime;
  const struck = time >= MIDNIGHT_STRIKE_SECONDS;
  const descent = Math.min(1, time / MIDNIGHT_STRIKE_SECONDS);
  const drop = descent * descent * (2.2 - 1.2 * descent);
  const scale = Math.min(1, (ground - sky) * .78 / 270);
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(Math.max(.81, scale), scale);

  glow(ctx, 0, -98, 172, '#d7a28135', '#d7a28100');
  marquee(ctx, -144, -58, -1, 'AIR MAIL', '#713c62', '#efbac0');
  marquee(ctx, 145, -77, 1, 'NEW YORK', '#3b5a75', '#abd4d9');
  marquee(ctx, 206, -33, 1, 'THEATER', '#773f64', '#efab9f');

  const sandstone = gradient(-98, -132, 76, 30, [
    [0, '#8e7681'], [.29, '#9c7c7e'], [.54, '#655872'], [.82, '#3b405f'], [1, '#2d3551'],
  ]);
  const stone = gradient(0, -171, 0, 18, [
    [0, '#a78b8e'], [.23, '#7b687e'], [.72, '#4f4c69'], [1, '#323d58'],
  ]);
  path(shape('M-120 4V-55H-108V-84H-94V-108H-71V-125H-54V-136H55V-125H74V-108H92V-84H109V-55H120V4Z'),
    sandstone, '#403750', 1.45);
  path(shape('M-120 4V-55H-108V-84H-94V-108H-71V-125H-62V4ZM64 4V-125H74V-108H92V-84H109V-55H120V4Z'),
    '#64557086');
  line(shape('M-119-55H-108V-84H-94V-108H-71V-125H-54M57-125H74V-108H92V-84H109V-55H119'), '#e4b38f', 2);
  line(shape('M-118-51H-99V-79H-85V-102H-65M65-102H85V-79H99V-51H118'), '#998491', 1.25);
  const panels = [-110, -94, -78, -63, 63, 78, 94, 110];
  panels.forEach((px, column) => {
    const top = [-45, -75, -99, -113, -113, -99, -75, -45][column];
    tile(ctx, px - 4.9, top, 9.8, -top + 2, '#392f4d');
    tile(ctx, px - 3.3, top + 1.7, 6.6, -top - 1, column % 3 === 0 ? '#cba090' : '#53627c');
    for (let row = top + 4; row < -13; row += 10) {
      const color = seeded(column * 541 + row * 6) > .38
        ? (column % 3 === 0 ? '#ffe0a2' : column % 2 ? '#fac49d' : '#b8d8d7')
        : '#705b76';
      tile(ctx, px - 2.25, row, 4.5, 5.9, color);
    }
    span(ctx, px - 5.7, top + 3, px - 5.7, -3, '#d1a399', .85);
  });
  path(shape('M-55 3V-136H-48V-143H-35V-151H-26V-159H26V-151H35V-143H48V-136H55V3Z'),
    stone, '#342c48', 1.65);
  path(shape('M-27 2V-131H27V2Z'), '#302f4c', '#93757f', 1.1);
  path(shape('M-19 1V-120H19V1Z'), '#242840');
  line(shape('M-55 0V-136H-48V-143H-35V-151H-26V-159H26V-151H35V-143H48V-136H55V0'),
    gold, 1.7);
  line(shape('M-49 0V-131L-29-148H29L49-131V0 M-42 1V-127L-26-141H26L42-127V1 M-34 1V-126 M34 1V-126'),
    '#c59f8e', 1.1);
  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.scale(direction, 1);
    path(shape('M31-121L33-124H37V-20L34-17H31Z'), '#b4b7b480');
    for (let row = -117; row < -31; row += 15) {
      tile(ctx, 32, row, 3, 10, struck ? '#ffe3a9' : '#e3bb92');
      tile(ctx, 44, row, 2, 3, '#efbf9f');
    }
    line(shape('M42-130L52-136L63-134M57-117L74-117M57-10H114'), '#e8b290', 1.1);
    ctx.restore();
  }

  // The fixed dock hides the bottom of the mast and receives the ball directly above the clock.
  line(shape('M-2.8-156V-254M2.8-156V-254'), '#987d86', 1.6);
  for (let y = -245; y < -160; y += 8) span(ctx, -3, y, 3, y + 4, '#c6a38d8e', .73);
  span(ctx, 0, -251, 0, -165, '#e4b98a', .87);
  star(ctx, 0, -252, 4.6, gold);
  path(shape('M-19-159L-15-165H15L19-159Z'), '#8c6978', '#eac18d', 1);
  span(ctx, -13, -164, 13, -164, ivory, 1.25);
  crystal(ctx, -249 + drop * 63, reducedMotion ? .11 : time * .205, struck);

  path(shape('M-45-127L-39-136H39L45-127V-98H-45Z'), '#a48682', '#382e47', 1.4);
  path(shape('M-40-125L-35-132H35L40-125V-102H-40Z'), '#30243d', '#f0b984', 1.25);
  line(shape('M-36-129H36M-38-105H38'), '#a9716d', .9);
  ctx.font = '700 26px Barlow, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glow(ctx, 0, -117, 53, struck ? '#fcc07f4d' : '#ed987b25', '#fcc07f00');
  ctx.fillStyle = struck ? '#fff4c9' : '#f8d49e';
  ctx.fillText(struck ? '12:00' : '11:59', 0, -118, 71);

  path(shape('M-68-89L-59-96H59L68-89V-76L61-69H-61L-68-76Z'), '#b2887d', '#3e314a', 1.3);
  path(shape('M-63-87L-57-92H57L63-87V-78L57-73H-57L-63-78Z'), '#4c2e4b', '#f2bf8b', 1.2);
  ctx.font = '400 11.4px Caprasimo, serif';
  ctx.fillStyle = ivory;
  ctx.fillText('TIMES SQUARE', 0, -82, 110);
  for (let i = -6; i <= 6; i++) {
    ellipse(i * 8.4, -94, 1.03, 1, struck ? '#fff1bc' : '#f3c384');
    ellipse(i * 8.4, -71, .92, .94, '#efbf8d');
  }
  line(shape('M-13-60L0-66L13-60M-11-54L0-60L11-54M-9-48L0-54L9-48'), '#ba908f', 1.2);
  path(shape('M-40 2V-25H40V2Z'), '#3e3852', '#a77b7a', 1.15);
  line(shape('M-34 1V-20H34V1M-22 0V-18M22 0V-18M0-20V3M-34-13H34'), '#ce9b87', 1);
  ctx.restore();
}

export function paintMidnightWorld(ctx: CanvasRenderingContext2D, view: MidnightView, time: number, panorama?: HTMLImageElement) {
  const { width, ground, cameraX, x, stage, celebrationTime } = view;
  const target = worldAt(stage.destinationMetres);
  const distance = (x - STAGE_X_ORIGIN) / WORLD_UNITS_PER_METRE;
  nightSky(ctx, view, distance);
  paintedHorizon(ctx, view, distance, panorama);
  if (celebrationTime === null) fireworks(ctx, view, time, target);
  valley(ctx, view, distance);
  const city = smooth(590, 1075, distance);
  const arrival = smooth(1420, stage.destinationMetres, distance);
  skyline(ctx, view, skylines[0], city * .8, arrival);
  skyline(ctx, view, skylines[1], city, arrival);
  river(ctx, view, distance);
  const eastRiver = stage.landmarks.find(landmark => landmark.id === 'river');
  if (eastRiver) bridge(ctx, view, worldAt(eastRiver.metres));
  skyline(ctx, view, skylines[2], city * (.24 + .76 * smooth(1265, 1560, distance)), arrival);
  if (celebrationTime !== null) {
    const reflection = view.reducedMotion ? .67 : smooth(MIDNIGHT_STRIKE_SECONDS - .18, MIDNIGHT_STRIKE_SECONDS + .82, celebrationTime);
    if (reflection > 0) {
      ctx.save();
      ctx.globalAlpha = reflection;
      const center = target - cameraX;
      glow(ctx, center, ground - 73, Math.min(width * .43, 310), '#ffc58b48', '#ffc58b00');
      glow(ctx, center - 145, ground - 115, 104, '#eb96a526', '#eb96a500');
      glow(ctx, center + 155, ground - 134, 114, '#d9bedb2c', '#d9bedb00');
      ctx.restore();
    }
    fireworks(ctx, view, time, target);
  }
  const workshop = STAGE_X_ORIGIN + 140 - cameraX;
  if (!view.journeyLeg && workshop > -160 && workshop < width + 160) {
    paintWinterWorkshop(ctx, workshop, ground, null, stage.landmarks[0].name);
  }
  timesSquare(ctx, view, target);
  roofDeck(ctx, view, distance);
  landingDeck(ctx, view, target);
}

const transitionLayers = new WeakMap<CanvasRenderingContext2D, CanvasRenderingContext2D>();

export function blendMidnightWorld(
  ctx: CanvasRenderingContext2D, view: MidnightView, time: number, opacity: number, panorama?: HTMLImageElement,
) {
  if (opacity === 0 || opacity === 1) {
    transitionLayers.delete(ctx);
    if (opacity === 1) paintMidnightWorld(ctx, view, time, panorama);
    return;
  }
  let layer = transitionLayers.get(ctx);
  if (!layer) {
    layer = document.createElement('canvas').getContext('2d', { alpha: false }) ?? undefined;
    if (!layer) return;
    transitionLayers.set(ctx, layer);
  }
  const scale = ctx.getTransform().a;
  const width = Math.ceil(view.width * scale);
  const height = Math.ceil((view.height - view.sky) * scale);
  if (layer.canvas.width !== width) layer.canvas.width = width;
  if (layer.canvas.height !== height) layer.canvas.height = height;
  layer.setTransform(scale, 0, 0, scale, 0, -view.sky * scale);
  layer.lineJoin = ctx.lineJoin;
  layer.lineCap = ctx.lineCap;

  // Blend the finished landscape once so overlaps in the painted terrain stay opaque.
  paintMidnightWorld(layer, view, time, panorama);
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.drawImage(layer.canvas, 0, view.sky, width / scale, height / scale);
  ctx.restore();
}

export function paintRooftopPad(ctx: CanvasRenderingContext2D, x: number, ground: number, bale: HayBale) {
  const { ellipse, path, line, gradient } = canvasPainter(ctx);
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(bale.stretch, 1);
  ellipse(0, 2, 42, 5.2, '#10162b9e');
  path(shape('M-35-1L-30-19H30L35-1Z'), '#333c55', ink, 1.1);
  path(shape('M-27-16H27L23-3H-23Z'), '#2d2b47', '#966c69', 1);
  line(shape('M-19-4L-11-17L-5-4L2-17L8-4L15-17L21-4'), '#c78f70', 1.55);
  path(shape('M-38-26Q-37-30-32-30H32Q37-29 38-26L34-19H-34Z'), gradient(0, -30, 0, -19, [
    [0, '#7f9da5'], [.54, '#46727f'], [1, '#263a55'],
  ]), '#1d243e', 1.2);
  line(shape('M-33-28.7H33'), '#bbefdf', 1.6);
  line(shape('M-14-22L-8-26L-2-22M2-22L8-26L14-22'), '#e0e8c9', 1.45);
  ellipse(-29, -23.7, 2.5, 1.7, gold);
  ellipse(29, -23.7, 2.5, 1.7, gold);
  ctx.restore();
}

function signalRail(ctx: CanvasRenderingContext2D, atTop: boolean) {
  const { ellipse, line, path, gradient } = canvasPainter(ctx);
  ctx.scale(1, atTop ? -1 : 1);
  glow(ctx, 0, 4, 35, atTop ? '#e396ba52' : '#71d5cc54', '#dcb9aa00');
  path(shape('M-26 3L-19 .5H19L26 3L21 12L12 20H-12L-21 12Z'), gradient(0, 1, 0, 20, [
    [0, atTop ? '#936084' : '#548c94'], [.92, '#29334e'],
  ]), ink, 1.2);
  line(shape('M-23 4L-18 1H18L23 4'), atTop ? '#f7c4ce' : '#bdf3df', 1.6);
  line(shape('M-19 7L-13 15H13L19 7'), '#ceb098', .86);
  for (const xx of [-12, 0, 12]) {
    ellipse(xx, 8.5, xx === 0 ? 3.6 : 2, 3.2, xx === 0 ? '#fff0bd' : gold);
  }
  line(shape('M-7 16L0 11L7 16'), '#d0a588', 1);
}

export function paintSignalGates(ctx: CanvasRenderingContext2D, view: MidnightView) {
  const { cameraX, width, ground, stage } = view;
  const { path, line, ellipse, gradient } = canvasPainter(ctx);
  for (const gate of gatesForStage(stage)) {
    const x = gate.x - cameraX;
    if (x < -46) continue;
    if (x > width + 46) break;
    ctx.save();
    ctx.translate(x, gate.gapTop);
    path(shape('M0-74L21-66L12-34L9-25H-9L-12-34L-21-66Z'), gradient(-20, -72, 21, -29, [
      [0, '#bb83ab'], [.56, '#814d74'], [1, '#452c53'],
    ]), '#291f38', 1.65);
    path(shape('M0-74L8-62L0-30L-8-62Z'), '#e5b5c7', '#bf80a4', .8);
    line(shape('M-20-66L0-60L20-66M-16-47L0-30L16-47M-10-25L-6-15M10-25L6-15M0-28V-11'), gold, 1.04);
    ellipse(0, -28, 12, 2.5, '#be8c87');
    signalRail(ctx, true);
    ctx.restore();

    ctx.save();
    ctx.translate(x, gate.gapBottom);
    const support = ground - gate.gapBottom;
    tile(ctx, -7.5, 12, 15, support - 12, '#42374f');
    tile(ctx, -4.8, 13, 9, support - 15, '#7d727d');
    tile(ctx, -1.5, 13, 3, support - 15, '#c49b8d');
    for (let y = 22; y < support - 4; y += 15) {
      span(ctx, -6, y, 6, y + 10, '#ad9b92', .72);
    }
    ctx.translate(0, support);
    path(shape('M-23 2L-18-6H18L23 2Z'), '#494158', ink, 1.3);
    line(shape('M-17-5H17'), brass, 1.6);
    ctx.translate(0, -support);
    signalRail(ctx, false);
    ctx.restore();
  }
}
