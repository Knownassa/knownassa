/* Knownassa. Without JavaScript, or with reduced motion on, the page is a normal static page. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* Headings and tiles arrive as they come into view */
  const arrive = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    arrive.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('h2.h,.tile').forEach(el => arrive.observe(el));

  /* Icons only move while they are on screen */
  const look = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('on', e.isIntersecting)));
  $$('.ico').forEach(el => look.observe(el));

  /* A little light follows the pointer over a tile */
  for (const t of $$('.tile')) t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', e.clientX - r.left + 'px');
    t.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });

  /* The moving gradient */
  for (const box of $$('.bars')) {
    const n = innerWidth > 820 ? 21 : 11;
    for (let i = 0; i < n; i++) {
      const bar = document.createElement('i');
      const far = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
      bar.style.setProperty('--h', (34 + far * far * 66).toFixed(1) + '%');
      bar.style.setProperty('--d', (-i * .46).toFixed(2) + 's');
      box.append(bar);
    }
  }

  const root = document.documentElement;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const span = (p, a, b) => clamp((p - a) / (b - a));

  /* ---------- Letter widths ----------
     Anybody stretches from 50% to 150%. Measuring each letter at three widths
     lets us work out any line in arithmetic, without touching layout. */
  const STOPS = [50, 100, 150];
  const adv = {};
  function measure(chars, weight = 600) {
    const box = document.createElement('div');
    box.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${weight} 100px Anybody,"Arial Narrow",sans-serif;font-kerning:none`;
    document.body.append(box);
    const jobs = [];
    for (const c of new Set(chars)) for (const w of STOPS) {
      const s = document.createElement('span');
      s.textContent = c.repeat(10);
      s.style.cssText = `font-stretch:${w}%;position:absolute`;
      box.append(s);
      jobs.push([c, s]);
    }
    for (const [c, s] of jobs) (adv[c] ??= []).push(s.getBoundingClientRect().width / 1000);
    box.remove();
  }
  const width = (c, w) => {
    const a = adv[c];
    return w < 100 ? lerp(a[0], a[1], (w - 50) / 50) : lerp(a[1], a[2], (w - 100) / 50);
  };

  /* Find the stretch that makes a line exactly W wide; shrink the type if even 50% is too wide.
     lift[i] pushes single letters wider while the line keeps its length. */
  function solve(line, size, W, lift) {
    const chars = [...line];
    const at = base => chars.map((_, i) => clamp(base + (lift ? lift[i] : 0), 50, 150));
    const total = ws => chars.reduce((n, c, i) => n + width(c, ws[i]), 0) * size;
    let lo = -60, hi = 260;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      total(at(mid)) > W ? hi = mid : lo = mid;
    }
    const ws = at(lo), T = total(ws);
    if (T > W) size *= W / T;
    return { ws, size };
  }

  /* ---------- The name ---------- */
  const stage = $('.name'), pin = $('.pin', stage), box = $('.glyphs'), caps = $$('.cap', stage);
  const STATES = [['Sayef', 'Ahmed'], ['known', 'as SA'], ['knownassa']];
  // [character, place in each state as [line, index], or null when it is off stage]
  const CAST = [
    ['S', [0, 0], [1, 3], [0, 7], 's'], ['y', [0, 2]], ['a', [0, 1]], ['e', [0, 3]], ['f', [0, 4]],
    ['A', [1, 0], [1, 4], [0, 8], 'a'], ['h', [1, 1]], ['m', [1, 2]], ['e', [1, 3]], ['d', [1, 4]],
    ['k', null, [0, 0], [0, 0]], ['n', null, [0, 1], [0, 1]], ['o', null, [0, 2], [0, 2]],
    ['w', null, [0, 3], [0, 3]], ['n', null, [0, 4], [0, 4]],
    ['a', null, [1, 0], [0, 5]], ['s', null, [1, 1], [0, 6]]
  ].map(([c, a, b, d, low], i) => {
    const make = ch => {
      const el = document.createElement('span');
      el.textContent = ch;
      if (low) el.className = 'sa';
      return el;
    };
    return { c, at: [a, b, d], low, i, el: make(c), el2: low && make(low), spin: (i % 2 ? 1 : -1) * (14 + i * 3) };
  });
  let vw = 0, vh = 0, edge = 0, px = .5, pull = 0;

  function place(state) {
    const lines = STATES[state], W = vw - edge * 2, top = edge * .6 + 58, H = vh - top - 176;
    const size = state === 2 ? Math.min(H * 1.05, vw * .5) : H / (lines.length * .86);
    const out = [];
    let y = top + size * .03;
    if (state === 2) y = top + (H - size) / 2;
    lines.forEach((line, l) => {
      const n = line.length;
      const lift = pull > .01 ? [...line].map((_, i) => 75 * pull * Math.exp(-(((i + .5) / n - px) ** 2) / .03)) : null;
      const r = solve(line, size, W, lift);
      let x = edge;
      if (r.size < size && state === 2) y = top + (H - r.size) / 2;
      [...line].forEach((c, i) => {
        const w = width(c, r.ws[i]) * r.size;
        out.push([l, i, { x: x + w / 2, y, size: r.size, w: r.ws[i] }]);
        x += w;
      });
      y += r.size * .86;
    });
    // Center short lines vertically on narrow screens
    const used = lines.length * out[0][2].size * .86;
    if (state < 2 && used < H * .9) out.forEach(o => { o[2].y += (H - used) / 2 * (vw < 820 ? .7 : 1); });
    return (l, i) => out.find(o => o[0] === l && o[1] === i)[2];
  }

  const put = (el, c, g, rot = 0, fade = 1) => {
    const k = g.size / 200, half = width(c, g.w) * g.size / 2;
    el.style.fontStretch = g.w.toFixed(1) + '%';
    el.style.opacity = fade;
    el.style.transform = `translate(${(g.x - half).toFixed(2)}px,${g.y.toFixed(2)}px) scale(${k.toFixed(4)}) rotate(${rot.toFixed(1)}deg)`;
  };
  const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), size: lerp(a.size, b.size, t), w: lerp(a.w, b.w, t) });

  function drawName(p) {
    const P = [place(0), place(1), place(2)];
    const ab = span(p, .08, .46), bc = span(p, .56, .82);
    for (const g of CAST) {
      const lag = (g.i % 5) * .07;
      const t1 = ease(clamp(ab * 1.3 - lag)), t2 = ease(bc);
      const [a, b, d] = g.at.map((s, n) => s && P[n](...s));
      let pos, rot = 0;
      if (a && !b) {                       // y e f h m e d fall away
        pos = { ...a, y: a.y + t1 * (vh * 1.25) };
        rot = t1 * g.spin;
      } else if (!a) {                     // known as arrives
        const from = g.at[1][0] ? { ...b, x: b.x - vw * .8 } : { ...b, y: b.y - vh * .9 };
        pos = mix(from, b, t1);
        if (d) pos = mix(pos, d, t2);
      } else {                             // S and A stay the whole way
        pos = mix(mix(a, b, t1), d, t2);
      }
      const show = g.low ? 1 - span(bc, .55, .85) : 1;
      put(g.el, g.c, pos, rot, show);
      if (g.low) put(g.el2, g.low, pos, 0, span(bc, .5, .75));
    }
    caps.forEach((c, i) => c.classList.toggle('on', i === (p < .2 ? 0 : p < .6 ? 1 : 2)));


  }


  /* ---------- The ID card ---------- */
  const card = $('.id'), faces = $$('.face', card);
  faces[1].inert = true;
  card.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const to = !card.classList.contains('flipped');
    card.classList.toggle('flipped', to);
    faces.forEach((f, i) => { f.inert = to === !i; });
    if (e.detail === 0) $('.flip', faces[+to]).focus();   // from the keyboard: keep focus on the side showing
  });

  /* ---------- Loop ---------- */
  let moving = false, frame = 0, nameNow = null, aim = 0, aimX = .5, intro = 0;
  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - vh)); };
  const follow = (now, to) => now === null || Math.abs(to - now) < .0004 ? to : lerp(now, to, .16);

  function tick(time) {
    frame = 0;
    if (!moving || stage.getBoundingClientRect().bottom < -10) return;
    let busy = false;
    const to = progress(stage);
    nameNow = follow(nameNow, to);
    if (intro) {                          // one sweep across the name when the page opens
      const t = clamp((time - intro) / 1500);
      px = lerp(-.3, 1.3, ease(t)); pull = Math.sin(t * Math.PI);
      if (t >= 1 || to > .02) { intro = 0; pull = 0; }
      busy = true;
    } else {
      px = lerp(px, aimX, .14); pull = lerp(pull, aim, .1);
      if (Math.abs(pull - aim) > .004 || (aim && Math.abs(px - aimX) > .002)) busy = true;
    }
    drawName(nameNow);
    if (busy || nameNow !== to) wake();
  }
  const wake = () => { if (!frame && moving) frame = requestAnimationFrame(tick); };

  function size() {
    vw = root.clientWidth;
    vh = pin.clientHeight && moving ? pin.clientHeight : innerHeight;
    edge = clamp(vw * .04, 18, 64);
    wake();
  }
  function mode() {
    moving = !still.matches;
    root.classList.toggle('motion', moving);
    size();
  }

  CAST.forEach(g => { box.append(g.el); if (g.el2) box.append(g.el2); });
  const start = () => {
    measure(STATES.flat().join(''));
    if (scrollY < 40) intro = performance.now();
    mode();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', size);
    still.addEventListener('change', mode);
    stage.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      aimX = (e.clientX - edge) / (vw - edge * 2);
      aim = .8;
      wake();
    });
    stage.addEventListener('pointerleave', () => { aim = 0; wake(); });
  };
  Promise.race([
    document.fonts.load('600 100px Anybody', 'Sayef'),
    new Promise(r => setTimeout(r, 1500))
  ]).then(start, start);
})();
