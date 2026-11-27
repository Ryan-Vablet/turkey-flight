import check from 'lucide-static/icons/check.svg?raw';
import ticket from 'lucide-static/icons/tickets-plane.svg?raw';
import { canStartTour, ownsScarf, savePilot, scarfCatalog, startNewTour, wearScarf, type Pilot, type ScarfId } from './pilot';
import { scarfProof } from './scarf-art';
import { pickPart } from './workshop-motion';
import './flight-club.css';

export function clubPanels(coin: string) {
  const choices = scarfCatalog.map(scarf => `<button type="button" class="club-proof" data-scarf="${scarf.id}" aria-controls="wk-club-ticket">
    <span class="club-print" aria-hidden="true"></span>
    <span class="club-caption"><strong>${scarf.name}</strong><span data-price></span></span>
  </button>`).join('');
  return {
    board: `<div class="club-album">${choices}</div>
      <div class="club-tour"><span class="club-tour-icon" aria-hidden="true">${ticket}</span>
        <div><strong id="club-tour-number"></strong><span id="club-tour-condition"></span></div>
        <button type="button" id="club-tour-open" aria-describedby="club-tour-condition">New tour</button>
      </div>`,
    ticket: `<section class="wk-ticket club-ticket" id="wk-club-ticket" aria-labelledby="club-title" hidden>
      <span class="wk-fastener" aria-hidden="true"></span>
      <div class="club-sample" aria-hidden="true"><i></i></div>
      <h3 id="club-title"></h3><p class="club-detail">Pilot scarf · Yours for every tour</p>
      <div class="wk-ticket-order">
        <div class="wk-price"><span id="club-price-label">Cost</span><span>${coin}<strong id="club-price"></strong></span></div>
        <button type="button" class="wk-buy" id="club-wear" aria-describedby="club-title club-balance-hint"></button>
        <p class="club-hint" id="club-balance-hint"></p>
      </div></section>`,
    confirm: `<dialog id="club-confirm" aria-labelledby="club-confirm-title" aria-describedby="club-confirm-desc">
      <span class="club-issue" aria-hidden="true">${ticket}</span>
      <h2 id="club-confirm-title"></h2><p id="club-confirm-desc"></p>
      <div class="club-confirm-actions"><button type="button" id="club-cancel" autofocus>Keep this tour</button>
      <button type="button" class="wk-buy" id="club-reset">Start new tour</button></div>
    </dialog>`,
  };
}

export function createFlightClub(container: HTMLElement, pilot: Pilot, coin: string, onPurchase: (button: HTMLElement) => void, onTour: () => void) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => container.querySelector<T>(selector)!;
  const choices = scarfCatalog.map(scarf => ({ scarf, button: get<HTMLButtonElement>(`[data-scarf="${scarf.id}"]`) }));
  const wear = get<HTMLButtonElement>('#club-wear');
  const ticket = get('#wk-club-ticket');
  const newTour = get<HTMLButtonElement>('#club-tour-open');
  const confirm = get<HTMLDialogElement>('#club-confirm');
  const announcement = get('#wk-update');
  let selected: ScarfId = scarfCatalog.find(s => !ownsScarf(pilot, s.id))?.id ?? pilot.scarf;

  function render() {
    const selectedScarf = scarfCatalog.find(s => s.id === selected)!;
    const owned = ownsScarf(pilot, selected), wearing = pilot.scarf === selected;
    for (const { scarf, button } of choices) {
      const print = button.querySelector('.club-print')!;
      if (!print.firstElementChild) print.innerHTML = scarfProof(scarf.id);
      const ownedItem = ownsScarf(pilot, scarf.id), equipped = pilot.scarf === scarf.id;
      button.setAttribute('aria-pressed', String(scarf.id === selected));
      button.setAttribute('aria-label', scarf.name + ', ' + (equipped ? 'wearing' : ownedItem ? 'owned' : scarf.price + ' drumstick stamps'));
      button.querySelector('[data-price]')!.innerHTML = ownedItem
        ? `<span class="wk-glyph">${check}</span> ${equipped ? 'Wearing' : 'Owned'}` : coin + scarf.price;
    }
    get('.club-sample').dataset.weave = selected;
    get('#club-title').textContent = selectedScarf.name;
    get('#club-price-label').textContent = owned ? 'In your kit' : 'Cost';
    get('#club-price').parentElement!.hidden = owned;
    get('#club-price').textContent = String(selectedScarf.price);
    wear.disabled = wearing || (!owned && selectedScarf.price > pilot.stamps);
    wear.textContent = wearing ? 'Wearing' : owned ? 'Wear scarf' : 'Buy & wear scarf';
    get('#club-balance-hint').textContent = !owned && wear.disabled ? `Earn ${selectedScarf.price - pilot.stamps} more stamps.` : '';
    get('#club-tour-number').textContent = 'Delivery tour ' + (pilot.tours + 1);
    get('#club-tour-condition').textContent = canStartTour(pilot) ? 'Base rig mastered' : 'Install all 12 core parts and 4 bonuses to start a new tour.';
    newTour.disabled = !canStartTour(pilot);
  }
  for (const { scarf, button } of choices) {
    button.addEventListener('click', () => {
      if (selected === scarf.id) return;
      selected = scarf.id;
      render();
      pickPart(button, ticket);
    });
  }
  wear.addEventListener('click', () => {
    if (wear.disabled || !wearScarf(pilot, selected)) return;
    savePilot(pilot);
    const choice = choices.find(c => c.scarf.id === selected)!;
    onPurchase(choice.button);
    choice.button.focus({ preventScroll: true });
    announcement.textContent = `Wearing ${get('#club-title').textContent}. ${pilot.stamps} stamps left.`;
  });
  newTour.addEventListener('click', () => {
    if (!canStartTour(pilot) || confirm.open) return;
    get('#club-confirm-title').textContent = `Start tour ${pilot.tours + 2}?`;
    get('#club-confirm-desc').textContent = `Retire your rig and turn in your remaining ${pilot.stamps.toLocaleString()} stamps. You’ll launch from the post office with a starter rig and an empty wallet. Your scarves and flight records carry over.`;
    confirm.showModal();
    get('#club-cancel').focus();
  });
  get('#club-cancel').addEventListener('click', () => confirm.close());
  get('#club-reset').addEventListener('click', () => {
    if (!confirm.open || !startNewTour(pilot)) return;
    savePilot(pilot);
    confirm.close();
    onTour();
  });
  return { render };
}
