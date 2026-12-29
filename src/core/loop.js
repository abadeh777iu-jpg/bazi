/* Fixed-timestep loop with accumulator; render interpolation alpha is exposed. */
export function createStepper({ update, fixedDt = 1 / 60, maxSteps = 8 }) {
  if (typeof update !== 'function') throw new TypeError('update must be a function');
  let accumulator = 0;
  let alpha = 0;

  function advance(frameDt) {
    const clamped = Math.min(Math.max(frameDt, 0), fixedDt * maxSteps);
    accumulator += clamped;
    let steps = 0;
    while (accumulator >= fixedDt && steps < maxSteps) {
      update(fixedDt);
      accumulator -= fixedDt;
      steps++;
    }
    alpha = accumulator / fixedDt;
    return { steps, alpha };
  }

  return {
    advance,
    get alpha() {
      return alpha;
    },
    reset() {
      accumulator = 0;
      alpha = 0;
    },
  };
}

export function createLoop({ update, render, fixedDt = 1 / 60, maxSteps = 8 }) {
  const stepper = createStepper({ update, fixedDt, maxSteps });
  let raf = 0;
  let running = false;
  let last = 0;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function frame() {
    if (!running) return;
    const t = now();
    const dt = (t - last) / 1000;
    last = t;
    const { alpha } = stepper.advance(dt);
    render(clampedDelta(dt), alpha);
    raf = requestAnimationFrame(frame);
  }

  function clampedDelta(dt) {
    return Math.min(Math.max(dt, 0), fixedDt * maxSteps);
  }

  return {
    stepper,
    start() {
      if (running) return;
      running = true;
      last = now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get running() {
      return running;
    },
  };
}
