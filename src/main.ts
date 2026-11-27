import '@fontsource/caprasimo/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import './style.css';
import './route.css';
import './december.css';
import { icon } from './icons';
import { gameScreens, routeReadout, stampToken } from './screens';
import { loadPilot, resetPilot, savePilot } from './pilot';
import { createWorkshop } from './workshop';
import { soundCue, unlockAudio } from './sounds';
import { STAGE_ONE, STAGE_TWO, type Stage } from './stage';
import { AFTERBURNER_SECONDS, RING_BOOST_SECONDS, RING_STAMPS } from './flight-model';
import type { createFlight, FlightEvent, FlightSnapshot } from './flight';

type Flight = Awaited<ReturnType<typeof createFlight>>;
type Hold = { key: string } | { pointer: number } | { assistive: true };
const pilot = loadPilot();
let stage: Stage = pilot.selectedRoute === 'stage-two' ? STAGE_TWO : STAGE_ONE;
const isWinter = () => stage.id === 'stage-two';
const bestDistance = () => isWinter() ? pilot.stageTwoBest : pilot.best;
const bestScore = () => isWinter() ? pilot.stageTwoBestScore : pilot.stageOneBestScore;
const app = document.querySelector<HTMLElement>('#app')!;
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
let state: FlightSnapshot = { phase: 'ready', metres: 0, capacity: 2, flaps: 2, bounces: 0, charge: 0, stamps: 0, boostRemaining: 0, dodgeCooldown: 0, wingRecovery: 0, wingReserve: 0, wingReserveCapacity: 0, throttle: 0, descending: false, canLand: false, aimForBullseye: false, landing: null };
let hold: Hold | null = null;
let loading = false, failed = false, bankedThisRun = 0, paid = false;
let firstFlapAt: number | null = null;
let requestedScorecard = false;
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
function readPilot() {
  document.querySelectorAll('[data-bank]').forEach(x => x.textContent = String(pilot.stamps));
  document.querySelectorAll('[data-best]').forEach(x => x.textContent = bestDistance() + ' m');
  const landingBest = by('menu-landing-best');
  landingBest.hidden = bestScore() === 0;
  landingBest.textContent = '· ' + bestScore() + ' pts';
  by('menu-tour').hidden = pilot.tours === 0;
  by('menu-tour').textContent = 'Tour ' + (pilot.tours + 1);
  const label = pilot.sound ? 'Mute sound' : 'Turn sound on';
  soundButton.innerHTML = icon(pilot.sound ? 'sound' : 'mute');
  soundButton.setAttribute('aria-label',label);
  soundButton.title = label;
}
function showRoute() {
  const winter = isWinter();
  app.dataset.route = stage.id;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-route-id]')) {
    button.setAttribute('aria-pressed', String(button.dataset.routeId === stage.id));
  }
  by('start-label').textContent = winter ? 'Fly to Santa' : 'Fly to Granny';
  by('land-label').textContent = winter ? 'Land at workshop' : 'Land on lawn';
  landButton.title = by('land-label').textContent + ' (Down arrow)';
  by('field').setAttribute('aria-label', winter ? 'Granny’s winter launchpad and the route to Santa’s workshop' : 'The meadow and springboard');
  by('bounce-label').textContent = winter ? 'Snow bounces' : 'Hay bounces';
  by('welcome-speaker').textContent = winter ? 'Santa' : 'Granny';
  by('welcome-line').textContent = winter ? 'Right on time for Christmas!' : 'I saved you a slice!';
  route.innerHTML = routeReadout(stage);
  route.setAttribute('aria-label', (winter ? 'Stage 2' : 'Stage 1') + ' route to ' + stage.name);
  route.setAttribute('aria-valuemax', String(stage.destinationMetres));
  routeStops = [...route.querySelectorAll<HTMLElement>('[data-stop]')];
  updateRoute(0, false);
  readPilot();
}
function selectRoute(next: Stage) {
  stage = next;
  pilot.selectedRoute = next.id;
  savePilot(pilot);
  showRoute();
}
function updateRoute(metres: number, aimNow: boolean) {
  const remaining = stage.destinationMetres - metres;
  const value = Math.min(metres, stage.destinationMetres);
  const status = remaining > 0 ? remaining + ' m to target' : remaining < 0 ? -remaining + ' m past center' : 'At the bullseye';
  route.style.setProperty('--travel', (value / stage.destinationMetres * 100) + '%');
  route.setAttribute('aria-valuenow', String(value));
  route.setAttribute('aria-valuetext', metres + ' metres flown. ' + status + (aimNow ? '. Bullseye timing.' : ''));
  by('route-remaining').textContent = aimNow ? 'Bullseye timing!' : status;
  for (const stop of routeStops) stop.classList.toggle('reached', metres >= Number(stop.dataset.stop));
}
function render(stateNow: FlightSnapshot) {
  const enteringApproach = stateNow.canLand && !state.canLand && stateNow.phase === 'flying';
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
  if (isWinter() && stateNow.wingRecovery !== state.wingRecovery) {
    by('flap-icons').style.setProperty('--wing-recovery', Math.round(stateNow.wingRecovery * 100) + '%');
  }
  if (stateNow.wingReserve !== state.wingReserve || stateNow.phase === 'ready') {
    by('wing-reserve').hidden = !isWinter();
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
      const refill = isWinter() && state.wingReserve > 0 && i === state.flaps;
      return '<span class="' + (i < state.flaps ? 'filled' : 'used') + '">' + icon('feather') +
        (refill ? '<i class="refilling-wing">' + icon('feather') + '</i>' : '') + '</span>';
    }).join('') +
      (extra ? '<b class="bonus-flaps">+' + extra + '</b>' : '');
    feathers.setAttribute('aria-label', extra ? state.flaps + ' flaps available, including ' + extra + ' bonus' : state.flaps + ' of ' + state.capacity + ' flaps remaining');
  }
  const onWinterPatrol = isWinter() && state.metres < stage.approachMetres;
  const controlKey = [stage.id, state.phase, state.flaps === 0, state.wingReserve > 0, state.canLand, state.descending, state.dodgeCooldown > 0, onWinterPatrol].join('-');
  if (controlKey !== lastControl) {
    lastControl = controlKey;
    const inAir = state.phase === 'flying';
    const text = state.descending && inAir ? 'Landing…' : inAir ? (state.flaps ? 'Flap wings' : isWinter() && state.wingReserve ? 'Coast to refill' : 'Gliding…') : state.phase === 'charging' ? 'Release to fly!' : 'Hold to charge';
    by('control-label').textContent = text;
    action.querySelector('.control-icon')!.innerHTML = icon(inAir ? 'feather' : 'hand');
    action.setAttribute('aria-disabled', String(inAir && (!state.flaps || state.descending)));
    landButton.hidden = !inAir || !state.canLand || state.descending;
    speedControl.hidden = !inAir || state.descending;
    duckButton.hidden = !onWinterPatrol || !inAir || state.descending;
    duckButton.setAttribute('aria-disabled', String(state.dodgeCooldown > 0));
    by('duck-label').textContent = state.dodgeCooldown > 0 ? 'Recovering' : 'Duck';
    game.classList.toggle('on-approach', !landButton.hidden);
    route.classList.toggle('approaching', inAir && (state.canLand || state.descending));
    meadowButton.setAttribute('aria-label', inAir ? text : 'Hold to charge the springboard, release to launch');
  }
  if (enteringApproach) {
    feedback(icon('target') + (isWinter() ? ' Workshop in sight!' : ' Lawn in reach!'));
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
    feedback(icon('bell') + ' Clipped a lantern!');
    announce('Lantern clipped. Flap to recover.');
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
    announce('Launched at ' + Math.floor(state.charge * 100) + ' percent power.' + (isWinter() ? ' Tap Duck or press Down to dodge reindeer drops.' : ''));
    if (isWinter()) feedback(icon('feather') + ' Tap to climb · Coast to dip');
  }
  if (event === 'flap') {
    firstFlapAt ??= state.metres;
    announce(state.flaps + ' flaps left.');
  }
  if (event === 'bounce') feedback(icon('launch') + (isWinter() ? ' Snow bounce!' : ' Hay bounce!'));
  if (event !== 'land' || paid) return;
  paid = true; hold = null; speedInputs.clear(); hideFeedback();
  const newBest = state.metres > bestDistance();
  const landing = state.landing!;
  const points = Math.round(landing.score);
  // A pickup and a landing may share their final physics step.
  pilot.stamps += 1 + Math.max(0, state.stamps - bankedThisRun);
  bankedThisRun = state.stamps;
  if (isWinter()) {
    pilot.stageTwoBest = Math.max(pilot.stageTwoBest, state.metres);
    pilot.stageTwoBestScore = Math.max(pilot.stageTwoBestScore, points);
  } else {
    pilot.best = Math.max(pilot.best, state.metres);
    pilot.stageOneBestScore = Math.max(pilot.stageOneBestScore, points);
    if (landing.hit) pilot.selectedRoute = STAGE_TWO.id;
  }
  savePilot(pilot); readPilot();
  receipt.dataset.delivery = landing.hit ? 'hit' : 'miss';
  by('next-route').hidden = !landing.hit || isWinter();
  by('result-emblem').innerHTML = icon(landing.hit ? isWinter() ? 'gift' : 'target' : 'mail');
  by('result-title').textContent = landing.bullseye ? 'Bullseye!' : landing.hit ? 'Delivery made!' : 'Flight complete!';
  by('result-main-value').textContent = String(landing.hit ? points : state.metres);
  by('result-unit').textContent = landing.hit ? 'pts' : 'm';
  const offset = Math.abs(landing.offsetMetres);
  if (landing.hit) {
    const precision = offset < .05 ? 'Dead center' : offset.toFixed(1) + ' m from center';
    by('result-accuracy').textContent = (isWinter() ? 'Stage 2' : 'Stage 1') + ' complete · ' + precision + ' at ' + state.metres + ' m';
    by('result-best').innerHTML = icon('trophy') + ' Best landing ' + bestScore() + ' pts';
  } else {
    const gap = offset - stage.zoneRadius;
    const difference = gap < 1 ? 'Just ' : Math.round(gap) + ' m ';
    by('result-accuracy').textContent = difference + (landing.offsetMetres < 0 ? 'short of ' : 'past ') + stage.name + ' · 0 pts';
    by('result-best').innerHTML = icon('trophy') + (newBest ? ' New distance record' : ' Best flight ' + bestDistance() + ' m');
  }
  by('result-coast').textContent = (firstFlapAt ?? state.metres) + ' m';
  by('result-charge').textContent = Math.floor(state.charge * 100) + '%';
  by('result-bounces').textContent = String(state.bounces);
  by('result-pay').textContent = '+' + (state.stamps + 1) + (state.stamps === 0 ? ' stamp' : ' stamps');
  by('result-pay-detail').textContent = state.stamps + ' in pickups + 1 for landing';
  pause.hidden = true;
  if (landing.hit) {
    picnicWelcome.hidden = false;
    if (!isWinter()) by('welcome-speaker').textContent = 'Granny · ' + points + ' pts';
    showScorecard.focus({preventScroll:true});
    announce((isWinter() ? 'Christmas delivery made! The turkey celebrates at Santa’s workshop. ' :
      'Delivery made! The turkey dances on the lawn. Granny comes out smiling with a pumpkin pie. ') + points + ' points.');
  } else openScorecard();
}
function onwardFromGranny() {
  const points = Math.round(state.landing?.score ?? 0);
  selectRoute(STAGE_TWO);
  ready();
  feedback(icon('mail') + ' Granny’s delivery · ' + points + ' pts', 2300);
  announce('Delivery complete. ' + points + ' points. You’re on Granny’s launchpad. Hold and release to fly to Santa.');
  if (!reducedMotion.matches) field.animate([{opacity:.5}, {opacity:1}], {duration:520, easing:'ease-out'});
}
function finishDelivery() {
  if (!isWinter() && state.landing?.hit && !requestedScorecard) onwardFromGranny();
  else openScorecard();
}
function openScorecard() {
  picnicWelcome.hidden = true;
  receipt.hidden = false;
  by(!by('next-route').hidden ? 'next-route' : 'replay-button').focus({preventScroll:true});
  announce('Landed at ' + state.metres + ' metres. ' + by('result-accuracy').textContent + '. Landing score ' + Math.round(state.landing?.score ?? 0) + '.');
}
function ready() {
  if (!flight) return;
  hold = null; paid = false; requestedScorecard = false; firstFlapAt = null; bankedThisRun = 0; speedInputs.clear();
  hideFeedback(); glowAnimation?.cancel(); picnicWelcome.hidden = true; receipt.hidden = true; pause.hidden = false;
  flight.setScarf(pilot.scarf);
  flight.reset(pilot.ranks, bestDistance(), stage, pilot.bonuses, pilot.modules);
  flight.setPaused(false);
  action.focus({preventScroll:true});
}
async function enterRunway() {
  if (loading || menu.hidden || workshop.isOpen() || manual.open) return;
  if (pilot.sound) unlockAudio();
  loading = true; failed = false;
  menu.hidden = true; game.hidden = false; app.dataset.screen = 'game';
  pause.hidden = false; pause.disabled = true; action.disabled = true;
  by('control-label').textContent = 'Opening runway…';
  try {
    if (!flight) {
      const { createFlight } = await import('./flight');
      flight = await createFlight(field, render, onFlightEvent, finishDelivery, stage, pilot.scarf);
    }
    action.disabled = false;
    lastControl = ''; ready();
    announce((isWinter() ? 'On Granny’s winter launchpad. ' : 'On the springboard. ') + 'Hold Space or press and hold the field. Release to launch.');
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
  if (stage.id !== pilot.selectedRoute) {
    stage = pilot.selectedRoute === 'stage-two' ? STAGE_TWO : STAGE_ONE;
    showRoute();
  } else readPilot();
  start.focus({preventScroll:true});
}
function toggleWorkshop() {
  if (loading || manual.open || !game.hidden && state.phase === 'flying') return;
  cancelHold();
  workshop.open();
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
      <li><b>Work your wings.</b><p>${isWinter() ? 'Tap Space to climb. Coast to trade one reserve for a flap. A clean lantern pass refills one spent flap and up to four reserve. Loose feathers refill spent flaps directly.' : 'Tap or press Space to flap. Hay bales bounce you and loose feathers refill a spent flap.'} Hold ← to brake or → to surge. Release to cruise.</p></li>
      ${isWinter() ? '<li><b>Watch the reindeer.</b><p>Look for the warning before a drop. Tap Duck or press ↓ to dodge. Snowballs slow you down. A poop hit costs a flap.</p></li>' : ''}
      <li><b>Catch the express.</b><p>Fly through a winged ring for a burst of speed, ${RING_STAMPS} stamps and a bonus flap, even with full wings.</p></li>
      <li><b>Build your rig.</b><p>Stamps come in values of 1, 3 and 5. The first core part opens a bonus. The second unlocks two specialization paths. Each landing pays one extra stamp.</p></li>
      <li><b>Make the delivery.</b><p>From ${stage.approachMetres} m, tap ${by('land-label').textContent} or press ↓ for a guided landing. For a bullseye, tap when the button turns gold.</p></li></ol>
      <button class="game-button green" id="sheet-ok">Got it ${icon('arrow')}</button>`;
  } else if (kind === 'reset') {
    body.innerHTML = `<div class="sheet-medal">${icon('replay')}</div><h2 id="dialog-title">Reset this pilot?</h2>
      <p id="reset-summary">Clear your ${pilot.stamps.toLocaleString()} stamps, installed parts, collected scarves and tours. You’ll start again at the post office in Stage 1.</p>
      <label class="reset-records"><input type="checkbox" id="reset-records"><span>Also clear my best scores<small>Best distance and landing score for both stages</small></span></label>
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
by('replay-button').onclick = ready;
by('next-route').onclick = onwardFromGranny;
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-route-id]')) {
  button.onclick = () => selectRoute(button.dataset.routeId === 'stage-two' ? STAGE_TWO : STAGE_ONE);
}
by('menu-workshop').onclick = toggleWorkshop;
by('result-workshop').onclick = toggleWorkshop;
showScorecard.onclick = () => { requestedScorecard = true; flight?.finishCelebration(); };
function landAtTarget() {
  if (!available() || !state.canLand || state.descending) return;
  clearSpeed();
  flight?.land();
  action.focus({preventScroll:true});
  announce('Gliding in to land at ' + stage.name + '.');
}
function duck() {
  if (!available() || !isWinter() || state.canLand || !flight?.dodge()) return;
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
  if (e.code === 'ArrowDown' && available() && state.phase === 'flying' && (state.canLand || isWinter())) {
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

