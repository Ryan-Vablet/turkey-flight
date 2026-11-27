import arrowUp from 'lucide-static/icons/arrow-up-from-line.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import feather from 'lucide-static/icons/feather.svg?raw';
import footprints from 'lucide-static/icons/footprints.svg?raw';
import lock from 'lucide-static/icons/lock-keyhole.svg?raw';
import magnet from 'lucide-static/icons/magnet.svg?raw';
import planeTakeoff from 'lucide-static/icons/plane-takeoff.svg?raw';
import sparkles from 'lucide-static/icons/sparkles.svg?raw';
import stamp from 'lucide-static/icons/stamp.svg?raw';
import target from 'lucide-static/icons/target.svg?raw';
import wind from 'lucide-static/icons/wind.svg?raw';
import wrench from 'lucide-static/icons/wrench.svg?raw';
import zap from 'lucide-static/icons/zap.svg?raw';
import { getModuleState, installModule, modulesCatalog } from './equipment.ts';
import { savePilot, upgradeTracks, type Pilot, type UpgradeTrack } from './pilot';
import { pickPart, revealUnlockedPart, turnBlueprint, turnOrder } from './workshop-motion';
import './branch-blueprint.css';

const tracks = {
  spring: { name: 'Launcher', icon: planeTakeoff, paths: [zap, target] },
  wing: { name: 'Wing rig', icon: feather, paths: [wind, feather] },
  bounce: { name: 'Landing gear', icon: footprints, paths: [arrowUp, footprints] },
  magnet: { name: 'Stamp magnet', icon: magnet, paths: [magnet, stamp] },
} as const;

type Module = typeof modulesCatalog[number];
type NodeState = 'owned' | 'ready' | 'locked' | 'unaffordable';
function stateOf(pilot: Pilot, module: Module): NodeState {
  const state = getModuleState(pilot, module.id);
  return state === 'ready' && module.price > pilot.stamps ? 'unaffordable' : state;
}

const glyph = (icon: string) => `<span class="wk-glyph" aria-hidden="true">${icon}</span>`;
const coin = `<span class="wk-coin" aria-hidden="true"></span>`;

const diagrams = upgradeTracks.map(track => {
  const modules = modulesCatalog.filter(module => module.track === track);
  const starters = modules.filter(module => !module.requires);
  return {
    track,
    gate: Math.min(...starters.map(module => module.rank)),
    paths: starters.map((starter, path) => ({
      icon: tracks[track].paths[path],
      modules: [starter, ...modules.filter(module => module.requires === starter.id)],
    })),
  };
});

const trackButtons = upgradeTracks.map(track => `
  <button class="wb-track" type="button" data-wb-track="${track}" aria-controls="wk-branch-diagrams" aria-pressed="false">
    ${glyph(tracks[track].icon)}<span>${tracks[track].name}</span>
  </button>`).join('');

const desktopConnections = ['M13.5 50H26L30 25H48', 'M13.5 50H26L30 75H48', 'M48 25H84.5', 'M48 75H84.5'];
const mobileConnections = ['M50 26V33H41L22 42V50', 'M50 33H59L78 42V50', 'M22 50V84', 'M78 50V84'];

function connections(modules: Module[], shapes: string[], mode: 'wide' | 'narrow') {
  return `<svg class="wb-wiring wb-wiring-${mode}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="wb-guides" d="M2 7V2h5m86 0h5v5M2 93v5h5m86 0h5v-5"/>
    ${modules.map((module, index) => `<path data-wb-edge="${module.id}" d="${shapes[index]}"/>`).join('')}
  </svg>`;
}

export const branchPanelMarkup = `
  <div class="wb-tracks" role="group" aria-label="Equipment branches">${trackButtons}</div>
  <div id="wk-branch-diagrams">${diagrams.map(({ track, paths }) => {
    const [first, second] = paths;
    const connectionsOrder = [first.modules[0], second.modules[0], first.modules[1], second.modules[1]];
    return `<div class="wb-diagram" data-wb-diagram="${track}" role="group" aria-label="${tracks[track].name} specializations" hidden>
      ${connections(connectionsOrder, desktopConnections, 'wide')}
      ${connections(connectionsOrder, mobileConnections, 'narrow')}
      <div class="wb-root">
        <span class="wb-root-medallion">
          <img alt="" draggable="false" width="224" height="224" src="/art/workshop/${track}.webp">
        </span>
        <div class="wb-root-copy"><strong>${tracks[track].name}</strong><span class="wb-root-rank"></span></div>
      </div>
      ${paths.map(({ icon, modules }, path) => modules.map((module, depth) => `
        <button class="wb-node" type="button" data-wb-module="${module.id}" data-path="${path}" data-depth="${depth}"
          aria-pressed="false" aria-controls="wk-branch-ticket">
          <span class="wb-node-icon">${glyph(depth === 0 ? icon : sparkles)}</span>
          <span class="wb-node-copy"><span class="wb-node-name">${module.name}</span><span class="wb-node-state"></span></span>
        </button>`).join('')).join('')}
    </div>`;
  }).join('')}</div>`;

export const branchTicketMarkup = `
  <section class="wk-ticket wb-ticket" id="wk-branch-ticket" aria-labelledby="wb-title" hidden>
    <span class="wk-fastener" aria-hidden="true"></span>
    <div class="wk-ticket-body">
      <span class="wk-enamel wb-ticket-enamel" aria-hidden="true"><span class="wb-ticket-icon"></span></span>
      <h3 id="wb-title"></h3>
      <span id="wb-rank"></span>
      <div class="wk-effect" id="wb-effect"></div>
    </div>
    <div class="wk-ticket-order">
      <div class="wk-price" id="wb-price"><span>Cost</span><span>${coin}<strong id="wb-cost"></strong><span class="sr-only">drumstick stamps</span></span></div>
      <button class="wk-buy wb-buy" type="button" aria-describedby="wb-title wb-price wb-requirement">${glyph(wrench)}<span></span></button>
      <p id="wb-requirement"></p>
    </div>
  </section>`;

export function createBranchBlueprint(container: HTMLElement, pilot: Pilot, onInstall: (button: HTMLElement) => void) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => container.querySelector<T>(selector)!;
  const title = find('#wb-title');
  const ticket = find('#wk-branch-ticket');
  const rank = find('#wb-rank');
  const effect = find('#wb-effect');
  const cost = find('#wb-cost');
  const icon = find('.wb-ticket-icon');
  const purchase = find<HTMLButtonElement>('.wb-buy');
  const orderLabel = purchase.querySelector<HTMLElement>('span:last-child')!;
  const orderIcon = purchase.querySelector<HTMLElement>('.wk-glyph')!;
  const requirement = find('#wb-requirement');
  const update = find('#wk-update');
  const selected: Partial<Record<UpgradeTrack, Module>> = {};
  let track: UpgradeTrack | undefined;

  const views = diagrams.map(diagram => ({
    ...diagram,
    tab: find<HTMLButtonElement>(`[data-wb-track="${diagram.track}"]`),
    panel: find(`[data-wb-diagram="${diagram.track}"]`),
    nodes: diagram.paths.flatMap(path => path.modules.map(module => ({
      module,
      icon: module.requires ? sparkles : path.icon,
      button: find<HTMLButtonElement>(`[data-wb-module="${module.id}"]`),
      badge: find(`[data-wb-module="${module.id}"] .wb-node-state`),
      edges: container.querySelectorAll<SVGPathElement>(`[data-wb-edge="${module.id}"]`),
    }))),
  }));

  function render() {
    track ??= modulesCatalog.find(module => stateOf(pilot, module) === 'ready')?.track
      ?? modulesCatalog.find(module => stateOf(pilot, module) === 'unaffordable')?.track
      ?? upgradeTracks[0];
    const view = views.find(view => view.track === track)!;
    const module = selected[track] ??= view.nodes.find(({ module }) => stateOf(pilot, module) === 'ready')?.module
      ?? view.nodes.find(({ module }) => stateOf(pilot, module) === 'unaffordable')?.module
      ?? view.nodes[0].module;
    const state = stateOf(pilot, module);
    const parent = modulesCatalog.find(item => item.id === module.requires);
    const missing = [
      pilot.ranks[track] < module.rank && `${tracks[track].name} tier ${module.rank}`,
      parent && !pilot.modules.includes(parent.id) && parent.name,
    ].filter(Boolean).join(' and ');
    const shortfall = module.price - pilot.stamps;

    for (const candidate of views) {
      const active = candidate === view;
      candidate.tab.setAttribute('aria-pressed', String(active));
      candidate.panel.hidden = !active;
    }

    const gate = view.panel.querySelector('.wb-root-rank')!;
    const hasGate = pilot.ranks[track] >= view.gate;
    gate.innerHTML = `${glyph(hasGate ? check : lock)}Tier ${view.gate}${hasGate ? ' installed' : ' required'}`;
    view.panel.dataset.rootReady = String(hasGate);
    for (const node of view.nodes) {
      const current = stateOf(pilot, node.module);
      const statusIcon = current === 'owned' ? glyph(check) : current === 'locked' ? glyph(lock) : coin;
      node.badge.innerHTML = current === 'owned' ? `${statusIcon}Installed` : current === 'locked'
        ? `${statusIcon}Locked` : `${statusIcon}${node.module.price}<span class="sr-only"> drumstick stamps${current === 'unaffordable' ? ' required' : ''}</span>`;
      node.button.dataset.state = current;
      node.button.setAttribute('aria-pressed', String(node.module === module));
      for (const edge of node.edges) edge.dataset.state = current;
    }

    title.textContent = module.name;
    rank.textContent = `${tracks[track].name} · ${module.requires ? 'Advanced specialization' : 'Specialization'}`;
    effect.textContent = module.effect;
    icon.innerHTML = `<span class="wb-ticket-symbol">${glyph(view.nodes.find(node => node.module === module)!.icon)}</span>`;
    cost.textContent = String(module.price);
    purchase.disabled = state !== 'ready';
    orderLabel.textContent = state === 'owned' ? 'Installed' : state === 'locked' ? 'Locked' : 'Install part';
    orderIcon.innerHTML = state === 'owned' ? check : state === 'locked' ? lock : wrench;
    requirement.textContent = state === 'locked' ? `Requires ${missing}.` : state === 'unaffordable'
      ? `Earn ${shortfall} more ${shortfall === 1 ? 'stamp' : 'stamps'} to install.` : '';
  }

  function selectTrack(next: UpgradeTrack) {
    track = next;
    render();
  }

  for (const view of views) {
    view.tab.addEventListener('click', () => {
      if (track === view.track) return;
      const direction = track && upgradeTracks.indexOf(view.track) < upgradeTracks.indexOf(track) ? -1 : 1;
      selectTrack(view.track);
      turnBlueprint(view.panel, direction);
      turnOrder(ticket);
    });
    for (const { module, button } of view.nodes) {
      button.addEventListener('click', () => {
        const changed = selected[view.track] !== module;
        selected[view.track] = module;
        render();
        if (changed) pickPart(button, ticket);
        const status = requirement.textContent || (purchase.disabled ? 'Installed.' : `${module.price} drumstick stamps to install.`);
        update.textContent = `${module.name}. ${module.effect} ${status}`;
      });
    }
  }

  purchase.addEventListener('click', event => {
    if (track === undefined) return;
    const module = selected[track];
    if (!module || !installModule(pilot, module.id)) return;
    savePilot(pilot);
    const node = find(`[data-wb-module="${module.id}"]`);
    onInstall(node);
    node.focus({ preventScroll: event.detail > 0 });

    const child = modulesCatalog.find(part => part.requires === module.id && part.rank <= pilot.ranks[part.track]);
    if (child) {
      const next = find(`[data-wb-module="${child.id}"]`);
      const edges = container.querySelectorAll<SVGGeometryElement>(`[data-wb-edge="${child.id}"]`);
      revealUnlockedPart(next, Array.from(edges).find(edge => edge.getClientRects().length > 0) ?? null);
    }
    update.textContent = `${module.name} installed. ${child ? `${child.name} unlocked. ` : ''}${pilot.stamps} ${pilot.stamps === 1 ? 'stamp' : 'stamps'} remaining.`;
  });

  return { render, selectTrack };
}
