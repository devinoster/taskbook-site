'use strict';
// Taskbook v4 motion. The hero is one deterministic film: render(t) sets every moving part for film time t, so it can
// pause, loop and be recorded frame by frame. Only transform, opacity and visibility change per frame (plus the typed text,
// the counter and SVG stroke offsets). Desktop: two synced phones (poster and tasker). Narrow screens: one phone that cuts
// between the two with an iOS push. How it works: the phone stays pinned and each step plays its own short scene when it
// reaches the reading line. Reduced motion: the receipt and the map moment. No JS: the receipt and "You keep". Pause: the current frame.
(() => {
  // ---------- math ----------
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  function bez(x1, y1, x2, y2) {
    const f = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
    return x => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 24; i++) { const v = f(t, x1, x2); if (Math.abs(v - x) < 1e-5) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return f(t, y1, y2);
    };
  }
  const E = { out: bez(.2, .8, .2, 1), push: bez(.32, .72, 0, 1), io: bez(.45, 0, .25, 1), in: bez(.4, 0, .9, .6), expo: bez(.16, 1, .3, 1) };
  // damped spring, settles at p = 1; z .7 overshoots about 4%, z .86 about 0.5%
  const spring = (p, z = .7, w = 10) => {
    if (p <= 0) return 0; if (p >= 1) return 1;
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * p) * (Math.cos(wd * p) + z * w / wd * Math.sin(wd * p));
  };
  const hash = i => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

  // ---------- per-frame style accumulator ----------
  // Each renderer owns the elements it touches. When a renderer runs, every element it owns is rewritten from scratch
  // (untouched ones go back to rest: no offset, full opacity); elements of renderers that did not run stay as they are.
  const ST = new Map(), ran = new Set();
  let OWNER = '';
  const own = k => { OWNER = k; ran.add(k); };
  const st = el => { let s = ST.get(el); if (!s) { s = { owner: OWNER, x: 0, y: 0, xp: 0, yp: 0, s: 1, sx: 1, sy: 1, o: 1, tr: false, T: null, O: null, V: null }; ST.set(el, s); } return s; };
  const mv = (el, x, y) => { if (!el) return; const s = st(el); s.x += x; s.y += y; s.tr = true; };
  const mvp = (el, xp, yp) => { if (!el) return; const s = st(el); s.xp += xp; s.yp += yp; s.tr = true; };
  const sc = (el, k) => { if (!el) return; const s = st(el); s.s *= k; s.tr = true; };
  const scx = (el, k) => { if (!el) return; const s = st(el); s.sx *= k; s.tr = true; };
  const op = (el, o) => { if (!el) return; st(el).o *= clamp(o); };
  // view shades: several effects may ask for one, the strongest wins; anything not asked for is clear
  const SH = new Map(), SHADES = new Map();
  const shade = (el, v) => { if (el) SH.set(el, Math.max(SH.get(el) || 0, v)); };
  function flush() {
    for (const [el, o] of SHADES) if (ran.has(o)) { st(el).owner = o; op(el, SH.get(el) || 0); }
    SH.clear();
    for (const [el, s] of ST) {
      if (!ran.has(s.owner)) continue;
      if (s.tr) {
        let T = '';
        if (s.xp || s.yp) T += `translate(${s.xp.toFixed(3)}%,${s.yp.toFixed(3)}%) `;
        if (s.x || s.y) T += `translate(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px) `;
        if (s.s !== 1) T += `scale(${s.s.toFixed(4)}) `;
        if (s.sx !== 1) T += `scaleX(${s.sx.toFixed(4)})`;
        T = T.trim() || 'none';
        if (T !== s.T) { el.style.transform = T; s.T = T; }
      }
      const O = s.o >= .999 ? '1' : s.o.toFixed(3), V = s.o <= .001 ? 'hidden' : 'inherit';
      if (O !== s.O) { el.style.opacity = O; s.O = O; }
      if (V !== s.V) { el.style.visibility = V; s.V = V; }
      s.x = s.y = s.xp = s.yp = 0; s.s = s.sx = s.sy = s.o = 1;
    }
    ran.clear();
  }
  const cache = new Map();
  const put = (el, key, val, write) => { if (!el) return; let c = cache.get(el); if (!c) cache.set(el, c = {}); if (c[key] !== val) { c[key] = val; write(); } };
  const txt = (el, v) => put(el, 't', v, () => { el.textContent = v; });
  const dash = (el, p) => { const v = (1 - clamp(p)).toFixed(4); put(el, 'd', v, () => { el.style.strokeDashoffset = v; }); };
  const zi = (el, z) => put(el, 'z', z, () => { el.style.zIndex = z; });

  // ---------- geometry (layout positions, transforms ignored) ----------
  function off(el, root) {
    let x = 0, y = 0, e = el;
    while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
  }

  // ---------- shared building blocks ----------
  // typing: per-character times with a little human jitter
  const typeCache = new Map();
  function typed(str, t0, dt, t) {
    if (t < t0) return '';
    const key = str + dt; let ts = typeCache.get(key);
    if (!ts) { ts = []; let acc = 0; for (let i = 0; i < str.length; i++) { acc += dt * (.6 + .8 * hash(i)) * (str[i] === ' ' ? .7 : 1); ts.push(acc); } typeCache.set(key, ts); }
    let n = 0; while (n < ts.length && t0 + ts[n] <= t) n++;
    return str.slice(0, n);
  }
  const typeEnd = (str, t0, dt) => { typed(str, t0, dt, t0); return t0 + typeCache.get(str + dt)[str.length - 1]; };
  // caret: solid while typing, blinks while idle, gone outside [on, off)
  const caret = (el, t, on, busyUntil, offAt) => op(el, t < on || t >= offAt ? 0 : t < busyUntil ? 1 : ((t - busyUntil) % 1.06) < .53 ? 1 : 0);
  // a status tick: the circle grows, the connector fills toward it, then the check draws
  function tick(k, t, t0) {
    const pb = seg(t, t0, t0 + .34);
    op(k.b, clamp(pb * 3)); sc(k.b, .35 + .65 * E.out(pb));
    dash(k.path, E.out(seg(t, t0 + .12, t0 + .44)));
    if (k.ln) scx(k.ln, Math.max(.0001, E.out(seg(t, t0 - .3, t0 + .02))));
  }
  const ticks = (root, sel) => [...root.querySelectorAll(sel)].map(li => ({ b: li.querySelector('.tk b'), path: li.querySelector('.tk path'), ln: li.querySelector('.ln') }));
  // rise: fade in while moving up a few px
  const rise = (el, t, t0, d = 8) => { const p = E.out(seg(t, t0, t0 + .45)); op(el, p); mv(el, 0, d * (1 - p)); };
  // total and fee line: grey placeholders give way to the real figures once the price is set
  function settle(tot, fee, sks, t, t0) {
    sks.forEach(k => op(k, 1 - E.out(seg(t, t0, t0 + .22))));
    rise(tot, t, t0 + .06, 5); rise(fee, t, t0 + .14, 5);
  }
  // notification banner: springs down from the island, slides back up
  function banner(el, t, tin, tout) {
    if (t < tin || t > tout + .4) { op(el, 0); return; }
    const pin = spring(seg(t, tin, tin + .62), .68), pout = E.in(seg(t, tout, tout + .32));
    mvp(el, 0, -125 * (1 - pin) - 125 * pout); sc(el, .94 + .06 * pin); op(el, clamp(seg(t, tin, tin + .1)) * (1 - seg(t, tout + .2, tout + .32)));
  }
  // push between views: incoming slides from the right, outgoing shifts 30% left under a light shade
  function push(from, to, p, back) {
    if (!back) { mvp(to.el, 100 * (1 - p), 0); mvp(from.el, -30 * p, 0); shade(from.shade, .1 * p); }
    else { mvp(from.el, 100 * p, 0); mvp(to.el, -30 * (1 - p), 0); shade(to.shade, .1 * (1 - p)); }
  }
  // view stack from a list of pushes [time, fromKey, toKey]
  function views(V, list, t, startKey, dur = .5) {
    let cur = startKey, tr = null;
    for (const [t0, a, b, back] of list) {
      if (t >= t0 + dur) cur = b;
      else if (t >= t0) { tr = { a, b, p: E.push(seg(t, t0, t0 + dur)), back }; break; }
      else break;
    }
    for (const k in V) {
      const v = V[k];
      op(v.el, (tr ? (k === tr.a || k === tr.b) : k === cur) ? 1 : 0);
    }
    if (tr) push(V[tr.a], V[tr.b], tr.p, tr.back);
    return tr ? tr.b : cur;
  }
  const mkViews = (root, keys) => Object.fromEntries(keys.map(k => { const el = root.querySelector('.' + k), sh = el.querySelector(':scope > .shade'); if (sh) SHADES.set(sh, OWNER); return [k, { el, shade: sh }]; }));
  // finger: appears just before a cluster of taps, glides between them, presses, leaves a ripple
  function clusters(taps, gap = .95) {
    const out = []; let c = null;
    taps.forEach(tp => { if (!c || tp.t - c[c.length - 1].t > gap) out.push(c = []); c.push(tp); });
    return out;
  }
  const pressAt = d => d < -.07 || d > .26 ? 0 : d < 0 ? (d + .07) / .07 : d < .1 ? 1 : 1 - (d - .1) / .16;
  function finger(fg, rp, cl, t, pos) {
    let shown = false, lastRip = null;
    for (const c of cl) {
      const a = c[0].t - .4, z = c[c.length - 1].t + .34;
      for (const tp of c) { const d = t - tp.t; if (d >= 0 && d < .5) lastRip = { tp, d }; }
      if (t < a || t > z) continue;
      shown = true;
      let x, y, k = 0;
      while (k < c.length && t > c[k].t) k++; // k = next tap index (c.length when past the last)
      if (k === 0) { const P = pos(c[0].el), q = E.out(seg(t, a, c[0].t - .05)); x = P.cx + 16 * (1 - q); y = P.cy + 22 * (1 - q); }
      else if (k === c.length) { const P = pos(c[k - 1].el), q = E.in(seg(t, c[k - 1].t + .12, z)); x = P.cx + 10 * q; y = P.cy + 16 * q; }
      else { const P0 = pos(c[k - 1].el), P = pos(c[k].el), q = E.io(seg(t, c[k - 1].t + .12, c[k].t - .06)); x = lerp(P0.cx, P.cx, q); y = lerp(P0.cy, P.cy, q); }
      let pr = 0; for (const tp of c) pr = Math.max(pr, pressAt(t - tp.t));
      mv(fg, x, y); sc(fg, 1 - .16 * pr);
      op(fg, .95 * E.out(seg(t, a, a + .2)) * (1 - seg(t, z - .2, z)));
    }
    if (!shown) op(fg, 0);
    if (lastRip) { const P = pos(lastRip.tp.el), q = lastRip.d / .5; mv(rp, P.cx, P.cy); sc(rp, .55 + 1.25 * E.out(q)); op(rp, .9 * (1 - q)); }
    else op(rp, 0);
  }
  const press = (el, t, times) => { let pr = 0; for (const tt of times) pr = Math.max(pr, pressAt(t - tt)); if (pr) sc(el, 1 - .04 * pr); };
  // chat: bubbles spring in from the tail corner; the bottom-anchored column slides up; typing dots bounce
  function chat(C, t, rev, typ) {
    let shift = 0;
    C.bubbles.forEach((b, i) => {
      const p = seg(t, rev[i], rev[i] + .42), h = C.h[i] + C.gap;
      shift += (1 - E.out(p)) * h;
      op(b, clamp(p * 3.5)); sc(b, .5 + .5 * spring(seg(t, rev[i], rev[i] + .6), .66));
    });
    let tp = 0;
    for (const [a, z] of typ) if (t >= a && t < z + .2) tp = E.out(seg(t, a, a + .3)) * (1 - seg(t, z - .05, z + .1));
    if (tp > 0) {
      op(C.typing, clamp(tp * 2)); sc(C.typing, .6 + .4 * tp);
      C.dots.forEach((d, i) => { const w = Math.max(0, Math.sin(t * 2 * Math.PI * 1.35 - i * .95)); mv(d, 0, -C.amp * w); op(d, .45 + .55 * w); });
    } else op(C.typing, 0);
    shift -= tp * (C.typH + C.gap);
    mv(C.col, 0, shift);
  }
  function mkChat(root) {
    const c = root.querySelector('.chat'); if (!c) return null;
    return { col: c.querySelector('.col'), bubbles: [...c.querySelectorAll('.bubble')], typing: c.querySelector('.typing'), dots: [...c.querySelectorAll('.typing i')], h: [], gap: 0, typH: 0, amp: 2 };
  }
  function measureChat(C) {
    C.h = C.bubbles.map(b => b.offsetHeight);
    C.gap = parseFloat(getComputedStyle(C.col).rowGap) || 0;
    C.typH = C.typing.offsetHeight; C.amp = C.typH * .09;
  }
  // composer: placeholder, typed text, caret, send button that wakes up when there is text
  function mkComposer(root) {
    const c = root.querySelector('.composer');
    return { el: c, field: c.querySelector('.field'), ph: c.querySelector('.ph'), typed: c.querySelector('.typed'), caret: c.querySelector('.caret'), send: c.querySelector('.send') };
  }
  function composer(K, t, msgs) { // msgs: [{s, t0, dt, tap, send}]
    let text = '', on = Infinity, busy = 0, offAt = 0;
    for (const m of msgs) {
      if (t >= m.tap && t < m.send + .05) { text = typed(m.s, m.t0, m.dt, t); on = m.tap + .05; busy = typeEnd(m.s, m.t0, m.dt) + .05; offAt = m.send + .05; }
    }
    txt(K.typed, text);
    op(K.ph, text ? 0 : 1);
    caret(K.caret, t, on, busy, offAt);
    op(K.send, text ? 1 : .35);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let anyPaused = () => false;
  const loop = { fns: new Set(), id: 0 };
  function need(fn) { loop.fns.add(fn); if (!loop.id) loop.id = requestAnimationFrame(frame); }
  function frame(now) {
    loop.id = 0;
    const fns = [...loop.fns]; loop.fns.clear();
    fns.forEach(fn => fn(now));
    flush();
  }

  // =====================================================================================
  // HERO FILM
  // =====================================================================================
  const demo = document.querySelector('.demo');
  const stage = demo && demo.querySelector('.stage');
  const hero = {};
  if (stage) (() => {
    OWNER = 'hero';
    const btn = demo.querySelector('.demo-pause');
    const ring = btn.querySelector('.pr');
    const label = btn.querySelector('span');
    const sides = demo.querySelector('.sides');
    const sideBtns = sides ? [...sides.querySelectorAll('button')] : [];
    const dJ = stage.querySelector('.dj'), dA = stage.querySelector('.da'), gcard = stage.querySelector('.gcard');
    const gA = gcard.querySelector('.ga'), gB = gcard.querySelector('.gb');
    const q = (r, s) => r.querySelector(s);
    const mkSide = d => ({ dev: d, side: q(d, '.side'), dim: q(d, '.dim'), cap: q(d, '.pcap'), fg: q(d, '.fg'), rp: q(d, '.rp'), bn: q(d, '.banner'), isl: q(d, '.isl') });
    const J = mkSide(dJ), A = mkSide(dA);
    // poster
    J.V = mkViews(dJ, ['j1', 'j2']);
    const j1 = J.V.j1.el, j2 = J.V.j2.el;
    Object.assign(J, {
      ti: q(j1, '.ti'), tiIn: [...j1.querySelectorAll('.ti > *')], form: q(j1, '.form'), title: q(j1, '.ti .typed'), tcaret: q(j1, '.ti .caret'), plus: q(j1, '.plus'), rc: q(j1, '.rc'),
      tot: q(j1, '.pricebox .tot .total'), fee: q(j1, '.pricebox .fl span'), sk: [...j1.querySelectorAll('.pricebox .sk')], post: q(j1, '.post'),
      tl: ticks(j2, '.tl li'), n0: q(j2, '.n0'), claimed: [...j2.querySelectorAll('.claimed > *')], chat: mkChat(j2), K: mkComposer(j2),
      sheet: q(dJ, '.j3'), paid: q(dJ, '.j3 .chip'), trail: ticks(dJ, '.j3 .trail li')
    });
    // tasker
    A.V = mkViews(dA, ['a0', 'a1', 'a2', 'a3']);
    const a0 = A.V.a0.el, a1 = A.V.a1.el, a2 = A.V.a2.el, a3 = A.V.a3.el;
    Object.assign(A, {
      pins: [...a0.querySelectorAll('.pin')], hot: q(a0, '.pin.hot'), pm: q(a0, '.hot .pm'), pp: q(a0, '.hot .pp'), rings: [...a0.querySelectorAll('.hot .ring')],
      sheet: q(a0, '.esheet'), sIn: [...a0.querySelectorAll('.esheet > :not(.grab)')], near: q(a0, '.near'), claim: q(a1, '.claim'),
      prog: q(a2, '.progress i'), checks: ticks(a2, '.checks li'), chat: mkChat(a2), K: mkComposer(a2),
      dockK: q(a2, '.dock .composer'), done: q(a2, '.dock .done'),
      mark: q(a3, '.kmark'), kp: q(a3, '.kpulse'), ck: q(a3, '.kck'), cnt: q(a3, '.cnt'), late: [...a3.querySelectorAll('.rows > div, .note.rel')]
    });

    // ---- the story (local seconds; both phones share one clock on desktop) ----
    const M1 = 'On my way to the front desk.', M2 = 'Thanks! It’s under my name.', M3 = 'Picked it up. Bringing it to you now.';
    const TJ = { tapTitle: .55, type: .75, plus: [1.95, 2.35], tot: 2.55, post: 3.25, push: 3.55, tk: [4.1, 7.0, 11.0, 14.2], bnIn: 6.75, bnOut: 8.0, swap: 7.1,
      typing: [[7.8, 9.0], [11.7, 13.05]], rev: [9.0, 10.5, 13.05], msg: [{ s: M2, tap: 9.3, t0: 9.45, dt: .034, send: 10.5 }], sheet: 14.6, paid: 15.2, trail: [15.3, 15.5, 15.7] };
    // v4.2: the tasker's side opens on the building map. The new task lands on the Thesis pin (it pulses, its count goes to 3),
    // the building's sheet slides up to the $12 pickup, the tasker taps it, then the claim flow plays as before.
    const TA = { drop: .2, pulse: [4.15, 4.6], bump: 4.25, sheet: 4.45, tapCard: 5.3, pushes: [[5.45, 'a0', 'a1'], [6.7, 'a1', 'a2'], [14.0, 'a2', 'a3']], claim: 6.45,
      typing: [[9.6, 10.75]], rev: [8.75, 10.75, 12.8], msg: [{ s: M1, tap: 7.55, t0: 7.7, dt: .03, send: 8.75 }, { s: M3, tap: 11.35, t0: 11.5, dt: .028, send: 12.8 }],
      calm: 5.4, route: [11.0, 13.0], checks: [11.2, 13.1], dock: 13.25, done: 13.75, mark: 14.4, count: [14.65, 15.45], late: 15.0 };
    const GHOST = { lift: 3.3, fly: 3.48, land: 4.22 };
    const DUO = { L: 19.8, reset: 19.0 };
    // one phone: the film cuts between the two sides. [side, local from, local to]
    const SOLO = [['j', 0, 4.3], ['a', 3.6, 6.6], ['j', 6.7, 8.5], ['a', 10.4, 16.1], ['j', 14.5, 16.8]], CUT = .5, RST = .8;
    const SOLO_L = SOLO.reduce((s, x) => s + x[2] - x[1], 0) + CUT * (SOLO.length - 1) + RST;
    const PIN = { j: { from: 0, L: 19.8 }, a: { from: 3.0, L: 16.8 } };

    let G = {}; // geometry
    let duo = false, pin = null;
    const tapsJ = () => [{ t: TJ.tapTitle, el: J.ti }, { t: TJ.plus[0], el: J.plus }, { t: TJ.plus[1], el: J.plus }, { t: TJ.post, el: J.post },
      { t: TJ.msg[0].tap, el: J.K.field }, { t: TJ.msg[0].send, el: J.K.send }];
    const tapsA = () => [{ t: TA.tapCard, el: A.near }, { t: TA.claim, el: A.claim }, { t: TA.msg[0].tap, el: A.K.field }, { t: TA.msg[0].send, el: A.K.send },
      { t: TA.msg[1].tap, el: A.K.field }, { t: TA.msg[1].send, el: A.K.send }, { t: TA.done, el: A.done }];
    const clJ = clusters(tapsJ()), clA = clusters(tapsA());
    function measure() {
      duo = getComputedStyle(stage).getPropertyValue('--duo').trim() === '1';
      const pos = new Map();
      for (const S of [J, A]) for (const c of (S === J ? clJ : clA)) for (const tp of c) pos.set(tp.el, off(tp.el, S.side));
      G.pos = pos;
      measureChat(J.chat); measureChat(A.chat);
      const f = off(J.form, stage), ti = off(J.ti, stage);
      gcard.style.width = f.w + 'px';
      // the ghost starts as an exact copy of the title row (same box, same type size), so lifting it never shows two texts
      gcard.style.fontSize = getComputedStyle(J.form).fontSize; gcard.style.height = ti.h + 'px';
      G.g0 = { cx: f.cx, cy: ti.cy };
      G.g1 = off((duo ? A : J).isl, stage);
      G.gw = gcard.offsetWidth; G.gh = gcard.offsetHeight;
    }
    const P = el => G.pos.get(el) || { cx: 0, cy: 0 };

    // ---- poster's phone at local time t (r: loop reset progress) ----
    function renderJ(t, r) {
      // view stack
      const fresh = r > 0;
      let cur;
      if (fresh) {
        const p = E.push(seg(r, .3, 1));
        push(J.V.j2, J.V.j1, p, true);
        cur = 'j2';
      } else cur = views(J.V, [[TJ.push, 'j1', 'j2']], t, 'j1');
      // j1: new task form
      const t1 = fresh ? 0 : t;
      txt(J.title, typed('Pick up a package', TJ.type, .045, t1));
      caret(J.tcaret, t1, TJ.tapTitle + .05, typeEnd('Pick up a package', TJ.type, .045) + .05, TJ.post);
      mvp(J.rc, 0, -33.333 * (E.out(seg(t1, TJ.plus[0] + .03, TJ.plus[0] + .33)) + E.out(seg(t1, TJ.plus[1] + .03, TJ.plus[1] + .33))));
      settle(J.tot, J.fee, J.sk, t1, TJ.tot);
      press(J.plus, t1, TJ.plus); press(J.post, t1, [TJ.post]); press(J.ti, t1, [TJ.tapTitle]);
      if (t1 >= GHOST.lift) J.tiIn.forEach(el => op(el, 0));
      // j2: task status
      J.tl.forEach((k, i) => tick(k, t, TJ.tk[i]));
      op(J.n0, 1 - seg(t, TJ.swap, TJ.swap + .18)); mv(J.n0, 0, -4 * seg(t, TJ.swap, TJ.swap + .18));
      J.claimed.forEach((el, i) => rise(el, t, TJ.swap + .08 + i * .06));
      chat(J.chat, t, TJ.rev, TJ.typing);
      composer(J.K, t, TJ.msg); press(J.K.send, t, [TJ.msg[0].send]); press(J.K.field, t, [TJ.msg[0].tap]);
      // receipt sheet over the task
      const ps = fresh ? 1 - E.in(seg(r, 0, .45)) : spring(seg(t, TJ.sheet, TJ.sheet + .7), .86, 9);
      if (ps <= 0) op(J.sheet, 0); else mvp(J.sheet, 0, 106 * (1 - ps));
      shade(J.V.j2.shade, .22 * ps);
      const pc = seg(t, TJ.paid, TJ.paid + .55); op(J.paid, clamp(pc * 4)); sc(J.paid, .6 + .4 * spring(pc, .62));
      J.trail.forEach((k, i) => tick(k, t, TJ.trail[i]));
      banner(J.bn, t, TJ.bnIn, TJ.bnOut);
      finger(J.fg, J.rp, clJ, fresh ? -9 : t, P);
      return cur;
    }
    // ---- tasker's phone ----
    function renderA(t, r, rest = 0, calm = false) {
      const fresh = r > 0;
      if (fresh) {
        const p = E.push(seg(r, .3, 1));
        for (const k in A.V) if (k !== 'a3' && k !== 'a0') op(A.V[k].el, 0);
        push(A.V.a3, A.V.a0, p, true);
      } else views(A.V, TA.pushes, t, 'a0');
      // calm (reduced motion): the map moment, settled. Sheet up on the $12 pickup, no rings, no tap, no finger
      const t0 = calm ? 6 : fresh ? rest : t;
      // building map: pins settle in, the Thesis pin pulses twice as the new task lands there and its count goes to 3,
      // the other pins fade back, and the building's sheet springs up to the $12 pickup
      const sh = E.out(seg(t0, TA.sheet, TA.sheet + .4));
      A.pins.forEach((p, i) => {
        const pp = seg(t0, TA.drop + i * .1, TA.drop + i * .1 + .6);
        op(p, clamp(pp * 4) * (p === A.hot ? 1 : 1 - .5 * sh)); mv(p, 0, -10 * (1 - spring(pp, .7)));
      });
      sc(A.pm, 1 + .18 * spring(seg(t0, TA.pulse[0], TA.pulse[0] + .6), .6));
      A.rings.forEach((el, i) => { const k = seg(t0, TA.pulse[i], TA.pulse[i] + .8); if (k > 0 && k < 1) { sc(el, 1 + .6 * (1 - (1 - k) ** 3)); op(el, .7 * (1 - k)); } else op(el, 0); });
      txt(A.pp, (t0 >= TA.bump ? 3 : 2) + ' tasks · up to $24');
      const cp = Math.sin(Math.PI * seg(t0, TA.bump, TA.bump + .3)); if (cp > 0) sc(A.pp, 1 + .08 * cp);
      const ps = spring(seg(t0, TA.sheet, TA.sheet + .75), .86, 9);
      if (ps <= 0) op(A.sheet, 0); else mvp(A.sheet, 0, 106 * (1 - ps));
      A.sIn.forEach((el, i) => rise(el, t0, TA.sheet + .12 + i * .07, 6));
      if (!calm) press(A.near, t0, [TA.tapCard]);
      press(A.claim, t, [TA.claim]);
      // on the way: progress fills, checks tick
      scx(A.prog, Math.max(.0001, E.io(seg(t, TA.route[0], TA.route[1]))));
      A.checks.forEach((k, i) => tick(k, t, TA.checks[i]));
      chat(A.chat, t, TA.rev, TA.typing);
      composer(A.K, t, TA.msg); press(A.K.send, t, TA.msg.map(m => m.send)); press(A.K.field, t, TA.msg.map(m => m.tap));
      const pd = E.out(seg(t, TA.dock, TA.dock + .4));
      op(A.dockK, 1 - pd); mv(A.dockK, 0, 10 * pd); op(A.done, pd); mv(A.done, 0, 12 * (1 - pd)); press(A.done, t, [TA.done]);
      // done: the butter "You keep" panel, as on the app's Paid screen. The mark settles, its check draws (350 ms), one ring
      // pulses out (750 ms, ease-out cubic, 0.55 to 0 opacity) and the amount counts up from $0.00 inside 1.2 s. Nothing else.
      const km = seg(t, TA.mark, TA.mark + .45); op(A.mark, clamp(km * 4)); sc(A.mark, .7 + .3 * spring(km, .7));
      dash(A.ck, E.out(seg(t, TA.mark + .12, TA.mark + .47)));
      const kp = seg(t, TA.mark + .12, TA.mark + .87);
      if (kp > 0 && kp < 1) { sc(A.kp, 1 + 2.4 * (1 - (1 - kp) ** 3)); op(A.kp, .55 * (1 - kp)); } else op(A.kp, 0);
      txt(A.cnt, '$' + (12 * E.expo(seg(t, TA.count[0], TA.count[1]))).toFixed(2));
      A.late.forEach((el, i) => rise(el, t, TA.late + i * .07));
      finger(A.fg, A.rp, clA, fresh || calm ? -9 : t, P);
    }
    // the card that leaves the poster's phone and lands in the tasker's Dynamic Island
    function renderGhost(t) {
      if (t < GHOST.lift || t > GHOST.land) { op(gcard, 0); return; }
      const g0 = G.g0, g1 = G.g1;
      const pl = E.out(seg(t, GHOST.lift, GHOST.fly)), pf = E.io(seg(t, GHOST.fly, GHOST.land));
      const cx = lerp(g0.cx, g1.cx, pf), cy = lerp(g0.cy, g1.cy, pf) - (duo ? 46 : 18) * Math.sin(Math.PI * pf) - 6 * pl * (1 - pf);
      mv(gcard, cx - G.gw / 2, cy - G.gh / 2);
      sc(gcard, (1 + .045 * pl) * lerp(1, .16, E.in(pf)));
      op(gcard, 1 - seg(pf, .7, 1));
      op(gcard.firstChild, pl);
      op(gA, 1 - seg(t, GHOST.lift + .05, GHOST.lift + .13)); op(gB, seg(t, GHOST.lift + .13, GHOST.lift + .21));
    }
    // islands answer the card with a small swell
    const swell = (S, t, t0) => { const b = Math.sin(Math.PI * seg(t, t0, t0 + .36)); if (b > 0) sc(S.isl, 1 + .05 * b); };

    let g = 0, L = DUO.L;
    function render() {
      own('hero');
      let jt, at, rJ = 0, rA = 0;
      const setSide = (S, xp, dim, z, o) => { mvp(S.side, xp, 0); op(S.dim, dim); zi(S.side, z); op(S.side, o); };
      if (duo) {
        L = DUO.L; jt = at = g; rJ = rA = seg(g, DUO.reset, DUO.L - .02);
        setSide(J, 0, 0, 1, 1); setSide(A, 0, 0, 1, 1); op(J.cap, 1); op(A.cap, 1);
        renderGhost(g); swell(A, g, GHOST.land - .1);
      } else if (pin) {
        const pp = PIN[pin]; L = pp.L; const lt = pp.from + g, r = seg(lt, DUO.reset, DUO.L - .02);
        jt = at = lt; rJ = rA = r;
        const S = pin === 'j' ? J : A, O = pin === 'j' ? A : J;
        setSide(S, 0, 0, 2, 1); setSide(O, 0, 0, 1, 0); op(S.cap, 1); op(O.cap, 0);
        if (pin === 'j') { renderGhost(lt); swell(J, lt, GHOST.land - .1); } else op(gcard, 0);
        hero.side = pin;
      } else {
        L = SOLO_L;
        let acc = 0, last = { j: 0, a: 3.6 }, vis = 'j', cut = null, r = 0, done = false;
        for (let i = 0; i < SOLO.length && !done; i++) {
          const [sd, l0, l1] = SOLO[i], d = l1 - l0;
          if (g < acc + d) { last[sd] = l0 + g - acc; vis = sd; done = true; break; }
          acc += d; last[sd] = l1;
          if (i < SOLO.length - 1) {
            const nx = SOLO[i + 1];
            if (g < acc + CUT) { last[nx[0]] = nx[1]; cut = { from: sd, to: nx[0], p: E.push(seg(g, acc, acc + CUT)) }; vis = nx[0]; done = true; break; }
            acc += CUT;
          }
        }
        if (!done) { r = seg(g, acc, acc + RST - .02); vis = 'j'; }
        jt = last.j; at = last.a; rJ = r;
        const S = { j: J, a: A };
        if (cut) {
          const In = S[cut.to], Out = S[cut.from], p = cut.p;
          setSide(In, 100 * (1 - p), 0, 2, 1); setSide(Out, -30 * p, .12 * p, 1, 1);
          const ci = E.out(seg(p, .45, 1)), co = seg(p, 0, .4); // the old name leaves first, then the new one arrives
          op(In.cap, ci); mv(In.cap, 12 * (1 - ci), 0); op(Out.cap, 1 - co); mv(Out.cap, -12 * co, 0);
        } else {
          const In = S[vis], Out = S[vis === 'j' ? 'a' : 'j'];
          setSide(In, 0, 0, 2, 1); setSide(Out, 0, 0, 1, 0); op(In.cap, 1); op(Out.cap, 0);
        }
        hero.side = cut ? (cut.p > .5 ? cut.to : cut.from) : vis;
        if (jt >= GHOST.lift && jt <= GHOST.land) { renderGhost(jt); swell(J, jt, GHOST.land - .1); } else op(gcard, 0);
      }
      // reduced motion: the poster's phone holds the receipt and the tasker's phone holds the map moment (TA.calm)
      const calm = still.matches;
      if (calm) { at = TA.calm; rA = 0; }
      renderJ(jt, rJ); renderA(at, rA, pin === 'a' ? PIN.a.from : 0, calm);
      sideBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.side === (hero.side === 'a' ? 'earn' : 'help'))));
      dash(ring, g / L);
    }
    // final still (reduced motion): the poster's receipt; the tasker's side shows the map moment (see render)
    function finalFrame() {
      if (duo) g = 18.5;
      else if (pin) g = PIN[pin].L - 1.5;
      else g = SOLO_L - RST - .3;
    }

    // ---- clock, pause, visibility ----
    let userPaused = false, onScreen = true, last = null;
    const playing = () => !still.matches && !userPaused && onScreen && !document.hidden;
    function step(now) {
      if (!playing()) { last = null; return; }
      if (last !== null) { g += Math.min(now - last, 64) / 1000; while (g >= L) g -= L; }
      last = now; render(); need(step);
    }
    function sync() {
      btn.hidden = still.matches;
      btn.classList.toggle('off', userPaused);
      label.textContent = userPaused ? 'Play' : 'Pause';
      if (still.matches) { finalFrame(); render(); flush(); return; }
      if (playing()) need(step); else { last = null; render(); flush(); }
    }
    btn.addEventListener('click', () => { userPaused = !userPaused; sync(); hero.onPause && hero.onPause(userPaused); });
    anyPaused = () => userPaused;
    sideBtns.forEach(b => b.addEventListener('click', () => {
      pin = b.dataset.side === 'earn' ? 'a' : 'j'; g = 0;
      if (still.matches) finalFrame();
      sync();
    }));
    if (sides) sides.hidden = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; sync(); }).observe(stage);
    document.addEventListener('visibilitychange', sync);
    still.addEventListener('change', () => { if (!still.matches) g = 0; sync(); });
    let wasDuo = null;
    const remeasure = () => { measure(); if (wasDuo !== null && wasDuo !== duo) { g = 0; pin = null; } wasDuo = duo; if (still.matches) finalFrame(); render(); flush(); };
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(stage);
    if (document.fonts) document.fonts.ready.then(remeasure);
    remeasure();
    sync();
    // test and recording hook: seek the film (seconds) and read its length
    hero.seek = s => { g = ((s % L) + L) % L; last = null; render(); flush(); };
    hero.len = () => L; hero.mode = () => duo ? 'duo' : pin ? 'pin-' + pin : 'solo';
  })();

  // =====================================================================================
  // HOW IT WORKS: pinned phone, one scene per step
  // =====================================================================================
  const how = document.getElementById('how');
  const dh = how && how.querySelector('.dh');
  if (dh) (() => {
    OWNER = 'how';
    hero.how = { manual: false };
    const steps = [...how.querySelectorAll('[data-screen]')];
    const items = steps.map(b => b.closest('li'));
    const preview = how.querySelector('.preview');
    const side = dh.querySelector('.side'), fg = dh.querySelector('.fg'), rp = dh.querySelector('.rp'), bn = dh.querySelector('.banner');
    const keys = ['k-home', 'k-post', 'k-claim', 'k-live', 'k-paid'];
    const V = mkViews(dh, keys);
    const q = (k, s) => V[k].el.querySelector(s), qa = (k, s) => [...V[k].el.querySelectorAll(s)];
    const H = {
      pill: q('k-home', '.pill'), pick: q('k-home', '.cats span'), cats: q('k-home', '.cats'), row: q('k-home', '.crow'), ti: q('k-home', '.ti'), title: q('k-home', '.ti .typed'), caret: q('k-home', '.ti .caret'),
      plus: q('k-post', '.plus'), rc: q('k-post', '.rc'), tot: q('k-post', '.tot .total'), fee: q('k-post', '.fl span'), sk: qa('k-post', '.sk'), wt: q('k-post', '.wt'), post: q('k-post', '.post'),
      claimRise: qa('k-claim', '.vb > .label, .vb > .who, .vb > .rows, .vb > .note'), bubbles: qa('k-claim', '.bubble'),
      chips: keys.map(k => q(k, '.nav .chip')), line: q('k-live', '.done-line path'), liveRise: qa('k-live', '.vb > .rows, .vb > .feeline, .vb > .note, .vb > .act'),
      paidRise: qa('k-paid', '.paidtop > *, .vb > .feeline, .vb > .note')
    };
    const TAPS = [[{ t: 1.15, el: H.pick }, { t: 1.8, el: H.ti }], [{ t: .35, el: H.plus }, { t: .75, el: H.plus }, { t: 1.75, el: H.post }], [], [], []];
    const CL = TAPS.map(x => clusters(x));
    let pos = new Map();
    const P = el => pos.get(el) || { cx: 0, cy: 0 };
    let rowMax = 0;
    function measure() { pos = new Map(); TAPS.flat().forEach(tp => pos.set(tp.el, off(tp.el, side))); pos.set(H.cats, off(H.cats, side)); rowMax = Math.max(0, H.row.offsetWidth - H.cats.clientWidth); }

    function scene(i, c, live) {
      const k = keys[i];
      if (i === 0) {
        // the menu row starts at its end (Print and bring it, Something else) and is flicked back to Pickup
        mv(H.row, -rowMax * (1 - E.io(seg(c, .15, .95))), 0);
        const pp = seg(c, 1.15, 1.45); op(H.pill, E.out(pp)); sc(H.pill, .9 + .1 * E.out(pp)); press(H.pick, c, [1.15]);
        txt(H.title, typed('Pick up a package', 1.95, .042, c)); caret(H.caret, c, 1.85, typeEnd('Pick up a package', 1.95, .042) + .05, 99);
        press(H.ti, c, [1.8]);
      } else if (i === 1) {
        mvp(H.rc, 0, -33.333 * (E.out(seg(c, .38, .68)) + E.out(seg(c, .78, 1.08))));
        settle(H.tot, H.fee, H.sk, c, .95); rise(H.wt, c, 1.1, 6);
        press(H.plus, c, [.35, .75]); press(H.post, c, [1.75]);
      } else if (i === 2) {
        banner(bn, c, .1, 2.3);
        H.claimRise.forEach((el, j) => rise(el, c, .45 + j * .07));
        H.bubbles.forEach((b, j) => { const p = seg(c, 1.15 + j * .45, 1.75 + j * .45); op(b, clamp(p * 3.5)); sc(b, .5 + .5 * spring(p, .66)); });
      } else if (i === 3) {
        dash(H.line, E.out(seg(c, .2, .62)));
        H.liveRise.forEach((el, j) => rise(el, c, .5 + j * .07));
      } else {
        H.paidRise.forEach((el, j) => rise(el, c, .3 + j * .07));
      }
      if (i >= 2) { const ch = H.chips[i], p = seg(c, .1, .65); op(ch, clamp(p * 4)); sc(ch, .6 + .4 * spring(p, .62)); }
      if (!live) return;
      if (i !== 2) op(bn, 0);
      if (i === 0 && c < .75) { // the flick: the finger presses on the row and drags right
        const R = P(H.cats), d = E.io(seg(c, .15, .62));
        mv(fg, R.x + R.w * (.38 + .4 * d), R.cy); sc(fg, 1 - .16 * seg(c, .08, .15) * (1 - seg(c, .6, .68)));
        op(fg, .95 * E.out(seg(c, .02, .17)) * (1 - seg(c, .56, .72))); op(rp, 0);
      } else finger(fg, rp, CL[i], c, P);
    }

    let cur = 0, prev = 0, t0 = -1e9, played = false;
    const DUR = 3.6, PUSH = .5, LEAD = .35;
    const calm = () => still.matches || anyPaused();
    function draw(now) {
      own('how');
      const s = calm() ? 99 : (now - t0) / 1000;
      const moving = prev !== cur && s < PUSH;
      keys.forEach((k, i) => {
        if (i !== cur && !(moving && i === prev)) op(V[k].el, 0);
        if (i !== cur) scene(i, 99, false); // anything not playing shows its finished state
      });
      if (moving) push(V[keys[prev]], V[keys[cur]], E.push(seg(s, 0, PUSH)), cur < prev);
      scene(cur, prev !== cur ? s - LEAD : s, true);
      if (s < DUR + LEAD) need(draw);
    }
    function activate(i, replay) {
      if (i === cur && !replay && played) return;
      played = true; prev = cur; cur = i; t0 = performance.now();
      steps.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      need(draw);
    }
    steps.forEach((b, i) => { b.disabled = false; b.addEventListener('click', () => activate(i, true)); });
    how.classList.add('film');

    // reading line: the middle of the screen beside the phone (desktop) or just under the pinned phone (phones)
    let io = null;
    function band() {
      if (io) io.disconnect();
      const vh = innerHeight, stacked = getComputedStyle(how.querySelector('.explain')).display === 'contents';
      how.classList.toggle('nostick', preview.offsetHeight > (stacked ? .64 : .97) * vh);
      let top, bottom;
      if (stacked && !how.classList.contains('nostick')) { const pb = preview.offsetHeight; top = pb + 8; bottom = Math.max(0, vh - pb - .45 * (vh - pb)); }
      else { top = vh * .48; bottom = vh * .48; }
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !hero.how.manual) activate(items.indexOf(e.target)); }), { rootMargin: `-${Math.round(top)}px 0px -${Math.round(bottom)}px 0px` });
      items.forEach(li => io.observe(li));
    }
    const re = () => { measure(); band(); need(draw); };
    if ('IntersectionObserver' in window) { band(); addEventListener('resize', re); }
    if (document.fonts) document.fonts.ready.then(re);
    measure();
    hero.onPause = () => need(draw);
    still.addEventListener('change', () => need(draw));
    // initial frame: step 1 finished (matches the no-JS still) until a step reaches the reading line
    t0 = -1e9; need(draw);
    Object.assign(hero.how, { activate, seek: s => { t0 = performance.now() - s * 1000; need(draw); } });
  })();

  window.__tbFilm = hero;
})();

// Gentle entrance for sections below the first screen. Skipped with reduced motion,
// without IntersectionObserver, and for anything already on screen at load (no flash, no layout shift).
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const items = [...document.querySelectorAll('main > section:not(.hero) > .wrap > *, main > section.wrap:not(.hero) > *')];
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  items.forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('rv'); io.observe(el);
  });
  // Anything left hidden (e.g. jumped to with a link, or printed) shows at once.
  addEventListener('hashchange', () => items.forEach(el => el.classList.add('in')));
  addEventListener('beforeprint', () => items.forEach(el => el.classList.add('in')));
})();
