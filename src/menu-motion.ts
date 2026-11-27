const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const settle = 'cubic-bezier(.16, 1, .3, 1)';
const outgoing = new Map<HTMLElement, Animation | null>();
const readings = new Map<HTMLElement, Animation>();
let latestCover: HTMLElement | undefined;

function removeCover(cover: HTMLElement) {
  outgoing.get(cover)?.cancel();
  outgoing.delete(cover);
  cover.remove();
}

export function stopMenuMotion() {
  latestCover = undefined;
  for (const cover of outgoing.keys()) removeCover(cover);
  for (const animation of readings.values()) animation.cancel();
  readings.clear();
}

reduceMotion.addEventListener('change', stopMenuMotion);

function playReading(element: HTMLElement, keyframes: Keyframe[], duration: number) {
  const animation = element.animate(keyframes, { duration, easing: settle });
  readings.set(element, animation);
  animation.onfinish = () => {
    if (readings.get(element) === animation) readings.delete(element);
  };
}

function keepOldCover(world: HTMLElement) {
  const paint = getComputedStyle(world);
  const cover = document.createElement('div');
  cover.className = 'menu-cover-outgoing';
  cover.setAttribute('aria-hidden', 'true');
  cover.style.background = paint.background;
  cover.style.border = paint.border;
  cover.style.borderImage = paint.borderImage;
  world.after(cover);
  outgoing.set(cover, null);
  latestCover = cover;

  // The new cover starts underneath any earlier fades, so fast selections stay continuous.
  // Keep just enough layers for one pass across all three routes.
  if (outgoing.size > 3) {
    const oldest = outgoing.keys().next().value;
    if (oldest) removeCover(oldest);
  }
  return cover;
}

function revealCover(world: HTMLElement, cover: HTMLElement) {
  const paint = getComputedStyle(world);
  const imageSource = [paint.backgroundImage, paint.borderImageSource]
    .map(value => value.match(/^url\("(.+)"\)$/)?.[1]).find(Boolean);
  const image = new Image();

  function fade() {
    if (latestCover !== cover) return;
    latestCover = undefined;
    for (const [layer, existing] of outgoing) {
      if (existing) continue;
      const animation = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 425, easing: 'ease-in-out', fill: 'forwards',
      });
      outgoing.set(layer, animation);
      animation.onfinish = () => removeCover(layer);
    }
  }

  if (imageSource) {
    // Keep the old painting in view while the next route's artwork decodes.
    image.src = imageSource;
    void image.decode().then(fade, fade);
  } else fade();
}

export function changeMenuRoute(menu: HTMLElement, update: () => void) {
  if (reduceMotion.matches || menu.hidden) {
    update();
    return;
  }

  const world = menu.querySelector<HTMLElement>('.title-world')!;
  const content = menu.querySelector<HTMLElement>('.title-content')!;
  const startLabel = menu.querySelector<HTMLElement>('#start-label')!;
  const before = content.getBoundingClientRect();
  const cover = keepOldCover(world);
  for (const animation of readings.values()) animation.cancel();
  readings.clear();
  update();
  revealCover(world, cover);

  // The portrait paintings position the same controls at slightly different heights.
  const after = content.getBoundingClientRect();
  const deltaY = before.top - after.top;
  if (Math.abs(deltaY) > .5) {
    playReading(content, [{ translate: `0 ${deltaY}px` }, { translate: '0 0' }], 320);
  }
  playReading(startLabel, [{ translate: '0 5px', opacity: .74 }, { translate: '0 0', opacity: 1 }], 270);

  const routeLabel = menu.querySelector<HTMLElement>('.dispatch-stop[aria-pressed="true"] .dispatch-stop__name');
  if (routeLabel) {
    playReading(routeLabel, [{ translate: '0 -2px' }, { translate: '0 0' }], 205);
  }
}
