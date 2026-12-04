/* Crossover Sketching project page.
   Every sketch on the page is drawn from the recorded runs in assets/data (vector strokes, every saved step). */
(() => {
  'use strict';
  const XS = window.XS || { runs: {} };
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const UNUSED = '#b4b4bc';
  const DRAWN = '#3c4043';
  const GOOD = '#006400';

  // ------------------------------------------------------------------ helpers
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, attrs, parent) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  const PATH = (p, o = 0, s = 1) =>
    `M${r1(p[o] * s)} ${r1(p[o + 1] * s)}C${r1(p[o + 2] * s)} ${r1(p[o + 3] * s)} ${r1(p[o + 4] * s)} ${r1(p[o + 5] * s)} ${r1(p[o + 6] * s)} ${r1(p[o + 7] * s)}`;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const article = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const short = (s, n = 16) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const catalog = (id) => (XS.catalog || []).find((c) => c.id === id);

  function promptHTML(names, colors, target) {
    const ps = names.map((n, k) => `<span style="color:${colors[k]}">${esc(short(n, 22))}</span>`).join(' + ');
    return `${ps} → ${esc(target)}`;
  }

  // ------------------------------------------------------------------ data
  const loading = {};
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  function decode(d) {
    const raw = atob(d.X);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const q = new Int16Array(bytes.buffer);
    const F = d.steps.length, L = d.n * 8;
    const X = new Float32Array(F * L), acc = new Int32Array(L);
    for (let f = 0; f < F; f++) {
      for (let i = 0; i < L; i++) {
        acc[i] = d.delta ? acc[i] + q[f * L + i] : q[f * L + i];
        X[f * L + i] = acc[i] / 8;
      }
    }
    d.frames = X; d.F = F; d.L = L; delete d.X;
    d.onA = d.on.map((s) => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) === 49 ? 1 : 0; return a; });
    d.offset = [0];
    d.parents.forEach((P) => d.offset.push(d.offset[d.offset.length - 1] + P.length));
    d.copyColor = d.owner.map((k) => d.colors[k]);
    return d;
  }
  function getRun(id) {
    const have = XS.runs && XS.runs[id];
    if (have && have.frames) return Promise.resolve(have);
    if (!loading[id]) loading[id] = loadScript(`./assets/data/runs/${id}.js`).then(() => decode(XS.runs[id]));
    return loading[id];
  }
  function frameOfStep(d, step) {           // fractional frame index for an optimisation step
    const st = d.steps;
    if (step <= st[0]) return 0;
    if (step >= st[st.length - 1]) return st.length - 1;
    let lo = 0, hi = st.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (st[m] <= step) lo = m; else hi = m; }
    return lo + (step - st[lo]) / (st[hi] - st[lo]);
  }
  function stepOfFrame(d, u) {
    const f0 = Math.floor(u), f1 = Math.min(d.F - 1, f0 + 1), t = u - f0;
    return d.steps[f0] + (d.steps[f1] - d.steps[f0]) * t;
  }
  function pose(d, u, pts, op) {             // interpolated control points and opacities at fractional frame u
    u = clamp(u || 0, 0, d.F - 1);
    const f0 = Math.floor(u), f1 = Math.min(d.F - 1, f0 + 1), t = u - f0, L = d.L, A = d.frames;
    const a = f0 * L, b = f1 * L;
    for (let i = 0; i < L; i++) pts[i] = A[a + i] + (A[b + i] - A[a + i]) * t;
    const o0 = d.onA[f0], o1 = d.onA[f1];
    for (let j = 0; j < d.n; j++) op[j] = o0[j] + (o1[j] - o0[j]) * t;
  }

  // ------------------------------------------------------------------ drawing
  class Layer {                              // the child: one path per copy
    constructor(parent, colors, width) {
      this.paths = colors.map((c) => el('path', { stroke: c, 'stroke-width': width, class: 'copy' }, parent));
      this.pts = new Float32Array(colors.length * 8); this.op = new Float32Array(colors.length);
    }
    show(d, u) {
      pose(d, u, this.pts, this.op);
      for (let j = 0; j < this.paths.length; j++) {
        const p = this.paths[j], o = this.op[j];
        if (o < 0.03) { if (p.getAttribute('d')) p.setAttribute('d', ''); continue; }
        p.setAttribute('d', PATH(this.pts, j * 8));
        p.style.opacity = o > 0.97 ? '' : o.toFixed(2);
      }
    }
  }
  class ParentView {                         // one parent: its strokes grey until a copy of them is in the child
    constructor(svg, strokes, color, width, base) {
      this.color = color; this.base = base || UNUSED; this.g = el('g', {}, svg);
      this.paths = strokes.map((p) => el('path', { d: PATH(p), stroke: this.base, 'stroke-width': width }, this.g));
      this.state = new Int8Array(strokes.length).fill(-1);
    }
    set(i, used) {
      const v = used ? 1 : 0;
      if (this.state[i] === v) return;
      this.state[i] = v;
      const p = this.paths[i];
      p.setAttribute('stroke', used ? this.color : this.base);
      if (used) this.g.appendChild(p);
    }
    showRun(d, k, u) {
      const f = Math.round(clamp(u || 0, 0, d.F - 1)), on = d.onA[f], o = d.offset[k];
      for (let i = 0; i < this.paths.length; i++) this.set(i, on[o + i]);
    }
  }
  function miniParent(P, color, used, width, scale) {   // a small static parent (gallery)
    const svg = el('svg', { viewBox: '2 2 508 508', class: 'sk', 'aria-hidden': 'true' });
    const order = P.map((p, i) => i).sort((a, b) => used.has(a) - used.has(b));
    for (const i of order) el('path', { d: PATH(P[i], 0, scale), stroke: used.has(i) ? color : UNUSED, 'stroke-width': width }, svg);
    return svg;
  }

  // ------------------------------------------------------------------ hero: a live pedigree
  function hero() {
    const svg = $('#hero-svg'), cap = $('#hero-cap'), list = $('#hero-list');
    if (!svg || !XS.hero) return;
    const ids = XS.hero.filter((id) => catalog(id));
    let idx = 0, view = null, t0 = 0, raf = 0, visible = true, token = 0;
    const GROW = 7.5, HOLD = 3.2;

    ids.forEach((id, i) => {
      const c = catalog(id);
      const b = h('button', { type: 'button', 'aria-pressed': 'false', text: c.target }, list);
      b.addEventListener('click', () => { idx = i; start(); });
    });
    function build(d) {
      svg.innerHTML = '';
      const n = d.parents.length, W = 760, gap = 14;
      const s = Math.min(150, (W - gap * (n - 1)) / n), total = n * s + (n - 1) * gap, x0 = (W - total) / 2;
      const C = { x: 150, y: 300, s: 460 };
      const gConn = el('g', {}, svg);
      const pv = d.parents.map((P, k) => {
        const x = x0 + k * (s + gap);
        el('rect', { x, y: 2, width: s, height: s, rx: 14, fill: '#fff', stroke: '#e1e3e8' }, svg);
        const inner = el('svg', { x: x + 6, y: 8, width: s - 12, height: s - 12, viewBox: '2 2 508 508' }, svg);
        const v = new ParentView(inner, P, d.colors[k], 7);
        const t = el('text', { x: x + s / 2, y: s + 34, 'text-anchor': 'middle', class: 'hand', fill: d.colors[k], 'font-size': n > 3 ? 21 : 25 }, svg);
        t.textContent = short(d.names[k], n > 3 ? 12 : 18);
        const cx = x + s / 2;
        el('path', { d: `M${cx} ${s + 48}C${cx} ${s + 110} 380 ${C.y - 80} 380 ${C.y - 6}`, stroke: d.colors[k], 'stroke-width': 3, fill: 'none', opacity: 0.5 }, gConn);
        return v;
      });
      el('rect', { x: C.x, y: C.y, width: C.s, height: C.s, rx: 22, fill: '#fff', stroke: '#e1e3e8' }, svg);
      const inner = el('svg', { x: C.x + 12, y: C.y + 12, width: C.s - 24, height: C.s - 24, viewBox: '2 2 508 508', class: 'child-ink' }, svg);
      return { d, pv, layer: new Layer(inner, d.copyColor, 4.8) };
    }
    function draw(u) {
      view.layer.show(view.d, u);
      view.pv.forEach((v, k) => v.showRun(view.d, k, u));
    }
    async function start() {
      const my = ++token, id = ids[idx];
      [...list.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
      const d = await getRun(id);
      if (my !== token) return;
      view = build(d);
      cap.innerHTML = promptHTML(d.names, d.colors, d.title);
      getRun(ids[(idx + 1) % ids.length]).catch(() => {});      // fetch the next one early
      if (REDUCE) { draw(d.F - 1); return; }
      t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    }
    function tick(now) {
      if (!visible) { raf = requestAnimationFrame(tick); t0 += 16; return; }
      const t = (now - t0) / 1000, d = view.d;
      const p = clamp(t / GROW, 0, 1), e = 1 - Math.pow(1 - p, 1.6);
      draw(e * (d.F - 1));
      if (t > GROW + HOLD) { idx = (idx + 1) % ids.length; start(); return; }
      raf = requestAnimationFrame(tick);
    }
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.05 }).observe(svg);
    start().catch((e) => { cap.textContent = 'The example could not be loaded.'; console.error(e); });
  }

  // ------------------------------------------------------------------ the game
  function game() {
    const board = $('#board'); if (!board || !XS.puzzles) return;
    const parentsBox = $('#game-parents'), stats = $('#g-stats'), verdict = $('#g-verdict');
    const oursPanel = $('#ours-panel'), oursSvg = $('#ours'), cover = $('#ours-cover'), replay = $('#g-replay');
    let d = null, copies = [], sel = -1, undo = [], pvs = [], oursAnim = 0, token = 0;
    const gGhost = el('g', {}, board), gCopies = el('g', {}, board), gHits = el('g', {}, board), gKnobs = el('g', {}, board);
    const empty = el('text', { x: 256, y: 256, class: 'empty' }, board);
    empty.textContent = 'Click or drag parent strokes here';

    const bar = $('#puzzles');
    XS.puzzles.forEach((id, i) => {
      const c = catalog(id); if (!c) return;
      const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, bar);
      b.innerHTML = `<span class="hand">${promptHTML(c.names, ['var(--c0)', 'var(--c1)'], c.title)}</span>`;
      b.addEventListener('click', () => load(id, b));
      if (i === 0) load(id, b);
    });

    function toBoard(evt) {
      const pt = board.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      return pt.matrixTransform(board.getScreenCTM().inverse());
    }
    function snapshot() {
      undo.push(JSON.stringify(copies.map((c) => ({ k: c.k, i: c.i, p: Array.from(c.p) }))));
      if (undo.length > 60) undo.shift();
      $('#g-undo').disabled = false;
    }
    function restore(s) {
      copies = JSON.parse(s).map((c) => ({ k: c.k, i: c.i, p: Float32Array.from(c.p), o: Float32Array.from(d.parents[c.k][c.i]) }));
      sel = -1; render();
    }
    async function load(id, btn) {
      const my = ++token;
      [...bar.children].forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      d = await getRun(id); if (my !== token) return;
      copies = []; sel = -1; undo = []; $('#g-undo').disabled = true;
      stopOurs(); oursSvg.innerHTML = ''; cover.hidden = false; replay.hidden = true; $('#ours-step').textContent = ''; verdict.innerHTML = '';
      $('#game-target').textContent = d.title;
      parentsBox.innerHTML = '';
      pvs = d.parents.map((P, k) => {
        const panel = h('div', { class: 'panel' }, parentsBox);
        h('div', { class: 'label', html: `<span class="hand" style="color:${d.colors[k]}">${esc(d.names[k])}</span><span>${esc(d.datasets[k])}</span>` }, panel);
        const svg = el('svg', { viewBox: '2 2 508 508', class: 'sk parent-svg', 'aria-label': `Parent sketch: ${d.names[k]}. Click a stroke to copy it.` }, panel);
        const v = new ParentView(svg, P, d.colors[k], 5.5, DRAWN);
        const hits = el('g', {}, svg);
        v.paths.forEach((p, i) => {
          const hp = el('path', { d: p.getAttribute('d'), class: 'phit' }, hits);
          hp.addEventListener('pointerdown', (e) => fromParent(e, k, i, p));
          hp.addEventListener('pointerenter', () => p.classList.add('hover'));
          hp.addEventListener('pointerleave', () => p.classList.remove('hover'));
        });
        return v;
      });
      render();
    }
    function has(k, i) { return copies.findIndex((c) => c.k === k && c.i === i); }
    function add(k, i, dx = 0, dy = 0) {
      snapshot();
      const o = Float32Array.from(d.parents[k][i]), p = Float32Array.from(o);
      for (let m = 0; m < 4; m++) { p[2 * m] += dx; p[2 * m + 1] += dy; }
      copies.push({ k, i, p, o }); sel = copies.length - 1; render();
    }
    function remove(ci) { if (ci < 0) return; snapshot(); copies.splice(ci, 1); sel = -1; render(); }

    // a stroke picked up in a parent: a click copies it in place, a drag drops it where you let go
    let drag = null;
    function fromParent(e, k, i, path) {
      e.preventDefault();
      const start = { x: e.clientX, y: e.clientY };
      let floating = null;
      const move = (ev) => {
        if (!floating && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6) {
          floating = el('svg', { viewBox: '2 2 508 508', width: 160, height: 160, style: 'position:fixed;pointer-events:none;z-index:40;opacity:.85' });
          el('path', { d: path.getAttribute('d'), stroke: d.colors[k], 'stroke-width': 9, fill: 'none', 'stroke-linecap': 'round' }, floating);
          document.body.appendChild(floating);
        }
        if (floating) { floating.style.left = ev.clientX - 80 + 'px'; floating.style.top = ev.clientY - 80 + 'px'; }
      };
      const up = (ev) => {
        window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
        if (floating) {
          floating.remove();
          const r = board.getBoundingClientRect();
          if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
            const at = toBoard(ev), P = d.parents[k][i];
            const cx = (P[0] + P[2] + P[4] + P[6]) / 4, cy = (P[1] + P[3] + P[5] + P[7]) / 4;
            add(k, i, at.x - cx, at.y - cy);
          }
        } else {
          const ci = has(k, i);
          if (ci >= 0) remove(ci); else add(k, i);
        }
      };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    }

    function render() {
      gGhost.innerHTML = ''; gCopies.innerHTML = ''; gHits.innerHTML = ''; gKnobs.innerHTML = '';
      empty.style.display = copies.length ? 'none' : '';
      pvs.forEach((v, k) => v.paths.forEach((_, i) => v.set(i, has(k, i) >= 0)));
      copies.forEach((c, ci) => {
        el('path', { d: PATH(c.p), stroke: d.colors[c.k], 'stroke-width': 5.2, class: 'copy' + (ci === sel ? ' sel' : '') }, gCopies);
        const hit = el('path', { d: PATH(c.p), class: 'hit' }, gHits);
        hit.addEventListener('pointerdown', (e) => grab(e, ci));
        hit.addEventListener('dblclick', () => remove(ci));
      });
      if (sel >= 0 && copies[sel]) {
        const c = copies[sel], p = c.p;
        el('path', { d: PATH(c.o), class: 'ghost' }, gGhost);
        el('line', { x1: p[0], y1: p[1], x2: p[2], y2: p[3], class: 'arm' }, gKnobs);
        el('line', { x1: p[6], y1: p[7], x2: p[4], y2: p[5], class: 'arm' }, gKnobs);
        for (let m = 0; m < 4; m++) {
          const kn = el('circle', { cx: p[2 * m], cy: p[2 * m + 1], r: 9, class: 'knob' + (m === 0 || m === 3 ? ' end' : '') }, gKnobs);
          kn.addEventListener('pointerdown', (e) => bend(e, sel, m));
        }
      }
      showStats();
    }
    function grab(e, ci) {
      e.preventDefault(); e.stopPropagation();
      sel = ci; snapshot(); let last = toBoard(e); render();
      const move = (ev) => {
        const at = toBoard(ev), c = copies[sel];
        for (let m = 0; m < 4; m++) { c.p[2 * m] += at.x - last.x; c.p[2 * m + 1] += at.y - last.y; }
        last = at; render();
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    }
    function bend(e, ci, m) {
      e.preventDefault(); e.stopPropagation(); snapshot();
      const move = (ev) => { const at = toBoard(ev), c = copies[ci]; c.p[2 * m] = at.x; c.p[2 * m + 1] = at.y; render(); };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    }
    board.addEventListener('pointerdown', (e) => { if (e.target === board || e.target === empty) { sel = -1; render(); } });
    board.setAttribute('tabindex', '0');
    board.addEventListener('keydown', (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0) { e.preventDefault(); remove(sel); }
      if (e.key === 'Escape') { sel = -1; render(); }
    });
    $('#g-undo').addEventListener('click', () => { if (undo.length) restore(undo.pop()); $('#g-undo').disabled = !undo.length; });
    $('#g-clear').addEventListener('click', () => { if (copies.length) snapshot(); copies = []; sel = -1; verdict.innerHTML = ''; render(); });
    $('#g-all').addEventListener('click', () => {
      snapshot(); copies = [];
      d.parents.forEach((P, k) => P.forEach((_, i) => copies.push({ k, i, p: Float32Array.from(P[i]), o: Float32Array.from(P[i]) })));
      sel = -1; render();
    });

    function bendOf(p, o) { let s = 0; for (let m = 0; m < 4; m++) s += Math.hypot(p[2 * m] - o[2 * m], p[2 * m + 1] - o[2 * m + 1]); return s / 4 / 508 * 100; }
    function oursStats() {
      const f = d.F - 1, on = d.onA[f], X = d.frames, L = d.L; let n = 0, b = 0;
      for (let j = 0; j < d.n; j++) if (on[j]) {
        n++; b += bendOf(X.subarray(f * L + j * 8, f * L + j * 8 + 8), X.subarray(j * 8, j * 8 + 8));
      }
      return { n, bend: n ? b / n : 0 };
    }
    function showStats() {
      if (!d) return;
      const per = d.parents.map((_, k) => copies.filter((c) => c.k === k).length);
      const b = copies.length ? copies.reduce((s, c) => s + bendOf(c.p, c.o), 0) / copies.length : 0;
      const o = oursStats();
      stats.innerHTML = `<span>Strokes: <b>${copies.length}</b> of ${d.n}</span>` +
        per.map((v, k) => `<span><span class="hand" style="color:${d.colors[k]}">${esc(d.names[k])}</span>: <b>${v}</b></span>`).join('') +
        `<span>Mean bend: <b>${b.toFixed(1)}%</b></span><span>Ours: ${o.n} strokes, ${o.bend.toFixed(1)}% mean bend</span>`;
    }

    function samples(p) {                     // 16 points along one cubic stroke
      const out = [];
      for (let k = 0; k <= 15; k++) {
        const t = k / 15, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, e = t ** 3;
        out.push([a * p[0] + b * p[2] + c * p[4] + e * p[6], a * p[1] + b * p[3] + c * p[5] + e * p[7]]);
      }
      return out;
    }
    function share(P, Q, tau) {             // share of the points in P that lie within tau of some point in Q
      let hit = 0;
      for (const a of P) { for (const b of Q) { if (Math.abs(a[0] - b[0]) < tau && Math.hypot(a[0] - b[0], a[1] - b[1]) < tau) { hit++; break; } } }
      return P.length ? hit / P.length : 0;
    }
    function stopOurs() { cancelAnimationFrame(oursAnim); oursAnim = 0; }
    const watch = () => {
      if (!d) return;
      cover.hidden = true; replay.hidden = true; oursSvg.innerHTML = '';
      const layer = new Layer(oursSvg, d.copyColor, 4.8), label = $('#ours-step');
      const t0 = performance.now(), D = REDUCE ? 0 : 9000;
      stopOurs();
      const tick = (now) => {
        const p = D ? clamp((now - t0) / D, 0, 1) : 1, u = (1 - Math.pow(1 - p, 1.6)) * (d.F - 1);
        layer.show(d, u);
        const kept = d.onA[Math.round(u)].reduce((s, v) => s + v, 0);
        label.textContent = `step ${fmt(stepOfFrame(d, u))}, ${kept} copies`;
        if (p < 1) oursAnim = requestAnimationFrame(tick); else finish();
      };
      oursAnim = requestAnimationFrame(tick);
      if (window.innerWidth < 720) oursPanel.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' });
    };
    $('#g-ours').addEventListener('click', watch);
    replay.addEventListener('click', watch);
    function finish() {
      oursAnim = 0; replay.hidden = false;
      const f = d.F - 1, on = d.onA[f], X = d.frames, L = d.L;
      if (!copies.length) { verdict.innerHTML = ''; return; }
      const mine = copies.flatMap((c) => samples(c.p));
      const ours = []; let shared = 0;
      for (let j = 0; j < d.n; j++) if (on[j]) ours.push(...samples(X.subarray(f * L + j * 8, f * L + j * 8 + 8)));
      copies.forEach((c) => { if (on[d.offset[c.k] + c.i]) shared++; });
      const TAU = 16, onOurs = copies.filter((c) => share(samples(c.p), ours, TAU) >= 0.6).length;
      const prec = onOurs / copies.length, rec = share(ours, mine, TAU);
      const score = prec + rec ? Math.round(200 * prec * rec / (prec + rec)) : 0;
      verdict.innerHTML = `<span class="score">${score}%</span> overlap with ours. ` +
        `${shared} of your strokes are among the ${ours.length / 16} we kept.` +
        `<span class="small" style="display:block">Geometric overlap between the two sketches.</span>`;
    }
  }

  // ------------------------------------------------------------------ run viewer
  function explorer() {
    const box = $('#runs'); if (!box || !XS.catalog) return;
    const childSvg = $('#x-child'), parentsBox = $('#x-parents'), chart = $('#x-chart'), scrub = $('#x-scrub');
    let d = null, layer = null, pvs = [], u = 0, playing = false, raf = 0, last = 0, cursor = null, token = 0;
    const DUR = 14;   // seconds for a whole run
    const buttons = {};
    const DESC = { five: '5 parents', more: '5 parents', noname: 'unlabelled', scene: '5 parents', three: '3 datasets', newcat: 'new category' };
    (XS.viewer || []).forEach((id) => {
      const c = catalog(id); if (!c) return;
      const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, box);
      b.innerHTML = `<span class="hand">${esc(c.title.replace(/ scene$/, ''))}</span>` + (DESC[c.group] ? `<span class="small">${DESC[c.group]}</span>` : '');
      b.addEventListener('click', () => open(c.id));
      buttons[c.id] = b;
    });
    async function open(id, play = true) {
      const my = ++token;
      Object.entries(buttons).forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === id)));
      d = await getRun(id); if (my !== token) return;
      childSvg.innerHTML = ''; layer = new Layer(childSvg, d.copyColor, 4.8);
      parentsBox.innerHTML = ''; parentsBox.dataset.n = d.parents.length;
      const c = catalog(id);
      pvs = d.parents.map((P, k) => {
        const panel = h('div', { class: 'panel' }, parentsBox);
        const name = c.true_names ? c.true_names[k] : d.names[k];
        panel.title = `${name} (${d.datasets[k]})`;
        h('div', { class: 'label', html: `<span class="hand" style="color:${d.colors[k]}">${esc(short(name, 11))}</span>` }, panel);
        return new ParentView(el('svg', { viewBox: '2 2 508 508', class: 'sk' }, panel), P, d.colors[k], 6);
      });
      $('#x-target').textContent = d.title;
      drawChart();
      u = 0; show();
      if (play && !REDUCE) start(); else { stop(); u = d.F - 1; show(); }
    }
    function drawChart() {
      chart.innerHTML = '';
      const W = 320, H = 210, x0 = 34, x1 = 312, y0 = 12, y1 = 168, ref = d.ref;
      const legend = $('#x-legend'); legend.innerHTML = '';
      if (!ref.length) return;
      let lo = Infinity, hi = -Infinity;
      ref.forEach(([, v]) => v.forEach((x) => { lo = Math.min(lo, x); hi = Math.max(hi, x); }));
      lo = Math.floor(Math.min(lo, -1) / 5) * 5; hi = Math.ceil(Math.max(hi, 1) / 5) * 5;
      const X = (s) => x0 + (x1 - x0) * s / d.E, Y = (v) => y1 - (y1 - y0) * (v - lo) / (hi - lo);
      el('line', { x1: x0, x2: x1, y1: Y(0), y2: Y(0), stroke: '#c9ccd1', 'stroke-dasharray': '3 4' }, chart);
      el('text', { x: x0 - 6, y: Y(0) + 4, 'text-anchor': 'end' }, chart).textContent = '0';
      el('text', { x: x0 - 6, y: y0 + 8, 'text-anchor': 'end' }, chart).textContent = 'yes';
      el('text', { x: x0 - 6, y: y1, 'text-anchor': 'end' }, chart).textContent = 'no';
      el('text', { x: x0, y: H - 6 }, chart).textContent = '0';
      el('text', { x: x1, y: H - 6, 'text-anchor': 'end' }, chart).textContent = fmt(d.E);
      const series = ref[0][1].length;
      const cols = [GOOD, ...d.colors];
      for (let s = series - 1; s >= 0; s--) {
        const pts = ref.map(([st, v]) => `${X(st).toFixed(1)},${Y(v[s]).toFixed(1)}`).join(' ');
        el('polyline', { points: pts, fill: 'none', stroke: cols[s], 'stroke-width': s === 0 ? 3 : 2, 'stroke-linejoin': 'round', opacity: s === 0 ? 1 : 0.9 }, chart);
      }
      d.acts.forEach(([st, a]) => el('rect', { x: X(st) - 1.5, y: 176, width: 3, height: 9, rx: 1, fill: a === 'pruned' ? GOOD : '#c62828' }, chart));
      cursor = el('line', { y1: y0 - 4, y2: 186, stroke: '#000', 'stroke-width': 1.2 }, chart);
      legend.innerHTML = `<span><i style="background:${GOOD}"></i>${esc(d.title)}</span>` +
        d.names.map((n, k) => `<span><i style="background:${d.colors[k]}"></i>${esc(short(n, 14))}</span>`).join('') +
        (d.acts.length ? `<span><i style="background:${GOOD};width:4px;height:10px"></i>removal approved</span><span><i style="background:#c62828;width:4px;height:10px"></i>refused</span>` : '');
      chart._X = X;
    }
    function phase(step) {
      const near = d.acts.find(([st]) => Math.abs(st - step) <= 70);
      if (step < 1) return 'Initialisation: copies of all parent strokes.';
      if (step >= d.E - 1) {
        const kept = d.onA[d.F - 1].reduce((s, v) => s + v, 0);
        return `Final result: ${kept} of ${d.n} strokes kept.`;
      }
      if (near) return near[1] === 'pruned'
        ? `Step ${fmt(near[0])}: removal of ${near[2]} strokes approved.`
        : `Step ${fmt(near[0])}: removal of ${near[2]} strokes refused.`;
      return 'Optimising.';
    }
    function show() {
      layer.show(d, u);
      pvs.forEach((v, k) => v.showRun(d, k, u));
      const step = stepOfFrame(d, u), kept = d.onA[Math.round(u)].reduce((s, v) => s + v, 0);
      $('#x-step').textContent = `Step ${fmt(step)}`;
      $('#x-kept').textContent = `${kept} of ${d.n}`;
      $('#x-phase').textContent = phase(step);
      scrub.value = String(Math.round(1000 * u / (d.F - 1)));
      if (cursor) { const x = chart._X(step); cursor.setAttribute('x1', x); cursor.setAttribute('x2', x); }
    }
    function start() {
      if (u >= d.F - 1.001) u = 0;
      playing = true; last = performance.now(); setIcon(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    }
    function stop() { playing = false; cancelAnimationFrame(raf); setIcon(); }
    function tick(now) {
      if (!playing) return;
      const dt = Math.max(0, (now - last) / 1000); last = now;
      u = Math.min(d.F - 1, u + dt * (d.F - 1) / DUR); show();
      if (u >= d.F - 1) { stop(); return; }
      raf = requestAnimationFrame(tick);
    }
    function setIcon() {
      $('#x-play-icon').innerHTML = playing ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4v16l13-8z"/>';
      $('#x-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }
    $('#x-play').addEventListener('click', () => (playing ? stop() : start()));
    scrub.addEventListener('input', () => { stop(); u = (d.F - 1) * Number(scrub.value) / 1000; show(); });
    let started = false;
    new IntersectionObserver((es) => {
      if (es[0].isIntersecting && !started) { started = true; open('deer'); }
      if (!es[0].isIntersecting && playing) stop();
    }, { threshold: 0.25 }).observe(childSvg);
  }

  // ------------------------------------------------------------------ still sketches (half-pixel items from gallery_*.js and finals.js)
  const COL = ['#d95c34', '#20a078', '#4469da', '#cf409f', '#dca72f'];
  function drawItem(svg, x, width = 5) {
    svg.innerHTML = '';
    x.C.forEach((p, j) => el('path', { d: PATH(p, 0, 0.5), stroke: COL[x.o[j]], 'stroke-width': width, class: 'copy' }, svg));
    return svg;
  }
  function childOf(x, width = 5) {
    return drawItem(el('svg', { viewBox: '2 2 508 508', class: 'sk child-ink', 'aria-hidden': 'true' }), x, width);
  }
  function parentFig(x, k, o = {}) {
    const f = h('figure', { class: 'pmini', title: `${x.names[k]} (${x.ds[k]})` });
    f.appendChild(miniParent(x.P[k], COL[k], new Set(x.u[k]), o.width || 12, 0.5));
    const cap = h('figcaption', {}, f);
    cap.innerHTML = `<span style="color:${COL[k]}">${esc(o.name || x.names[k])}</span>` +
      (o.ds ? `<span class="ds">${esc(x.ds[k])}</span>` : '') + (o.read ? `<span class="read">read as “${esc(o.read)}”</span>` : '');
    return f;
  }
  function loadGallery(g) {
    if (XS.gallery && XS.gallery[g]) return Promise.resolve(XS.gallery[g]);
    return loadScript(`./assets/data/gallery_${g}.js`).then(() => XS.gallery[g]);
  }
  function whenSeen(node, fn, margin = '0px', threshold = 0.3) {
    const ob = new IntersectionObserver((es) => { if (es[0].isIntersecting) { ob.disconnect(); fn(); } }, { rootMargin: margin, threshold });
    ob.observe(node);
  }
  // a recorded run growing inside an svg, from the first step to the final child
  function grower(svg, id, o = {}) {
    const dur = o.dur || 6, hold = o.hold == null ? 2.5 : o.hold;
    let d = null, layer = null, raf = 0, t0 = 0, running = false;
    async function ready() {
      d = d || await getRun(id);
      if (!layer) { svg.innerHTML = ''; layer = new Layer(svg, d.copyColor, o.width || 4.8); }
    }
    function tick(now) {
      if (!running) return;
      const t = (now - t0) / 1000, p = clamp(t / dur, 0, 1);
      layer.show(d, (1 - Math.pow(1 - p, 1.6)) * (d.F - 1));
      if (t >= dur + hold) { if (o.loop) t0 = now; else { running = false; return; } }
      raf = requestAnimationFrame(tick);
    }
    return {
      async play() {
        await ready();
        if (REDUCE) { layer.show(d, d.F - 1); return; }
        running = true; t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
      },
      stop() { running = false; cancelAnimationFrame(raf); },
      get running() { return running; },
    };
  }
  const dlg = () => $('#look');
  function look(x) {
    const pg = $('#look-parents'); pg.innerHTML = '';
    x.P.forEach((P, k) => {
      const f = h('figure', {}, pg); f.appendChild(miniParent(P, COL[k], new Set(x.u[k]), 6, 0.5));
      h('figcaption', { html: `<span class="hand" style="color:${COL[k]}">${esc(x.names[k])}</span><span class="small" style="display:block">${esc(x.ds[k] || '')}</span>` }, f);
    });
    pg.style.gridTemplateColumns = x.P.length > 4 ? 'repeat(3, minmax(0,1fr))' : 'repeat(2, minmax(0,1fr))';
    drawItem($('#look-child'), x, 4.8);
    $('#look-title').textContent = x.t;
    const d = dlg(); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  // ------------------------------------------------------------------ use case: one pair, many targets
  function targets() {
    const words = $('#t-words'); if (!words || !XS.targets || !XS.finals) return;
    const svg = $('#t-child'), par = $('#t-parents');
    let g = null;
    const btns = XS.targets.map((id) => {
      const b = h('button', { type: 'button', 'aria-pressed': 'false', text: catalog(id).title }, words);
      b.addEventListener('click', () => show(id, true));
      return [id, b];
    });
    function show(id, animate) {
      const f = XS.finals[id];
      btns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === id)));
      par.innerHTML = ''; f.P.forEach((_, k) => par.appendChild(parentFig(f, k, { width: 10 })));
      if (g) g.stop();
      if (animate && !REDUCE) { g = grower(svg, id, { dur: 3.4, hold: 0 }); g.play(); } else drawItem(svg, f, 4.8);
    }
    show(XS.targets[0], false);
    whenSeen(svg, () => show(XS.targets[0], true));
  }

  // ------------------------------------------------------------------ use case: two to five parents
  async function moreParents() {
    const grid = $('#m-grid'), seg = $('#m-seg'); if (!grid || !XS.more_pick) return;
    const all = await loadGallery('more');
    const items = XS.more_pick.map((id) => all.find((x) => x.id === id)).filter(Boolean);
    grid.classList.add('fade');
    const cards = items.map((x) => ({ x, c: h('button', { type: 'button', class: 'card mcard' }, grid) }));
    let touched = false;
    const ns = ['2', '3', '4', '5'];
    const btns = ns.map((n) => {
      const b = h('button', { type: 'button', 'aria-pressed': 'false', text: n, 'aria-label': `${n} parents` }, seg);
      b.addEventListener('click', () => { touched = true; swap(n); });
      return b;
    });
    function render(n) {
      btns.forEach((b, i) => b.setAttribute('aria-pressed', String(ns[i] === n)));
      cards.forEach(({ x, c }) => {
        const it = x.steps[n] || x.steps[Object.keys(x.steps).pop()];
        c.innerHTML = ''; c.appendChild(childOf(it, 6));
        h('div', { class: 'cap', text: it.t }, c);
        const ps = h('div', { class: 'ps' }, c);
        it.P.forEach((P, k) => ps.appendChild(miniParent(P, COL[k], new Set(it.u[k]), 18, 0.5)));
        c.setAttribute('aria-label', `${it.t} from ${it.names.join(', ')}`);
        c.onclick = () => look(it);
      });
    }
    function swap(n) {
      if (REDUCE) { render(n); return; }
      grid.classList.add('out'); setTimeout(() => { render(n); grid.classList.remove('out'); }, 220);
    }
    render(REDUCE ? '5' : '2');
    if (!REDUCE) whenSeen(grid, () => {
      ns.slice(1).forEach((n, i) => setTimeout(() => { if (!touched) swap(n); }, 1100 * (i + 1)));
    }, '0px', 0.5);
  }

  // ------------------------------------------------------------------ use cases: cross-dataset and unlabelled parents
  async function crossAndUnlabelled() {
    const xg = $('#x-grid'), ul = $('#u-list'); if (!xg || !XS.finals) return;
    (XS.unlabelled || []).forEach((id) => {
      const f = XS.finals[id]; if (!f) return;
      const c = h('div', { class: 'card ucard' }, ul);
      f.P.forEach((_, k) => c.appendChild(parentFig(f, k, { width: 12, name: f.true_names ? f.true_names[k] : f.names[k], read: f.names[k] })));
      const ch = h('button', { type: 'button', class: 'card', style: 'border:0', 'aria-label': `${f.t}, enlarge` }, c);
      ch.appendChild(childOf(f, 5)); h('div', { class: 'cap', text: f.t }, ch);
      ch.onclick = () => look(f);
    });
    const items = (await loadGallery('cross')).concat((XS.cross_extra || []).map((id) => XS.finals[id]).filter(Boolean));
    items.forEach((x) => {
      const c = h('button', { type: 'button', class: 'card pcard', 'aria-label': `${x.t} from ${x.names.join(' and ')}` }, xg);
      const ps = h('div', { class: 'ps' }, c);
      x.P.forEach((_, k) => ps.appendChild(parentFig(x, k, { width: 14, ds: true })));
      c.appendChild(childOf(x, 5)); h('div', { class: 'cap', text: x.t }, c);
      c.onclick = () => look(x);
    });
  }

  // ------------------------------------------------------------------ use case: growing sketch datasets
  async function growWall() {
    const wall = $('#g-wall'), tabs = $('#g-tabs'), filters = $('#g-filters'), more = $('#g-more'); if (!wall) return;
    const PAGES = [['newcat', 'New categories'], ['many', 'More of a category']];
    let items = [], shown = 0, page = null;
    const tb = PAGES.map(([g, label]) => {
      const b = h('button', { type: 'button', class: 'chip', role: 'tab', 'aria-selected': 'false', 'aria-pressed': 'false', text: label }, tabs);
      b.addEventListener('click', () => go(g));
      return b;
    });
    async function go(g) {
      PAGES.forEach(([k], i) => { tb[i].setAttribute('aria-selected', String(k === g)); tb[i].setAttribute('aria-pressed', String(k === g)); });
      const all = await loadGallery(g); page = g;
      const key = g === 'newcat' ? 'set' : 't';
      const keys = [...new Set(all.map((x) => x[key]))];
      filters.innerHTML = '';
      ['All', ...keys].forEach((k) => {
        const b = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === 'All') }, filters);
        b.innerHTML = key === 't' && k !== 'All' ? `<span class="hand">${esc(k)}</span>` : esc(k);
        b.addEventListener('click', () => {
          [...filters.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          list(k === 'All' ? all : all.filter((x) => x[key] === k));
        });
      });
      list(all);
    }
    function list(src) { items = src; wall.innerHTML = ''; shown = 0; next(); }
    function next() {
      const end = Math.min(items.length, shown + 24);
      for (let i = shown; i < end; i++) {
        const x = items[i];
        const c = h('button', { type: 'button', class: 'card', 'aria-label': `${x.t} from ${x.names.join(' and ')}` }, wall);
        c.appendChild(childOf(x, 6)); h('div', { class: 'cap', text: x.t }, c);
        c.onclick = () => look(x);
      }
      shown = end; more.hidden = shown >= items.length;
    }
    more.addEventListener('click', next);
    go('newcat');
  }

  // ------------------------------------------------------------------ scenes
  async function scenes() {
    const svg = $('#sf-child'); if (!svg || !XS.finals) return;
    const id = XS.scene_feature, f = XS.finals[id];
    $('#sf-prompt').textContent = f.t;
    const ps = $('#sf-parents'); f.P.forEach((_, k) => ps.appendChild(parentFig(f, k, { width: 12 })));
    drawItem(svg, f, 4.4);
    if (!REDUCE) {
      const g = grower(svg, id, { dur: 7, hold: 3, loop: true, width: 4.4 });
      new IntersectionObserver((es) => { if (es[0].isIntersecting) g.play(); else g.stop(); }, { threshold: 0.35 }).observe(svg);
    }
    const all = await loadGallery('scenes');
    const wall = $('#scene-wall');
    (XS.scene_pick || []).map((t) => all.find((x) => x.t === t)).filter(Boolean).forEach((x) => {
      const c = h('button', { type: 'button', class: 'card scard', 'aria-label': `${x.t}, enlarge` }, wall);
      c.appendChild(childOf(x, 5)); h('div', { class: 'cap', text: x.t }, c);
      c.onclick = () => look(x);
    });
  }
  function fscoco() {
    const grid = $('#fs-grid'); if (!grid || !XS.fscoco || !XS.finals) return;
    XS.fscoco.forEach((id, i) => {
      const f = XS.finals[id]; if (!f) return;
      const c = h('div', { class: 'card fcard' }, grid);
      const svg = childOf(f, 4.4); svg.style.cursor = 'zoom-in'; svg.addEventListener('click', () => look(f)); c.appendChild(svg);
      h('div', { class: 'cap', text: f.t }, c);
      const ps = h('div', { class: 'ps' }, c);
      f.P.forEach((_, k) => ps.appendChild(parentFig(f, k, { width: 16 })));
      const g = grower(svg, id, { dur: 6, hold: 0, width: 4.4 });
      const b = h('button', { type: 'button', class: 'btn replay', text: 'Replay' }, c);
      b.addEventListener('click', () => g.play());
      if (i === 0 && !REDUCE) whenSeen(svg, () => g.play(), '0px', 0.5);
    });
  }

  // ------------------------------------------------------------------ results bars
  function bars() {
    const box = $('#bars'); if (!box || !XS.success) return;
    const S = XS.success;
    ['ControlSketch', 'Sketchy'].forEach((ds) => {
      const g = h('div', {}, box);
      h('h3', { text: `Success rate, ${ds}` }, g);
      S.rows.forEach((r, i) => {
        const v = S[ds][i], cls = r === 'Ours' ? 'bar ours' : r.startsWith('Ours') ? 'bar unl' : 'bar';
        h('div', { class: cls, html: `<span>${esc(r)}</span><span class="track"><span class="fill" data-v="${v}"></span></span><span class="v">${v}%</span>` }, g);
      });
    });
    h('p', { class: 'small', text: S.note }, box);
    const fills = box.querySelectorAll('.fill');
    const grow = () => fills.forEach((f) => { f.style.width = f.dataset.v + '%'; });
    if (REDUCE) grow();
    else new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); grow(); } }, { threshold: 0.3 }).observe(box);
  }

  // ------------------------------------------------------------------ page chrome
  function chrome() {
    const bar = $('#topbar');
    const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 120);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const links = [...bar.querySelectorAll('nav a')];
    const ob = new IntersectionObserver((es) => es.forEach((e) => {
      const id = e.target.dataset.nav || e.target.id;
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main section, main .hero').forEach((s) => ob.observe(s));

    const toggles = [...document.querySelectorAll('.ink-toggle')];
    toggles.forEach((t) => t.addEventListener('change', () => {
      document.body.classList.toggle('ink-black', !t.checked);
      toggles.forEach((o) => { o.checked = t.checked; });
    }));

    const copy = $('#copy-bib');
    if (copy) copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('#bib-text').textContent); copy.textContent = 'Copied'; }
      catch (e) { copy.textContent = 'Select and copy the text'; }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    });
  }

  function boot() {
    chrome(); hero(); game(); explorer(); targets(); moreParents(); crossAndUnlabelled(); growWall(); scenes(); fscoco(); bars();
    $('#look-close').addEventListener('click', () => dlg().close());
    dlg().addEventListener('click', (e) => { if (e.target === dlg()) dlg().close(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
