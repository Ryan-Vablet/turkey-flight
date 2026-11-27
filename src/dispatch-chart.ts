import './dispatch-chart.css';
import { FULL_JOURNEY, type Stage } from './stage';
import { icon } from './icons';

type RouteId = Stage['id'];

interface DispatchJourney {
  stage: Exclude<Stage, { id: 'full-journey' }>;
  number: number;
  name: string;
}

interface DispatchRouteState {
  unlocked: boolean;
  completed: boolean;
}

// Each postmark depicts the destination as it appears on its runway.
const postmarks = {
  'stage-one': { image: 'granny-stamp', prerequisite: '' },
  'stage-two': { image: 'workshop-stamp', prerequisite: 'Land at Granny’s' },
  'stage-three': { image: 'square-stamp', prerequisite: 'Land at Santa’s' },
} as const;

const lock = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M5 7V5a3 3 0 0 1 6 0v2"/><rect x="3.5" y="7" width="9" height="7" rx="1.3"/></svg>';
const check = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 8 2.6 2.8L12 5"/></svg>';

export function dispatchChart(journeys: readonly DispatchJourney[]) {
  return `<section class="dispatch-chart" aria-labelledby="dispatch-chart-title">
    <svg class="dispatch-chart__land" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="#8f6f42" stroke-linecap="round">
        <path d="M-10 93c32-6 40-23 67-27 35-5 51 4 80-12 27-15 38-38 71-47m-218 96c34-5 49-24 76-27 35-4 49 2 77-14 30-17 36-32 63-42m-214 94c37-5 50-25 79-29 35-4 47 0 78-17"/>
        <path d="M408 73c-30 8-41 2-59 16-20 15-19 34-47 41-26 6-50-5-71 21m179-70c-22 5-41 4-56 16-20 15-20 33-50 40-25 5-44-3-61 14m163-61c-23 7-36 3-49 15-19 16-18 33-53 39"/>
        <path d="M271 36l7-9 4 5 6-9 10 14m-29 35 8-13 6 8 8-11 11 16m-186 35 5-8 4 5 5-7 6 10"/>
      </g>
    </svg>
    <div class="dispatch-chart__head">
      <h2 id="dispatch-chart-title">Flight chart</h2>
      <svg class="dispatch-chart__compass" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="12" cy="12" r="8"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/>
        <path d="m12 4 2.4 5.6L20 12l-5.6 2.4L12 20l-2.4-5.6L4 12l5.6-2.4z"/><path d="m12 4 2.4 5.6L12 12z" fill="currentColor"/>
      </svg>
    </div>
    <div class="dispatch-chart__stops">
      <svg class="dispatch-chart__path" viewBox="0 0 360 38" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path d="M16 23c14 6 27 5 44-5 23-14 44-20 61-10 17 10 36 15 59 1 23-14 42-6 57 9 18 17 44 14 63-3 12-11 25-13 42-7"/>
        <path class="dispatch-chart__arrow" d="m337 3 6 5-8 3"/>
      </svg>
      ${journeys.map(({ stage, number, name }) => {
        const { image, prerequisite } = postmarks[stage.id];
        const noteId = `dispatch-${stage.id}`;
        return `<button type="button" class="dispatch-stop" data-route-id="${stage.id}" aria-label="${name}, stage ${number}" aria-pressed="false">
          <span class="dispatch-stop__stamp">
            <img src="/art/route/${image}.webp" alt="" width="264" height="164" draggable="false">
            <span class="dispatch-stop__delivered" aria-hidden="true">${check}</span>
          </span>
          <span class="dispatch-stop__marker" aria-hidden="true">${lock}</span>
          <span class="dispatch-stop__name">${name}</span>
          <span class="dispatch-stop__prerequisite" id="${noteId}-prerequisite">${prerequisite}</span>
          <span id="${noteId}-delivered" hidden>Delivered</span>
        </button>`;
      }).join('')}
    </div>
    <button type="button" class="journey-ticket" data-route-id="full-journey" aria-label="Full Journey" aria-pressed="false" aria-disabled="true">
      <span class="journey-ticket__seal" aria-hidden="true">${icon('mail')}<span class="journey-ticket__delivered">${check}</span></span>
      <span class="journey-ticket__name">Full Journey</span>
      <span class="journey-ticket__stub">
        <span class="journey-ticket__locked" id="dispatch-full-journey-prerequisite">${lock}Beat Stage 3</span>
        <span class="journey-ticket__open" id="dispatch-full-journey-itinerary">${FULL_JOURNEY.destinationMetres.toLocaleString('en-US')} m nonstop ${icon('arrow')}</span>
      </span>
      <span id="dispatch-full-journey-delivered" hidden>Full Journey delivered</span>
    </button>
  </section>`;
}

export function updateDispatchChart(
  menu: HTMLElement,
  selectedRoute: RouteId,
  getRouteState: (id: RouteId) => DispatchRouteState,
) {
  for (const stop of menu.querySelectorAll<HTMLButtonElement>('[data-route-id]')) {
    const routeId = stop.dataset.routeId as RouteId;
    const { unlocked, completed } = getRouteState(routeId);
    stop.setAttribute('aria-pressed', String(selectedRoute === routeId));
    stop.setAttribute('aria-disabled', String(!unlocked));
    stop.toggleAttribute('data-completed', completed);
    if (!unlocked) stop.setAttribute('aria-describedby', `dispatch-${routeId}-prerequisite`);
    else if (routeId === 'full-journey') stop.setAttribute('aria-describedby',
      'dispatch-full-journey-itinerary' + (completed ? ' dispatch-full-journey-delivered' : ''));
    else if (completed) stop.setAttribute('aria-describedby', `dispatch-${routeId}-delivered`);
    else stop.removeAttribute('aria-describedby');
  }
}
