import { clearWorkOrderStamp } from './workshop-postmark';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const running = new Map<Element, Animation>();
const settle = 'cubic-bezier(.18,.82,.23,1)';

export function stopWorkshopMotion() {
  for (const animation of running.values()) animation.cancel();
  running.clear();
}
reduced.addEventListener('change', stopWorkshopMotion);

function play(element: Element, frames: Keyframe[], duration: number) {
  running.get(element)?.cancel();
  const animation = element.animate(frames, { duration, easing: settle });
  running.set(element, animation);
  const release = () => {
    if (running.get(element) === animation) running.delete(element);
  };
  animation.onfinish = animation.oncancel = release;
}

export function moveTabUnderline(marker: HTMLElement, tab: HTMLElement) {
  if (marker.parentElement === tab) return;
  const before = marker.getBoundingClientRect();
  running.get(marker)?.cancel();
  tab.append(marker);
  if (reduced.matches || !before.width) return;
  const after = marker.getBoundingClientRect();
  if (!after.width) return;
  play(marker, [
    { transform: `translateX(${before.left - after.left}px) scaleX(${before.width / after.width})` },
    { transform: 'none' },
  ], 265);
}

export function turnBlueprint(panel: HTMLElement, direction: number) {
  if (reduced.matches) return;
  play(panel, [
    { opacity: .68, transform: `translateX(${direction * 16}px)` },
    { opacity: 1, transform: 'none' },
  ], 250);
}

export function turnOrder(ticket: HTMLElement) {
  clearWorkOrderStamp(ticket);
  const sample = ticket.querySelector('.wk-enamel, .club-sample');
  if (!sample) return;
  if (reduced.matches) {
    play(sample, [{ opacity: .78 }, { opacity: 1 }], 120);
    return;
  }
  play(sample, [
    { opacity: .7, transform: 'translateY(-7px) rotate(-5deg)' },
    { opacity: 1, transform: 'none' },
  ], 260);
}

export function pickPart(button: HTMLElement, ticket: HTMLElement) {
  turnOrder(ticket);
  const art = button.querySelector('.wk-node-medal, .wk-bonus-award, .wb-node-icon, .club-print');
  if (!art || reduced.matches) return;
  // Individual transforms preserve the blueprint's position and the angle of its lock diamonds.
  play(art, [
    { scale: '.94', rotate: '-2deg' }, { scale: '1.055', rotate: '1deg', offset: .54 }, { scale: '1', rotate: '0deg' },
  ], 285);
}

export function acknowledgeOrder(button: HTMLElement, balance: HTMLElement | null) {
  const mark = button.querySelector('.wk-check-icon, .wk-bonus-state, .wb-node-state, [data-price]');
  if (reduced.matches) return;
  if (mark) play(mark, [{ scale: '1.25', opacity: .75 }, { scale: '1', opacity: 1 }], 280);
  if (balance) play(balance, [{ color: '#fff0c6' }, { color: '#ffc15d', offset: .35 }, { color: '#fff0c6' }], 400);
}

export function revealUnlockedPart(node: HTMLElement, line: SVGGeometryElement | null) {
  if (reduced.matches) return;
  if (line) play(line, [{ stroke: '#fff0b5', strokeWidth: '3px' }, { stroke: '#e0b66f', strokeWidth: '1.5px' }], 420);
  const art = node.querySelector('.wk-node-medal, .wb-node-icon');
  if (art) play(art, [
    { scale: '.78', opacity: .65 }, { scale: '1.09', opacity: 1, offset: .65 }, { scale: '1' },
  ], 330);
}
