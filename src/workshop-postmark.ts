import check from 'lucide-static/icons/check.svg?raw';
import './workshop-postmark.css';

export function clearWorkOrderStamp(ticket: HTMLElement): void {
  ticket.querySelector('.wk-postmark')?.remove();
}

export function stampWorkOrder(ticket: HTMLElement, action: 'installed' | 'wearing'): void {
  clearWorkOrderStamp(ticket);
  const order = ticket.querySelector('.wk-ticket-order > .wk-buy:disabled');
  if (!order) return;

  const postmark = document.createElement('span');
  postmark.className = 'wk-postmark';
  postmark.setAttribute('aria-hidden', 'true');
  postmark.innerHTML = `<span class="wk-postmark-ink"><span class="wk-glyph">${check}</span>${action === 'installed' ? 'Installed' : 'Wearing'}</span>`;
  order.append(postmark);
}
