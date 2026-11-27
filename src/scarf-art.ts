import type { turkeyDance } from './picnic-art';
import type { ScarfId } from './pilot';

const width = 560;
const height = 256;
const proofs = new Map<ScarfId, string>();
const skies: Record<ScarfId, readonly [string, string]> = {
  airmail: ['#3e7971', '#ffd391'],
  harvest: ['#593440', '#f2a34d'],
  aurora: ['#20263f', '#3a6c80'],
  express: ['#27374d', '#a36770'],
};

function stampEdge() {
  const edges = [
    [36, 27, 5, 1, 0],
    [17, 595, 20, 0, 1],
    [36, 573, 291, -1, 0],
    [17, 5, 276, 0, -1],
  ];
  const corners = [
    'H588Q595 5 595 12',
    'V284Q595 291 588 291',
    'H12Q5 291 5 284',
    'V12Q5 5 12 5',
  ];
  return 'M12 5' + edges.map(([count, firstX, firstY, dx, dy], edge) => {
    let perforations = '';
    for (let index = 0; index < count; index += 1) {
      const x = firstX + index * dx * 15.6;
      const y = firstY + index * dy * 16;
      perforations += `L${(x - 4 * dx).toFixed(1)} ${y - 4 * dy}q${4 * dx - 7 * dy} ${4 * dy + 7 * dx} ${8 * dx} ${8 * dy}`;
    }
    return perforations + corners[edge];
  }).join('') + 'Z';
}

const paperEdge = stampEdge();

function makeIllustration(ctx: CanvasRenderingContext2D, id: ScarfId) {
  const { path: fill, line: stroke } = canvasPainter(ctx);
  function disk(x: number, y: number, radius: number, color: string) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function fir(x: number, y: number, size: number, color: string, snow?: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    fill('M0 -37L8 -19H5L12 -10H8L16 -1L3 -3V2H-2V-3L-15 0L-7 -11H-11L-4 -20H-7Z', color);
    if (snow) fill('M0 -37L8 -19 4 -23 2 -19 -3 -23 -7 -20ZM2 -19L12 -10 5 -12 -1 -10 -4 -13 -10 -10ZM2 -10L16 -1 8 -4 2 -4 1 -6 -6 -3 -12 -3Z', snow);
    ctx.restore();
  }

  const sky = ctx.createLinearGradient(0, 0, 0, height * .76);
  sky.addColorStop(0, skies[id][0]);
  sky.addColorStop(1, skies[id][1]);
  rect(0, 0, width, height, sky);
  const winter = id === 'aurora' || id === 'express';

  if (winter) {
    for (let i = 0; i < 65; i += 1) {
      const x = (i * 107 + 5) % width;
      const y = (i * 59 + 11) % 157;
      disk(x, y, i % 11 === 0 ? 1.8 : .65 + i % 3 * .26, i % 4 === 0 ? '#f7dda1' : '#b8c9cbad');
    }
    for (const [x, y] of [[58, 41], [427, 28], [506, 88], [195, 66]]) {
      fill(`M${x} ${y - 7}l1.7 5.3 5.3 1.7-5.3 1.7-1.7 5.3-1.7-5.3-5.3-1.7 5.3-1.7Z`, '#f8d6a1');
    }
  }

  if (id === 'airmail') {
    disk(414, 87, 46, '#f8cf8a8a');
    disk(414, 87, 39, '#ffdb94');
    stroke('M51 66q37-15 93-6m-67 22q45-13 109-10m173-14q82-15 153-6m-52 68q44-5 83 3', '#ffe3ac9c', 1.3);
    fill('M0 149Q99 105 169 143T310 143Q406 101 560 158V256H0Z', '#718655');
    fill('M0 184Q80 134 171 173Q253 206 352 162T560 158V256H0Z', '#42634c');
    fill('M0 205Q91 160 228 200Q346 224 435 189Q496 172 560 185V256H0Z', '#344d38');
    fill('M0 244Q107 215 209 214Q105 227 57 256H0Z', '#c5a46a');
    fill('M44 190V165L78 153L109 165V188Z', '#b86346');
    fill('M37 169L47 149L80 142L115 167L106 168L78 151L50 166Z', '#593e3f');
    fill('M70 188V169L85 167V187Z', '#523f3b');
    stroke('M52 173v12m7-14v12m36-12v12m-17-10v12M410 194q22-8 53-9m-50 17q26-7 40-6M20 220q60-18 117-17m288 31q44-9 83-8', '#f0c28291', 1.1);
    for (const [x, y, size] of [[29, 197, .48], [127, 188, .6], [141, 192, .39], [495, 191, .64], [528, 192, .45]]) {
      fir(x, y, size, '#2f4f41');
    }
  } else if (id === 'harvest') {
    disk(411, 90, 64, '#f5bd6266');
    disk(411, 90, 56, '#ffd17c');
    stroke('M376 61q17-19 42-17m-52 27q-5 10-4 20m39 44q21 4 41-10', '#fff1acb5', 1.15);
    fill('M0 147Q55 130 116 147Q184 168 246 153Q344 136 408 155Q478 168 560 141V256H0Z', '#9e5647');
    fill('M0 181Q109 201 198 168Q277 139 378 163Q450 183 560 173V256H0Z', '#aa5c37');
    fill('M0 186Q171 168 276 194Q381 213 560 189V256H0Z', '#713931');
    for (let i = 0; i < 6; i += 1) {
      stroke(`M${12 + i * 91} 255Q${96 + i * 72} 224 ${237 + i * 39} ${192 + i * 4}`, '#e8a55899', 1.5);
    }
    for (const [x, y, size, lean] of [[26, 256, 1.1, -.22], [43, 256, .68, .3], [504, 256, .72, -.19], [533, 256, 1.18, .21]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      ctx.scale(size, size);
      stroke('M0 2Q-5 -34 2 -82', '#e8ad64', 1.7);
      for (let i = 0; i < 4; i += 1) {
        ctx.translate(0, -7);
        fill('M0 -40Q-12 -46 -12 -54Q0 -51 0 -40Q1 -50 11 -55Q10 -45 0 -40Z', i % 2 === 0 ? '#f3ba6c' : '#d99051');
      }
      ctx.restore();
    }
  } else if (id === 'aurora') {
    const ribbon = ctx.createLinearGradient(0, 4, 0, 132);
    ribbon.addColorStop(0, '#69578155');
    ribbon.addColorStop(.68, '#a08bc0cc');
    ribbon.addColorStop(1, '#a08bc000');
    fill('M0 31Q106 83 246 35Q387 -14 560 44V93Q415 3 266 76Q110 142 0 52Z', ribbon);
    const curtain = ctx.createLinearGradient(0, 78, 0, 166);
    curtain.addColorStop(0, '#5fc8a3da');
    curtain.addColorStop(1, '#43a59200');
    fill('M0 83Q116 118 252 76Q411 30 560 70V134Q433 61 275 130Q124 171 0 100Z', curtain);
    stroke('M0 86Q115 125 251 81Q414 25 560 72', '#a4e4b9df', 2.05);
    stroke('M0 91Q130 138 269 86Q418 35 560 81', '#a4e4b978', 1.25);
    stroke('M0 34Q106 90 246 42Q389-8 560 50', '#d9b5de73', 1.4);
    fill('M0 162L55 121L87 142L126 110L183 161L230 132L265 148L280 142L325 164L401 130L435 152L475 126L560 158V256H0Z', '#33495f');
    fill('M25 144L55 121L87 142L56 130L51 137ZM100 131L126 110L152 134L126 120L120 129ZM408 134L435 152L457 139L475 126L499 136L472 135L450 153Z', '#b4cdcd9e');
    fill('M0 210Q133 172 270 195Q419 219 560 180V256H0Z', '#28374d');
    fill('M0 230Q112 193 261 219Q388 246 560 209V256H0Z', '#597481');
    stroke('M29 236q79-24 174-12m188 19q70-7 108-17m-379 9q30-5 57-3', '#b8cdca80', 1.35);
    for (const [x, y, size] of [[35, 221, .94], [58, 213, .72], [91, 207, .4], [452, 203, .52], [479, 197, .49], [516, 202, .88], [551, 197, .63]]) {
      fir(x, y, size, '#28394e', '#7995a1');
    }
  } else {
    fill('M458 42A25 25 0 1 0 474 77A21 21 0 0 1 458 42Z', '#ffe5bb');
    fill('M0 164Q58 128 115 149Q171 182 231 151T368 154Q451 118 560 151V256H0Z', '#596375');
    fill('M0 190Q84 156 174 186Q277 210 384 180Q453 151 560 171V256H0Z', '#91a9ab');
    fill('M0 222Q95 183 200 207Q335 242 449 211Q510 190 560 193V256H0Z', '#cfdbce');
    for (const [x, y, size] of [[30, 211, 1.02], [50, 202, .65], [167, 204, .72], [464, 211, 1.02], [502, 199, .85], [530, 203, 1.31]]) {
      fir(x, y, size, '#335d57', '#e5e5d3');
    }
    fill('M64 210V184L107 164L149 184V207Z', '#a74941');
    fill('M58 185L101 151H112L155 183L150 187L107 160L65 190Z', '#394357');
    fill('M56 182L101 148H112L157 181L149 181L107 156L63 185Z', '#edf0d8');
    fill('M109 207V188Q115 178 122 188V207Z', '#67444d');
    rect(78, 189, 15, 11, '#f9bd68');
    rect(131, 187, 12, 10, '#f9bd68');
    stroke('M86 188v13m-8-6h15m42-9v12m-5-6h12', '#673d45', 1.2);
    disk(105, 170, 3.4, '#f9ca79');
    stroke('M24 226q83-11 98-7m207 24q47-4 77-12m-6 7q50-10 105-11', '#6a828c8c', 1.4);
  }

  const trail = winter ? '#efe7c3' : '#fff2c3';
  stroke('M118 133Q165 132 211 116M134 144Q166 145 195 135M153 152q18 0 32-5M347 92q24-7 44-8', trail + 'aa', 1.5);
  ctx.save();
  ctx.translate(276, 138);
  ctx.rotate(-.11);
  ctx.scale(2.26, 2.26);
  paintTurkey(ctx, { scarf: id, inFlight: true, flap: .22, reducedMotion: true });
  ctx.restore();

  stroke('M6 6H554V250H6ZM10 10H550V246H10Z', winter ? '#f5e0b88c' : '#ffe3ab9c', .9);
  const grain = [new Path2D(), new Path2D()];
  let seed = 0x85e62c;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 3900; i += 1) {
    const x = random() * width;
    const y = random() * height;
    grain[i % 2].rect(x, y, .9 + random() * 1.3, .45 + random() * .75);
  }
  ctx.fillStyle = '#fff0c123';
  ctx.fill(grain[0]);
  ctx.fillStyle = '#392c3627';
  ctx.fill(grain[1]);
}

export function scarfProof(id: ScarfId): string {
  const cached = proofs.get(id);
  if (cached !== undefined) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) makeIllustration(context, id);
  const scene = context
    ? `<image href="${canvas.toDataURL('image/webp', .86)}" x="20" y="20" width="${width}" height="${height}"/>`
    : `<rect x="20" y="20" width="${width}" height="${height}" fill="${skies[id][0]}"/>`;
  const proof = `<svg class="scarf-proof" viewBox="0 0 600 296" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="${paperEdge}" fill="#f5e2ad"/><rect x="17" y="17" width="566" height="262" fill="none" stroke="#b7814c" stroke-width="1.4"/>${scene}</svg>`;
  proofs.set(id, proof);
  return proof;
}

const paths = new Map<string, Path2D>();

function fixedPath(data: string) {
  let shape = paths.get(data);
  if (!shape) {
    shape = new Path2D(data);
    paths.set(data, shape);
  }
  return shape;
}

function smoothstep(value: number) {
  const fraction = Math.max(0, Math.min(1, value));
  return fraction * fraction * (3 - 2 * fraction);
}

export function canvasPainter(ctx: CanvasRenderingContext2D) {
  function path(data: string | Path2D, color: string | CanvasGradient, stroke?: string, weight = 1) {
    const shape = typeof data === 'string' ? new Path2D(data) : data;
    ctx.fillStyle = color;
    ctx.fill(shape);
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke(shape);
    }
  }
  function ellipse(x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(data: string | Path2D, color: string, weight = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke(typeof data === 'string' ? new Path2D(data) : data);
  }
  function gradient(x1: number, y1: number, x2: number, y2: number, colors: Array<[number, string]>) {
    const paint = ctx.createLinearGradient(x1, y1, x2, y2);
    colors.forEach(([stop, color]) => paint.addColorStop(stop, color));
    return paint;
  }
  return { path, ellipse, line, gradient };
}

interface TurkeyPose {
  scarf: ScarfId;
  inFlight?: boolean;
  descending?: boolean;
  ducking?: boolean;
  flap?: number;
  dance?: ReturnType<typeof turkeyDance> | null;
  reducedMotion?: boolean;
  biteAge?: number;
  eatLeg?: (age: number) => void;
}

const scarfCollar = 'M17 -15 Q22 -10 35 -13 L33 -6 Q26 -3 16 -9Z';
const scarfStitch = 'M19 -12 Q26 -8 31 -11';
const wovenScarves = {
  harvest: { tail: '#cc8038', collar: '#e4a24c', edge: '#803b25', stitch: '#ffe1a0' },
  aurora: { tail: '#247b6c', collar: '#39a48b', edge: '#243952', stitch: '#c0f1be' },
  express: { tail: '#ba352f', collar: '#d4443c', edge: '#722a32', stitch: '#ffd3aa' },
};

function paintScarf(ctx: CanvasRenderingContext2D, scarf: ScarfId, curve: number) {
  const { path, line } = canvasPainter(ctx);
  if (scarf === 'airmail') {
    path(`M18 -13 Q13 -10 4 -10 Q-8 -10 -21 ${-9 + curve} L-16 ${-3 + curve} L-21 ${3 + curve} Q1 1 13 -5 L23 -7Z`, '#326264', '#29484b', 1.15);
    path(fixedPath(scarfCollar), '#438280', '#29484b', 1.2);
    line(fixedPath(scarfStitch), '#79aaa1', 1.2);
    return;
  }

  const { tail, collar, edge, stitch } = wovenScarves[scarf];
  const ribbon = scarf === 'aurora'
    ? new Path2D(`M21 -13 C3 -7 -9 ${-12 + curve} -24 ${-10 + curve} Q-31 ${-9 + curve} -37 ${-3 + curve} L-29 ${curve} L-33 ${6 + curve} Q-23 ${curve} -12 ${3 + curve} C0 ${5 + curve} 14 0 24 -6Z`)
    : new Path2D(`M21 -14 Q7 -9 -5 ${-9 + curve * .55} Q-20 ${-8 + curve} -35 ${-8 + curve} L-29 ${-2 + curve} L-35 ${5 + curve} Q-9 ${6 + curve} 12 -3 L24 -7Z`);
  const knot = fixedPath('M16 -17 L15 -9 Q25 -1 34 -5 L36 -14 Q23 -10 16 -17Z');
  const fabric = new Path2D(ribbon);
  fabric.addPath(knot);
  path(ribbon, tail, edge, 1.35);
  path(knot, collar, edge, 1.35);

  ctx.save();
  ctx.clip(fabric);
  if (scarf === 'harvest') {
    ctx.fillStyle = '#833622a1';
    for (let x = -32; x < 38; x += 9) ctx.fillRect(x, -36, 3.6, 48);
    line(`M-38 ${-4 + curve} Q-12 ${-4 + curve} 5 -9 Q25 -14 37 -13`, '#8f3b28a8', 3.5);
    line(`M-38 ${3 + curve} Q-12 ${4 + curve} 5 -3 Q25 -8 37 -7`, '#ffce7e', 1.55);
  } else if (scarf === 'aurora') {
    line(`M-38 ${2 + curve} Q-26 ${-9 + curve} -12 ${-3 + curve} Q4 ${3 + curve} 17 -8 Q25 -15 37 -8`, '#694477', 5);
    line(`M-38 ${-0.5 + curve} Q-26 ${-11 + curve} -12 ${-5 + curve} Q4 ${1 + curve} 17 -10 Q25 -16 37 -10`, '#c3dcad', 1.4);
  } else {
    for (let x = -52; x < 62; x += 10) {
      line(fixedPath(`M${x} 12 L${x + 23} -32`), '#ffedc6', 3.95);
    }
  }
  ctx.restore();

  line(ribbon, edge, 1.05);
  line(knot, edge, 1.05);
  if (scarf !== 'express') line(fixedPath(scarfStitch), stitch, 1.1);
}

export function paintTurkey(ctx: CanvasRenderingContext2D, {
  scarf, inFlight = false, descending = false, ducking = false, flap = 0,
  dance = null, reducedMotion = false, biteAge = Infinity, eatLeg,
}: TurkeyPose) {
  const ink = '#512b37';
  const { path, ellipse, line, gradient } = canvasPainter(ctx);

  function danceFoot(hip: number, reach: number, near: boolean) {
    const ankle = hip + reach * .8;
    const sole = 20 - Math.abs(reach) * .43;
    ctx.beginPath();
    ctx.moveTo(hip, 10);
    ctx.quadraticCurveTo(hip + reach * .21 - 1, 17, ankle, sole);
    ctx.lineTo(ankle + 8, sole + 1);
    ctx.moveTo(ankle, sole);
    ctx.lineTo(ankle - 3, sole + 3);
    ctx.strokeStyle = near ? '#9c6136' : '#81523e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = near ? '#edb15f' : '#c88e50';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  const tail: ReadonlyArray<readonly [number, number, string, string]> = [
    [-80,49,'#a75043','#e48d50'],
    [-65,55,'#c56145','#eea25e'],
    [-49,61,'#d9784c','#f2ac61'],
    [-33,60,'#c56542','#e89450'],
    [-17,54,'#a64e40','#e28950'],
    [-2,47,'#95463e','#d87e49'],
  ];
  ctx.save();
  ctx.translate(-11, 3);
  ctx.rotate(dance ? dance.fan * -.3 : inFlight ? descending ? -.37 : -.2 - flap * .16 : 0);
  tail.forEach(([angle, length, color, tip]) => {
    ctx.save();
    ctx.rotate((angle + (dance?.fan ?? 0) * (angle + 40)) * Math.PI / 180);
    path(fixedPath('M-3 4 C-8 -14 -10 -28 -9 -40 C-9 ' + (-length - 4) + ' 8 ' + (-length - 5) + ' 10 -40 C11 -25 6 -11 3 4Z'), color, ink, 1.4);
    path(fixedPath('M-8 -38 C-8 ' + (-length - 2) + ' 7 ' + (-length - 3) + ' 9 -40 L8 -34 Q0 -40 -8 -33Z'), tip);
    line(fixedPath('M-7 -31 Q0 -35 8 -33'), '#f5c47e', 1.1);
    line(fixedPath('M1 -35 Q-1 -21 0 -9'), '#703e3f88', 1);
    ctx.restore();
  });
  ctx.restore();

  if (dance) {
    danceFoot(-7, dance.farFoot, false);
    danceFoot(8, dance.nearFoot, true);
  } else if (inFlight) {
    line(fixedPath('M-6 10 Q-10 19 -23 19 m4 -1 l-2 4 m2 -4 l-6 -1 M6 13 Q3 24 -11 23 m4 0 l-3 4 m3 -4 l-7 -1'), '#aa703c', 2.6);
  } else {
    line(fixedPath('M-7 11 L-8 21 L1 21 M-8 21 L-11 23 M8 11 L9 20 L17 21 M9 20 L6 23'), '#a46a3c', 2.8);
  }
  path(fixedPath('M-29 -1 C-27 -16 -7 -23 9 -16 C12 -13 15 -12 20 -14 C30 -12 32 4 24 11 C15 22 -7 20 -21 15 C-28 11 -31 5 -29 -1Z'), gradient(-3,-17,-3,20,[[0,'#865049'],[0.58,'#70434a'],[1,'#593340']]), ink, 1.75);
  path(fixedPath('M6 -12 C17 -11 19 -6 19 3 C13 13 4 16 -4 13 Q8 4 6 -12Z'), '#ad6c56');
  path(fixedPath('M15 -13 C18 -17 17 -30 22 -36 C27 -44 40 -43 45 -35 C51 -24 42 -15 36 -16 C34 -9 31 -5 27 -3 Q17 -4 15 -13Z'), '#cd7964', ink, 1.6);
  path(fixedPath('M20 -26 C19 -33 26 -39 33 -39 C41 -40 45 -33 44 -27 C44 -21 39 -18 34 -18 C27 -17 21 -19 20 -26Z'), '#d89073');
  path(fixedPath('M18 -24 C15 -34 19 -44 26 -47 C33 -51 42 -47 46 -41 L46 -37 Q38 -41 31 -38 Q26 -36 25 -26 L22 -21Z'), '#784b38', '#4d3335', 1.3);
  path(fixedPath('M18 -28 Q20 -39 25 -42 Q28 -37 25 -28 Q22 -24 18 -28Z'), '#aa704c', '#513438', 1);
  line(fixedPath('M20 -32 Q23 -40 26 -42 M20 -37 L26 -41 M35 -45 L40 -43'), '#d09462', 0.9);
  line(fixedPath('M23 -42 Q32 -48 43 -42'), '#54383a', 3);
  ellipse(28.5, -44.4, 5.1, 4.25, '#57383a');
  ellipse(29, -45, 4.3, 3.35, '#d6a15d');
  ellipse(29, -45.3, 3.1, 2.2, '#789194');
  ellipse(40, -43.3, 5.3, 4.05, '#543839');
  ellipse(40.5, -43.9, 4.35, 3.1, '#e1ad65');
  ellipse(40.5, -44.15, 3.15, 2.15, '#789194');
  line(fixedPath('M27 -45.5 L30 -47 M39 -44.25 L42 -45.5'), '#e2ece5', 1);
  path(fixedPath('M26 -9 C31 -9 34 -13 36 -19 C37 -24 42 -26 46 -23 C48 -20 43 -15 43 -10 C43 -3 37 2 32 -2 Q29 -5 26 -9Z'), '#a63049', '#703342', 1);
  const takingBite = !dance && !reducedMotion && biteAge < 0.42;
  const chomp = dance ? dance.grin * .8 : takingBite
    ? smoothstep((biteAge - 0.06) / 0.1) * (1 - smoothstep((biteAge - 0.17) / 0.05))
      + 0.42 * Math.sin(Math.PI * smoothstep((biteAge - 0.25) / 0.12))
    : 0;
  if (chomp > 0.01) {
    ctx.save();
    ctx.translate(42, -27);
    path(fixedPath('M-3 -1 Q3 -5 12 -4 L13 4 Q4 7 -1 4Z'), '#532b2d');
    ctx.save();
    ctx.rotate(chomp * 0.47);
    path(fixedPath('M-1 0 Q7 2 14 0 Q9 6 0 5Z'), '#d68947', '#8c4f3c', 1.05);
    ctx.restore();
    ctx.rotate(-chomp * 0.3);
    path(fixedPath('M-3 0 Q2 -6 7 -5 L15 0 Q9 3 -1 2Z'), '#f2b460', '#8c4f3c', 1.1);
    ctx.restore();
  } else {
    path(fixedPath('M39 -27 Q44 -33 49 -32 L57 -27 Q50 -23 42 -23Z'), '#f2b460', '#8c4f3c', 1.2);
    line(fixedPath('M46 -27 L55 -27'), '#b67241', 1);
  }
  const squint = takingBite ? smoothstep((biteAge - 0.19) / 0.045) * (1 - smoothstep((biteAge - 0.31) / 0.09)) : 0;
  if (ducking || squint > 0.7 || (dance?.grin ?? 0) > .94) {
    line(fixedPath('M30 -30 Q35 -35 40 -30'), '#57383a', 1.6);
  } else {
    ellipse(35, -31, 6.25, 6.9 - squint * 4, '#fff0ce');
    ellipse(37, -30.8, 2.75, 3.5 - squint * 2, '#432d37');
    ellipse(37.6, -32.1, .9, .9, '#fff9e8');
  }
  line(inFlight ? 'M28 -38 Q33 -42 38 -39' : 'M30 -39 Q34 -41 38 -39', ink, 1.25);
  if (!dance) eatLeg?.(biteAge);

  const scarfCurve = dance ? 1 - dance.wing * 6.5 : inFlight ? descending ? -14 : -7 - flap * 5 : 1;
  paintScarf(ctx, scarf, scarfCurve);
  path(fixedPath('M15 -7 L18 -5 Q6 7 -16 13 L-18 9 Q2 4 15 -7Z'), '#bb834f', '#583c38', 1);

  ctx.save();
  ctx.translate(-7, -1);
  ctx.rotate(dance?.wing ?? (descending ? .32 : inFlight ? .20 - flap * 1.30 : -.06));
  if (dance) ctx.scale(1 + dance.wing * .31, 1 + dance.wing * .11);
  else if (descending || ducking) ctx.scale(0.82, 0.57);
  path(fixedPath('M13 -5 C15 4 8 12 -3 14 C-14 17 -24 12 -27 6 Q-24 -2 -12 -7 C-2 -10 9 -10 13 -5Z'), gradient(0,-8,0,15,[[0,'#ab6856'],[1,'#804747']]), '#673c43', 1.35);
  line(fixedPath('M-19 4 Q-12 10 -4 6 M-14 0 Q-7 6 1 2 M-8 -3 Q-1 1 5 -2'), '#d58d67', 1.25);
  ctx.restore();

  path(fixedPath('M-26 7 Q-28 7 -29 12 L-30 15 Q-30 19 -26 20 L-16 22 Q-13 22 -12 19 L-9 12 Q-9 9 -13 8Z'), '#915735', '#583837', 1.2);
  path(fixedPath('M-26 7 L-14 8 Q-11 8 -11 11 L-13 14 Q-15 16 -17 15 L-26 13 Q-28 12 -27 9Z'), '#ba7c48', '#6a4337', 0.9);
  path(fixedPath('M-21 13 L-17 14 L-18 17 L-22 16Z'), '#e3ac66', '#6c4637', 0.8);
}
