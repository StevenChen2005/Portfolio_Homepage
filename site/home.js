(() => {
  const pairs = [
    ['a website', 'run club'],
    ['a mobile app', 'university students'],
    ['a visual identity', 'a coffee shop'],
    ['a map', 'cyclists'],
    ['a digital experience', 'museum visitors'],
    ['a booking tool', 'small studios']
  ];
  const defaults = Object.freeze({
    style: 'weighted', duration: 1600, hold: 2500, weight: 79, bounce: 8,
    fade: 58, travel: 20, resize: 48
  });
  const config = { ...defaults };
  const caption = document.querySelector('#caption');
  const measure = document.querySelector('#measure');
  const slots = [...document.querySelectorAll('.slot')];
  const sentence = caption.querySelector('p');
  const motion = document.querySelector('#motion');
  const header = document.querySelector('header');
  const mark = document.querySelector('h1 svg');
  const render = makeLetterRenderer(mark.querySelector('g'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const widths = [];
  let index = 0, phase = 0, elapsed = 0, progress = null, scale = 1;
  let playing = !reduced.matches, raf, last;

  function drawMark() {
    // V15's mirrored Sine timing knots map to themselves in the Swell preset.
    render(slowTurn(2 * Math.min(phase, 1 - phase), 1, .85), 'unified', 0, 'left', false);
  }

  const clamp = t => Math.max(0, Math.min(1, t));
  const smooth = t => t * t * (3 - 2 * t);
  function roll(t) {
    const sine = (1 - Math.cos(Math.PI * t)) / 2;
    return sine + (smooth(sine) - sine) * config.weight / 100;
  }
  function travel(t) {
    if (config.style === 'weighted') return roll(t);
    // One soft overshoot. Zero velocity at the peak and at rest.
    const peak = 1 + config.bounce / 100;
    return t < .76 ? peak * roll(t / .76) : peak - (peak - 1) * smooth((t - .76) / .24);
  }
  function draw(t) {
    const y = travel(t);
    const widthTime = config.resize / 100;
    // Complete the width change by the first landing, before any rebound.
    const clock = config.style === 'spring' ? t / .76 : t;
    const size = roll(clamp((clock - .5) / widthTime + .5));
    const fade = config.fade / 100;
    const out = 1 - smooth(clamp(y / fade));
    const into = smooth(clamp((y - 1 + fade) / fade));
    const distance = config.travel;
    const next = (index + 1) % pairs.length;
    // Fade the pair together before either word can run into a fixed word.
    // The slots remain unclipped so the end letters never get sliced off.
    const delta = widths[index].map((w,i) => (w - widths[next][i]) / scale);
    const visible = excess => 1 - smooth(clamp(excess / 11));
    const leaving = out * visible(size * Math.max(0,...delta));
    const entering = into * visible((1 - size) * Math.max(0,...delta.map(x => -x)));
    slots.forEach((slot, i) => {
      const [a, b] = slot.children;
      const start = widths[index][i], end = widths[next][i];
      slot.style.width = (start + size * (end - start)) + 'px';
      a.style.transform = 'translateY(' + (-distance * y) + 'px)';
      b.style.transform = 'translateY(' + (distance * (1 - y)) + 'px)';
      a.style.opacity = leaving;
      b.style.opacity = entering;
    });
  }
  function setPair(n) {
    index = (n + pairs.length) % pairs.length;
    progress = null;
    elapsed = 0;
    sentence.textContent = 'I designed ' + pairs[index][0] + ' for ' + pairs[index][1];
    slots.forEach((slot, i) => {
      slot.children[0].textContent = pairs[index][i];
      slot.children[1].textContent = pairs[(index + 1) % pairs.length][i];
    });
    draw(0);
  }

  // Fit the entire V15 motion envelope, including the widest tips at each turn.
  // Read only layout boxes so the previous transform cannot affect the next fit.
  function fitMark() {
    const stage = mark.parentElement.getBoundingClientRect();
    const top = Math.max(...['nav', '.signature', '.rule'].map(selector =>
      header.querySelector(selector).getBoundingClientRect().bottom));
    const room = stage.bottom - top;
    const gap = Math.max(16, room * .06);
    const margin = Math.min(60, stage.width * (stage.width < 700 ? .023 : .04));
    // V15 coordinates relative to (720, 512) in its original viewBox.
    const factor = Math.min((stage.width / 2 - margin) / 480, (room - 2 * gap) / 600);
    const middle = stage.top + stage.height / 2;
    const origin = Math.max(top + gap + 249 * factor,
      Math.min(middle, stage.bottom - gap - 351 * factor));
    mark.style.setProperty('--lift', (origin - middle) + 'px');
    const zoom = .95 * factor * 1440 / mark.clientWidth;
    mark.style.setProperty('--zoom', zoom);
    // Center the full V15 ink envelope (241..1191.53, 269..861.84).
    // A single fixed anchor preserves the pinned rows throughout the morph.
    const unit = mark.getBoundingClientRect().width / 1440;
    mark.style.setProperty('--shift', (3.735 * unit) + 'px');
    caption.style.setProperty('--offset', (origin - middle + 53.42 * unit) + 'px');
  }

  function layout() {
    const w = document.documentElement.clientWidth;
    const short = matchMedia('(max-height:500px)').matches;
    const mobile = w <= 700 && !short;
    const small = w <= 950 || matchMedia('(max-height:650px)').matches;
    const ruleStart = small ? w * .04 + (short ? 82 : 128) : 294;
    header.style.setProperty('--rule-start', ruleStart + 'px');
    header.style.setProperty('--nav-scale', Math.min(.8, (w * .92 - (short ? 84 : 0)) / 610));
    fitMark();
    const markScale = mark.clientWidth / 1440;
    // Fit the longest sample once. Type size stays constant between sentences.
    scale = Math.min(1, Math.max(short ? .54 : mobile ? .6 : .64, markScale));
    function width(text) {
      measure.textContent = text;
      return measure.getBoundingClientRect().width;
    }
    function measurePairs() {
      caption.style.setProperty('--size', (scale * 24) + 'px');
      pairs.forEach((pair, i) => { widths[i] = pair.map(width); });
      const fixed = width('I designed ') + width(' for ');
      return fixed + 48 * scale +
        Math.max(...widths.map(([a,b]) => a + b));
    }
    const total = measurePairs();
    if (total > w - 20) {
      scale *= (w - 22) / total;
      measurePairs();
    }
    draw(progress ?? 0);
  }

  function frame(now) {
    const dt = Math.max(0, now - last);
    last = now;
    phase = (phase + dt / 15500) % 1;
    drawMark();
    let remaining = dt;
    while (remaining > 0) {
      if (progress === null) {
        const rest = Math.min(remaining, Math.max(0, config.hold - elapsed));
        elapsed += rest;
        remaining -= rest;
        if (elapsed < config.hold) break;
        progress = 0;
      }
      const untilEnd = (1 - progress) * config.duration;
      if (remaining >= untilEnd || reduced.matches) {
        remaining = Math.max(0, remaining - untilEnd);
        setPair(index + 1);
      } else {
        progress += remaining / config.duration;
        draw(progress);
        break;
      }
    }
    raf = requestAnimationFrame(frame);
  }
  function play(value) {
    playing = value;
    cancelAnimationFrame(raf);
    last = performance.now();
    if (value && !document.hidden) raf = requestAnimationFrame(frame);
    motion.title = value ? 'Pause motion' : 'Play motion';
    motion.setAttribute('aria-label', motion.title);
    motion.classList.toggle('paused', !value);
  }
  motion.onclick = () => play(!playing);
  document.addEventListener('visibilitychange', () => play(playing));
  reduced.addEventListener('change', () => {
    if (reduced.matches) { phase = 0; drawMark(); setPair(index); }
    play(!reduced.matches);
  });
  window.addEventListener('resize', layout);
  document.fonts.ready.then(layout);
  drawMark();
  layout();
  setPair(0);
  play(playing);

  // The local preview server alone supplies this optional callback.
  window.setupMotionPanel?.({
    defaults, config, pairs, play,
    get state() { return { index, progress, phase, playing }; },
    refresh() { draw(progress ?? 0); },
    next() {
      if (reduced.matches) return setPair(index + 1);
      if (progress !== null) setPair(index + 1);
      progress = 0;
      play(true);
    },
    seek(t) { play(false); progress = t; draw(t); },
    seekMark(t) { play(false); phase = t; drawMark(); },
    setPair
  });
})();
