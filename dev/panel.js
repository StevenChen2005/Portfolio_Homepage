window.setupMotionPanel = app => {
  const { config, defaults, pairs } = app;
  const fields = [
    ['duration','Transition',300,1800,25,' ms'],
    ['hold','Reading time',500,8000,100,' ms'],
    ['weight','Stickiness',0,100,1,'%'],
    ['bounce','Overshoot',2,22,1,'%'],
    ['fade','Fade length',20,100,1,'%'],
    ['travel','Vertical travel',24,56,1,' px'],
    ['resize','Width timing',20,100,1,'%']
  ];
  const root = document.createElement('aside');
  root.id = 'studio';
  root.setAttribute('aria-label','Development settings');
  root.innerHTML = `
    <button id="toggle" aria-expanded="false" aria-controls="panel">Motion <kbd>D</kbd></button>
    <section id="panel" hidden>
      <div class="bar"><strong>Carousel</strong><button id="close" aria-label="Close controls">×</button></div>
      <div class="modes" role="group" aria-label="Arrival">
        <button data-mode="weighted">Weighted</button><button data-mode="spring">Overshoot</button>
      </div>
      <div class="fields">
      ${fields.map(([id,title,min,max,step])=>`<label>${title}<output for="${id}"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}"></label>`).join('')}
      </div>
      <div class="scrub">
        <label>Carousel <output id="counter"></output><input type="range" id="seek" aria-label="Carousel progress" min="0" max="1000"></label>
        <label>Wordmark <output id="time"></output><input type="range" id="phase" aria-label="Wordmark progress" min="0" max="1000"></label>
      </div>
      <div class="buttons"><button id="pause">Pause</button><button id="next">Next pair ↑</button></div>
      <div class="footer"><button id="reset">Reset</button><button id="copy">Copy settings</button></div>
    </section>`;
  document.body.append(root);
  const el = id => root.querySelector('#'+id);
  const modes = [...root.querySelectorAll('[data-mode]')];
  let loop;
  function sync() {
    const {index, phase, progress, playing} = app.state;
    el('counter').value = (index + 1) + ' / ' + pairs.length;
    el('time').value = (phase * 15.5).toFixed(1) + ' s';
    el('phase').value = phase * 1000;
    el('seek').value = (progress ?? 0) * 1000;
    el('pause').textContent = playing ? 'Pause' : 'Play';
    loop = requestAnimationFrame(sync);
  }
  function open(value) {
    el('toggle').hidden = value;
    el('toggle').setAttribute('aria-expanded', value);
    el('panel').hidden = !value;
    cancelAnimationFrame(loop);
    if (value) { sync(); el('close').focus({preventScroll:true}); }
    else el('toggle').focus({preventScroll:true});
  }
  function update() {
    modes.forEach(btn => btn.setAttribute('aria-pressed',btn.dataset.mode === config.style));
    for (const [id,,,,,unit] of fields) {
      const input = el(id);
      input.value = config[id];
      input.previousElementSibling.value = config[id] + unit;
    }
    el('bounce').parentNode.hidden = config.style !== 'spring';
    app.refresh();
    try { localStorage.setItem('carousel-v1',JSON.stringify(config)); } catch {}
  }
  try {
    const saved = JSON.parse(localStorage.getItem('carousel-v1'));
    if (saved) {
      if (saved.style === 'spring') config.style = 'spring';
      for (const [id,,min,max] of fields) {
        if (Number.isFinite(saved[id]) && saved[id] >= min && saved[id] <= max) config[id] = saved[id];
      }
    }
  } catch {}
  update();
  for (const [id] of fields) el(id).oninput = e => {
    config[id] = e.target.valueAsNumber;
    update();
  };
  modes.forEach(button => button.onclick = () => {
    config.style = button.dataset.mode;
    update();
    if (app.state.playing) app.next();
  });
  el('toggle').onclick = () => open(true);
  el('close').onclick = () => open(false);
  el('seek').oninput = e => app.seek(e.target.valueAsNumber / 1000);
  el('phase').oninput = e => app.seekMark(e.target.valueAsNumber / 1000);
  el('next').onclick = app.next;
  el('pause').onclick = () => app.play(!app.state.playing);
  el('reset').onclick = () => {
    Object.assign(config, defaults);
    app.setPair(0);
    update();
  };
  el('copy').onclick = async () => {
    const text = JSON.stringify(config, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      el('copy').textContent = 'Copied';
      setTimeout(() => el('copy').textContent = 'Copy settings',1500);
    } catch { prompt('Copy your settings', text); }
  };
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
    if (e.key.toLowerCase() === 'd') open(el('panel').hidden);
    if (e.key === 'Escape' && !el('panel').hidden) open(false);
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      app.play(!app.state.playing);
    }
  });
};
