import { icon } from './icons';
import { dispatchChart } from './dispatch-chart';
import { STAGE_ONE, STAGE_TWO, STAGE_THREE, FULL_JOURNEY, type Stage } from './stage';
import { RING_STAMPS } from './flight-model';

export const stampToken = `<span class="stamp-token" aria-hidden="true"></span>`;
export const journeys = {
  'stage-one': { stage: STAGE_ONE, number: 1, season: 'November', name: 'Granny’s Lawn',
    fly: 'Fly to Granny', land: 'Land on lawn', origin: 'the post office', bounces: 'Hay bounces', sight: 'Lawn in reach!',
    speaker: 'Granny', greeting: 'I saved you a slice!', next: STAGE_TWO },
  'stage-two': { stage: STAGE_TWO, number: 2, season: 'December', name: 'Santa’s Workshop',
    fly: 'Fly to Santa', land: 'Land at workshop', origin: 'Granny’s launchpad', bounces: 'Snow bounces', sight: 'Workshop in sight!',
    speaker: 'Santa', greeting: 'Right on time for Christmas!', next: STAGE_THREE },
  'stage-three': { stage: STAGE_THREE, number: 3, season: 'New Year’s Eve', name: 'Times Square',
    fly: 'Fly to New York', land: 'Land in Times Sq.', origin: 'Santa’s workshop', bounces: 'Pad bounces', sight: 'Times Square ahead!',
    speaker: 'Times Square', greeting: 'Here comes the ball!', next: FULL_JOURNEY },
  'full-journey': { stage: FULL_JOURNEY, number: null, season: 'Nonstop', name: 'Full Journey',
    fly: 'Fly Full Journey', land: 'Land in Times Sq.', origin: 'Granny’s lawn', bounces: 'Total bounces', sight: 'Times Square ahead!',
    speaker: 'Times Square', greeting: 'All the way from Granny’s!', next: null },
} as const;

function roundTool(id: string, name: string, symbol: Parameters<typeof icon>[0]) {
  return `<button id="${id}" class="round-tool" aria-label="${name}" title="${name}">${icon(symbol)}</button>`;
}

function tensionDial() {
  const ticks = Array.from({ length: 17 }, (_, i) =>
    `<i class="dial-tick ${i % 4 === 0 ? 'major' : ''}" style="--angle:${-120 + i * 15}deg"></i>`).join('');
  return `<div id="power-meter" class="power-meter" role="meter" aria-label="Spring tension" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <div class="dial-face" aria-hidden="true"><div class="dial-track"></div>${ticks}<i class="dial-needle"></i><i class="dial-pivot"></i>
    <span class="dial-reading"><b id="charge-percent">0</b>%</span></div>
  </div>`;
}

export function routeReadout(stage: Stage) {
  const signs = { post: 'mail', orchard: 'apple', mill: 'mill', picnic: 'target', cottage: 'home', firs: 'trees', pass: 'bell', workshop: 'gift', hudson: 'trees', river: 'river', square: 'city' } as const;
  const through = stage.id === 'full-journey';
  const stops = stage.landmarks.map(stop => {
    const minor = through && !['cottage', 'workshop', 'square'].includes(stop.id);
    const name = through && stop.id === 'cottage' ? 'Granny’s Lawn' : stop.name;
    return `<span class="route-stop${minor ? ' route-waypoint' : ''}" data-stop="${stop.metres}" style="left:${stop.metres / stage.destinationMetres * 100}%">
      <i>${icon(signs[stop.id])}</i><span>${stop.id === 'workshop' ? '<span class="workshop-prefix">Santa’s </span>Workshop' : name}</span></span>`;
  }).join('');
  const journey = journeys[stage.id];
  const label = through ? 'Full Journey' : `Stage ${journey.number} · ${journey.season}`;
  return `<div class="route-caption"><strong>${label}</strong><span id="route-remaining">${stage.destinationMetres} m to target</span></div>
    <div class="route-rail" aria-hidden="true"><i class="route-ink"></i>${stops}<i class="route-cursor"></i></div>`;
}

export function gameScreens() {
  return `
  <section id="menu" class="screen title-screen" aria-label="Start menu">
    <div class="title-world" aria-hidden="true"></div>
    <div class="air-leaves" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="title-stats">
      <div class="wallet" aria-label="Stamp balance">${stampToken}<strong data-bank>0</strong><span>Stamps</span></div>
      <section class="stage-records" aria-labelledby="menu-records-heading" aria-live="polite" aria-atomic="true">
        <h2 id="menu-records-heading">${icon('trophy')} <span class="records-label">Personal bests</span> <span id="menu-record-route"></span><small id="menu-tour" hidden></small></h2>
        <dl>
          <div><dt>Distance</dt><dd id="menu-distance-best"></dd></div>
          <div><dt>Landing</dt><dd id="menu-landing-best"></dd></div>
          <div><dt>Best time</dt><dd id="menu-time-best"></dd></div>
          <div><dt>Fewest flaps</dt><dd id="menu-flaps-best"></dd></div>
        </dl>
      </section>
    </div>
    <button type="button" class="reset-entry" id="menu-reset">${icon('replay')} Reset game</button>
    <div class="title-content">
      <h1><img class="title-logo" src="/art/title-logo.webp" alt="Gravy County Air Mail" fetchpriority="high"></h1>
      <div class="title-buttons">
        ${dispatchChart([journeys['stage-one'], journeys['stage-two'], journeys['stage-three']])}
        <button class="game-button red hero-button" id="start-button"><span id="start-label">Fly to Granny</span>${icon('launch')}</button>
        <button class="game-button green workshop-entry" id="menu-workshop">${icon('wrench')} Rig upgrades</button>
      </div>
    </div>
  </section>

  <section id="game" class="screen flight-screen" aria-label="Flight deck" data-phase="ready" hidden>
    <div id="field" aria-label="The meadow and springboard"></div>
    <div id="pickup-glow" aria-hidden="true"></div>
    <button type="button" id="field-action" aria-label="Hold to charge the springboard" tabindex="-1"></button>
    <div class="flight-hud">
      <div class="distance-instrument"><span>${icon('flag')} Distance</span><strong><b id="distance">0</b><small>m</small></strong></div>
      <div class="run-ledger"><div class="wallet">${stampToken}<strong data-bank>0</strong><span class="sr-only">stamps saved</span></div>
        <span class="hud-record">${icon('trophy')} <b data-best>0 m</b></span></div>
    </div>
    <div class="route-instrument" id="route-progress" role="progressbar" aria-valuemin="0" aria-valuenow="0"></div>
    <div id="flight-pop" class="flight-pop" hidden></div>
    <div class="flight-dock">
      <div id="express-ticket" class="express-ticket" hidden aria-hidden="true">
        <span class="express-name">${icon('wind')} Express!</span>
        <span class="express-prize">${icon('drumstick')}<b id="express-pay">+${RING_STAMPS}</b></span>
        <span class="express-prize">${icon('feather')}+1</span>
        <i class="express-timer"></i>
      </div>
      <div class="launch-instrument">
        ${tensionDial()}
        <div class="tension-label"><strong>Spring tension</strong><span id="tension-hint">Hold, then release</span></div>
      </div>
      <div class="wing-instrument">
        <span class="wing-label">Flaps</span><div id="flap-icons" role="img" aria-label="Flaps remaining"></div>
        <span id="wing-reserve" class="wing-reserve" title="Coast to turn one reserve into a flap.">Reserve <b id="reserve-count">0</b></span>
      </div>
      <div class="airspeed-control" id="airspeed-control" role="group" aria-label="Airspeed" hidden>
        <button type="button" id="speed-brake" aria-label="Brake, hold left arrow" aria-pressed="false" title="Hold to slow down (←)">${icon('brake')}<span>Brake</span></button>
        <button type="button" id="speed-surge" aria-label="Surge, hold right arrow" aria-pressed="false" title="Hold to speed up (→)">${icon('surge')}<span>Surge</span></button>
      </div>
      <button type="button" id="flight-control" class="game-button red"><span class="control-icon">${icon('hand')}</span>
        <span id="control-label">Hold to charge</span><kbd>Space</kbd></button>
      <button type="button" class="game-button green" id="duck-button" title="Tuck your wings to duck (Down arrow)" hidden>${icon('duck')} <span id="duck-label">Duck</span><kbd>↓</kbd></button>
      <button type="button" class="game-button green" id="land-button" hidden>${icon('target')} <span id="land-label">Land on lawn</span> <kbd>↓</kbd></button>
    </div>
    <div class="picnic-welcome" id="picnic-welcome" hidden>
      <div class="granny-line"><b id="welcome-speaker">Granny</b><q id="welcome-line">I saved you a slice!</q></div>
      <div class="welcome-landing-score"><b id="welcome-landing-score"></b> <span>pts</span></div>
      <button type="button" class="game-button green" id="show-scorecard">Scorecard ${icon('arrow')}</button>
    </div>
    <section id="receipt" class="result-view" aria-labelledby="result-title" hidden>
      <div class="result-ticket">
        <button id="receipt-home" class="round-tool paper-tool" aria-label="Back home" title="Back home">${icon('home')}</button>
        <div class="result-emblem" id="result-emblem" aria-hidden="true">${icon('mail')}</div>
        <h2 id="result-title">Flight complete!</h2>
        <div class="result-distance"><b id="result-main-value">0</b><span id="result-unit">m</span></div>
        <p class="result-accuracy" id="result-accuracy"></p>
        <p id="result-best"></p>
        <dl class="result-readings">
          <div class="run-stat"><dt>${icon('feather')} Total flaps</dt><dd id="result-flaps"></dd></div>
          <div class="run-stat"><dt>${icon('timer')} <span id="result-time-label">Stage time</span></dt><dd><time id="result-time"></time></dd></div>
          <div><dt>Launch power</dt><dd id="result-charge"></dd></div>
          <div><dt>Before first flap</dt><dd id="result-coast"></dd></div>
          <div><dt id="bounce-label">Hay bounces</dt><dd id="result-bounces"></dd></div>
        </dl>
        <div class="result-pay">${stampToken}<strong id="result-pay"></strong><small id="result-pay-detail"></small></div>
        <div class="result-actions">
          <button class="game-button red" type="button" id="next-route" hidden><span id="next-route-label"></span>${icon('arrow')}</button>
          <button class="game-button red" id="replay-button">${icon('replay')} <span id="replay-label">Replay stage</span></button>
          <button class="game-button green" id="result-workshop">${icon('wrench')} Rig upgrades</button>
        </div>
      </div>
    </section>
  </section>

  <nav id="game-tools" class="game-tools" aria-label="Game controls">
    ${roundTool('guide-button','Field guide','book')}
    ${roundTool('sound-button','Turn sound on','mute')}
    ${roundTool('fullscreen-button','Enter fullscreen','maximize')}
    ${roundTool('pause-button','Pause game','pause')}
  </nav>
  <dialog id="manual" class="manual-dialog" aria-labelledby="dialog-title">
    <button id="close-dialog" class="round-tool paper-tool" aria-label="Close">${icon('close')}</button>
    <div id="dialog-content"></div>
  </dialog>
  <p class="sr-only" id="announcement" role="status"></p>`;
}

