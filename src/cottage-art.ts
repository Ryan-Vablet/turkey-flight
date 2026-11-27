import { canvasPainter } from './scarf-art';

const ink = '#573a3c';
const contours = new Map<string, Path2D>();

function contour(data: string) {
  let shape = contours.get(data);
  if (!shape) {
    shape = new Path2D(data);
    contours.set(data, shape);
  }
  return shape;
}

// The local origin is the foundation directly beneath Granny's front door.
export const COTTAGE_SILL_HEIGHT = 6;
export function paintCottage(ctx: CanvasRenderingContext2D, doorOpen: number) {
  const { path, line, ellipse } = canvasPainter(ctx);
  const fill = (d: string, color: string, edge?: string, weight = 1.7) => path(contour(d), color, edge, weight);
  const stroke = (d: string, color: string, weight = 1.2) => line(contour(d), color, weight);
  const door = contour('M-9 -6V-34Q-9 -39 -4 -40Q4 -42 9 -37V-6Z');
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Crushed grass and a well-worn walk tie the front step to the back of the lawn.
  fill('M-77 0Q-54 -8 -17 -6Q31 -8 67 -2Q77 1 67 4Q30 10 -17 8Q-64 7 -77 4Z', '#68663b');
  fill('M-8 -3Q3 -4 13 -1Q10 5 1 9Q-11 16 -16 28L-49 28Q-45 15 -28 9Q-11 4 -8 -3Z', '#c69762');
  stroke('M-36 18q6 -5 10 -5m2 -3 5 -2', '#edc48a', 1.6);

  // A broad shingled roof, with a shorter gable over the kitchen.
  fill('M-56 -3V-62L-28 -96L16 -65L57 -62L55 -4Q10 1 -56 -3Z', '#e9bd82', ink, 2.35);
  fill('M12 -66L57 -65L55 -4L12 -2Z', '#c28c68');
  fill('M-56 -60L-28 -96L12 -63V-55L-28 -85L-52 -56Z', '#c28a68');
  stroke('M-49 -49l13 1m12 0 10 1m-39 27 14 1m-16 10h15m52 -41 13 -1m17 0 6 -1m-37 39 13 -1m10 0 13 -1', '#af7c5e');
  fill('M-56 -5Q-14 -4 12 -5L56 -8L55 -1Q16 4 -56 1Z', '#8d7461', ink, 1.5);

  fill('M29 -82L27 -117L39 -119L42 -80Z', '#ac5d4a', ink, 2);
  fill('M35 -116L39 -117L42 -82L37 -84Z', '#84474a');
  fill('M25 -116L24 -122L40 -124L42 -117Z', '#bf7252', ink, 1.7);
  stroke('M29 -107l7 -1m-3 8 6 -1m-5 -7 .5 4', '#e59b69');

  fill('M-63 -62Q-45 -79 -32 -101Q-30 -106 -24 -106L21 -105Q29 -105 32 -98Q46 -76 63 -67L61 -60Q38 -57 13 -59Q-7 -76 -28 -94Q-40 -73 -58 -57Z', '#984f42', ink, 2.4);
  fill('M-28 -103Q-8 -105 20 -103Q25 -102 29 -97Q43 -78 56 -69Q31 -66 13 -69Q-10 -89 -28 -103Z', '#c66a4d');
  stroke('M-11 -92q18 2 34 -.5m-21 10q16 1 32 -1m-20 10q16 1 30 -1m-37 -22 4 5m3 8 4 5m5 -15 4 5m4 10 3 3', '#a85543', 1.05);
  fill('M-62 -63Q-44 -80 -31 -101Q-28 -105 -24 -101Q-3 -81 18 -64L13 -59Q-8 -76 -28 -96Q-40 -76 -59 -59Z', '#f0c286', ink, 1.35);
  stroke('M-19 -99q14 -2 29 -1m5 8 9 -.5m-13 8q6 1 12 0m10 7 8 -.4', '#e39764', 1.45);
  stroke('M23 -67q17 1 31 -2', '#703e42', 1.55);

  // The little round attic window carries the same cream glint as the goggles.
  ellipse(-28, -71, 7.5, 8, ink);
  ellipse(-28, -71, 5.9, 6.2, '#f3d09b');
  ellipse(-28, -71, 4.3, 4.6, '#6b8a7d');
  stroke('M-30.7 -72q.3 -2 2.3 -2.7', '#ffe2a4', 1.35);

  function windowAt(x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    fill('M-19 -11l6 1v20l-6 1zM13 -10l6 -1v22l-6 -1z', '#598277', ink, 1.35);
    stroke('M-17 -6v11m15 -3h3m15 -9v12', '#94ac8c');
    fill('M-12 11V-10Q-12 -13 -9 -13L10 -13Q12 -13 12 -11V11Z', '#f4be72', ink, 1.95);
    fill('M-10 -11H10Q7 -7 7 -3Q4 -5 3 -11Q1 -6 -1 -6Q-4 -6 -5 -11Q-6 -5 -10 -2Z', '#fff0bd');
    stroke('M0 -12V10M-10 0h20', '#95624b', 1.35);
    fill('M-14 10H14L13 13L-13 14Z', '#deaa72', ink, 1.3);
    ctx.restore();
  }
  windowAt(-35, -30, .84);
  windowAt(34, -31, .86);

  // Pie cooling in the kitchen window, just like the one Granny brings outside.
  fill('M-46 -19q2 -5 9 -5q6 0 9 4l-2 3h-13Z', '#d18a4f', ink, 1);
  stroke('M-41 -21l2 -1m2 2 2 -2m-12 4q8 2 20 -1', '#ffe0a2', 1.25);

  // A small hood and two steps keep the doorway readable when it opens for her.
  fill('M-15 -38L-12 -44Q-4 -45 9 -46l7 7Q0 -35 -15 -36Z', '#749487', ink, 1.7);
  path(door, '#533737', ink, 2.8);
  ctx.save();
  ctx.clip(door);
  fill('M-10 -15H10v10h-20Z', '#8d5c49');
  ctx.translate(-9, 0);
  ctx.scale(1 - .83 * doorOpen, 1);
  ctx.translate(9, 0);
  path(door, '#47746c', ink, 1.7);
  fill('M-6 -32Q-1 -37 6 -33V-24H-6Z', '#edb76a', '#38564f', 1.35);
  stroke('M-4 -31l4 -2m-5 14v8m10 -8v8', '#a2b49a');
  ellipse(5.8, -19, 1.5, 1.5, '#ffe0a0');
  ctx.restore();
  fill('M-12 -6H11L14 -2L-15 -1Z', '#e7bc8b', ink, 1.1);
  fill('M-16 -1L15 -2L17 2L-18 3Z', '#cda276', ink, 1.25);

  function pumpkin(x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    fill('M-10 -6Q-13 -13 -7 -16Q-4 -18 0 -15Q5 -18 9 -15Q14 -11 10 -4Q7 2 1 1Q-6 3 -10 -6Z', '#d88440', ink, 1.55);
    stroke('M-4 -13Q-8 -7 -4 -2M3 -13Q7 -8 4 -2', '#aa5b38');
    stroke('M-8 -11l1 -2', '#ffd087', 1.6);
    fill('M-1 -15l-1 -5 4 -2 1 2 -2 4Z', '#647953', ink, .9);
    ctx.restore();
  }
  ellipse(52, 1, 19, 3.6, '#725d3c');
  pumpkin(51, -1, 1.03);
  pumpkin(63, 2, .69);
  stroke('M-62 3l-3 -5m4 3 2 -4m96 5 3 -4m1 4 2 -2', '#758348', 1.45);
  ctx.restore();
}
