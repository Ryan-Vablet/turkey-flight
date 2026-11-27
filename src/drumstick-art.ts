import type { FieldStamp } from './flight-model';

type Glaze = FieldStamp['value'];

// Horizontal artwork also fits the turkey's beak. The field renderer tilts it aloft.
const glazes = {
  1: { light: '#ffc073', skin: '#d87937', toast: '#9f4526', shadow: '#623027', shine: '#ffe0a3' },
  3: { light: '#ff9da0', skin: '#d94a63', toast: '#9c2e4d', shadow: '#512443', shine: '#ffd3cb' },
  5: { light: '#fff49a', skin: '#ffc438', toast: '#dd8425', shadow: '#904621', shine: '#fffad1' },
};
const spriteWidth = 54;
const spriteHeight = 36;
const density = 3;
const sprites = new Map<string, HTMLCanvasElement>();

function sprite(value: Glaze, bitten: boolean) {
  const key = value + (bitten ? '-bitten' : '-whole');
  const cached = sprites.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = spriteWidth * density;
  canvas.height = spriteHeight * density;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(density, density);
  ctx.translate(spriteWidth / 2, spriteHeight / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function fill(d: string, color: string | CanvasGradient, outline?: string, weight = 1.25) {
    const path = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = weight;
      ctx.stroke(path);
    }
  }
  function line(d: string, color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  }

  const ink = '#583027';
  const rim = '#fff0d3';
  const bone = 'M2 -3 Q9 -1.6 14 -2.8 C14.7 -7.6 21.8 -7 21.6 -2.4 C25.4 -.1 22.1 6.2 17.9 5.2 Q15.8 4.9 14.3 2.7 Q8 1.9 2 3.7Z';
  line(bone, rim, 2.9);
  fill(bone, '#ffedca', ink, 1.55);
  line('M6 1.4 Q11 .5 15.3 1.4 Q18.3 5.2 20.3 2.6', '#cfaa82', 1.25);
  line('M15.8 -3 Q17 -5.5 19 -4.4', '#fffef0', 1.5);

  const meat = bitten
    ? 'M-3.8 -7.8 Q.6 -5.2 5 -4 C10.4 -3 10.2 2.6 6.3 4.2 Q.1 6.2 -4.1 8.7 Q-7 8 -7.4 5.6 Q-3.8 4.5 -5 1.3 Q-1.4 .8 -2.9 -2.8 Q-.4 -4.2 -3.8 -7.8Z'
    : 'M-20.3 1.5 C-21.3 -5.6 -16.4 -11.3 -10.2 -11.7 C-4.4 -12.3 -1.1 -8.8 2.2 -6 Q4 -4.3 7 -3.8 C11.1 -2.8 10 2.8 6.3 4.1 Q1.4 5.2 -3.6 8.9 C-10.2 14 -19 10.7 -20.3 1.5Z';
  const glaze = glazes[value];
  const roast = ctx.createLinearGradient(-6, -11, -1, 10);
  roast.addColorStop(0, glaze.light);
  roast.addColorStop(.36, glaze.skin);
  roast.addColorStop(.77, glaze.toast);
  roast.addColorStop(1, glaze.shadow);
  line(meat, rim, 3.05);
  fill(meat, roast, ink, 1.6);
  if (bitten) {
    line('M-3.2 -2.8 Q-1.5 .7 -5 1.3 Q-3.8 4.4 -7.4 5.6', '#ffd8ac', 1.5);
  } else {
    // A single wet highlight follows the curve of the skin even at phone scale.
    fill('M-17.5 -3.5 Q-17 -8.1 -12.4 -9.3 Q-9.5 -10.2 -7.7 -8.9 Q-7.5 -7.8 -10 -7.6 Q-14.7 -7.1 -16 -3.4 Q-17.4 -1.5 -17.5 -3.5Z', glaze.shine);
    line('M-16.4 4.5 Q-13.2 9.6 -7.9 8.4', glaze.light, .95);
    fill('M-13.6 .7 q1.3 -1.4 2 -.2 q.2 1 -1.4 1.2Z M-8 -3 q1.6 -1.3 2.2 .1 q-.3 1.2 -1.6 .9Z', glaze.toast);
    if (value === 3) {
      line('M-7.7 3.8 Q-3.2 2.5 -1.4 -1.9 M-4.4 5 Q-.3 3.3 1.1 .4', '#f58b98', 1.55);
    }
    if (value === 5) {
      fill('M-8 -6 Q-7.4 -2.6 -4.8 -2 Q-7.2 -1.4 -8 1.7 Q-8.6 -1.4 -11.2 -2 Q-8.6 -2.6 -8 -6Z', '#fff7c2');
    }
  }
  if (value === 3) {
    fill('M5.8 -4.4 L9 -3.8 Q10.2 -.4 8.3 3.9 L5.5 4.8 Q7.5 .4 5.8 -4.4Z', '#e2e8e8', '#704759', 1);
    line('M7 -2.7 L7.2 -.8', '#fff9e4', .95);
  } else if (value === 5) {
    // Fluted paper frill gives the rare roast its own silhouette.
    fill('M7 -3.3 L11.2 -7.1 L12.8 -4.6 L15.3 -4.8 L14 -.7 L15.1 2 L12.9 3.1 L12.3 6.5 L7.1 3.4 Q8.4 -.2 7 -3.3Z', '#fff1c4', '#86562f', 1.15);
    line('M9.1 -1.6 L11.4 -4.3 M9.5 1 L12.2 2.7', '#d7aa69', .85);
  }
  sprites.set(key, canvas);
  return canvas;
}

export function paintDrumstick(ctx: CanvasRenderingContext2D, value: Glaze, bitten = false) {
  ctx.drawImage(sprite(value, bitten), -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
}

export function paintFloatingDrumstick(
  ctx: CanvasRenderingContext2D, screenX: number, item: FieldStamp, time: number, reducedMotion: boolean,
) {
  const phase = item.x * .031 + item.y * .019;
  const sway = reducedMotion ? 0 : Math.sin(time * 2.25 + phase);
  const scale = item.value === 5 ? 1.08 : item.value === 3 ? 1.04 : 1;
  ctx.save();
  ctx.translate(screenX, item.y + sway * 1.9);
  ctx.rotate(-.52 + sway * .037);
  ctx.scale(scale, scale);
  paintDrumstick(ctx, item.value);
  ctx.restore();
}

export function drumstickIconUrl() {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 72;
  const ctx = icon.getContext('2d')!;
  ctx.translate(36, 36);
  ctx.scale(1.65, 1.65);
  ctx.rotate(-.55);
  paintDrumstick(ctx, 1);
  return icon.toDataURL();
}
