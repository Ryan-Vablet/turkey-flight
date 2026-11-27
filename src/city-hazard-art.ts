import {
  BALLOON_OUTLINE, CITY_HAZARDS, cityBalloonPosition, citySteamLobes, citySteamState,
  type CityBalloon, type CitySteamVent,
} from './city-hazards.ts';

interface CityHazardView {
  cameraX: number;
  width: number;
  ground: number;
  t: number;
  reducedMotion: boolean;
}

const FOIL = {
  gold: ['#fff2bb', '#edb15f', '#b66329', '#562a28'],
  copper: ['#ffcbad', '#ec8669', '#af4542', '#552b3e'],
  ice: ['#e3fbef', '#8eced4', '#477a99', '#263654'],
  rose: ['#ffe2db', '#e6a6c2', '#a45680', '#532e55'],
} as const;

function traceStar(ctx: CanvasRenderingContext2D, radius: number) {
  ctx.beginPath();
  BALLOON_OUTLINE.forEach(({ x, y }, i) => {
    if (i === 0) ctx.moveTo(x * radius, y * radius);
    else ctx.lineTo(x * radius, y * radius);
  });
  ctx.closePath();
}

function paintBalloon(ctx: CanvasRenderingContext2D, balloon: CityBalloon, view: CityHazardView) {
  const { ground, cameraX, t } = view;
  const position = cityBalloonPosition(balloon, t);
  const x = position.x - cameraX;
  const y = position.y;
  const r = balloon.radius;
  const anchor = balloon.x - cameraX;
  const knot = y + r * 0.61;
  const foot = ground - 9;
  const [light, satin, fold, shade] = FOIL[balloon.finish];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, knot);
  ctx.bezierCurveTo(x + 7, knot + 21, anchor - 7, foot - 25, anchor, foot - 4);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#22263b';
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = '#d8ba8c';
  ctx.stroke();

  ctx.fillStyle = '#242b40';
  ctx.fillRect(anchor - 4, foot - 5, 8, 14);
  ctx.fillStyle = '#ad876a';
  ctx.fillRect(anchor - 5, foot - 6, 10, 3);
  ctx.fillStyle = '#cdb28a';
  ctx.fillRect(anchor - 7, foot + 6, 14, 3);

  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.57);
  ctx.lineTo(-6, r * 0.73);
  ctx.lineTo(5, r * 0.77);
  ctx.closePath();
  ctx.fillStyle = fold;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = light;
  ctx.stroke();

  const shell = ctx.createRadialGradient(-r * 0.31, -r * 0.36, 0, 0, r * 0.05, r * 1.14);
  shell.addColorStop(0, light);
  shell.addColorStop(0.42, satin);
  shell.addColorStop(0.75, fold);
  shell.addColorStop(1, shade);
  traceStar(ctx, r);
  ctx.fillStyle = shell;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = '#292536';
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.57;
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.14);
  ctx.bezierCurveTo(-r * 0.38, r * 0.50, r * 0.66, r * 0.13, r, -r * 0.58);
  ctx.strokeStyle = shade;
  ctx.lineWidth = r * 0.11;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.08);
  ctx.bezierCurveTo(-r * 0.43, r * 0.35, r * 0.46, r * 0.13, r, -r * 0.66);
  ctx.strokeStyle = light;
  ctx.lineWidth = r * 0.046;
  ctx.stroke();
  ctx.restore();

  traceStar(ctx, r * 0.94);
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = light;
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.33);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.35, -r * 0.02, -r * 0.75);
  ctx.moveTo(r * 0.28, r * 0.21);
  ctx.quadraticCurveTo(r * 0.33, r * 0.40, r * 0.48, r * 0.53);
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

function paintSteamCloud(ctx: CanvasRenderingContext2D, vent: CitySteamVent,
  state: ReturnType<typeof citySteamState>, still: boolean) {
  if (state.mode === 'quiet') return;
  const top = vent.outletY - vent.height;
  const base = vent.outletY;
  ctx.save();
  ctx.beginPath();
  for (const { x, y, rx, ry } of citySteamLobes(vent)) {
    ctx.moveTo(x + rx, y);
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }
  if (state.mode === 'warning') {
    // Mark the height and width of the coming plume while the route is open.
    ctx.globalAlpha = 0.06 + state.progress * 0.08;
    ctx.fillStyle = '#ffb16c';
    ctx.fill();
    ctx.globalAlpha = 0.50 + state.progress * 0.42;
    ctx.strokeStyle = '#ffc789';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = still ? 0 : state.progress * 10;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const steam = ctx.createLinearGradient(-16, top, 13, base);
  steam.addColorStop(0, '#b5d9e3');
  steam.addColorStop(0.26, '#ddedf0');
  steam.addColorStop(0.62, '#e2e0e9');
  steam.addColorStop(1, '#ffccaa');
  ctx.fillStyle = steam;
  ctx.strokeStyle = '#5d5b81';
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = '#8ea7ba';
  ctx.globalAlpha = 0.40;
  ctx.lineCap = 'round';
  const lift = still ? 0 : state.progress * 28;
  for (let curl = 0; curl < 4; curl++) {
    const y = base - vent.height * (0.17 + curl * 0.23) - lift;
    const s = curl % 2 ? 1 : -1;
    const reach = 9 + curl * 3;
    ctx.beginPath();
    ctx.moveTo(-s * reach, y + 7);
    ctx.bezierCurveTo(s * (reach + 14), y + 17, s * (reach + 7), y - 14, -s * 4, y - 10);
    ctx.quadraticCurveTo(-s * 11, y - 6, s * 1, y - 3);
    ctx.lineWidth = 1.9 + curl * 0.6;
    ctx.stroke();
  }
  ctx.globalAlpha = 0.74;
  ctx.beginPath();
  ctx.moveTo(-6, base + 4);
  ctx.bezierCurveTo(-6, base - 19, 11, base - 18, 4, base - 33);
  ctx.strokeStyle = '#fff2cf';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function paintVent(ctx: CanvasRenderingContext2D, vent: CitySteamVent, view: CityHazardView) {
  const { ground, cameraX, t, reducedMotion } = view;
  const state = citySteamState(vent, t);
  const base = vent.outletY;
  const roof = base + 13;

  ctx.save();
  ctx.translate(vent.x - cameraX, 0);
  const facade = ctx.createLinearGradient(0, roof, 0, ground + 5);
  facade.addColorStop(0, '#373448');
  facade.addColorStop(1, '#22293e');
  ctx.fillStyle = facade;
  ctx.fillRect(-43, roof, 84, ground - roof + 3);
  ctx.beginPath();
  ctx.moveTo(-47, roof);
  ctx.lineTo(-37, roof - 7);
  ctx.lineTo(36, roof - 7);
  ctx.lineTo(47, roof);
  ctx.lineTo(42, roof + 4);
  ctx.lineTo(-43, roof + 4);
  ctx.closePath();
  ctx.fillStyle = '#655066';
  ctx.fill();
  ctx.strokeStyle = '#ba9179';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1e2639';
  ctx.fillRect(-43, roof + 4, 85, 3);
  for (let pane = -32; pane <= 23; pane += 28) {
    ctx.fillStyle = '#303044';
    ctx.fillRect(pane - 1, roof + 8, 14, 9);
    ctx.fillStyle = '#ac765e';
    ctx.fillRect(pane + 1, roof + 9, 4, 6);
    ctx.fillRect(pane + 7, roof + 9, 4, 6);
  }

  paintSteamCloud(ctx, vent, state, reducedMotion);

  const pipe = ctx.createLinearGradient(-14, 0, 17, 0);
  pipe.addColorStop(0, '#33334b');
  pipe.addColorStop(0.37, '#ba886a');
  pipe.addColorStop(0.58, '#795b59');
  pipe.addColorStop(1, '#343046');
  ctx.fillStyle = pipe;
  ctx.fillRect(-9, base, 18, 12);
  ctx.fillRect(-26, base + 7, 41, 5);
  ctx.fillStyle = '#292739';
  ctx.beginPath();
  ctx.ellipse(0, base, 12, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.mode === 'quiet' ? '#af8774' : '#ffcb8b';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (state.mode !== 'quiet') {
    ctx.fillStyle = state.mode === 'live' ? '#fff0cd' : '#e5a46f';
    ctx.beginPath();
    ctx.ellipse(0, base, 7, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const gauge = -29;
  const dialY = base - 4;
  ctx.fillStyle = '#242737';
  ctx.strokeStyle = state.mode === 'quiet' ? '#997863' : '#ffd59a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(gauge, dialY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#db956c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(gauge, dialY, 6.2, -2.7, -0.45);
  ctx.stroke();
  const needle = state.mode === 'quiet' ? -2.7 : state.mode === 'live' ? -0.45 : -2.7 + 2.25 * state.progress;
  ctx.strokeStyle = '#fff1cd';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gauge, dialY + 1);
  ctx.lineTo(gauge + 5.5 * Math.cos(needle), dialY + 5.5 * Math.sin(needle));
  ctx.stroke();
  ctx.restore();
}

export function paintCityHazards(ctx: CanvasRenderingContext2D, view: CityHazardView) {
  for (const hazard of CITY_HAZARDS) {
    const screenX = hazard.x - view.cameraX;
    if (screenX < -70) continue;
    if (screenX > view.width + 70) break;
    if (hazard.kind === 'balloon') paintBalloon(ctx, hazard, view);
    else paintVent(ctx, hazard, view);
  }
}
