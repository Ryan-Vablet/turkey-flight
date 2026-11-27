import { icon } from './icons';
import type { Stage } from './stage';
import { RING_STAMPS } from './flight-model';

export const stampToken = `<span class="stamp-token" aria-hidden="true">${icon('drumstick')}</span>`;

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
  const signs = { post: 'mail', orchard: 'apple', mill: 'mill', picnic: 'target', cottage: 'home', firs: 'trees', pass: 'bell', workshop: 'gift' } as const;
  const stops = stage.landmarks.map(stop => `<span class="route-stop" data-stop="${stop.metres}" style="left:${stop.metres / stage.destinationMetres * 100}%">
    <i>${icon(signs[stop.id])}</i><span>${stop.id === 'workshop' ? '<span class="workshop-prefix">Santa’s </span>Workshop' : stop.name}</span></span>`).join('');
  return `<div class="route-caption"><strong>${stage.id === 'stage-two' ? 'Stage 2 · December' : 'Stage 1 · November'}</strong><span id="route-remaining">${stage.destinationMetres} m to target</span></div>
    <div class="route-rail" aria-hidden="true"><i class="route-ink"></i>${stops}<i class="route-cursor"></i></div>`;
}

export function gameScreens() {
  return `
  <section id="menu" class="screen title-screen" aria-label="Start menu">
    <div class="title-world" aria-hidden="true"></div>
    <div class="air-leaves" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="title-stats">
      <div class="wallet" aria-label="Stamp balance">${stampToken}<strong data-bank>0</strong><span>Stamps</span></div>
      <span class="title-record">${icon('trophy')} Best <strong data-best>0 m</strong><b id="menu-landing-best" hidden></b></span>
      <span class="title-record" id="menu-tour" hidden></span>
    </div>
    <button type="button" class="reset-entry" id="menu-reset">${icon('replay')} Reset game</button>
    <div class="title-content">
      <h1><img class="title-logo" src="/art/title-logo.webp" alt="Gravy County Air Mail" fetchpriority="high"></h1>
      <div class="title-buttons">
        <div class="route-picker" role="group" aria-label="Choose a delivery route">
          <button type="button" data-route-id="stage-one" aria-label="Stage 1, November, Grandma’s Lawn">${icon('leaf')}<span><small>Stage 1 · Nov</small>Granny’s Lawn</span></button>
          <button type="button" data-route-id="stage-two" aria-label="Stage 2, December, Santa’s Workshop">${icon('snow')}<span><small>Stage 2 · Dec</small>Santa’s Workshop</span></button>
        </div>
        <button class="game-button red hero-button" id="start-button"><span id="start-label">Fly to Santa</span>${icon('launch')}</button>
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
        <span class="wing-label">Flaps</span><div id="flap-icons" role="img" aria-label="2 flaps left"></div>
        <span id="wing-reserve" class="wing-reserve" hidden title="Coast to turn one reserve into a flap. Clear lantern gates to refill your reserve.">Reserve <b id="reserve-count">0</b></span>
      </div>
      <div class="airspeed-control" id="airspeed-control" role="group" aria-label="Airspeed" hidden>
        <button type="button" id="speed-brake" aria-label="Brake, hold left arrow" aria-pressed="false" title="Hold to slow down (←)">${icon('brake')}<span>Brake</span></button>
        <button type="button" id="speed-surge" aria-label="Surge, hold right arrow" aria-pressed="false" title="Hold to speed up (→)">${icon('surge')}<span>Surge</span></button>
      </div>
      <button type="button" id="flight-control" class="game-button red"><span class="control-icon">${icon('hand')}</span>
        <span id="control-label">Hold to charge</span><kbd>Space</kbd></button>
      <button type="button" class="game-button green" id="duck-button" title="Duck under a reindeer drop (Down arrow)" hidden>${icon('duck')} <span id="duck-label">Duck</span><kbd>↓</kbd></button>
      <button type="button" class="game-button green" id="land-button" hidden>${icon('target')} <span id="land-label">Land on lawn</span> <kbd>↓</kbd></button>
    </div>
    <div class="picnic-welcome" id="picnic-welcome" hidden>
      <div class="granny-line"><b id="welcome-speaker">Granny</b><q id="welcome-line">I saved you a slice!</q></div>
      <button type="button" class="game-button green" id="show-scorecard">Scorecard ${icon('arrow')}</button>
    </div>
    <section id="receipt" class="result-view" aria-labelledby="result-title" hidden>
      <div class="result-ticket">
        <button id="receipt-home" class="round-tool paper-tool" aria-label="Return to title" title="Return to title">${icon('home')}</button>
        <div class="result-emblem" id="result-emblem" aria-hidden="true">${icon('mail')}</div>
        <h2 id="result-title">Flight complete!</h2>
        <div class="result-distance"><b id="result-main-value">0</b><span id="result-unit">m</span></div>
        <p class="result-accuracy" id="result-accuracy"></p>
        <p id="result-best"></p>
        <dl class="result-readings">
          <div><dt>Launch power</dt><dd id="result-charge"></dd></div>
          <div><dt>Before first flap</dt><dd id="result-coast"></dd></div>
          <div><dt id="bounce-label">Hay bounces</dt><dd id="result-bounces"></dd></div>
        </dl>
        <div class="result-pay">${stampToken}<strong id="result-pay"></strong><small id="result-pay-detail"></small></div>
        <div class="result-actions">
          <button class="game-button red" id="replay-button">${icon('replay')} Fly again</button>
          <button class="game-button green" id="result-workshop">${icon('wrench')} Rig upgrades</button>
        </div>
        <button class="onward-button" type="button" id="next-route" hidden>${icon('snow')} Continue to Santa’s workshop ${icon('arrow')}</button>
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

