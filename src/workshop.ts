import lock from 'lucide-static/icons/lock-keyhole.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import wrench from 'lucide-static/icons/wrench.svg?raw';
import plane from 'lucide-static/icons/plane.svg?raw';
import closeIcon from 'lucide-static/icons/x.svg?raw';
import sparkles from 'lucide-static/icons/sparkles.svg?raw';
import candyCane from 'lucide-static/icons/candy-cane.svg?raw';
import feather from 'lucide-static/icons/feather.svg?raw';
import footprints from 'lucide-static/icons/footprints.svg?raw';
import stamp from 'lucide-static/icons/stamp.svg?raw';
import { canStartTour, savePilot, upgradeTracks, type Pilot, type UpgradeTrack } from './pilot';
import { modulesCatalog } from './equipment';
import { wingRefillSeconds } from './flight-model';
import { branchPanelMarkup, branchTicketMarkup, createBranchBlueprint } from './branch-blueprint';
import { clubPanels, createFlightClub } from './flight-club';
import { acknowledgeOrder, moveTabUnderline, pickPart, revealUnlockedPart, stopWorkshopMotion, turnBlueprint, turnOrder } from './workshop-motion';
import { clearWorkOrderStamp, stampWorkOrder } from './workshop-postmark';
import './workshop.css';
import './workshop-motion.css';

const partArt = (track: UpgradeTrack) =>
  `<img alt="" draggable="false" loading="lazy" width="224" height="224" src="/art/workshop/${track}.webp">`;

const upgrades = {
  spring: {
    name: 'Launcher', icon: partArt('spring'), effect: '+12% launch speed',
    parts: [
      ['Hot Coil', 'A tighter spring gives the launch more kick.'],
      ['Double Wind', 'A second winding puts more speed behind every takeoff.'],
      ['Copper Comet', 'A tempered coil sends the mail streaking off the board.'],
    ],
    points: [[294, 173], [187, 109], [79, 50]],
  },
  wing: {
    name: 'Wing rig', icon: partArt('wing'), effect: '+1 flap and +1 reserve',
    parts: [
      ['Spare Pinion', 'A fresh flight feather gives you one more climb.'],
      ['Tailwind Stitch', 'Reinforced seams save another flap for the long haul.'],
      ['Cloud Cutter', 'A lighter wing rig makes room for one last push.'],
    ],
    points: [[566, 173], [673, 109], [781, 50]],
  },
  bounce: {
    name: 'Landing gear', icon: partArt('bounce'), effect: '+12% hay-bale rebound',
    parts: [
      ['Hay Hoppers', 'Springy heel pads give your hay-bale bounce more lift.'],
      ['Bale Jacks', 'Braced pads bounce you even higher off the next bale.'],
      ['Barn Jumper', 'A cushioned heel makes the hay work like a trampoline.'],
    ],
    points: [[294, 329], [187, 397], [79, 465]],
  },
  magnet: {
    name: 'Stamp magnet', icon: partArt('magnet'), effect: '+2.3 m pickup reach',
    parts: [
      ['Stamp Catcher', 'Draw in drumstick stamps from farther away.'],
      ['Postal Pull', 'A stronger magnet scoops up more stamps as you pass.'],
      ['Golden Sweep', 'A wide magnetic field gathers stamps farther from your flight path.'],
    ],
    points: [[566, 329], [673, 397], [781, 465]],
  },
} as const;

const bonusParts = {
  spring: {
    name: 'Peppermint Afterburner', icon: candyCane,
    effect: 'Express ring boost lasts 3.3\u00a0s (+0.9\u00a0s).',
  },
  wing: {
    name: 'Double Stuffing', icon: feather,
    effect: 'A loose feather restores up to 2 spent flaps.',
  },
  bounce: {
    name: 'Gravy Grips', icon: footprints,
    effect: 'Every third bounce restores 1 spent flap.',
  },
  magnet: {
    name: 'Postmaster’s Punch', icon: stamp,
    effect: 'Every fifth drumstick pickup in a flight pays 3 extra stamps.',
  },
} as const;

const prices = [6, 30, 90] as const;
const bonusPrice = 55;
const center = [430, 253] as const;
type Tier = 0 | 1 | 2;
type Part = { track: UpgradeTrack; tier: Tier | 'bonus' };
type WorkshopPage = 'tree' | 'bonuses' | 'club';
type NextDeparture = { label: string; depart: () => void };
const tiers = [0, 1, 2] as const;
const parts = upgradeTracks.flatMap(track => tiers.map(tier => ({ track, tier })));
const bonuses = upgradeTracks.map(track => ({ track, tier: 'bonus' as const }));

const glyph = (svg: string) => `<span class="wk-glyph" aria-hidden="true">${svg}</span>`;
const coin = `<span class="wk-coin" aria-hidden="true"></span>`;
const nameOf = ({ track, tier }: Part) => tier === 'bonus' ? bonusParts[track].name : upgrades[track].parts[tier][0];
function effectOf({ track, tier }: Part) {
  if (tier === 'bonus') return bonusParts[track].effect;
  const effect = upgrades[track].effect;
  if (track !== 'wing') return effect;
  return effect + ' · Refill ' + wingRefillSeconds(tier).toFixed(2) + ' → ' + wingRefillSeconds(tier + 1).toFixed(2) + ' s';
}
const priceOf = ({ tier }: Part) => tier === 'bonus' ? bonusPrice : prices[tier];
const emblem = (track: UpgradeTrack) => `<span class="wk-emblem" data-track="${track}" aria-hidden="true">
  <span class="wk-emblem-face">${glyph(bonusParts[track].icon)}</span>
</span>`;

const hub = `<svg class="wk-hub" viewBox="0 0 180 180" aria-hidden="true">
  <g fill="none" stroke="currentColor">
    <circle cx="90" cy="90" r="85" opacity=".32" stroke-dasharray="1 5" stroke-width="1.4"/>
    <circle cx="90" cy="90" r="70" stroke-width="1" opacity=".62"/>
    <circle cx="90" cy="90" r="65" stroke-width="1" opacity=".35"/>
    <path d="M90 6v18m0 132v18M6 90h18m132 0h18M33 33l11 11m92 92 11 11M33 147l11-11m92-92 11-11" opacity=".65"/>
    <path d="M90 33v11m0 92v11M33 90h11m92 0h11" opacity=".3"/>
    <path d="M36 78h31l7 7m-34 0h24l9 8m-28-1h17l10 8m-22-1h11l9 8M144 78h-31l-7 7m34 0h-24l-9 8m28-1h-17l-10 8m22-1h-11l-9 8" stroke-width="1.55" stroke-linejoin="round" opacity=".72"/>
    <g transform="rotate(-9 90 90)" stroke-width="1.7" stroke-linejoin="round">
      <rect x="65" y="72" width="50" height="35" rx="3" fill="#153634"/>
      <path d="m66 75 20 15a7 7 0 0 0 8 0l20-15M66 104l17-15m31 15L97 89"/>
      <path d="M70 77h5m31 25h4" stroke-width="1" opacity=".64"/>
    </g>
    <path d="M84 56h12m-6-6v12m-17 66h34" opacity=".5"/>
  </g>
</svg>`;

function schematic() {
  const plines = upgradeTracks.map(track => {
    const points = upgrades[track].points;
    const guide = [...points].reverse().map(point => point.join(',')).concat(center.join(',')).join(' ');
    return `<polyline class="wk-guide-ray" points="${guide}"/>` + tiers.map(tier => {
      const from = tier === 0 ? center : points[tier - 1];
      return `<line data-link="${track}-${tier}" x1="${from[0]}" y1="${from[1]}" x2="${points[tier][0]}" y2="${points[tier][1]}"/>`;
    }).join('');
  }).join('');

  return `<svg class="wk-schematic" viewBox="0 0 860 535" preserveAspectRatio="none" aria-hidden="true">
    <g class="wk-blueprint-rules">
      <path d="M26 54V26h30m748 0h30v28M26 481v28h30m748 0h30v-28M430 20v495M20 253h820"/>
      <path d="M41 250v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m154-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6m26-6v6"/>
    </g>
    <g class="wk-branch-links">${plines}</g>
  </svg>`;
}

function node(part: typeof parts[number]) {
  const { track, tier } = part;
  const [x, y] = upgrades[track].points[tier];
  return `<button class="wk-node" type="button" data-part="${track}-${tier}" data-tier="${tier}" aria-controls="wk-details"
      style="--wk-x:${x / 8.6}%;--wk-y:${y / 5.35}%">
      <span class="wk-node-medal" aria-hidden="true">
        <span class="wk-part-icon">${upgrades[track].icon}</span>
        <span class="wk-lock-icon">${lock}</span>
        <span class="wk-check-icon">${check}</span>
      </span>
      <span class="wk-node-label" aria-hidden="true">${tier === 0 ? upgrades[track].name : nameOf(part)}</span>
    </button>`;
}

function bonusNode({ track }: typeof bonuses[number]) {
  return `<button class="wk-bonus-node" type="button" data-part="${track}-bonus" aria-controls="wk-details">
    <span class="wk-bonus-award">${emblem(track)}<span class="wk-bonus-state" aria-hidden="true"></span></span>
    <span class="wk-bonus-name">${bonusParts[track].name}</span>
  </button>`;
}

export function createWorkshop(pilot: Pilot, onPurchase: () => void, onClose: () => void, onTour: () => void) {
  const dialog = document.createElement('dialog');
  const club = clubPanels(coin);
  dialog.id = 'flight-workshop';
  dialog.setAttribute('aria-labelledby', 'wk-title');
  dialog.innerHTML = `<div class="wk-bench">
    <header class="wk-header">
      <h2 id="wk-title">Workshop</h2>
      <div class="wk-bank">${coin}<span><strong id="wk-balance">0</strong> <span>drumstick stamps</span></span></div>
      <button class="wk-close" type="button" aria-label="Close workshop" title="Close workshop (Esc)">${glyph(closeIcon)}</button>
    </header>
    <div class="wk-layout">
      <section class="wk-blueprint" aria-label="Workshop blueprints">
        <div class="wk-chart-header">
          <div class="wk-tabs" role="tablist" aria-label="Workshop departments">
            <button type="button" role="tab" id="wk-tab-tree" aria-controls="wk-tree" aria-selected="true">${glyph(wrench)}Upgrade tree<span class="wk-tab-underline" aria-hidden="true"></span></button>
            <button type="button" role="tab" id="wk-tab-bonuses" aria-controls="wk-bonuses" aria-selected="false" tabindex="-1">${glyph(sparkles)}Bonus parts</button>
            <button type="button" role="tab" id="wk-tab-club" aria-controls="wk-club" aria-selected="false" tabindex="-1">${glyph(plane)}Flight club</button>
          </div>
          <span class="wk-installed" id="wk-installed"></span>
        </div>
        <div role="tabpanel" id="wk-tree" aria-labelledby="wk-tab-tree">
          <div class="wk-plan-switch" role="group" aria-label="Tree view">
            <button type="button" id="wk-core-plan" aria-pressed="true" aria-controls="wk-core">Core parts</button>
            <button type="button" id="wk-special-plan" aria-pressed="false" aria-controls="wk-specials">Specializations</button>
          </div>
          <div class="wk-chart" id="wk-core">${schematic()}${hub}${parts.map(node).join('')}</div>
          <div class="wk-branch-panel" id="wk-specials" hidden>${branchPanelMarkup}</div>
        </div>
        <div class="wk-chart wk-bonus-chart" role="tabpanel" id="wk-bonuses" aria-labelledby="wk-tab-bonuses" hidden>
          ${bonuses.map(bonusNode).join('')}
        </div>
        <div id="wk-club" role="tabpanel" aria-labelledby="wk-tab-club" hidden>${club.board}</div>
        <ul class="wk-legend" aria-label="Upgrade states">
          <li><i class="wk-legend-installed">${glyph(check)}</i>Installed</li>
          <li><i class="wk-legend-ready"></i>Available</li>
          <li><i class="wk-legend-locked">${glyph(lock)}</i>Locked</li>
        </ul>
      </section>
      <section class="wk-ticket" id="wk-details" aria-labelledby="wk-selected-part">
        <span class="wk-fastener" aria-hidden="true"></span>
        <div class="wk-ticket-body">
          <div class="wk-enamel" aria-hidden="true"></div>
          <h3 id="wk-selected-part"></h3>
          <span id="wk-part-rank"></span>
          <p id="wk-description"></p>
          <div class="wk-effect" id="wk-effect"></div>
        </div>
        <div class="wk-ticket-order">
          <div class="wk-price" id="wk-price"><span>Cost</span><span>${coin}<strong id="wk-cost"></strong></span></div>
          <button class="wk-buy" type="button" aria-describedby="wk-selected-part wk-price wk-requirement">${glyph(wrench)}<span></span></button>
          <p id="wk-requirement"></p>
          <button id="wk-open-branch" type="button">Explore branch →</button>
        </div>
      </section>
      ${branchTicketMarkup}${club.ticket}
    </div>
    <p class="sr-only" id="wk-update" role="status"></p>
    ${club.confirm}
  </div>
  <div class="wk-depart-bar">
    <button class="game-button green wk-depart" type="button" hidden><span></span>${glyph(plane)}</button>
  </div>`;
  document.body.append(dialog);

  const find = <T extends HTMLElement = HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const closeButton = find<HTMLButtonElement>('.wk-close');
  const bench = find('.wk-bench');
  const departButton = find<HTMLButtonElement>('.wk-depart');
  const purchase = find<HTMLButtonElement>('#wk-details .wk-buy');
  const balance = find('#wk-balance');
  const underline = find('.wk-tab-underline');
  const coreTicket = find('#wk-details');
  const branchTicket = find('#wk-branch-ticket');
  const clubTicket = find('#wk-club-ticket');
  const installed = find('#wk-installed');
  const title = find('#wk-selected-part');
  const enamel = find('.wk-enamel');
  const rank = find('#wk-part-rank');
  const description = find('#wk-description');
  const effect = find('#wk-effect');
  const cost = find('#wk-cost');
  const requirement = find('#wk-requirement');
  const orderLabel = find('#wk-details .wk-buy > span:last-child');
  const update = find('#wk-update');
  const pages = ['tree', 'bonuses', 'club'] as const;
  const tabs = pages.map(id => ({ id, tab: find<HTMLButtonElement>(`#wk-tab-${id}`), panel: find(`#wk-${id}`) }));
  let opener: HTMLElement | undefined;
  let departure: NextDeparture | undefined;
  let page: WorkshopPage = 'tree';
  let advanced = canStartTour(pilot);
  const activeTicket = () => page === 'club' ? clubTicket : page === 'tree' && advanced ? branchTicket : coreTicket;
  const selected: Record<'tree' | 'bonuses', Part> = {
    tree: parts.find(part => part.tier === pilot.ranks[part.track]) ?? parts[0],
    bonuses: bonuses.find(({ track }) => pilot.ranks[track] > 0 && !pilot.bonuses[track]) ?? bonuses[0],
  };
  const specialView = createBranchBlueprint(dialog, pilot, purchased);
  const clubView = createFlightClub(dialog, pilot, coin, purchased, () => {
    resetView();
    close();
    onTour();
  });
  function resetView() {
    page = 'tree';
    advanced = false;
    selected.tree = parts[0];
    selected.bonuses = bonuses[0];
    specialView.selectTrack('spring');
  }
  function purchased(button: HTMLElement) {
    const previousBalance = balance.textContent;
    render();
    onPurchase();
    acknowledgeOrder(button, previousBalance !== balance.textContent ? balance : null);
    stampWorkOrder(activeTicket(), page === 'club' ? 'wearing' : 'installed');
  }
  function switchPlan(special: boolean) {
    if (advanced === special) return;
    clearWorkOrderStamp(activeTicket());
    advanced = special;
    render();
    turnBlueprint(find(special ? '#wk-specials' : '#wk-core'), special ? 1 : -1);
    turnOrder(activeTicket());
  }
  find('#wk-core-plan').onclick = () => switchPlan(false);
  find('#wk-special-plan').onclick = () => switchPlan(true);
  find('#wk-open-branch').onclick = () => {
    specialView.selectTrack(selected.tree.track);
    switchPlan(true);
    find('#wk-special-plan').focus();
  };

  for (const [index, { id, tab, panel }] of tabs.entries()) {
    tab.addEventListener('click', () => {
      if (id === page) return;
      const direction = index > pages.indexOf(page) ? 1 : -1;
      clearWorkOrderStamp(activeTicket());
      page = id;
      render();
      turnBlueprint(panel, direction);
      turnOrder(activeTicket());
    });
    tab.addEventListener('keydown', event => {
      const previous = (index + tabs.length - 1) % tabs.length;
      const next = (index + 1) % tabs.length;
      const target = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[tabs.length - 1]
        : event.key === 'ArrowLeft' ? tabs[previous] : event.key === 'ArrowRight' ? tabs[next] : undefined;
      if (!target) return;
      event.preventDefault();
      target.tab.click();
      target.tab.focus();
    });
  }

  const nodes = [...parts, ...bonuses].map(part => {
    const key = `${part.track}-${part.tier}`;
    const button = find<HTMLButtonElement>(`[data-part="${key}"]`);
    const line = dialog.querySelector<SVGLineElement>(`[data-link="${key}"]`);
    const indicator = button.querySelector<HTMLElement>('.wk-bonus-state');
    button.addEventListener('click', () => {
      if (page === 'club') return;
      const changed = selected[page] !== part;
      selected[page] = part;
      render();
      if (changed) pickPart(button, coreTicket);
      const status = requirement.textContent || (purchase.disabled ? 'Installed.' : `${priceOf(part)} drumstick stamps to install.`);
      update.textContent = `${nameOf(part)}. ${effectOf(part)} ${status}`;
    });
    return { part, button, line, indicator };
  });

  function stateOf({ track, tier }: Part) {
    const ranks = pilot.ranks[track];
    if (tier === 'bonus') return pilot.bonuses[track] ? 'owned' : ranks > 0 ? 'ready' : 'locked';
    return tier < ranks ? 'owned' : tier === ranks ? 'ready' : 'locked';
  }

  function render() {
    balance.textContent = pilot.stamps.toLocaleString();
    for (const { id, tab, panel } of tabs) {
      tab.setAttribute('aria-selected', String(id === page));
      tab.tabIndex = id === page ? 0 : -1;
      panel.hidden = id !== page;
      if (id === page) moveTabUnderline(underline, tab);
    }
    const showAdvanced = page === 'tree' && advanced;
    coreTicket.hidden = page === 'club' || showAdvanced;
    branchTicket.hidden = !showAdvanced;
    clubTicket.hidden = page !== 'club';
    find('.wk-legend').hidden = page === 'club';
    find('#wk-core').hidden = advanced;
    find('#wk-specials').hidden = !advanced;
    find('#wk-core-plan').setAttribute('aria-pressed', String(!advanced));
    find('#wk-special-plan').setAttribute('aria-pressed', String(advanced));
    find('#wk-open-branch').hidden = page !== 'tree';
    if (page === 'club') {
      installed.textContent = `${pilot.scarves.length + 1} of 4 scarves`;
      clubView.render();
      return;
    }
    if (showAdvanced) {
      installed.textContent = `${pilot.modules.length} of ${modulesCatalog.length} installed`;
      specialView.render();
      return;
    }
    const listed = page === 'tree' ? parts : bonuses;
    const total = listed.filter(item => stateOf(item) === 'owned').length;
    installed.textContent = `${total} of ${listed.length} installed`;
    const part = selected[page];

    for (const { part: item, button, line, indicator } of nodes) {
      const { track, tier } = item;
      const state = stateOf(item);
      const revealed = tier === 'bonus' || tier <= pilot.ranks[track] + 1;
      const level = tier === 'bonus' ? 'bonus part' : `tier ${tier + 1}`;
      const label = `${nameOf(item)}, ${upgrades[track].name}, ${level}, ${state === 'owned' ? 'installed' : state === 'ready' ? 'available' : 'locked'}`;
      button.hidden = !revealed;
      button.dataset.state = state;
      button.setAttribute('aria-label', label);
      button.title = label;
      button.setAttribute('aria-pressed', String(item === part));
      if (line) line.dataset.state = revealed ? state : 'hidden';
      if (indicator) indicator.innerHTML = state === 'owned' ? check : state === 'locked' ? lock : '';
    }

    const { track, tier } = part;
    const branch = upgrades[track];
    const isBonus = tier === 'bonus';
    const price = priceOf(part);
    const state = stateOf(part);
    const owned = state === 'owned';
    const locked = state === 'locked';
    const shortfall = Math.max(0, price - pilot.stamps);
    title.textContent = nameOf(part);
    enamel.innerHTML = isBonus ? emblem(track) : branch.icon;
    rank.textContent = `${branch.name} · ${isBonus ? 'Bonus part' : `Tier ${tier + 1} of ${tiers.length}`}`;
    description.hidden = isBonus;
    description.textContent = isBonus ? '' : branch.parts[tier][1];
    effect.textContent = effectOf(part);
    cost.textContent = String(price);
    purchase.disabled = owned || locked || shortfall > 0;
    orderLabel.textContent = owned ? 'Installed' : locked ? 'Locked' : isBonus ? 'Install bonus' : 'Install upgrade';
    purchase.querySelector('.wk-glyph')!.innerHTML = owned ? check : locked ? lock : wrench;
    requirement.textContent = owned ? '' : locked ? `Requires ${branch.parts[isBonus ? 0 : tier - 1][0]}.`
      : shortfall ? `Earn ${shortfall} more ${shortfall === 1 ? 'stamp' : 'stamps'} to install.` : '';
  }

  purchase.addEventListener('click', event => {
    if (page === 'club' || page === 'tree' && advanced) return;
    const part = selected[page];
    const { track, tier } = part;
    const price = priceOf(part);
    if (stateOf(part) !== 'ready' || pilot.stamps < price) return;

    pilot.stamps -= price;
    if (tier === 'bonus') pilot.bonuses[track] = true;
    else pilot.ranks[track]++;
    savePilot(pilot);
    const node = nodes.find(item => item.part === part)!;
    purchased(node.button);
    node.button.focus({ preventScroll: event.detail > 0 });

    const next = tier === 'bonus' ? undefined : nodes.find(item => item.part.track === track && item.part.tier === tier + 1);
    if (next) revealUnlockedPart(next.button, next.line);
    const unlocked = [next && nameOf(next.part), tier === 0 && bonusParts[track].name].filter(Boolean).join(' and ');
    update.textContent = `${nameOf(part)} installed. ${unlocked ? `${unlocked} unlocked. ` : ''}${pilot.stamps} ${pilot.stamps === 1 ? 'stamp' : 'stamps'} remaining.`;
  });

  function close() { if (dialog.open) dialog.close(); }
  closeButton.addEventListener('click', close);
  departButton.addEventListener('click', () => { if (departure && dialog.open) dialog.close('depart'); });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    stopWorkshopMotion();
    clearWorkOrderStamp(activeTicket());
    const depart = dialog.returnValue === 'depart' ? departure?.depart : undefined;
    departure = undefined;
    if (!depart && opener?.getClientRects().length) opener.focus({ preventScroll: true });
    opener = undefined;
    onClose();
    depart?.();
  });

  return {
    resetView,
    open(next?: NextDeparture) {
      if (dialog.open) return;
      departure = next;
      departButton.hidden = !next;
      departButton.firstElementChild!.textContent = next?.label ?? '';
      dialog.returnValue = '';
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      update.textContent = '';
      render();
      dialog.showModal();
      dialog.scrollTop = 0;
      bench.scrollTop = 0;
      closeButton.focus({ preventScroll: true });
    },
    close,
    isOpen: () => dialog.open,
  };
}
