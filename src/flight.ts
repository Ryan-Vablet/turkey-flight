import Phaser from 'phaser';
import type { ModuleId } from './equipment';
import { paintFarm } from './farm-art';
import { CELEBRATION_SECONDS, MIDNIGHT_SHOW_SECONDS, MIDNIGHT_STRIKE_SECONDS, grannyWelcomeX } from './celebration';
import { COTTAGE_DOOR_OFFSET } from './route-art';
import { WORKSHOP_DOOR_OFFSET } from './winter-art';
import type { Pilot, ScarfId } from './pilot';
import { JOURNEY_CHECKPOINT_METRES, WORLD_UNITS_PER_METRE, endsInTimesSquare, type Stage } from './stage';
import { FlightModel, GROUND, START_X, type FlightEvent as ModelEvent, type FlightRanks, type FlightSnapshot } from './flight-model';

export type { FlightRanks, FlightSnapshot } from './flight-model';
export type FlightEvent = ModelEvent | 'midnight';

const POST_RENDER = Phaser.Core.Events.POST_RENDER;
const MEADOW_TEXTURE = 'meadow-panorama';
const DECEMBER_TEXTURE = 'december-panorama';
const MIDNIGHT_TEXTURE = 'midnight-panorama';

function describeFlight(stage: Stage) {
  switch (stage.id) {
    case 'full-journey': return 'A turkey flies from Granny’s Pad past Santa’s Workshop, over the East River, and into Times Square for the ball drop.';
    case 'stage-three': return 'A turkey flies from Santa’s workshop over the East River to the Times Square ball drop, past parade balloons, rooftop steam and distant fireworks.';
    case 'stage-two': return 'A turkey flies from Granny’s autumn lawn into the snowy North Pole, through lantern gates and falling reindeer drops.';
    case 'stage-one': return 'A scarf-wearing turkey flies over an autumn farm.';
  }
}

function measureField(parent: HTMLElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = parent.clientWidth || 720;
  const height = parent.clientHeight || 420;
  const groundLine = width < height ? 0.73 : 0.78;
  const groundPixels = height * groundLine;
  const hudClearance = Math.min(65, height * 0.19);
  // Fit the entire flight path below the HUD with uniform world scaling.
  const scale = Math.min(width / 420, (groundPixels - hudClearance) / (GROUND + 30), 1.9);
  return {
    wide: width >= 960 || (width >= 650 && width > height),
    logicalWidth: width / scale,
    logicalHeight: height / scale,
    top: groundPixels / scale - GROUND,
    pixelScale: scale * dpr,
    pixelWidth: Math.round(width * dpr),
    pixelHeight: Math.round(height * dpr),
  };
}

class FarmView extends Phaser.GameObjects.GameObject {
  constructor(
    scene: Phaser.Scene,
    private readonly model: FlightModel,
    private readonly getField: () => ReturnType<typeof measureField>,
    private readonly meadow: HTMLImageElement | undefined,
    private readonly winterPanorama: HTMLImageElement | undefined,
    private readonly midnightPanorama: HTMLImageElement | undefined,
    private readonly reducedMotion: MediaQueryList,
    private readonly getCelebrationTime: () => number | null,
    private readonly getScarf: () => ScarfId,
    private readonly getAmbientTime: () => number,
  ) {
    super(scene, 'FarmView');
  }

  renderCanvas(
    renderer: Phaser.Renderer.Canvas.CanvasRenderer,
    _source: FarmView,
    camera: Phaser.Cameras.Scene2D.Camera,
  ) {
    const field = this.getField();
    const { x, y, vy, t, flap, phase, charge, bales, stamps, feathers, rings, boostRemaining, effects, bestX, descending } = this.model;
    const celebrationTime = this.getCelebrationTime();
    let zoom = 1;
    let width = field.logicalWidth;
    let cameraX = Math.max(0, x - Math.min(width * 0.26, 175));
    if (celebrationTime !== null && endsInTimesSquare(this.model.stage)) {
      const target = START_X + this.model.stage.destinationMetres * WORLD_UNITS_PER_METRE;
      const left = Math.min(x - 65, target - 78), right = Math.max(x + 65, target + 78);
      const pan = 1 - (1 - Math.min(1, celebrationTime / 1.05)) ** 3;
      const framedZoom = Math.min(1.05, width / (right - left + 55));
      zoom += (framedZoom - 1) * pan;
      width = field.logicalWidth / zoom;
      cameraX += ((left + right - width) / 2 - cameraX) * pan;
    } else if (celebrationTime !== null) {
      const doorOffset = this.model.stage.id === 'stage-two' ? WORKSHOP_DOOR_OFFSET : COTTAGE_DOOR_OFFSET;
      const door = START_X + this.model.stage.destinationMetres * WORLD_UNITS_PER_METRE + doorOffset;
      const granny = grannyWelcomeX(x, door);
      const left = Math.min(x - 67, door - 45, granny - 45);
      const right = Math.max(x + 67, door + 49, granny + 45);
      const middle = (left + right) / 2;
      const pan = 1 - (1 - Math.min(1, celebrationTime / .95)) ** 3;
      // Keep both the doorway and the landing spot in shot, even at the far edge on a phone.
      const closeUp = Math.max(1, Math.min(1.35, width / (right - left + 16)));
      zoom += (closeUp - 1) * pan;
      width = field.logicalWidth / zoom;
      const framed = Math.min(left - 8, Math.max(right + 8 - width, middle - width * (field.wide ? .35 : .50)));
      cameraX += (framed - cameraX) * pan;
    }
    const top = (field.top + GROUND) / zoom - GROUND;
    const height = field.logicalHeight / zoom - top;
    const pixelScale = field.pixelScale * zoom;
    this.model.extendField(cameraX + width + 90);

    camera.addToRenderList(this);
    const ctx = renderer.currentContext;
    ctx.save();
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, top * pixelScale);
    paintFarm(ctx, {
      width, height, sky: -top, ground: GROUND, cameraX,
      stage: this.model.stage, reindeer: this.model.reindeer, drops: this.model.drops, dodgeRemaining: this.model.dodgeRemaining,
      x, y, vy, phase, charge, flap, t, bales, stamps, feathers, rings, boostRemaining, effects, bestX, descending, celebrationTime,
      preview: this.model.launchPreview(),
      reducedMotion: this.reducedMotion.matches,
      ambientTime: this.getAmbientTime(),
      scarf: this.getScarf(),
    }, this.meadow, this.winterPanorama, this.midnightPanorama);
    ctx.restore();
  }
}

export async function createFlight(
  parent: HTMLElement,
  onChange: (state: FlightSnapshot) => void,
  onEvent: (event: FlightEvent) => void,
  onCelebrationEnd: () => void,
  initialStage: Stage,
  initialScarf: ScarfId = 'airmail',
) {
  const model = new FlightModel();
  model.reset({spring:0, wing:0, bounce:0, magnet:0}, 0, undefined, initialStage);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let field = measureField(parent);
  let lastFrameTime = 0;
  let lastMetres = -1;
  let lastCanLand = false;
  let lastAimForBullseye = false;
  let lastBoosted = false;
  let lastDodgeCooling = false;
  let chargeStartedAt = 0;
  let heldBeforePause = 0;
  let paused = false;
  let destroyed = false;
  let celebrationStart: number | null = null;
  let celebrationDone = false;
  let midnightStruck = false;
  let ambientTime = 0;
  let equippedScarf = initialScarf;
  let resolveFirstPaint: () => void;
  const firstPaint = new Promise<void>((resolve) => { resolveFirstPaint = resolve; });

  function celebrationTime() {
    if (celebrationStart === null) return null;
    const duration = endsInTimesSquare(model.stage) ? MIDNIGHT_SHOW_SECONDS : CELEBRATION_SECONDS;
    if (celebrationDone || reducedMotion.matches) return duration;
    return Math.min(duration, model.t - celebrationStart);
  }

  function finishCelebration() {
    if (celebrationStart === null || celebrationDone) return;
    celebrationDone = true;
    onCelebrationEnd();
  }

  function publish(events: readonly FlightEvent[] = []) {
    const snapshot = model.snapshot();
    if (snapshot.landing?.hit && events.includes('land')) celebrationStart = model.landedAt;
    lastMetres = snapshot.metres;
    lastCanLand = snapshot.canLand;
    lastAimForBullseye = snapshot.aimForBullseye;
    lastBoosted = snapshot.boostRemaining > 0;
    lastDodgeCooling = snapshot.dodgeCooldown > 0;
    onChange(snapshot);
    for (const event of events) onEvent(event);
  }

  function heldAt(now: number) {
    return heldBeforePause + Math.max(0, now - chargeStartedAt);
  }

  class FlightScene extends Phaser.Scene {
    preload() {
      this.load.image(MEADOW_TEXTURE, `${import.meta.env.BASE_URL}art/meadow-panorama.webp`);
      this.load.image(DECEMBER_TEXTURE, `${import.meta.env.BASE_URL}art/december-panorama.webp`);
      this.load.image(MIDNIGHT_TEXTURE, `${import.meta.env.BASE_URL}art/midnight-panorama.webp`);
    }

    create() {
      const sceneImage = (key: string) => {
        if (!this.textures.exists(key)) return undefined;
        const image = this.textures.get(key).getSourceImage();
        return image instanceof HTMLImageElement ? image : undefined;
      };
      this.add.existing(new FarmView(this, model, () => field, sceneImage(MEADOW_TEXTURE),
        sceneImage(DECEMBER_TEXTURE), sceneImage(MIDNIGHT_TEXTURE), reducedMotion, celebrationTime, () => equippedScarf, () => ambientTime));
      this.game.events.once(POST_RENDER, resolveFirstPaint);
    }

    update(time: number, delta: number) {
      if (paused || document.hidden) return;
      if (!reducedMotion.matches) ambientTime += Math.min(delta, 100) / 1000;
      if (model.phase === 'charging') {
        if (model.updateCharge(heldAt(time))) publish();
        return;
      }
      const events = model.step(time - lastFrameTime);
      lastFrameTime = time;
      if (events.length || model.metres !== lastMetres || model.canLand !== lastCanLand || model.aimForBullseye !== lastAimForBullseye ||
          lastBoosted !== (model.boostRemaining > 0) || lastDodgeCooling !== (model.dodgeCooldown > 0)) publish(events);
      if (celebrationStart !== null && !celebrationDone) {
        const city = endsInTimesSquare(model.stage);
        const elapsed = model.t - celebrationStart;
        if (city && !midnightStruck && (reducedMotion.matches || elapsed >= MIDNIGHT_STRIKE_SECONDS)) {
          midnightStruck = true;
          onEvent('midnight');
        }
        const duration = city ? MIDNIGHT_SHOW_SECONDS : CELEBRATION_SECONDS;
        if (elapsed >= (reducedMotion.matches ? 1.8 : duration)) finishCelebration();
      }
    }
  }

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: field.pixelWidth,
    height: field.pixelHeight,
    canvasStyle: 'position:absolute;inset:0;width:100%;height:100%;display:block',
    scene: FlightScene,
    input: false,
    audio: { noAudio: true },
    fps: { smoothStep: false },
    autoFocus: false,
    banner: false,
    render: { clearBeforeRender: false },
  });

  await firstPaint;
  game.canvas.setAttribute('role', 'img');
  game.canvas.setAttribute('aria-label', describeFlight(initialStage));

  game.events.on(POST_RENDER, () => {
    const floatingPickups = !reducedMotion.matches && (model.phase === 'charging' || model.phase === 'ready');
    const cityScenery = model.stage.id === 'stage-three' ||
      (model.stage.id === 'full-journey' && model.metres > JOURNEY_CHECKPOINT_METRES);
    const animating = floatingPickups || model.phase === 'flying'
      || (cityScenery && !reducedMotion.matches && !celebrationDone)
      || (model.phase === 'charging' && model.charge < 1)
      || (celebrationStart !== null && !celebrationDone)
      || model.effects.length > 0;
    if (!destroyed && (!animating || paused || document.hidden)) game.loop.sleep();
  });
  game.events.on(Phaser.Core.Events.RESUME, () => {
    lastFrameTime = performance.now();
  });

  function resize() {
    if (!parent.clientWidth || !parent.clientHeight || destroyed) return;
    const next = measureField(parent);
    const canvasChanged = next.pixelWidth !== field.pixelWidth || next.pixelHeight !== field.pixelHeight;
    if (!canvasChanged && next.logicalWidth === field.logicalWidth && next.logicalHeight === field.logicalHeight) return;
    field = next;
    if (canvasChanged) game.scale.resize(field.pixelWidth, field.pixelHeight);
    game.loop.wake();
  }

  function cancelCharge() {
    if (destroyed || !model.cancelCharge()) return;
    publish();
    game.loop.wake();
  }

  function syncVisibility() {
    if (document.hidden) cancelCharge();
    else {
      lastFrameTime = performance.now();
      game.loop.wake();
    }
  }

  function redraw() {
    game.loop.wake();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', syncVisibility);
  reducedMotion.addEventListener('change', redraw);
  publish();

  return {
    setScarf(scarf: ScarfId) {
      if (destroyed || scarf === equippedScarf) return;
      equippedScarf = scarf;
      game.loop.wake();
    },
    reset(ranks: FlightRanks, best: number, stage: Stage, bonuses: Pilot['bonuses'], modules: readonly ModuleId[] = []) {
      if (destroyed) return;
      celebrationStart = null;
      celebrationDone = false;
      midnightStruck = false;
      ambientTime = 0;
      model.reset(ranks, best, undefined, stage, bonuses, modules);
      game.canvas.setAttribute('aria-label', describeFlight(stage));
      publish();
      game.loop.wake();
    },
    finishCelebration() {
      if (destroyed) return;
      finishCelebration();
      game.loop.wake();
    },
    beginCharge() {
      if (destroyed || paused || !model.beginCharge()) return;
      chargeStartedAt = performance.now();
      heldBeforePause = 0;
      publish();
      game.loop.wake();
    },
    cancelCharge,
    releaseCharge() {
      if (destroyed || paused || model.phase !== 'charging') return;
      const now = performance.now();
      model.updateCharge(heldAt(now));
      if (!model.releaseCharge()) return;
      lastFrameTime = now;
      publish(['launch']);
      game.loop.wake();
    },
    flap() {
      if (destroyed || paused || !model.useFlap()) return;
      publish(['flap']);
    },
    setThrottle(direction: -1 | 0 | 1) {
      if (destroyed || paused || !model.setThrottle(direction)) return;
      publish();
    },
    dodge() {
      if (destroyed || paused || !model.dodge()) return false;
      publish();
      return true;
    },
    land() {
      if (destroyed || paused || !model.land()) return;
      publish();
    },
    setPaused(value: boolean) {
      if (destroyed || paused === value) return;
      const now = performance.now();
      if (model.phase === 'charging') {
        if (value) {
          heldBeforePause = heldAt(now);
          if (model.updateCharge(heldBeforePause)) publish();
        } else {
          chargeStartedAt = now;
        }
      }
      paused = value;
      lastFrameTime = now;
      game.loop.wake();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', syncVisibility);
      reducedMotion.removeEventListener('change', redraw);
      game.destroy(true);
      game.loop.wake();
    },
  };
}
