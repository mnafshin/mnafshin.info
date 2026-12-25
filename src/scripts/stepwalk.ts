const STEP_MS = 1800;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setup(root: HTMLElement) {
  const paths = [...root.querySelectorAll<HTMLElement>('.sw-path')];
  if (paths.length === 0) return;
  const controls = root.querySelector<HTMLElement>('.sw-controls');
  const playBtn = root.querySelector<HTMLButtonElement>('[data-sw-action="play"]');
  const count = root.querySelector<HTMLElement>('.sw-count');
  const dots = [...root.querySelectorAll<HTMLButtonElement>('[data-sw-dot]')];
  const pathBtns = [...root.querySelectorAll<HTMLButtonElement>('.sw-paths [data-sw-path-btn]')];
  const runFixBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-sw-run-fix]')];

  let pathIndex = 0;
  let step = 1;
  let timer: number | undefined;

  const stepsIn = (index: number) => Number(paths[index]?.dataset.swSteps ?? '1');

  function render() {
    const active = paths[pathIndex];
    root.dataset.swStep = String(step);
    root.dataset.swActivePath = active.dataset.swPath ?? '';
    paths.forEach((path, index) => {
      path.hidden = index !== pathIndex;
    });
    pathBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.swPathBtn === active.dataset.swPath ? 'true' : 'false');
    });
    runFixBtns.forEach((btn) => {
      btn.hidden = active.dataset.swPath === 'fixed';
    });
    const total = stepsIn(pathIndex);
    dots.forEach((dot) => {
      const n = Number(dot.dataset.swDot);
      dot.hidden = n > total;
      if (n === step) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (count) count.textContent = `Step ${step} / ${total}`;
  }

  function stop() {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.textContent = '▶ Play';
    }
  }

  function advance() {
    const total = stepsIn(pathIndex);
    if (step < total) {
      step += 1;
    } else if (paths.length > 1 && pathIndex < paths.length - 1) {
      // Multi-path walkthrough: continue into the next strategy, then loop.
      pathIndex += 1;
      step = 1;
    } else {
      pathIndex = 0;
      step = 1;
    }
    render();
  }

  function play() {
    stop();
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.textContent = '❚❚ Pause';
    }
    timer = window.setInterval(advance, STEP_MS);
  }

  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const pathBtn = target.closest<HTMLButtonElement>('[data-sw-path-btn]');
    if (pathBtn) {
      const index = paths.findIndex((path) => path.dataset.swPath === pathBtn.dataset.swPathBtn);
      if (index >= 0) {
        pathIndex = index;
        step = 1;
        render();
        // "Run with fix" in the Fix box starts that mode playing from step 1.
        if (pathBtn.hasAttribute('data-sw-run-fix')) {
          if (reduceMotion.matches) stop();
          else play();
          paths[pathIndex]?.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        } else {
          stop();
        }
      }
      return;
    }
    const dot = target.closest<HTMLButtonElement>('[data-sw-dot]');
    if (dot) {
      step = Math.min(Number(dot.dataset.swDot), stepsIn(pathIndex));
      render();
      return;
    }
    const action = target.closest<HTMLElement>('[data-sw-action]')?.dataset.swAction;
    if (!action) return;
    if (action === 'play') {
      if (timer !== undefined) stop();
      else play();
      return;
    }
    stop();
    const total = stepsIn(pathIndex);
    if (action === 'next') step = step >= total ? 1 : step + 1;
    if (action === 'prev') step = step <= 1 ? total : step - 1;
    if (action === 'reset') step = 1;
    render();
  });

  // Pause when the walkthrough scrolls out of view, so it does not run unseen.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      if (entries.some((entry) => !entry.isIntersecting)) stop();
    }).observe(root);
  }

  root.classList.add('is-enhanced');
  if (controls) controls.hidden = false;
  render();
  // Auto-play only when motion is welcome; otherwise the reader steps manually.
  if (!reduceMotion.matches && 'IntersectionObserver' in window) {
    const starter = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        starter.disconnect();
        play();
      }
    }, { threshold: 0.4 });
    starter.observe(root);
  }
}

document.querySelectorAll<HTMLElement>('[data-stepwalk]').forEach(setup);
