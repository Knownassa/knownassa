/* Knownassa: every effect on this page is driven by scroll position.
   Without JavaScript, or with reduced motion on, the page is a normal static page. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Letter widths ----------
     Archivo stretches from 62% to 125%. Measuring each letter at three widths
     lets us work out any line in arithmetic, without touching layout. */
  const MIN = 62, MID = 100, MAX = 125, WEIGHT = 560;
  const adv = {};
  function measure(chars) {
    const box = document.createElement('div');
    box.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${WEIGHT} 100px Archivo,Arial,sans-serif;font-kerning:none`;
    document.body.append(box);
    const jobs = [];
    for (const c of new Set(chars)) for (const w of [MIN, MID, MAX]) {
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
    return w < MID ? lerp(a[0], a[1], (w - MIN) / (MID - MIN)) : lerp(a[1], a[2], (w - MID) / (MAX - MID));
  };

  /* Find the stretch that makes a line exactly W wide; shrink the type if even the narrowest is too wide.
     lift[i] pushes single letters wider while the line keeps its length. */
  function solve(line, size, W, lift) {
    const chars = [...line];
    const at = base => chars.map((_, i) => clamp(base + (lift ? lift[i] : 0), MIN, MAX));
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

  /* ---------- The name ----------
     The letters move through three arrangements while one blue tile follows them:
     behind Ahmed, then behind SA, then behind the last two letters of knownassa. */
  const stage = $('.name'), pin = $('.pin', stage), box = $('.glyphs'), tile = $('.tile');
  const caps = $$('.cap', stage), leaving = $$('.badge,.intro', stage), lights = $$('.sky i');
  const FOOT = 158;                          // room for the caption and the dock
  // [character, place in each arrangement as [line, index], or null when it is off stage]
  const CAST = [
    ['S', [0, 0], [1, 3], [0, 7], 's'], ['a', [0, 1]], ['y', [0, 2]], ['e', [0, 3]], ['f', [0, 4]],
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
    return { c, at: [a, b, d], low, i, el: make(c), el2: low && make(low), spin: (i % 2 ? 1 : -1) * (10 + i * 3) };
  });
  let vw = 0, vh = 0, edge = 0, px = .5, pull = 0;

  // One line of letters: x, width and size to fill, baseline y. Returns a lookup by index.
  function setLine(text, x, W, size, base, right) {
    const n = text.length;
    const lift = pull > .01 ? [...text].map((_, i) => {
      const at = (x + W * (i + .5) / n) / vw;
      return 45 * pull * Math.exp(-((at - px) ** 2) / .012);
    }) : null;
    const r = solve(text, size, W, lift), k = r.size / 200;
    const used = [...text].reduce((t, c, i) => t + width(c, r.ws[i]), 0) * r.size;
    let at = right ? x + W - used : x;
    return [...text].map((c, i) => {
      const w = width(c, r.ws[i]) * r.size, g = { x: at + w / 2, y: base - r.size * .834, size: r.size, w: r.ws[i], half: w / 2 };
      at += w;
      return g;
    });
  }

  // The tile hugs a run of letters, like an app icon behind them
  function hug(first, last, up, down) {
    const s = first.size, base = first.y + s * .834, pad = s * .05;
    const x = first.x - first.half - pad, y = base - s * up;
    return { x, y, w: last.x + last.half + pad - x, h: s * (up + down), r: clamp(s * .2, 20, 72) };
  }

  function arrange() {
    const wide = vw > 820, area = vh - FOOT, W = vw - edge * 2;
    let A;
    if (wide) {
      const gap = vw * .03, half = (W - gap) / 2 - vw * .008, top = vh * .34;
      const size = Math.min(top, solve('Sayef', top, half).size, solve('Ahmed', top, half).size);
      const base = vh * .4 + size * .343;
      A = [setLine('Sayef', edge, half, size, base, true), setLine('Ahmed', edge + half + gap, half, size, base)];
      stage.style.setProperty('--mid', vh * .4 + 'px');
      stage.style.setProperty('--tall', size * .56 + 'px');
    } else {
      const size = Math.min(vh * .23, vw * .5, solve('Ahmed', vh * .23, W - 24).size), mid = vh * .39;
      A = [setLine('Sayef', edge, W, size, mid - size * .14), setLine('Ahmed', edge + 12, W - 24, size, mid + size * .84)];
      stage.style.setProperty('--mid', mid + 'px');
      stage.style.setProperty('--tall', size + 'px');
    }
    // Two lines and the tile have to end above the caption
    const room = vh - FOOT - 24, sizeB = Math.min(room / 1.85, vw * .42), inset = sizeB * .05, step = sizeB * .51;
    const midB = 24 + sizeB * .86 + (room - sizeB * 1.85) / 2, mid = (vh - FOOT * .8) / 2;
    const B = [setLine('known', edge, W, sizeB, midB - step + sizeB * .37), setLine('as SA', edge, W - inset, sizeB, midB + step + sizeB * .343)];
    const sizeC = Math.min(area * .95, vw * .5);
    const C = setLine('knownassa', edge, W - vw * .012, sizeC, 0), base = mid + C[0].size * .3;
    C.forEach(g => { g.y = base - g.size * .834; });
    return {
      at: [A, B, [C]],
      tiles: [hug(A[1][0], A[1][4], .84, .16), hug(B[1][3], B[1][4], .82, .14), hug(C[7], C[8], .66, .13), { x: -60, y: -60, w: vw + 120, h: vh + 64, r: 60 }]
    };
  }

  const put = (el, c, g, rot = 0, fade = 1) => {
    const k = g.size / 200, half = width(c, g.w) * g.size / 2;
    el.style.fontStretch = g.w.toFixed(1) + '%';
    el.style.opacity = fade;
    el.style.transform = `translate(${(g.x - half).toFixed(2)}px,${g.y.toFixed(2)}px) scale(${k.toFixed(4)}) rotate(${rot.toFixed(1)}deg)`;
  };
  const mix = (a, b, t) => Object.fromEntries(Object.keys(b).map(k => [k, lerp(a[k], b[k], t)]));

  function drawName(p) {
    const { at, tiles } = arrange();
    stage.classList.add('set');             // the text around the name has its place now
    const leave = ease(span(p, .03, .2)), ab = span(p, .08, .42), bc = span(p, .5, .7), fill = ease(span(p, .8, 1));
    const s1 = ease(ab), s2 = ease(bc);
    for (const g of CAST) {
      const t1 = ease(clamp(ab * 1.3 - (g.i % 5) * .07));
      const [a, b, d] = g.at.map((s, n) => s && at[n][s[0]][s[1]]);
      let pos, rot = 0;
      if (!b) {                            // a y e f h m e d fall away
        pos = { ...a, y: a.y + t1 * vh * 1.25 };
        rot = t1 * g.spin;
      } else if (!a) {                     // known as arrives
        const from = g.at[1][0] ? { ...b, x: b.x - vw * .8 } : { ...b, y: b.y - vh * .9 };
        pos = mix(mix(from, b, t1), d, s2);
      } else {                             // S and A ride the blue tile the whole way
        pos = mix(mix(a, b, s1), d, s2);
      }
      put(g.el, g.c, pos, rot, g.low ? 1 - span(bc, .55, .85) : 1);
      if (g.low) put(g.el2, g.low, pos, 0, span(bc, .5, .75));
    }
    const r = mix(mix(mix(tiles[0], tiles[1], s1), tiles[2], s2), tiles[3], fill);
    tile.style.width = r.w.toFixed(1) + 'px';
    tile.style.height = r.h.toFixed(1) + 'px';
    tile.style.borderRadius = r.r.toFixed(1) + 'px';
    tile.style.background = fill ? `linear-gradient(${(160 + fill * 20).toFixed(1)}deg,#6d80ff,#3041ff 52%,#4a2be0)` : '';
    tile.style.transform = `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;
    leaving.forEach((el, i) => {
      el.style.transform = `translateY(${(leave * (i ? 120 : -120)).toFixed(1)}px)`;
      el.style.opacity = 1 - leave;
      el.style.visibility = leave === 1 ? 'hidden' : '';
    });
    caps.forEach((c, i) => c.classList.toggle('on', p > .22 && p < .82 && i === (p < .56 ? 0 : 1)));
  }

  function drawSky() {
    const t = scrollY / vh;
    lights.forEach((l, i) => {
      l.style.transform = `translate(${(Math.sin(t * .55 + i * 2) * 16).toFixed(2)}vmax,${(Math.cos(t * .4 + i) * 13).toFixed(2)}vmax)`;
    });
  }

  /* ---------- Lines that stretch to the full width ---------- */
  const fits = $$('.fit').map(el => ({ el, text: el.textContent }));
  const room = el => {                       // the space inside the parent, or inside a grid cell
    const own = getComputedStyle(el), up = getComputedStyle(el.parentElement), px = parseFloat;
    const outer = up.display === 'grid' ? el.offsetWidth : el.parentElement.clientWidth - px(up.paddingLeft) - px(up.paddingRight);
    return outer - px(own.paddingLeft) - px(own.paddingRight) - 2;
  };
  function sizeFits() {
    for (const f of fits) {
      f.el.style.fontSize = '';
      const size = parseFloat(getComputedStyle(f.el).fontSize);
      const r = solve(f.text, size, room(f.el));
      f.w = r.ws[0];
      f.size = Math.min(r.size, size);
      f.room = room(f.el);
      f.mid = moving && f.el.closest('.say');
      f.el.style.transform = '';
      if (r.size < size) f.el.style.fontSize = r.size + 'px';
      f.el.style.fontStretch = (moving ? MIN : f.w) + '%';
    }
  }
  function drawFits() {
    for (const f of fits) {
      const r = f.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      const end = f.el.closest('footer') ? .98 : .55;
      const w = lerp(MIN, f.w, ease(span(r.top / vh, 1, end)));
      f.el.style.fontStretch = w + '%';
      // Centred by a transform, so the stretching never counts as the layout moving
      if (f.mid) f.el.style.transform = `translateX(${Math.max(0, (f.room - [...f.text].reduce((n, c) => n + width(c, w), 0) * f.size) / 2).toFixed(1)}px)`;
    }
  }

  /* ---------- Languages: the one in the middle of the screen is widest ---------- */
  const know = $$('.know li');
  let knowMax = [];
  function sizeKnow() {
    const W = $('.know').clientWidth;
    knowMax = know.map(li => {
      li.style.fontSize = '';
      const size = parseFloat(getComputedStyle(li).fontSize), r = solve(li.textContent, size, W - size * .2);
      if (r.size < size) li.style.fontSize = r.size + 'px';
      return r.ws[0];
    });
  }
  function drawKnow() {
    let best = .5, pick = null;
    know.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      const near = Math.exp(-(((r.top + r.height / 2) / vh - .48) ** 2) / .025);
      if (near > best) { best = near; pick = li; }
      if (r.bottom > 0 && r.top < vh) li.style.fontStretch = lerp(MIN, knowMax[i], near).toFixed(1) + '%';
    });
    know.forEach(li => li.classList.toggle('near', li === pick));
  }

  /* ---------- Project scenes ---------- */
  const wave = $('.wave');
  for (let i = 0; i < 24; i++) {
    const s = document.createElement('span');
    s.textContent = 'a';
    wave.append(s);
  }
  const cells = [...wave.children];
  const wins = $$('.win'), shot = $('.shot img'), block = $('.block');
  const draw = {
    slackinux(p, k) {
      const open = ease(span(p, .05, .4)), off1 = ease(span(p, .38, .62)), off2 = ease(span(p, .5, .76)), flat = ease(span(p, .7, .95));
      const tilt = (z, x, y, r) => `translate3d(${x}vw,${y}vh,0) rotateX(${lerp(52, 0, r)}deg) rotateZ(${lerp(-32, 0, r)}deg) translateZ(${z}px)`;
      wins[0].style.transform = tilt(0, 0, 0, flat);
      wins[1].style.transform = tilt(20 + open * 90 * k, off2 * 75, off2 * -70, 0);
      wins[2].style.transform = tilt(40 + open * 180 * k, off1 * -20, off1 * -130, 0);
    },
    fontsequal(p) {
      const pick = Math.round(lerp(0, 23, span(p, .1, .9)));
      cells.forEach((c, i) => {
        const x = i % 6, y = i >> 2, v = Math.sin(x * .9 + y * .35 - p * 11);
        const w = Math.sin(y * 1.3 - x * .5 + p * 8);
        c.style.fontStretch = (94 + v * 31).toFixed(0) + '%';
        c.style.fontWeight = (500 + w * 400).toFixed(0);
        c.classList.toggle('pick', i === pick);
      });
    },
    exposemap(p) { shot.style.transform = `scale(${lerp(2.6, 1, ease(span(p, .05, .75))).toFixed(4)})`; },
    panjika(p) {
      const t = ease(span(p, .35, .65)), up = block.parentElement.clientHeight;
      block.style.transform = `translate(${lerp(-14, 0, t)}px,${lerp(up * .3, 0, t)}px) rotate(${lerp(-3, 0, t)}deg) scale(${lerp(.94, 1, t)})`;
      block.style.opacity = span(p, .08, .2);
      block.classList.toggle('asking', p < .64);
    }
  };
  /* ---------- The logo builds itself ---------- */
  const cube = $('.cube'), faces = $$('.cube path');
  const OUT = { lt: [0, -420] }, SIDE = [[430, 190], [330, 330], [-420, 230]];
  let side = 0;
  const from = faces.map(f => OUT[f.classList[0]] || SIDE[side++ % 3]);
  function drawCube() {
    const r = cube.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh) return;
    const p = span(r.top + r.height / 2, vh * 1.05, vh * .5);
    faces.forEach((f, i) => {
      const t = 1 - ease(clamp(p * 1.4 - i * .13));
      f.style.transform = `translate(${from[i][0] * t}px,${from[i][1] * t}px)`;
    });
  }

  const scenes = $$('.scene').map(el => ({ el, draw: draw[el.dataset.scene], txt: $('.txt', el), art: $('.art', el), now: null }));

  /* ---------- Loop ---------- */
  let moving = false, frame = 0, nameNow = null, aim = 0, aimX = .5, intro = 0;
  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - vh)); };
  const looseProgress = el => { const r = el.getBoundingClientRect(); return clamp((vh - r.top - r.height * .4) / (vh * .9)); };
  const follow = (now, to) => now === null || Math.abs(to - now) < .0004 ? to : lerp(now, to, .16);

  function tick(time) {
    frame = 0;
    if (!moving) return;
    let busy = false;
    const r = stage.getBoundingClientRect();
    if (r.bottom > -10) {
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
      if (nameNow !== to) busy = true;
    }
    for (const s of scenes) {
      const b = s.el.getBoundingClientRect();
      if (b.bottom < -10 || b.top > vh + 10) { s.now = null; continue; }
      const to = s.loose ? looseProgress(s.art) : progress(s.el);
      s.now = follow(s.now, to);
      s.draw(s.now, s.loose ? .4 : 1);
      if (s.now !== to) busy = true;
    }
    drawSky();
    drawFits();
    drawKnow();
    drawCube();
    if (busy) wake();
  }
  const wake = () => { if (!frame && moving) frame = requestAnimationFrame(tick); };

  function size() {
    vw = root.clientWidth;
    vh = pin.clientHeight && moving ? pin.clientHeight : innerHeight;
    edge = clamp(vw * .034, 18, 56);
    sizeFits();
    sizeKnow();
    const need = vw > 820 ? 150 : 370;
    for (const s of scenes) {
      s.txt.style.alignSelf = 'start';       // measure the text itself, not its stretched panel
      s.loose = moving && s.txt.offsetHeight + need > vh;
      s.txt.style.alignSelf = '';
      s.el.classList.toggle('loose', s.loose);
    }
    wake();
  }

  function mode() {
    moving = !still.matches;
    root.classList.toggle('motion', moving);
    if (!moving) {
      $$('.win,.shot img,.block,.know li,.cube path,.badge,.intro,.sky i').forEach(el => el.removeAttribute('style'));
      block.classList.remove('asking');
      know.forEach(li => li.classList.remove('near'));
      draw.fontsequal(.4);
    }
    size();
    if (!moving) stage.classList.add('set');
  }

  CAST.forEach(g => { box.append(g.el); if (g.el2) box.append(g.el2); });

  const start = () => {
    measure('SayefAhmedknown as SA' + fits.map(f => f.text).join('') + know.map(k => k.textContent).join(''));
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
    document.fonts.load('560 100px Archivo', 'Sayef'),
    new Promise(r => setTimeout(r, 1500))
  ]).then(start, start);
})();
