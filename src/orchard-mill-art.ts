import { canvasPainter } from './scarf-art';

const ink = '#593637';
const timber = '#86493a';
const cream = '#ffdfa3';
const paths = new Map<string, Path2D>();

function fixedPath(data: string) {
  let shape = paths.get(data);
  if (!shape) {
    shape = new Path2D(data);
    paths.set(data, shape);
  }
  return shape;
}

function landmarkPainter(ctx: CanvasRenderingContext2D) {
  const { path, line, ellipse } = canvasPainter(ctx);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  return {
    fill: (data: string, color: string) => path(fixedPath(data), color),
    shape: (data: string, color: string, edge = ink, width = 1.7) => path(fixedPath(data), color, edge, width),
    stroke: (data: string, color: string, width = 1) => line(fixedPath(data), color, width),
    ellipse,
  };
}

function apple(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  const { fill, shape, stroke } = landmarkPainter(ctx);
  stroke('M.4 -2.5Q.4 -4.7 2.3 -5.4', '#654136', 1.25);
  fill('M1.3 -4.1Q2.4 -7 5.5 -5.1Q3.9 -3.6 1.3 -4.1Z', '#68865b');
  shape('M0 -2.8C3.5 -4.6 5.4 -1.4 4.5 1.4C3.7 4.1 1.9 5.3 .2 4.2C-2.2 5.4 -4.1 3.3 -4.5 .7C-5 -2.4 -2.4 -4 0 -2.8Z', '#ac4637', '#7d3835', 1);
  fill('M-3.8 .1Q-3.7 -3.1 -.8 -2.2Q1.1 -1.6 .5 .3Q-.6 2.1 -2.6 2.3Z', '#e77748');
  stroke('M-2.5 -.5l.8 -.8', '#ffd099', .9);
  ctx.restore();
}

const orchardApples = [
  [-68, -68, .82, -.3], [-49, -89, .89, .19], [-38, -64, 1.06, -.28], [-21, -81, .86, .19],
  [-9, -58, .94, .14], [-54, -53, .75, -.25], [-3, -90, .7, .25], [-36, -99, .71, -.36],
  [20, -66, .81, -.31], [40, -72, .78, .3], [32, -51, .88, -.13], [55, -60, .97, .3],
  [66, -47, .77, .22],
] as const;

export function paintAppleOrchard(ctx: CanvasRenderingContext2D) {
  ctx.save();
  const { fill, shape, stroke, ellipse } = landmarkPainter(ctx);

  ellipse(-38, 0, 34, 3.7, '#573c3040');
  ellipse(44, .6, 31, 3.4, '#573c3038');
  ellipse(-1, 1, 16, 3.1, '#573c3045');

  // The shorter tree leans toward the light across the gap between the trunks.
  shape('M48 -1Q37 .8 32 -1.1L36 -8Q38 -19 41 -36L33 -49L38 -53L48 -40L58 -54L63 -52Q56 -40 50 -30Q43 -11 48 -1Z', '#945839');
  fill('M37 -2L40 -15L46 -34Q50 -41 55 -46Q50 -35 46 -21L42 -3Z', '#d28b4f');
  stroke('M41 -7q2 -9 4 -14 M45 -5l-.1 2', '#694336', 1);
  shape('M9 -57Q7 -67 17 -70Q16 -81 30 -82Q37 -90 48 -84Q60 -85 65 -75Q77 -75 77 -64Q86 -59 81 -50Q85 -40 74 -37Q70 -28 58 -31Q45 -25 38 -34Q23 -30 20 -39Q8 -38 8 -49Q4 -52 9 -57Z', '#d3913e', '#7e4c38');
  fill('M12 -58Q10 -66 19 -70Q18 -80 31 -81Q38 -88 48 -83Q60 -85 64 -74Q73 -74 75 -67Q64 -68 59 -62Q51 -63 47 -56Q37 -58 32 -50Q24 -56 20 -51Q12 -51 12 -58Z', '#efb859');
  fill('M10 -49Q19 -46 24 -49Q27 -39 36 -43Q45 -37 52 -40Q59 -34 68 -40Q75 -40 81 -46Q82 -39 74 -38Q70 -29 59 -33Q46 -26 38 -35Q24 -31 21 -40Q10 -39 10 -49Z', '#b86b3d');
  stroke('M24 -75q4 -4 9 -3 M42 -78q6 -3 11 1 M18 -61l3 -1 M34 -60q3 -3 7 -2 M58 -70q3 -.7 5 1 M57 -39q4 1 7 -2', '#ffcf75', 1.5);

  // Forked trunk, crown and foreground boughs of the older tree.
  shape('M-47 -.5Q-39 -9 -37 -22Q-37 -38 -50 -48L-64 -56L-60 -63L-46 -56Q-38 -50 -33 -39Q-28 -53 -17 -63L-5 -68L-3 -61Q-18 -54 -24 -42Q-30 -28 -29 -17Q-30 -6 -22 -1Q-25 2 -32 -.9Q-41 2 -47 -.5Z', '#894d3b', ink, 1.85);
  fill('M-43 -.8Q-35 -11 -35 -23Q-33 -33 -32 -35Q-25 -52 -13 -57Q-25 -43 -29 -28Q-33 -8 -29 -2Q-35 -4 -39 -.5Z', '#c77c47');
  stroke('M-38 -4q4 -6 4 -16 M-44 -46q6 4 8 11 M-29 -22l-1 5', '#603936', 1.2);
  shape('M-77 -68Q-85 -75 -77 -84Q-78 -97 -64 -99Q-60 -107 -48 -105Q-38 -116 -27 -107Q-14 -112 -8 -100Q6 -103 10 -90Q22 -87 17 -75Q23 -64 13 -59Q14 -47 3 -46Q-5 -39 -14 -46Q-25 -40 -34 -50Q-44 -43 -54 -48Q-68 -43 -72 -55Q-82 -56 -77 -68Z', '#bd683a', '#704138', 1.9);
  fill('M-77 -70Q-83 -76 -75 -84Q-77 -96 -64 -98Q-60 -105 -47 -103Q-38 -114 -27 -106Q-14 -110 -8 -98Q4 -102 8 -90Q4 -83 -7 -83Q-12 -76 -23 -78Q-26 -68 -37 -72Q-49 -63 -57 -71Q-67 -65 -77 -70Z', '#e7a24a');
  fill('M-74 -61Q-66 -55 -58 -62Q-50 -54 -40 -60Q-35 -55 -30 -61Q-23 -53 -14 -58Q-6 -52 2 -59Q12 -59 16 -66Q17 -61 12 -59Q13 -49 3 -47Q-4 -41 -14 -47Q-25 -42 -34 -51Q-44 -45 -54 -50Q-67 -45 -72 -56Q-76 -57 -74 -61Z', '#a45039');
  stroke('M-71 -86q2 -5 8 -5 M-56 -98q4 -3 8 -2 M-34 -105q5 -2 8 2 M-15 -99q5 0 7 4 M-57 -77q4 -3 9 -2 M-31 -87q4 -2 7 -1 M1 -81l3 -1', '#ffd27a', 1.7);
  stroke('M-63 -62l3 1 M-26 -56l3 1 M-5 -70q4 .2 7 -3 M9 -59l-3 2', '#e69a50', 1.5);

  for (const [x, y, size, angle] of orchardApples) apple(ctx, x, y, size, angle);

  // A small picking ladder and a full bushel keep the trees rooted in a working orchard.
  ellipse(-63, .6, 15, 2.2, '#5e403742');
  stroke('M-74 -.9L-57 -47.5Q-56.2 -50 -55 -49M-61 -.5L-47 -43.8Q-46 -45.8 -45 -45M-71 -10L-57 -8M-67 -20L-54 -18M-64 -29L-51 -27M-60 -39L-48 -37', '#71463a', 3.3);
  stroke('M-74 -.9L-56 -48M-61 -.5L-46 -44M-71 -10L-57 -8M-67 -20L-54 -18M-64 -29L-51 -27M-60 -39L-48 -37', '#d9a367', 1.55);
  shape('M-13 -11Q-17 -17 -10 -20Q-2 -24 7 -20Q15 -17 12 -11Z', '#694538', ink, 1.4);
  apple(ctx, -7, -18, .77, -.18);
  apple(ctx, 1, -21, .87, .24);
  apple(ctx, 7, -16, .72, .31);
  shape('M-15 -15Q0 -10 14 -15L10 -3Q8 1 -.5 .8Q-10 .6 -12 -3Z', '#bb7943');
  fill('M-12 -13Q-6 -10 1 -11L0 -1Q-8 0 -10 -4Z', '#dfa258');
  stroke('M-13 -9Q.5 -5 12 -9 M-10 -5Q-.4 -2 10 -5 M-7 -9L-6 -5 M-1 -8v4 M6 -8l-.4 4', '#8e5136', 1.05);
  stroke('M-14 -14Q0 -10 13 -14', '#edb670', 1.9);
  apple(ctx, 23, -3, .73, .68);
  apple(ctx, 56, -3.1, .65, -.55);
  fill('M-78 1q-1 -3 -5 -4q1 4 5 4ZM-16 1q5 -4 8 -2q-4 3 -8 2ZM62 1q6 -4 9 -2q-4 4 -9 2Z', '#c77541');
  stroke('M-29 2l6 1 M30 2l5 -.9 M71 2q2 -.7 4 -1', '#ad7047', 1.1);
  ctx.restore();
}

function paintWheel(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(37, -32.5);
  ctx.scale(.91, 1);
  const { shape, stroke, ellipse } = landmarkPainter(ctx);

  // A second open rim and the paddle ends show the wheel's depth against the mill wall.
  const rearRim = 'M4.5 -31.6A31 31 0 1 1 4.5 30.4A31 31 0 1 1 4.5 -31.6Z';
  stroke(rearRim, ink, 5.3);
  stroke(rearRim, '#82563e', 3.4);
  stroke('M29 -16l4 -.8 M32 -7l4 -.6 M33 3l3.7 -.7 M30 13.5l4 -.9 M25 22.5l3.2 -.8', '#4f3634', 1.8);
  for (let spoke = 0; spoke < 8; spoke += 1) {
    ctx.save();
    ctx.rotate(spoke * Math.PI / 4 + .19);
    shape('M-2 2L-3 -25L3.2 -29L3.1 2Z', '#a26541', ink, 1.3);
    stroke('M-1 -4L-.7 -23', '#e2a16c', 1);
    shape('M-4 -27.3L-4.5 -33.1L6 -33.8L6.5 -28.4Z', '#9d5b3d', ink, 1.1);
    ctx.restore();
  }
  stroke('M0 -31.2A31.2 31.2 0 1 1 0 31.2A31.2 31.2 0 1 1 0 -31.2Z', ink, 7);
  stroke('M0 -31.2A31.2 31.2 0 1 1 0 31.2A31.2 31.2 0 1 1 0 -31.2Z', '#ac724b', 4.5);
  stroke('M-29.5 -7Q-25 -28 -4 -31 M1 -31Q9 -31 15 -26.9 M22 21Q14 31 4 31', '#efb07a', 1.4);
  stroke('M24 -18l3.1 2.2 M30 5l3 -.9 M11 28l1.3 3 M-14 26l-1.4 2.9 M-30 6l-3 .3', '#744635', 1.15);
  shape('M-7 -4.5L-1.5 -8L5.2 -6L8.1 -.5L5.3 5.5L-.9 7.5L-7 4.5Z', '#b37b51', ink, 1.5);
  ellipse(-.7, -.5, 3.8, 3.8, '#edb981');
  ellipse(-.6, -.3, 1.55, 1.55, '#694039');
  ctx.restore();
}

export function paintOldMill(ctx: CanvasRenderingContext2D) {
  ctx.save();
  const { fill, shape, stroke, ellipse } = landmarkPainter(ctx);
  ellipse(-13, .1, 58, 4.3, '#573c304c');
  ellipse(42, 1.8, 37, 3.2, '#573c303b');

  // The oak-framed mill is seen obliquely, with a long shingled roof and the wheel on its gable.
  shape('M-62 -55L-10 -66L-9 -3L-62 -.4Q-65 -1 -65 -4Z', '#d8a66e');
  fill('M-61 -53L-13 -64L-13 -49Q-42 -45 -62 -40Z', '#b77c55');
  shape('M-11 -67L25 -105L60 -66L61 -3Q28 1 -10 -3Z', '#b6855e');
  fill('M-9 -66L25 -101L57 -66L55 -58L24 -90L-7 -54Z', '#94674f');
  fill('M-7 -48L23 -76L22 -6L-8 -6Z', '#c29063');
  stroke('M-52 -54l-1 31 M-39 -57l-1 34 M-24 -60l-1 34 M1 -72L0 -35 M11 -82l-.7 24 M35 -83l-.4 22 M45 -74l1 16', '#916047', 1.15);
  shape('M-65 -22Q-38 -24 -10 -26L-9 -3L-62 -.2Q-66 -1 -66 -4Z', '#be9777', '#6f4c41', 1.35);
  fill('M-64 -11Q-39 -13 -10 -15L-10 -4L-63 -1Z', '#a47c66');
  stroke('M-64 -13l16 -.8q6 -1.1 12 -.7l25 -1.7 M-54 -21l.6 7.2 M-30 -23l1 7.4 M-59 -12l1 6.8 M-43 -14l1 6.4 M-21 -15l.9 6.1 M-64 -5l18 -2 17 -.5 18 -2', '#8f6c5b', 1.2);
  stroke('M-61 -19l6 -.2 M-49 -20l17 -.8 M-54 -9l10 -.8 M-38 -12l7 -.4 M-24 -5l8 -.7', '#ebbe8c', 1.25);

  shape('M-14 -68L-7 -70L-6 -2L-13 -2Z', timber);
  stroke('M-11 -50v44', '#dd9c65', 1.3);
  shape('M-6 -44L13 -67L18 -65L-5 -35Z', timber, ink, 1.3);
  shape('M-65 -52L-59 -54L-61 -22L-65 -21Z', timber, ink, 1.25);
  shape('M57 -66L62 -66L62 -1L56 -2Z', '#805443', ink, 1.3);

  shape('M-72 -53L-40 -94L24 -110L-13 -63Q-46 -57 -72 -53Z', '#ad543b', ink, 1.95);
  fill('M-68 -56L-40 -91L19 -106L-8 -75Q-29 -70 -38 -60Z', '#cd7548');
  fill('M-71 -54L-13 -64L-8 -70L-65 -62Z', '#8c4136');
  stroke('M-58 -70Q-31 -75 1 -86 M-49 -82Q-25 -87 11 -97 M-65 -62Q-39 -65 -14 -73 M-54 -70l7 -9 M-38 -74l6 -11 M-20 -79l6 -11 M-43 -66l6 -9 M-27 -70l6 -8 M-35 -88l6 -9 M-13 -92l5 -8', '#974634', 1.15);
  stroke('M-38 -92L20 -107 M-54 -78q16 -3 26 -7 M-37 -63q11 -1 21 -4 M-61 -65l8 -2 M-22 -86l8 -3', '#ec9860', 1.35);
  shape('M-16 -63L23 -109Q25 -111 27 -107L65 -66L58 -63L25 -99L-11 -59Z', '#c9754b', ink, 1.65);
  stroke('M-12 -64L23 -106Q25 -108 27 -104L61 -67', '#f3ac6b', 1.45);

  shape('M-48 -45L-31 -48L-31 -28L-49 -26Z', '#a56942', '#75483b', 1.4);
  shape('M-45 -43L-34 -45L-34 -31L-46 -29Z', '#48736d', '#613f35', 1.15);
  fill('M-44 -42L-39 -43L-45 -34Z', '#88a48a');
  stroke('M-40 -43L-40 -30 M-45 -36l11 -2 M-50 -26l20 -3', '#f2c492', 1.35);
  shape('M20 -86L33 -86L33 -70L19 -70Z', '#986345', '#684238', 1.3);
  shape('M22 -83L30 -83L30 -73L22 -73Z', '#40655f', '#634235', 1);
  stroke('M26 -83v10 M22 -78h8 M18 -69h16', '#efbd86', 1.25);

  // Open tailrace beneath the lower paddles and the little sluice beside the wheel.
  fill('M-14 -.3C-7 -2 3 -.8 12 -3.3C26 -6 38 -1 54 -2.7Q69 -3.8 80 .7Q72 3.8 56 3.2Q40 6.6 23 5Q9 7.2 -3 5Q-16 5.5 -20 3.2Z', '#638f7a');
  fill('M-12 .1Q.6 -1 12 -3Q25 -5 36 -2.3Q54 1 69 -.8Q65 2.5 54 2.9Q41 4 25 2.9Q15 5.4 4 3.9Q-9 5.2 -14 3Z', '#9bb29a');
  shape('M14 -10L14 -47Q29 -65 50 -54L54 -9Z', '#6c5041', '#68483d', 1.25);
  stroke('M22 -52v41 M32 -56v43 M43 -56v44', '#906850', 1.1);
  paintWheel(ctx);
  shape('M-8 -16L6 -16L12 -11L-7 -10Z', '#7a4d3d', ink, 1.35);
  fill('M-6 -12Q1 -11 10 -12Q5 -8 4.2 -1.4Q1.1 3.2 -12 2.4Q-6.7 -2.2 -6 -12Z', '#8bb2a1');
  stroke('M-3.1 -11Q-4 -3.5 -8.5 -.2Q-2 1.4 4 .7 M1.9 -10Q1.3 -6.3 -.1 -4 M9 3q6 -.2 11 -.9 M46 3q8 .2 14 -1.3 M61 -.1l7 .1', '#e1e9c7', 1.1);
  stroke('M-7 -15l13 -.3', '#dfa474', 1.2);

  shape('M-61 -.8Q-63 -2.7 -60 -8L-58 -12L-60 -14L-52 -15L-53 -11Q-45 -5 -49 -1Q-54 1 -61 -.8Z', '#dab07b', '#735040', 1.45);
  fill('M-58 -10Q-54 -9 -52 -5Q-54 -2 -59 -3Q-61 -5 -58 -10Z', '#f1c991');
  stroke('M-58 -12l5 .1 M-54 -8l1.8 2.2', '#a67250', 1);
  shape('M55 1Q53 -1 58 -5Q64 -8 68 -5L72 -.8Q71 1.8 63 1.9Z', '#a58672', '#775646', 1.35);
  fill('M56 -.5Q59 -4.3 63 -5.2Q67 -6 69 -2.8Q64 -1.9 59 -.2Z', '#d1ac85');
  stroke('M69 1q3 -5 6 -7 M72 1l6 -3 M-74 1q-1 -4 -4 -6 M-75 1l-5 -2', '#69764d', 1.3);
  stroke('M-42 .4l7 -.5 M-31 .4l4 -.3 M-73 -2l-1.3 -1.8', cream, 1);
  ctx.restore();
}
