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
     Anybody stretches from 50% to 150%. Measuring each letter at three widths
     lets us work out any line in arithmetic, without touching layout. */
  const STOPS = [50, 100, 150];
  const adv = {};
  function measure(chars, weight = 800) {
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
  const stage = $('.name'), pin = $('.pin', stage), box = $('.glyphs'), hole = $('.hole'), caps = $$('.cap', stage);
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
    const ab = span(p, .1, .42), bc = span(p, .5, .7), zoom = span(p, .78, 1);
    let ring;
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
      if (g.c === 'o') ring = pos;
      const show = g.low ? 1 - span(bc, .55, .85) : 1;
      put(g.el, g.c, pos, rot, show);
      if (g.low) put(g.el2, g.low, pos, 0, span(bc, .5, .75));
    }
    caps.forEach((c, i) => c.classList.toggle('on', i === (p < .2 ? 0 : p < .54 ? 1 : p < .84 ? 2 : -1)));

    // Fly through the o
    const cy = ring.y + ring.size * .505;
    const far = Math.hypot(Math.max(ring.x, vw - ring.x), Math.max(cy, vh - cy));
    const z = zoom ** 3;
    hole.style.transform = `translate(${ring.x}px,${cy}px) scale(${(z * far / 38).toFixed(3)})`;
    box.style.transformOrigin = `${ring.x}px ${cy}px`;
    box.style.transform = zoom ? `scale(${1 + z * 5})` : '';
  }

  /* ---------- Lines that stretch to the full width ---------- */
  const fits = $$('.fit').map(el => ({ el, text: el.textContent }));
  function sizeFits() {
    for (const f of fits) {
      f.el.style.fontSize = '';
      const size = parseFloat(getComputedStyle(f.el).fontSize);
      const r = solve(f.text, size, f.el.parentElement.clientWidth - (f.el.closest('footer') ? edge * 2 : 0) - 1);
      f.w = r.ws[0];
      if (r.size < size) f.el.style.fontSize = r.size + 'px';
      f.el.style.fontStretch = (moving ? 50 : f.w) + '%';
    }
  }
  function drawFits() {
    for (const f of fits) {
      const r = f.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      const end = f.el.closest('footer') ? .98 : .55;
      f.el.style.fontStretch = lerp(50, f.w, ease(span(r.top / vh, 1, end))) + '%';
    }
  }

  /* ---------- Striped light ---------- */
  const bars = $$('.bars').map(el => ({ el, right: el.dataset.shape === 'right', list: [] }));
  function grain() {                         // a small tile of film grain, made once
    const c = document.createElement('canvas'), n = 128, g = c.getContext('2d'), d = g.createImageData(n, n);
    c.width = c.height = n;
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() < .5 ? 0 : 255;
      d.data[i + 3] = Math.random() * 46;
    }
    g.putImageData(d, 0, 0);
    root.style.setProperty('--grain', `url(${c.toDataURL()})`);
  }
  function sizeBars() {
    const n = vw > 820 ? 17 : 9;
    for (const b of bars) if (b.list.length !== n) {
      b.el.textContent = '';
      b.list = Array.from({ length: n }, (_, i) => {
        const s = document.createElement('i');
        s.style.left = i / n * 100 + '%';
        s.style.width = `calc(${100 / n}% + .5px)`;
        b.el.append(s);
        return s;
      });
    }
  }
  let barX = -1;                             // the pointer lifts the bars near it
  function drawBars(all) {
    for (const b of bars) {
      const r = b.el.getBoundingClientRect(), n = b.list.length;
      if (!all && (r.bottom < 0 || r.top > vh)) continue;
      const turn = scrollY / vh;
      b.list.forEach((s, i) => {
        const far = b.right ? Math.max(0, n * .72 - i) : Math.max(0, Math.abs(i - (n - 1) / 2) - 1);
        const step = Math.min(far * (n > 10 ? .085 : .13), b.right ? .74 : .42);
        const lift = barX < 0 ? 0 : .1 * Math.exp(-(((i + .5) / n - barX) ** 2) / .012);
        s.style.transform = `scaleY(${clamp(.86 - step + Math.sin(turn * 5 + i * .8) * .05 + lift, .08, 1).toFixed(3)})`;
      });
    }
  }

  /* ---------- Dots: one drifting cloud, drawn as an ordered dither ---------- */
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(v => (v + .5) / 64);
  const dots = $$('.dither').map(el => ({ el, dir: el.dataset.dir, g: el.getContext('2d') }));
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const i = Math.floor(x), k = Math.floor(y), u = (x - i) ** 2 * (3 - 2 * (x - i)), v = (y - k) ** 2 * (3 - 2 * (y - k));
    return lerp(lerp(hash(i, k), hash(i + 1, k), u), lerp(hash(i, k + 1), hash(i + 1, k + 1), u), v);
  }
  const DOT = 4, GAP = 8;                    // size of a dot, and how many dots share one noise sample
  function sizeDots() {
    for (const d of dots) {
      d.w = d.el.width = Math.ceil(d.el.clientWidth / DOT);
      d.h = d.el.height = Math.ceil(d.el.clientHeight / DOT);
      const [r, g, b] = getComputedStyle(d.el).color.match(/[\d.]+/g).map(Number);
      d.ink = (255 << 24 | b << 16 | g << 8 | r) >>> 0;
      d.img = d.g.createImageData(d.w, d.h);
      d.px = new Uint32Array(d.img.data.buffer);
      drawDots(d, 0);
    }
  }
  function drawDots(d, t) {
    const cols = Math.ceil(d.w / GAP) + 1, rows = Math.ceil(d.h / GAP) + 1, f = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      f[y * cols + x] = noise(x * .3 + t * .22, y * .36 - t * .1) * .68 + noise(x * .8 - t * .15, y * .9 + 40) * .32;
    }
    for (let y = 0; y < d.h; y++) {
      const v = y / d.h, gy = y / GAP | 0, ty = (y % GAP) / GAP;
      const base = d.dir === 'down' ? v * 1.9 - 1.15 : d.dir === 'up' ? .75 - v * 1.9 : -.3 - v * v * .75;
      for (let x = 0; x < d.w; x++) {
        const gx = x / GAP | 0, tx = (x % GAP) / GAP, i = gy * cols + gx;
        const n = lerp(lerp(f[i], f[i + 1], tx), lerp(f[i + cols], f[i + cols + 1], tx), ty);
        d.px[y * d.w + x] = base + n * 1.15 - (d.dir === 'cloud' ? .1 : .05) > BAYER[(y & 7) * 8 + (x & 7)] ? d.ink : 0;
      }
    }
    d.g.putImageData(d.img, 0, 0);
  }
  let dotTime = 0;
  function driftDots(time) {                 // about 14 times a second is plenty for a slow cloud
    let seen = false;
    const due = time - dotTime > 70;
    for (const d of dots) {
      const r = d.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      seen = true;
      if (due) drawDots(d, time / 1000);
    }
    if (due) dotTime = time;
    return seen;
  }

  /* ---------- Text that comes into focus ---------- */
  const reveals = $$('.reveal').map(el => ({ el, text: el.textContent, big: el.matches('.me *'), lines: [] }));
  function sizeReveals() {
    for (const v of reveals) {
      v.el.textContent = v.text;
      v.lines = [];
      if (!moving) continue;
      const words = v.text.split(' '), marks = words.map(w => {
        const s = document.createElement('span');
        s.textContent = w;
        return s;
      });
      v.el.replaceChildren(...marks.flatMap(s => [s, ' ']));
      const rows = [];
      let top = null;
      marks.forEach((s, i) => {
        if (top === null || s.offsetTop > top + 4) { rows.push([]); top = s.offsetTop; }
        rows.at(-1).push(words[i]);
      });
      v.lines = rows.map(row => {
        const s = document.createElement('span');
        s.className = 'ln';
        s.textContent = s.dataset.t = row.join(' ');
        return s;
      });
      v.el.replaceChildren(...v.lines.flatMap(s => [s, ' ']));
    }
  }
  function drawReveals(meNow) {
    for (const v of reveals) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      const p = v.big && !me.loose ? span(meNow, .02, .72) : span(r.top / vh, .95, v.big ? .2 : .5), n = v.lines.length;
      const all = 1 + (n - 1) * .42;
      v.lines.forEach((s, i) => s.style.setProperty('--x', lerp(72, 6.6, clamp(p * all - i * .42)).toFixed(2) + '%'));
    }
  }

  /* ---------- The ID card ---------- */
  const me = { el: $('.me'), pin: $('.me .pin'), txt: $('.me .reveal'), hang: $('.hang'), card: $('.id'), line: $('.string path'), now: null, a: 0, v: 0, bob: 0, bv: 0, last: 0, loose: false };
  const faces = $$('.face', me.card);
  function flip(to = !me.card.classList.contains('flipped')) {
    me.card.classList.toggle('flipped', to);
    faces.forEach((f, i) => { f.inert = to === !i; });
    me.v += to ? 26 : -26;
    me.bv += 90;
    wake();
  }
  function sizeMe() {
    const wide = vw > 820;
    me.el.classList.remove('loose');
    me.x = wide ? vw * .77 : vw * .5;
    me.y = wide ? vh * .17 : me.txt.offsetTop + me.txt.offsetHeight + vh * .07;
    me.end = wide ? vh * .05 : me.y - vh * .045;
    me.hang.style.setProperty('--strap', (wide ? vh * .1 : vh * .055) + 'px');
    // On a short screen the card would sit under the menu, so the section scrolls normally instead
    const end = me.y + me.hang.offsetHeight + 8;
    me.loose = moving && !wide && end > vh - 76;
    me.el.classList.toggle('loose', me.loose);
    me.pin.style.setProperty('--tall', me.y + me.hang.offsetHeight + 90 + 'px');
    me.last = scrollY;
  }
  function drawMe(dt) {
    const pull = clamp(scrollY - me.last, -80, 80);
    me.last = scrollY;
    me.v += pull * .35;
    me.bv += pull * 1.6;
    const time = performance.now() / 1000, rest = Math.sin(time * 1.1) * 1.6 + (barX < 0 ? 0 : (barX - me.x / vw) * -9);
    me.v += ((rest - me.a) * 34 - me.v * 2.2) * dt;
    me.a = clamp(me.a + me.v * dt, -24, 24);
    me.bv += (-me.bob * 90 - me.bv * 6) * dt;
    me.bob = clamp(me.bob + me.bv * dt, -30, 40);
    const y = me.y + me.bob, x = me.x;
    me.hang.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${me.a.toFixed(2)}deg)`;
    me.line.setAttribute('d', `M-10 ${me.end}Q${x * .55} ${y - (y - me.end) * .12} ${x} ${y}Q${lerp(x, vw, .5)} ${y - (y - me.end) * .2} ${vw + 10} ${me.end}`);
  }

  /* ---------- Languages: the one in the middle of the screen is widest ---------- */
  const know = $$('.know li');
  let knowMax = [];
  function sizeKnow() {
    const W = $('.know').clientWidth;
    knowMax = know.map(li => {
      li.style.fontSize = '';
      const size = parseFloat(getComputedStyle(li).fontSize), r = solve(li.textContent, size, W - 2);
      if (r.size < size) li.style.fontSize = r.size + 'px';
      return Math.min(150, r.ws[0]);
    });
  }
  function drawKnow() {
    know.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const near = Math.exp(-(((r.top + r.height / 2) / vh - .48) ** 2) / .025);
      li.style.fontStretch = lerp(50, knowMax[i], near).toFixed(1) + '%';
      li.classList.toggle('near', near > .62);
    });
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
        c.style.fontStretch = (100 + v * 50).toFixed(0) + '%';
        c.style.fontWeight = (500 + w * 400).toFixed(0);
        c.classList.toggle('pick', i === pick);
      });
    },
    exposemap(p) { shot.style.transform = `scale(${lerp(3.2, 1, ease(span(p, .05, .75))).toFixed(4)})`; },
    panjika(p) {
      const t = ease(span(p, .35, .65)), up = block.parentElement.clientHeight;
      block.style.transform = `translate(${lerp(-14, 0, t)}px,${lerp(up * .3, 0, t)}px) rotate(${lerp(-3, 0, t)}deg) scale(${lerp(.94, 1, t)})`;
      block.style.opacity = span(p, .08, .2);
      block.classList.toggle('asking', p < .64);
    }
  };
  const scenes = $$('.scene').map(el => ({ el, draw: draw[el.dataset.scene], txt: $('.txt', el), art: $('.art', el), now: null }));

  /* ---------- Loop ---------- */
  let moving = false, frame = 0, nameNow = null, aim = 0, aimX = .5, intro = 0, before = 0;
  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - vh)); };
  const looseProgress = el => { const r = el.getBoundingClientRect(); return clamp((vh - r.top - r.height * .4) / (vh * .9)); };
  const follow = (now, to) => now === null || Math.abs(to - now) < .0004 ? to : lerp(now, to, .16);

  function tick(time) {
    frame = 0;
    if (!moving) return;
    let busy = false;
    const dt = clamp((time - before) / 1000, .001, .034);
    before = time;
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
    const m = me.el.getBoundingClientRect();
    if (m.bottom > 0 && m.top < vh) {
      const to = me.loose ? 0 : progress(me.el);
      me.now = follow(me.now, to);
      drawMe(dt);
      busy = true;
    } else me.now = null;
    drawReveals(me.now ?? 0);
    drawBars();
    if (driftDots(time)) busy = true;
    drawFits();
    drawKnow();
    if (busy) wake();
  }
  const wake = () => { if (!frame && moving) frame = requestAnimationFrame(tick); };

  function size() {
    vw = root.clientWidth;
    vh = pin.clientHeight && moving ? pin.clientHeight : innerHeight;
    edge = clamp(vw * .04, 18, 64);
    sizeFits();
    sizeKnow();
    sizeBars();
    sizeReveals();
    sizeDots();
    sizeMe();
    drawBars(true);
    const need = vw > 820 ? 130 : 330;
    for (const s of scenes) {
      s.loose = moving && s.txt.scrollHeight + need > vh;
      s.el.classList.toggle('loose', s.loose);
    }
    wake();
  }

  function mode() {
    moving = !still.matches;
    root.classList.toggle('motion', moving);
    if (!moving) {
      $$('.win,.shot img,.block,.know li').forEach(el => el.removeAttribute('style'));
      block.classList.remove('asking');
      know.forEach(li => li.classList.remove('near'));
      me.hang.removeAttribute('style');
      draw.fontsequal(.4);
    }
    size();
  }

  // The newest work rises in as it arrives
  const arrive = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    arrive.unobserve(e.target);
  }), { threshold: .12 });
  $$('.tile').forEach(el => arrive.observe(el));
  // A little light follows the pointer over a tile
  for (const t of $$('.tile')) t.addEventListener('pointermove', e => {
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', e.clientX - r.left + 'px');
    t.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });

  // Icons only move while they are on screen
  const look = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('on', e.isIntersecting)), { threshold: .3 });
  $$('.ico,.tico,.mini').forEach(el => look.observe(el));
  me.card.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const typed = e.detail === 0;            // from the keyboard: keep focus on the side now showing
    flip();
    if (typed) $('.flip', faces[+me.card.classList.contains('flipped')]).focus();
  });
  faces[1].inert = true;
  grain();

  CAST.forEach(g => { box.append(g.el); if (g.el2) box.append(g.el2); });

  const start = () => {
    measure(STATES.flat().join('') + fits.map(f => f.text).join('') + know.map(k => k.textContent).join(''));
    if (scrollY < 40) intro = performance.now();
    mode();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', size);
    still.addEventListener('change', mode);
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      barX = e.clientX / vw;
      wake();
    }, { passive: true });
    root.addEventListener('pointerleave', () => { barX = -1; wake(); });
    stage.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      aimX = (e.clientX - edge) / (vw - edge * 2);
      aim = .8;
      wake();
    });
    stage.addEventListener('pointerleave', () => { aim = 0; wake(); });
  };
  Promise.race([
    document.fonts.load('800 100px Anybody', 'Sayef'),
    new Promise(r => setTimeout(r, 1500))
  ]).then(start, start);
})();
