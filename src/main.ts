import { drumstickIconUrl } from './drumstick-art';
import '@fontsource/caprasimo/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import './style.css';
import './route.css';
import './december.css';
import './midnight.css';
import './menu-motion.css';
import './flight-hud-motion.css';
import './scorecard-motion.css';
import { changeMenuRoute, stopMenuMotion } from './menu-motion';
import { updateDispatchChart } from './dispatch-chart';
import { icon } from './icons';
import { gameScreens, journeys, routeReadout, stampToken } from './screens';
import { getRouteBests, getRouteRecord, isRouteComplete, isRouteUnlocked, loadPilot, recordFlight, resetPilot, savePilot } from './pilot';
import { createWorkshop } from './workshop';
import { soundCue, unlockAudio } from './sounds';
import { endsInTimesSquare, JOURNEY_CHECKPOINT_METRES, type Stage } from './stage';
import { AFTERBURNER_SECONDS, RING_BOOST_SECONDS, RING_STAMPS, wingRefillSeconds } from './flight-model';
import type { createFlight, FlightEvent, FlightSnapshot } from './flight';

type Flight = Awaited<ReturnType<typeof createFlight>>;
type Hold = { key: string } | { pointer: number } | { assistive: true };
const pilot = loadPilot();
let stage: Stage = journeys[pilot.selectedRoute].stage;
const journey = () => journeys[stage.id];
const inCity = () => stage.id === 'stage-three' || stage.id === 'full-journey' && state.metres >= JOURNEY_CHECKPOINT_METRES;
const bestDistance = () => getRouteRecord(pilot, stage.id).distance;
const bestScore = () => getRouteRecord(pilot, stage.id).score;
const app = document.querySelector<HTMLElement>('#app')!;
document.documentElement.style.setProperty('--drumstick-image', 'url("' + drumstickIconUrl() + '")');
app.innerHTML = gameScreens();

const by = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = by('menu'), game = by('game'), field = by('field'), receipt = by('receipt');
const start = by<HTMLButtonElement>('start-button'), action = by<HTMLButtonElement>('flight-control');
const meadowButton = by<HTMLButtonElement>('field-action'), pause = by<HTMLButtonElement>('pause-button');
const manual = by<HTMLDialogElement>('manual'), pop = by('flight-pop'), meter = by('power-meter');
const soundButton = by<HTMLButtonElement>('sound-button'), full = by<HTMLButtonElement>('fullscreen-button');
const landButton = by<HTMLButtonElement>('land-button'), route = by('route-progress');
let routeStops: HTMLElement[] = [];
const duckButton = by<HTMLButtonElement>('duck-button');
const speedControl = by('airspeed-control'), brake = by<HTMLButtonElement>('speed-brake'), surge = by<HTMLButtonElement>('speed-surge');
const speedInputs = new Map<string, -1 | 1>();
const pickupGlow = by('pickup-glow'), expressTicket = by('express-ticket');
const picnicWelcome = by('picnic-welcome'), showScorecard = by<HTMLButtonElement>('show-scorecard');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let flight: Flight | undefined;
let state: FlightSnapshot = { phase: 'ready', metres: 0, capacity: 0, flaps: 0, flapsUsed: 0, flightSeconds: 0, bounces: 0, charge: 0, stamps: 0, boostRemaining: 0, dodgeCooldown: 0, wingRecovery: 0, wingReserve: 0, wingReserveCapacity: 0, throttle: 0, descending: false, canLand: false, aimForBullseye: false, landing: null };
let hold: Hold | null = null;
let loading = false, failed = false, bankedThisRun = 0, paid = false;
let firstFlapAt: number | null = null;
let lastPercent = -1, lastFlaps = '', lastControl = '', lastFeedback = 0;
let glowAnimation: Animation | undefined;

const workshop = createWorkshop(pilot, () => {
  flight?.setScarf(pilot.scarf);
  readPilot();
  cue('stamp');
}, () => {
  if (!game.hidden && state.phase === 'ready') flight?.reset(pilot.ranks, bestDistance(), stage, pilot.bonuses, pilot.modules);
}, () => {
  goHome();
  announce('Tour ' + (pilot.tours + 1) + ' begins at the post office.');
});

function announce(text: string) { by('announcement').textContent = text; }
function cue(name: Parameters<typeof soundCue>[0]) { if (pilot.sound) soundCue(name); }
function formatFlightTime(flightSeconds: number) {
  const tenths = Math.round(flightSeconds * 10);
  return Math.floor(tenths / 600) + ':' + (tenths % 600 / 10).toFixed(1).padStart(4, '0');
}
function setMenuRecord(id: string, value: string | null) {
  const reading = by(id);
  reading.textContent = value ?? '—';
  if (value === null) reading.setAttribute('aria-label', 'No record yet');
  else reading.removeAttribute('aria-label');
}
function readPilot() {
  document.querySelectorAll('[data-bank]').forEach(x => x.textContent = String(pilot.stamps));
  document.querySelectorAll('[data-best]').forEach(x => x.textContent = bestDistance() + ' m');
  const label = pilot.sound ? 'Mute sound' : 'Turn sound on';
  soundButton.innerHTML = icon(pilot.sound ? 'sound' : 'mute');
  soundButton.setAttribute('aria-label',label);
  soundButton.title = label;
}
function showRoute() {
  const leg = journey();
  const { distance, score } = getRouteRecord(pilot, stage.id);
  const { flightSeconds, flapsUsed } = getRouteBests(pilot, stage.id);
  by('menu-record-route').textContent = leg.name;
  by('menu-tour').hidden = pilot.tours === 0;
  by('menu-tour').textContent = 'Tour ' + (pilot.tours + 1);
  setMenuRecord('menu-distance-best', distance + ' m');
  setMenuRecord('menu-landing-best', score ? score + ' pts' : null);
  setMenuRecord('menu-time-best', flightSeconds === null ? null : formatFlightTime(flightSeconds));
  setMenuRecord('menu-flaps-best', flapsUsed === null ? null : String(flapsUsed));
  app.dataset.route = stage.id;
  updateDispatchChart(menu, stage.id, id => ({
    unlocked: isRouteUnlocked(pilot, id),
    completed: isRouteComplete(pilot, id),
  }));
  by('start-label').textContent = leg.fly;
  by('replay-label').textContent = stage.id === 'full-journey' ? 'Replay journey' : 'Replay stage';
  by('land-label').textContent = leg.land;
  landButton.title = by('land-label').textContent + ' (Down arrow)';
  by('field').setAttribute('aria-label', 'Fly from ' + leg.origin + (stage.id === 'full-journey' ? ' past Santa’s Workshop' : '') + ' to ' + stage.name);
  by('bounce-label').textContent = leg.bounces;
  by('welcome-speaker').textContent = leg.speaker;
  by('welcome-line').textContent = leg.greeting;
  route.innerHTML = routeReadout(stage);
  route.setAttribute('aria-label', stage.id === 'full-journey' ? 'Full Journey from Granny’s Lawn via Santa’s Workshop to Times Square' : 'Stage ' + leg.number + ' route to ' + stage.name);
  route.setAttribute('aria-valuemax', String(stage.destinationMetres));
  routeStops = [...route.querySelectorAll<HTMLElement>('[data-stop]')];
  updateRoute(0, false);
  readPilot();
}
function selectRoute(next: Stage) {
  if (!isRouteUnlocked(pilot, next.id) || stage.id === next.id && pilot.selectedRoute === next.id) return;
  const changedOnMenu = !menu.hidden && stage.id !== next.id;
  stage = next;
  pilot.selectedRoute = next.id;
  savePilot(pilot);
  if (changedOnMenu) changeMenuRoute(menu, showRoute);
  else showRoute();
}
function updateRoute(metres: number, aimNow: boolean) {
  const remaining = stage.destinationMetres - metres;
  const value = Math.min(metres, stage.destinationMetres);
  const status = remaining > 0 ? remaining + (stage.id === 'full-journey' ? ' m to NYC' : ' m to target') : remaining < 0 ? -remaining + ' m past center' : 'At the bullseye';
  route.style.setProperty('--travel', (value / stage.destinationMetres * 100) + '%');
  route.setAttribute('aria-valuenow', String(value));
  route.setAttribute('aria-valuetext', metres + ' metres flown. ' + status + (aimNow ? '. Bullseye timing.' : ''));
  by('route-remaining').textContent = aimNow ? 'Bullseye timing!' : status;
  for (const stop of routeStops) stop.classList.toggle('reached', metres >= Number(stop.dataset.stop));
}
function render(stateNow: FlightSnapshot) {
  const previousFlaps = state.phase === 'flying' && stateNow.phase === 'flying' ? state.flaps : stateNow.flaps;
  const enteringApproach = stateNow.canLand && !state.canLand && stateNow.phase === 'flying';
  const passedWorkshop = stage.id === 'full-journey' && state.metres < JOURNEY_CHECKPOINT_METRES
    && stateNow.metres >= JOURNEY_CHECKPOINT_METRES && stateNow.phase === 'flying';
  const aimNow = stateNow.aimForBullseye;
  if (stateNow.metres !== state.metres || stateNow.canLand !== state.canLand || aimNow !== state.aimForBullseye || stateNow.phase === 'ready') {
    updateRoute(stateNow.metres, aimNow);
    landButton.classList.toggle('aim-now', aimNow);
  }
  if (stateNow.boostRemaining !== state.boostRemaining) {
    expressTicket.hidden = stateNow.boostRemaining <= 0 || stateNow.phase !== 'flying';
    expressTicket.style.setProperty('--boost-left', String(stateNow.boostRemaining / (RING_BOOST_SECONDS + (pilot.bonuses.spring ? AFTERBURNER_SECONDS : 0))));
  }
  if (stateNow.throttle !== state.throttle || stateNow.phase === 'ready') {
    brake.setAttribute('aria-pressed', String(stateNow.throttle === -1));
    surge.setAttribute('aria-pressed', String(stateNow.throttle === 1));
  }
  if (stateNow.wingRecovery !== state.wingRecovery || stateNow.phase === 'ready') {
    by('flap-icons').style.setProperty('--wing-recovery', Math.round(stateNow.wingRecovery * 100) + '%');
  }
  if (stateNow.wingReserve !== state.wingReserve || stateNow.phase === 'ready') {
    by('reserve-count').textContent = String(stateNow.wingReserve);
  }
  state = stateNow;
  game.dataset.phase = state.phase;
  by('distance').textContent = String(state.metres);
  const power = Math.floor(state.charge * 100);
  if (lastPercent !== power) {
    const previous = lastPercent;
    lastPercent = power;
    meter.style.setProperty('--needle', (-120 + power * 2.4) + 'deg');
    meter.setAttribute('aria-valuenow', String(power));
    by('charge-percent').textContent = String(power);
    meter.classList.toggle('full-tension', power === 100);
    by('tension-hint').textContent = power === 100 ? 'Fully wound!' : state.phase === 'charging' ? 'Release when ready' : 'Hold, then release';
    if (state.phase === 'charging' && power > 0 && Math.floor(previous / 25) < Math.floor(power / 25)) cue('ratchet');
  }
  const flapsKey = stage.id + ':' + state.flaps + '/' + state.capacity + ':' + (state.wingReserve > 0);
  if (flapsKey !== lastFlaps) {
    lastFlaps = flapsKey;
    const feathers = by('flap-icons');
    const extra = Math.max(0, state.flaps - state.capacity);
    feathers.innerHTML = Array.from({ length: state.capacity }, (_, i) => {
      const refill = state.wingReserve > 0 && i === state.flaps;
      const wasFilled = i < previousFlaps;
      const filled = i < state.flaps;
      const changed = filled === wasFilled ? '' : filled ? ' wing-gained' : ' wing-spent';
      return '<span class="' + (filled ? 'filled' : 'used') + changed + '">' + icon('feather') +
        (refill ? '<i class="refilling-wing">' + icon('feather') + '</i>' : '') + '</span>';
    }).join('') +
      (extra ? '<b class="bonus-flaps' + (state.flaps > previousFlaps ? ' wing-gained' : '') + '">+' + extra + '</b>' : '');
    feathers.setAttribute('aria-label', extra ? state.flaps + ' flaps available, including ' + extra + ' bonus' : state.flaps + ' of ' + state.capacity + ' flaps remaining');
  }
  const canDive = state.metres < stage.approachMetres;
  const controlKey = [stage.id, state.phase, state.flaps === 0, state.wingReserve > 0, state.canLand, state.descending, state.dodgeCooldown > 0, canDive].join('-');
  if (controlKey !== lastControl) {
    lastControl = controlKey;
    const inAir = state.phase === 'flying';
    const text = state.descending && inAir ? 'Landing…' : inAir ? (state.flaps ? 'Flap wings' : state.wingReserve ? 'Coast to refill' : 'Gliding…') : state.phase === 'charging' ? 'Release to fly!' : 'Hold to charge';
    by('control-label').textContent = text;
    action.querySelector('.control-icon')!.innerHTML = icon(inAir ? 'feather' : 'hand');
    action.setAttribute('aria-disabled', String(inAir && (!state.flaps || state.descending)));
    landButton.hidden = !inAir || !state.canLand || state.descending;
    speedControl.hidden = !inAir || state.descending;
    duckButton.hidden = !canDive || !inAir || state.descending;
    duckButton.setAttribute('aria-disabled', String(state.dodgeCooldown > 0));
    by('duck-label').textContent = state.dodgeCooldown > 0 ? 'Recovering' : 'Duck';
    game.classList.toggle('on-approach', !landButton.hidden);
    route.classList.toggle('approaching', inAir && (state.canLand || state.descending));
    meadowButton.setAttribute('aria-label', inAir ? text : 'Hold to charge the springboard, release to launch');
  }
  if (passedWorkshop) {
    feedback(icon('gift') + ' Santa’s flyover · Next stop NYC!', 2400);
    announce('Santa’s Workshop below! Keep flying to Times Square.');
  } else if (enteringApproach) {
    feedback(icon('target') + ' ' + journey().sight);
    announce(stage.name + ' is in reach. Choose ' + by('land-label').textContent + ' or press Down. For the bullseye, wait until the button turns gold.');
  }
}
function hideFeedback() {
  clearTimeout(lastFeedback); pop.hidden = true;
}
function feedback(html: string, duration = 850) {
  hideFeedback(); pop.innerHTML = html; pop.hidden = false;
  if (!reducedMotion.matches) {
    pop.animate([{ transform:'translate(-50%, 8px) scale(.88)' }, { transform:'translate(-50%, 0) scale(1)' }], {duration:220, easing:'ease-out'});
  }
  lastFeedback = window.setTimeout(() => { pop.hidden = true; }, duration);
}
function glowOnPickup() {
  glowAnimation?.cancel();
  const frames = reducedMotion.matches
    ? [{opacity:.48}, {opacity:.48, offset:.6}, {opacity:0}]
    : [{opacity:.72}, {opacity:1, offset:.14}, {opacity:.70, offset:.43}, {opacity:0}];
  glowAnimation = pickupGlow.animate(frames, {duration:reducedMotion.matches ? 360 : 570, easing:'ease-out'});
}
function onFlightEvent(event: FlightEvent) {
  if (event === 'midnight') {
    cue('midnight');
    by('welcome-line').textContent = 'Happy New Year!';
    announce('Midnight in Times Square. Happy New Year!');
    return;
  }
  if (event === 'pickup' || event === 'ring') {
    // Count from the flight snapshot so simultaneous pickups are banked exactly once.
    const count = state.stamps - bankedThisRun;
    if (count > 0) {
      bankedThisRun = state.stamps;
      pilot.stamps += count;
      savePilot(pilot); readPilot();
    }
    glowOnPickup();
    if (event === 'ring') {
      by('express-pay').textContent = '+' + RING_STAMPS;
      cue('ring');
      announce('Express ring! Speed boost, ' + RING_STAMPS + ' stamps and one extra flap.');
    } else {
      cue('bite');
      if (count > 0) feedback(stampToken + ' +' + count);
    }
    return;
  }
  if (event === 'ring-receipt') {
    by('express-pay').textContent = '+' + (RING_STAMPS + 2);
    announce('First express ring! Five stamps, a speed boost and one extra flap.');
    return;
  }
  if (event === 'feather' || event === 'double-feather' || event === 'bounce-flap') {
    cue('feather');
    const gain = event === 'double-feather' ? '+2 flaps' : '+1 flap';
    const source = event === 'bounce-flap' ? 'Gravy Grips' : event === 'double-feather' ? 'Double Stuffing' : 'Feather';
    feedback(icon('feather') + ' ' + (event === 'feather' ? '' : source + ' · ') + gain);
    announce(source + '. ' + state.flaps + ' flaps available.');
    return;
  }
  if (event === 'stamp-bonus') {
    feedback(stampToken + ' Postmaster’s Punch +3');
    announce('Five drumsticks collected. Three bonus stamps earned.');
    return;
  }
  if (event === 'gate-clear') {
    feedback(icon('wind') + ' Clean gate · Reserve ' + state.wingReserve);
    return;
  }
  if (event === 'gate') {
    cue('gate');
    const warning = inCity() ? 'Clipped a signal!' : 'Clipped a lantern!';
    feedback(icon('bell') + ' ' + warning);
    announce(warning + ' Flap to recover.');
    return;
  }
  if (event === 'balloon' || event === 'steam') {
    cue(event === 'steam' ? 'steam' : 'balloon');
    const warning = event === 'steam' ? 'Steam updraft!' : 'Balloon hit · Slowed!';
    feedback(icon(event === 'steam' ? 'wind' : 'party') + ' ' + warning);
    announce(warning);
    return;
  }
  if (event === 'snowball' || event === 'poop') {
    const snow = event === 'snowball';
    cue(event);
    feedback(icon(snow ? 'snow' : 'tracks') + (snow ? ' Snowball! Slowed down' : ' Splat!'));
    announce(snow ? 'A snowball slowed you briefly.' : 'Reindeer poop hit your wings. ' + state.flaps + ' flaps left.');
    return;
  }
  cue(event === 'land' && state.landing?.hit ? 'delivery' : event);
  if (event === 'launch') {
    announce('Launched at ' + Math.floor(state.charge * 100) + ' percent power.' + (inCity() ? ' Avoid parade balloons and rooftop steam.' : stage.id !== 'stage-one' ? ' Tap Duck or press Down to dodge reindeer drops.' : ''));
    feedback(icon('feather') + ' Tap to climb · Coast to refill');
  }
  if (event === 'flap') {
    firstFlapAt ??= state.metres;
    announce(state.flaps + ' flaps left.');
  }
  if (event === 'bounce') feedback(icon('launch') + (inCity() ? ' Pad bounce!' : stage.id === 'stage-one' ? ' Hay bounce!' : ' Snow bounce!'));
  if (event !== 'land' || paid) return;
  paid = true; hold = null; speedInputs.clear(); hideFeedback();
  const newBest = state.metres > bestDistance();
  const landing = state.landing!;
  const points = Math.round(landing.score);
  const firstDelivery = landing.hit && !isRouteComplete(pilot, stage.id);
  // A pickup and a landing may share their final physics step.
  pilot.stamps += 1 + Math.max(0, state.stamps - bankedThisRun);
  bankedThisRun = state.stamps;
  recordFlight(pilot, stage.id, state.metres, points, { flightSeconds: state.flightSeconds, flapsUsed: state.flapsUsed });
  const next = onwardStage();
  if (firstDelivery && next) pilot.selectedRoute = next.id;
  savePilot(pilot); readPilot();
  receipt.dataset.delivery = landing.hit ? 'hit' : 'miss';
  receipt.toggleAttribute('data-bullseye', landing.bullseye);
  picnicWelcome.toggleAttribute('data-bullseye', landing.bullseye);
  by('next-route').hidden = !next;
  if (next) by('next-route-label').textContent = onwardLabel(next);
  by('result-emblem').innerHTML = icon(landing.hit ? endsInTimesSquare(stage) ? 'party' : stage.id === 'stage-two' ? 'gift' : 'target' : 'mail');
  by('result-title').textContent = landing.bullseye ? 'Bullseye!' : landing.hit ? 'Delivery made!' : 'Flight complete!';
  by('result-main-value').textContent = String(landing.hit ? points : state.metres);
  by('result-unit').textContent = landing.hit ? 'pts' : 'm';
  const offset = Math.abs(landing.offsetMetres);
  if (landing.hit) {
    const precision = offset < .05 ? 'Dead center' : offset.toFixed(1) + ' m from center';
    const trip = stage.id === 'full-journey' ? 'Full Journey' : 'Stage ' + journey().number;
    by('result-accuracy').textContent = trip + ' complete · ' + precision + ' at ' + state.metres + ' m';
    by('result-best').innerHTML = firstDelivery && next?.id === 'full-journey'
      ? icon('mail') + ' Full Journey unlocked!'
      : icon('trophy') + ' Best landing ' + bestScore() + ' pts';
  } else {
    const gap = offset - stage.zoneRadius;
    const difference = gap < 1 ? 'Just ' : Math.round(gap) + ' m ';
    by('result-accuracy').textContent = difference + (landing.offsetMetres < 0 ? 'short of ' : 'past ') + stage.name + ' · 0 pts';
    by('result-best').innerHTML = icon('trophy') + (newBest ? ' New distance record' : ' Best flight ' + bestDistance() + ' m');
  }
  const clock = by<HTMLTimeElement>('result-time');
  clock.textContent = formatFlightTime(state.flightSeconds);
  clock.dateTime = 'PT' + state.flightSeconds.toFixed(1) + 'S';
  by('result-time-label').textContent = landing.hit ? (stage.id === 'full-journey' ? 'Journey time' : 'Stage time') : 'Flight time';
  by('result-flaps').textContent = String(state.flapsUsed);
  by('result-coast').textContent = (firstFlapAt ?? state.metres) + ' m';
  by('result-charge').textContent = Math.floor(state.charge * 100) + '%';
  by('result-bounces').textContent = String(state.bounces);
  by('result-pay').textContent = '+' + (state.stamps + 1) + (state.stamps === 0 ? ' stamp' : ' stamps');
  by('result-pay-detail').textContent = state.stamps + ' in pickups + 1 for landing';
  pause.hidden = true;
  if (landing.hit) {
    by('welcome-landing-score').textContent = String(points);
    picnicWelcome.hidden = false;
    by('welcome-speaker').textContent = journey().speaker;
    by('welcome-line').textContent = journey().greeting;
    showScorecard.focus({preventScroll:true});
    announce((endsInTimesSquare(stage) ? 'You made it to Times Square! The ball is dropping. ' : stage.id === 'stage-two' ? 'Christmas delivery made! The turkey celebrates at Santa’s workshop. ' :
      'Delivery made! The turkey dances on the lawn. Granny comes out smiling with a pumpkin pie. ') + points + ' points.');
  } else openScorecard();
}
function onwardLabel(next: Stage) {
  return next.id === 'full-journey' ? journeys['full-journey'].fly : 'Continue to ' + next.name;
}
function onwardStage() {
  const next = journey().next;
  return state.phase === 'landed' && state.landing?.hit && next && isRouteUnlocked(pilot, next.id) ? next : null;
}
function continueJourney() {
  const next = onwardStage();
  if (!next || game.hidden || receipt.hidden) return;
  const points = Math.round(state.landing?.score ?? 0);
  const destination = stage.name;
  selectRoute(next);
  ready();
  feedback(icon('mail') + ' ' + destination + ' · ' + points + ' pts', 2300);
  announce('Next delivery. Launch from ' + journey().origin + ' to ' + stage.name + '.');
  if (!reducedMotion.matches) field.animate([{opacity:.5}, {opacity:1}], {duration:520, easing:'ease-out'});
}
function openScorecard() {
  picnicWelcome.hidden = true;
  receipt.hidden = false;
  by(!by('next-route').hidden ? 'next-route' : 'replay-button').focus({preventScroll:true});
  const lead = state.landing?.hit ? 'Scorecard. ' : 'Landed at ' + state.metres + ' metres. ';
  announce(lead + by('result-accuracy').textContent + '.');
}
function ready() {
  if (!flight) return;
  hold = null; paid = false; firstFlapAt = null; bankedThisRun = 0; speedInputs.clear();
  hideFeedback(); glowAnimation?.cancel(); picnicWelcome.hidden = true; receipt.hidden = true; pause.hidden = false;
  flight.setScarf(pilot.scarf);
  flight.reset(pilot.ranks, bestDistance(), stage, pilot.bonuses, pilot.modules);
  flight.setPaused(false);
  action.focus({preventScroll:true});
}
async function enterRunway() {
  if (loading || menu.hidden || workshop.isOpen() || manual.open || !isRouteUnlocked(pilot, stage.id)) return;
  if (pilot.sound) unlockAudio();
  loading = true; failed = false;
  stopMenuMotion();
  menu.hidden = true; game.hidden = false; app.dataset.screen = 'game';
  pause.hidden = false; pause.disabled = true; action.disabled = true;
  by('control-label').textContent = 'Opening runway…';
  try {
    if (!flight) {
      const { createFlight } = await import('./flight');
      flight = await createFlight(field, render, onFlightEvent, openScorecard, stage, pilot.scarf);
    }
    action.disabled = false;
    lastControl = ''; ready();
    announce('On the springboard at ' + journey().origin + '. Hold Space or press and hold the field. Release to launch.');
  } catch (error) {
    console.error('Flight setup failed', error); failed = true;
    by('control-label').textContent = 'Back to title';
    announce('The runway could not open. Return to the title and retry.');
  } finally { loading = false; action.disabled = false; pause.disabled = false; }
}
function cancelHold() {
  hold = null;
  if (state.phase === 'charging') flight?.cancelCharge();
}
function goHome() {
  cancelHold(); clearSpeed(); flight?.setPaused(true); hideFeedback(); glowAnimation?.cancel();
  game.hidden = true; menu.hidden = false; app.dataset.screen = 'menu';
  pause.hidden = true; receipt.hidden = true; picnicWelcome.hidden = true;
  if (manual.open) manual.close();
  stage = journeys[pilot.selectedRoute].stage;
  showRoute();
  start.focus({preventScroll:true});
}
function toggleWorkshop() {
  if (loading || manual.open || !game.hidden && state.phase === 'flying') return;
  cancelHold();
  const next = !receipt.hidden ? onwardStage() : null;
  if (next) workshop.open({ label: onwardLabel(next), depart: continueJourney });
  else if (!menu.hidden && isRouteComplete(pilot, 'stage-one')) {
    workshop.open({ label: journey().fly, depart: () => void enterRunway() });
  } else workshop.open();
}
function available() {
  return !document.hidden && !game.hidden && !loading && !failed && !workshop.isOpen() && !manual.open && receipt.hidden && picnicWelcome.hidden;
}
function engage(owner: Hold) {
  if (!available() || !flight || hold) return;
  if (pilot.sound) unlockAudio();
  if (state.phase === 'ready') {
    hold = owner; flight.beginCharge();
  } else if (state.phase === 'flying' && !state.descending) flight.flap();
}
function release() {
  if (!hold) return;
  hold = null;
  if (available() && state.phase === 'charging') flight?.releaseCharge();
  else flight?.cancelCharge();
}
for (const target of [action, meadowButton]) {
  target.addEventListener('pointerdown', e => {
    if (e.button !== 0 || (!e.isPrimary && state.phase !== 'flying') || !available()) return;
    e.preventDefault();
    if (!hold) {
      action.focus({preventScroll:true});
      target.setPointerCapture(e.pointerId);
      engage({pointer:e.pointerId});
    }
  });
  target.addEventListener('lostpointercapture', e => {
    if (hold && 'pointer' in hold && hold.pointer === e.pointerId) cancelHold();
  });
  target.addEventListener('contextmenu', e => e.preventDefault());
  target.addEventListener('click', e => {
    if (failed) { goHome(); return; }
    // Switch and screen-reader activations can arrive without a pointer or key event.
    if (e.detail !== 0 || !available()) return;
    if (hold && 'assistive' in hold) release(); else engage({assistive:true});
  });
}
function canSteer() {
  return available() && state.phase === 'flying' && !state.descending;
}
function changeSpeed(source: string, direction: -1 | 0 | 1) {
  if (direction) {
    if (!canSteer() || speedInputs.has(source)) return;
    speedInputs.set(source, direction);
  } else if (!speedInputs.delete(source)) return;
  flight?.setThrottle([...speedInputs.values()].at(-1) ?? 0);
}
function clearSpeed() {
  speedInputs.clear();
  flight?.setThrottle(0);
}
for (const [button, direction] of [[brake, -1], [surge, 1]] as const) {
  button.addEventListener('pointerdown', e => {
    if (!canSteer() || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    changeSpeed('pointer-' + e.pointerId, direction);
  });
  button.addEventListener('lostpointercapture', e => changeSpeed('pointer-' + e.pointerId, 0));
  button.addEventListener('contextmenu', e => e.preventDefault());
  button.addEventListener('keydown', e => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    changeSpeed(e.code, direction);
  });
  button.addEventListener('click', e => {
    if (e.detail === 0 && canSteer()) changeSpeed(button.id, speedInputs.has(button.id) ? 0 : direction);
  });
}
window.addEventListener('pointerup', e => {
  changeSpeed('pointer-' + e.pointerId, 0);
  if (hold && 'pointer' in hold && hold.pointer === e.pointerId) release();
});
window.addEventListener('pointercancel', e => {
  changeSpeed('pointer-' + e.pointerId, 0);
  if (hold && 'pointer' in hold && hold.pointer === e.pointerId) cancelHold();
});
function showSheet(kind: 'guide'|'pause'|'reset') {
  if (manual.open || workshop.isOpen() || loading) return;
  cancelHold(); clearSpeed(); flight?.setPaused(true);
  if (glowAnimation?.playState === 'running') glowAnimation.pause();
  const body = by('dialog-content');
  if (kind === 'guide') {
    body.innerHTML = `<div class="sheet-medal">${icon('book')}</div><h2 id="dialog-title">Field guide</h2>
      <ol class="guide-steps"><li><b>Wind the spring.</b><p>Hold Space or press and hold the field. Release to launch. More tension gives you a faster start.</p></li>
      <li><b>Work your wings.</b><p>Tap Space to climb. Coast for ${wingRefillSeconds(pilot.ranks.wing).toFixed(2)} s to trade one reserve for a flap. Loose feathers restore spent flaps.${stage.id === 'stage-one' ? ' Hay bales give you a bounce.' : ' Fly through clear gates to top up your reserve.'} Hold ← to brake or → to surge. Release to cruise.</p></li>
      ${stage.id === 'full-journey' ? '<li><b>Fly the full route.</b><p>Launch from Granny’s lawn. Dodge reindeer drops on the way to Santa’s Workshop and fly straight over it. Beyond the workshop, watch for parade balloons and rooftop steam on the way to Times Square.</p></li>' : inCity() ? '<li><b>Read the rooftops.</b><p>Climb over parade balloons or press ↓ to dive. Watch the steam vents for a warning, then fly above the plume or brake until it clears.</p></li>' : stage.id === 'stage-two' ? '<li><b>Watch the reindeer.</b><p>Look for the warning before a drop. Tap Duck or press ↓ to dodge. Snowballs slow you down. A poop hit costs a flap.</p></li>' : ''}
      <li><b>Catch the express.</b><p>Fly through a winged ring for a burst of speed, ${RING_STAMPS} stamps and a bonus flap, even with full wings.</p></li>
      <li><b>Build your rig.</b><p>Maple drumsticks pay 1 stamp, cranberry 3, and honey-gold 5. The first core part opens a bonus. The second unlocks two specialization paths. Each landing pays one extra stamp.</p></li>
      <li><b>Make the delivery.</b><p>From ${stage.approachMetres} m, tap ${by('land-label').textContent} or press ↓ for a guided landing. For a bullseye, tap when the button turns gold.</p></li></ol>
      <button class="game-button green" id="sheet-ok">Got it ${icon('arrow')}</button>`;
  } else if (kind === 'reset') {
    body.innerHTML = `<div class="sheet-medal">${icon('replay')}</div><h2 id="dialog-title">Reset this pilot?</h2>
      <p id="reset-summary">Clear your ${pilot.stamps.toLocaleString()} stamps, installed parts, collected scarves and tours. You’ll start at the post office and unlock the later routes again.</p>
      <label class="reset-records"><input type="checkbox" id="reset-records"><span>Also clear my personal bests<small>Distance, landing score, best time and fewest flaps for every route</small></span></label>
      <div class="pause-actions"><button class="game-button green" id="sheet-ok">Keep playing</button>
      <button class="game-button red" id="confirm-reset">Reset game</button></div>`;
    by('confirm-reset').onclick = () => {
      const clearScores = by<HTMLInputElement>('reset-records').checked;
      resetPilot(pilot, clearScores);
      const saved = savePilot(pilot);
      workshop.resetView();
      goHome();
      announce(saved ? 'Pilot reset. Your first delivery is ready.' : 'Pilot reset for this session. This browser could not save it.');
    };
  } else {
    body.innerHTML = `<div class="sheet-medal">${icon('pause')}</div><h2 id="dialog-title">Flight paused</h2>
      <div class="pause-actions"><button class="game-button red" id="sheet-ok">${icon('launch')} Resume</button>
      <button class="game-button green" id="sheet-home">${icon('home')} Title screen</button></div>`;
    by('sheet-home').onclick = goHome;
  }
  by('sheet-ok').onclick = closeSheet;
  manual.showModal(); by('sheet-ok').focus();
}
function closeSheet() {
  manual.close();
  // Resume and restore the play control in this input event, before the next keydown.
  if (available()) {
    flight?.setPaused(false);
    if (glowAnimation?.playState === 'paused') glowAnimation.play();
    action.focus({preventScroll:true});
  }
}
manual.addEventListener('cancel', e => {
  e.preventDefault();
  closeSheet();
});
manual.addEventListener('click', e => { if (e.target === manual) {
  const r = manual.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet();
}});
by('close-dialog').onclick = closeSheet;
by('guide-button').onclick = () => showSheet('guide');
by('menu-reset').onclick = () => showSheet('reset');
pause.onclick = () => showSheet('pause');
start.onclick = () => void enterRunway();
by('receipt-home').onclick = goHome;
by('replay-button').onclick = () => {
  if (receipt.hidden || state.phase !== 'landed') return;
  selectRoute(stage);
  ready();
};
by('next-route').onclick = continueJourney;
for (const leg of Object.values(journeys)) {
  document.querySelector<HTMLButtonElement>(`[data-route-id="${leg.stage.id}"]`)!.onclick = () => selectRoute(leg.stage);
}
by('menu-workshop').onclick = toggleWorkshop;
by('result-workshop').onclick = toggleWorkshop;
showScorecard.onclick = () => flight?.finishCelebration();
function landAtTarget() {
  if (!available() || !state.canLand || state.descending) return;
  clearSpeed();
  flight?.land();
  action.focus({preventScroll:true});
  announce('Gliding in to land at ' + stage.name + '.');
}
function duck() {
  if (!available() || state.canLand || !flight?.dodge()) return;
  cue('duck');
  action.focus({preventScroll:true});
  announce('Ducking!');
}
for (const [button, activate] of [[landButton, landAtTarget], [duckButton, duck]] as const) {
  button.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    activate();
  });
  // Keyboard and switch activation still work when the pilot flies with one button.
  button.addEventListener('click', e => { if (e.detail === 0) activate(); });
}
soundButton.onclick = () => {
  pilot.sound = !pilot.sound;
  if (pilot.sound) { unlockAudio(); cue('stamp'); }
  savePilot(pilot); readPilot();
};
full.hidden = !document.fullscreenEnabled;
full.onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { announce('Fullscreen is unavailable in this browser.'); }
};
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement, label = active ? 'Exit fullscreen' : 'Enter fullscreen';
  full.innerHTML = icon(active ? 'minimize' : 'maximize'); full.setAttribute('aria-label', label); full.title = label;
});
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || manual.open || workshop.isOpen()) return;
  if (e.code === 'Escape' && !picnicWelcome.hidden) { e.preventDefault(); flight?.finishCelebration(); return; }
  if (e.code === 'Escape' && available()) { e.preventDefault(); showSheet('pause'); return; }
  if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && canSteer()) {
    e.preventDefault();
    if (!e.repeat) changeSpeed(e.code, e.code === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (e.code === 'ArrowDown' && available() && state.phase === 'flying') {
    e.preventDefault();
    if (!e.repeat) { if (state.canLand) landAtTarget(); else duck(); }
    return;
  }
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  const button = e.target instanceof Element ? e.target.closest('button') : null;
  if (!menu.hidden && (!button || button === start)) {
    e.preventDefault(); if (!e.repeat) void enterRunway(); return;
  }
  if (button && button !== action && button !== meadowButton || !available()) return;
  e.preventDefault(); if (!e.repeat) engage({key:e.code});
});
window.addEventListener('keyup', e => {
  changeSpeed(e.code, 0);
  if (hold && 'key' in hold && hold.key === e.code) { e.preventDefault(); release(); }
});
function interrupt() {
  cancelHold(); clearSpeed();
  if (available() && state.phase === 'flying') showSheet('pause');
}
window.addEventListener('blur', interrupt);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
showRoute(); pause.hidden = true; app.dataset.screen = 'menu';

