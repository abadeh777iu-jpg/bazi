/* Game state machine: menu -> playing <-> paused -> over -> playing | menu */
export const STATES = Object.freeze(['menu', 'playing', 'paused', 'over']);

export const DEFAULT_TRANSITIONS = Object.freeze({
  menu: ['playing'],
  playing: ['paused', 'over'],
  paused: ['playing', 'menu'],
  over: ['playing', 'menu'],
});

export function createStateMachine({ initial = 'menu', transitions = DEFAULT_TRANSITIONS, onChange } = {}) {
  if (!STATES.includes(initial)) throw new Error('unknown initial state: ' + initial);
  let state = initial;
  const listeners = new Set();
  if (onChange) listeners.add(onChange);

  function can(next) {
    if (next === state) return true;
    const allowed = transitions[state] || [];
    return allowed.includes(next);
  }

  function go(next, payload) {
    if (!can(next)) return false;
    const prev = state;
    state = next;
    const event = { prev, state: next, payload };
    for (const fn of [...listeners]) fn(event);
    return true;
  }

  return {
    get state() {
      return state;
    },
    can,
    go,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
