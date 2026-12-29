'use strict';
/* Taskbook, the original animation (v5.2). Hero: two phones side by side (Jordan needs help, Alex earns), one clock.
   One animation clock for playback, pausing and reduced motion. */
(() => {
  const hero = document.querySelector('.demo');
  if (!hero) return;
  document.documentElement.classList.add('js');

  /* ---------- easing ---------- */
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const seg = (t, a, d) => clamp((t - a) / d);
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = s => ((ax * s + bx) * s + cx) * s, Y = s => ((ay * s + by) * s + cy) * s;
    const dX = s => (3 * ax * s + 2 * bx) * s + cx;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let s = x;
      for (let i = 0; i < 6; i++) {
        const e = X(s) - x, d = dX(s);
        if (Math.abs(e) < 1e-5) return Y(s);
        if (Math.abs(d) < 1e-6) break;
        s -= e / d;
      }
      let lo = 0, hi = 1; s = x;
      for (let i = 0; i < 24; i++) { if (X(s) < x) lo = s; else hi = s; s = (lo + hi) / 2; }
      return Y(s);
    };
  }
  const FADE = bezier(.4, 0, .2, 1);        // opacity only
  const GLIDE = bezier(.5, 0, .12, 1);      // the task crossing from phone to phone
  /* Two springs move everything. r = response in seconds: how soon it gets there.
     glide: no bounce, for screens, sheets and lists. bounce: a little overshoot, for things that land. */
  const glide = (dt, r = .5) => { const w = dt * 2 * Math.PI / r; return w <= 0 ? 0 : w > 11 ? 1 : 1 - (1 + w) * Math.exp(-w); };
  const bounce = (dt, r = .42, z = .64) => {
    if (dt <= 0) return 0;
    const w = 2 * Math.PI / r, q = Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt);
    return e < .0004 ? 1 : 1 - e * (Math.cos(w * q * dt) + z / q * Math.sin(w * q * dt));
  };
  /* a finger: down quickly, back up on a spring */
  const press = (t, a) => t < a ? 0 : t < a + .12 ? FADE((t - a) / .12) : 1 - bounce(t - a - .12, .36, .7);

  /* Confetti, u seconds after the burst. Each piece is flung out on a spring, sails a little past its mark,
     eases back, hangs for a moment, then rocks and turns over on the way down. Units: 1/100 of the phone's width.
     p = [reach, lift, fall speed, phase, spin]; high = how much of the lift to use */
  function confetti(p, u, high = 1) {
    const [reach, lift, fall, ph, spin] = p;
    u -= (ph % 1) * .05;                      // not all at the very same instant
    if (u <= 0) return { x: 0, y: 0, r: 0, sx: .3, sy: .3, o: 0 };
    const out = bounce(u, .64, .5), d = Math.max(0, u - .14), drop = d - (1 - Math.exp(-1.9 * d)) / 1.9;   // gravity takes over gently
    const loose = FADE(clamp((u - .35) / .9)), beat = 3.6 + (ph % 1) * 1.2, pop = .3 + .7 * bounce(u, .4, .45);
    return {
      x: reach * out + 4.2 * loose * Math.sin(beat * u + ph),
      y: fall * drop - lift * .13 * high * out - 1.7 * loose * Math.cos(2 * (beat * u + ph)),
      r: spin * bounce(u, 1.1, .7) + 34 * loose * Math.sin(beat * u + ph + 1.2),
      sx: pop, sy: pop * Math.cos(ph + 6.2 * u * (1 - .35 * loose)),
      o: clamp(u / .05) * (1 - FADE(clamp((u - 2.15 - (ph % 1) * .3) / .6)))
    };
  }
  const CFEND = 3.1;
  const r4 = n => Math.round(n * 1e4) / 1e4;

  /* one style writer per film: writes a property only when its value changes */
  function writer() {
    const last = new Map();
    function set(node, prop, val) {
      if (!node) return;
      let m = last.get(node);
      if (!m) last.set(node, m = {});
      if (m[prop] === val) return;
      m[prop] = val;
      node.style[prop] = val;
    }
    return {
      tf: (n, v) => set(n, 'transform', v),
      op: (n, v) => set(n, 'opacity', String(r4(clamp(v)))),
      vis: (n, on) => set(n, 'visibility', on ? 'visible' : 'hidden'),
      clear: () => last.clear()
    };
  }
  /* layout position of node inside top, without transforms (offsets only, read on load and resize) */
  function at(node, top) {
    let x = 0, y = 0, n = node;
    while (n && n !== top) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return [x + node.offsetWidth / 2, y + node.offsetHeight / 2];
  }

  /* ---------- Hero: two phones, one story (timeline in seconds) ---------- */
  const DL = 16;
  const STEP = [0, 3.0, 7.0, 11.0];          // captions 1-4
  const FILL = [3.0, 7.0, 11.0, 13.9];       // when each progress bar is full
  const RESET = 15.3;                         // both screens fade back to the start
  const DSTILL = 14.6;                        // reduced motion: the Done beat, both phones
  /* who acts: one phone at a time, the other shrinks a little. b = both (the Done beat) */
  const ACT = [[2.6, 'a'], [5.0, 'j'], [7.0, 'a'], [8.75, 'j'], [9.85, 'a'], [13.0, 'b'], [RESET, 'j']];
  const BB = [7.85, 9.0, 10.15];              // chat: Alex, Jordan, Alex. Each bubble lands on both phones at once
  const TJ = [['post', 1.0], ['ban', 6.2]], TA = [['pin', 3.35], ['claim', 4.85], ['done', 11.45]];
  /* The ending. Alex taps Done, the green screen glides in, and as it settles the tick lands and
     sets off the confetti. The amount and receipt follow, then Jordan's phone answers. */
  const WIN = 11.92, TICK = WIN + .24, BURST = TICK + .13, REPLY = 13.05;
  function level(t, who) {
    let v = who === 'j' ? 1 : 0;
    for (const [a, w] of ACT) {
      if (t < a) break;
      v += ((w === who || w === 'b' ? 1 : 0) - v) * glide(t - a, .6);
    }
    return v;
  }

  function Duo(root) {
    const stage = root.querySelector('.dstage');
    const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
    const side = c => {
      const p = q(c + ' .dph'), scr = p.querySelector('.dscr'), s = x => scr.querySelector(x);
      return { p, scr, s, bbs: [...scr.querySelectorAll('.dbb')], col: s('.dcol2'), empty: s('.dempty'), tap: s('.dtap') };
    };
    const J = side('.dj'), A = side('.da');
    const el = {
      j1: J.s('.jv1'), j2: J.s('.jv2'), j3: J.s('.jv3'), post: J.s('.dpost'), ban: J.s('.dban'),
      card1: J.s('.jv1 .dcard'), jok: J.s('.dok'), jmoney: J.s('.jv3 .dmoney'), jrc: J.s('.jv3 .drc'),
      a1: A.s('.av1'), a2: A.s('.av2'), a3: A.s('.av3'), sheet: A.s('.dsheet'), claim: A.s('.dclaim'), done: A.s('.ddone'),
      hot: A.s('.dhot'), q1: A.s('.dq1'), ring: A.s('.dring'), m0: A.s('.m0'), m1: A.s('.m1'), others: [...A.scr.querySelectorAll('.dpa:not(.dq1)')],
      kc: A.s('.dkc'), kw: A.s('.dkw'), kwi: A.s('.dkw>span'), amoney: A.s('.av3 .dmoney'), arc: A.s('.av3 .drc'),
      cft: [...A.scr.querySelectorAll('.cft rect')].map(n => [n, n.dataset.v.split(' ').map(Number), n.getAttribute('transform')]), fly: q('.dfly'), caps: qa('.dc'), bars: qa('.dbars b')
    };
    const clocks = qa('.dsb>span');
    const btn = b => [b.querySelector('.b0'), b.querySelector('.b1')];
    const W = writer(), { tf, op, vis } = W;
    let M = null;
    function measure() {
      const g = el => [el.offsetWidth, parseFloat(getComputedStyle(el).rowGap) || 0];
      const hs = s => s.bbs.map(b => b.offsetHeight + g(s.col)[1]);
      const pc = p => [p.offsetLeft + p.offsetWidth / 2, p.offsetTop + p.offsetHeight / 2];
      /* v5.2: the banner reaches just past the first card, so no row of it peeks out underneath */
      el.ban.style.minHeight = '';
      const c1 = at(el.card1, J.scr), c1b = c1[1] + el.card1.offsetHeight / 2;
      const gap1 = parseFloat(getComputedStyle(el.card1.parentNode).rowGap) || 0;
      const need = c1b + gap1 * .45 - el.ban.offsetTop;
      if (need > el.ban.offsetHeight) el.ban.style.minHeight = need.toFixed(1) + 'px';
      /* v5.2: the chip starts just above the Post button, never on top of it */
      const from = at(el.post, stage);
      from[1] -= el.post.offsetHeight / 2 + el.fly.offsetHeight / 2 + 4;
      M = {
        tj: { post: at(el.post, J.scr), ban: at(el.ban, J.scr) },
        ta: { pin: at(A.s('.dq1 .ddot'), A.scr), claim: at(el.claim, A.scr), done: at(el.done, A.scr) },
        from, to: at(el.q1, stage), cj: pc(J.p), ca: pc(A.p),
        hj: hs(J), ha: hs(A), w: J.p.offsetWidth
      };
      W.clear();
    }
    /* a point inside a phone, after that phone's scale (around its centre) */
    const scaled = (p, c, s) => [c[0] + s * (p[0] - c[0]), c[1] + s * (p[1] - c[1])];
    const push = (a, b, t0, t, back) => {   // b slides in over a, iOS push
      const k = glide(t - t0, .52);
      tf(a, `translateX(${r4(-30 * k)}%)`); tf(b, `translateX(${r4(100 * (1 - k))}%)`);
      return k;
    };
    function taps(s, list, pos, t) {
      let to = 0, ts = 1, x = 0, y = 0;
      for (const [k, a] of list) {
        if (t > a - .25 && t < a + .5) {
          [x, y] = pos[k];
          to = .9 * (t < a ? FADE(seg(t, a - .25, .2)) : 1 - FADE(seg(t, a + .14, .3)));
          ts = 1.3 - .3 * glide(t - a + .25, .3) - .16 * press(t, a);
        }
      }
      op(s.tap, to); tf(s.tap, `translate(${r4(x)}px,${r4(y)}px) scale(${r4(ts)})`);
    }
    function chat(s, hs, t) {
      let lift = 0;
      s.bbs.forEach((b, i) => {
        const a = BB[i], k = bounce(t - a, .42, .78);
        op(b, FADE(seg(t, a, .18)));
        tf(b, `translateY(${r4((1 - k) * .7)}em) scale(${r4(.86 + .14 * k)})`);
        lift += (1 - glide(t - a, .42)) * hs[i];
      });
      tf(s.col, `translateY(${r4(lift)}px)`);
      op(s.empty, 1 - FADE(seg(t, BB[0], .22)));
    }
    function pressBtn(b, tp, tc, t, off) {
      const [b0, b1] = btn(b), k0 = off ? 0 : FADE(seg(t, tc, .14)), k = off ? 0 : FADE(seg(t, tc + .11, .2));
      tf(b, `scale(${r4(1 - .04 * press(t, tp))})`); op(b0, 1 - k0); op(b1, k);
    }

    /* a mark or an amount that lands; a card that slides up behind it */
    const land = (n, dt, from) => { op(n, FADE(seg(dt, 0, .14))); tf(n, `scale(${r4(from + (1 - from) * bounce(dt, .42, .6))})`); };
    const rise = (n, dt) => { op(n, FADE(seg(dt, 0, .28))); tf(n, `translateY(${r4(1 - glide(dt, .5))}em)`); };

    function render(t, still) {
      if (!M || !M.w) measure();
      t = ((t % DL) + DL) % DL;
      const rs = t >= RESET, fade = 1 - FADE(seg(t, RESET, .34)), back = rs ? FADE(seg(t, RESET + .28, .4)) : 1;   // out, then the start screens in: never two screens of text on top of each other
      /* the clocks: posted at 5:10, done at 5:35, back to 5:10 while both screens are blank */
      const now = t >= WIN && t < RESET + .3 ? '5:35' : '5:10';
      clocks.forEach(c => { if (c.textContent !== now) c.textContent = now; });
      /* which phone acts */
      const lj = level(t, 'j'), la = level(t, 'a'), sj = .97 + .03 * lj, sa = .97 + .03 * la;
      tf(J.p, `scale(${r4(sj)})`); op(J.p, 1);
      tf(A.p, `scale(${r4(sa)})`); op(A.p, 1);

      /* Jordan: post, banner, chat, receipt */
      pressBtn(el.post, 1.0, 1.12, t, rs);
      const k2 = push(el.j1, el.j2, 6.35, t);
      /* Done is not a tap on Jordan's phone, so the chat fades out and the receipt fades in.
         Never two screens of text at once */
      const jo = FADE(seg(t, REPLY, .22)), ji = FADE(seg(t, REPLY + .2, .3));
      op(el.j2, 1 - jo);
      tf(el.j3, `scale(${r4(.96 + .04 * glide(t - REPLY - .2, .5))})`);
      if (rs) tf(el.j1, 'translateX(0%)');
      vis(el.j1, k2 < 1 || rs); vis(el.j2, t >= 6.35 && jo < 1 && !rs); vis(el.j3, t >= REPLY + .2);
      op(el.j3, fade * ji); op(el.j1, back);
      const bd = bounce(t - 5.12, .52, .8), bu = glide(t - 6.3, .46);
      tf(el.ban, `translateY(${r4(-170 + 170 * bd - 180 * bu)}%)`); vis(el.ban, t > 5.12 && t < 7.0);
      chat(J, M.hj, t);
      land(el.jok, t - REPLY - .3, .5); land(el.jmoney, t - REPLY - .42, .86); rise(el.jrc, t - REPLY - .54);
      taps(J, TJ, M.tj, t);

      /* Alex: map, pin, sheet, claim, chat, done, money */
      const sp = rs ? 0 : glide(t - 3.5, .54);
      tf(el.sheet, `translateY(${r4(105 * (1 - sp))}%)`);
      el.others.forEach(n => op(n, 1 - .5 * sp));
      let ring = 0, rsz = 1;
      for (const a of [2.46, 2.9]) {
        const k = seg(t, a, 1);
        if (k > 0 && k < 1) { ring = .55 * (1 - k) * (1 - k); rsz = 1 + 2.2 * (1 - (1 - k) ** 3); }
      }
      op(el.ring, ring); tf(el.ring, `scale(${r4(rsz)})`);
      const lf = rs ? 0 : bounce(t - 2.46, .46, .62);
      tf(el.hot, `translateX(-50%) translateY(${r4(-.3 * lf)}em) scale(${r4(1 + .08 * lf)})`);
      const no = rs ? 0 : FADE(seg(t, 2.46, .16)), ns = rs ? 0 : FADE(seg(t, 2.58, .24)), nm = rs ? 0 : glide(t - 2.56, .42);
      op(el.m0, 1 - no); tf(el.m0, `translateY(${r4(-.45 * no)}em)`);
      op(el.m1, ns); tf(el.m1, `translateY(${r4(.45 * (1 - nm))}em)`);
      pressBtn(el.claim, 4.85, 4.97, t, rs);
      const a2 = push(el.a1, el.a2, 7.1, t), a3 = push(el.a2, el.a3, WIN, t);
      if (rs) tf(el.a1, 'translateX(0%)');
      vis(el.a1, a2 < 1 || rs); vis(el.a2, t >= 7.1 && a3 < 1 && !rs); vis(el.a3, t >= WIN);
      op(el.a3, fade); op(el.a1, back);
      chat(A, M.ha, t);
      pressBtn(el.done, 11.45, 11.57, t, false);
      land(el.kc, t - TICK, .4);
      const w = glide(t - TICK - .08, .4);
      tf(el.kw, `translateX(${r4(-(1 - w) * 100)}%)`); tf(el.kwi, `translateX(${r4((1 - w) * 100)}%)`);
      el.cft.forEach(([n, p, rest]) => {
        /* without motion, the pieces hang where the page's markup puts them */
        if (still) { n.setAttribute('transform', rest || ''); tf(n, ''); op(n, rest ? 1 : 0); return; }
        const c = confetti(p, t - BURST);
        op(n, c.o * fade);
        if (c.o) tf(n, `translate(${r4(c.x)}px,${r4(c.y)}px) rotate(${r4(c.r)}deg) scale(${r4(c.sx)},${r4(c.sy)})`);
      });
      land(el.amoney, t - BURST - .1, .84); rise(el.arc, t - BURST - .22);
      taps(A, TA, M.ta, t);

      /* the task travels from Jordan's Post button to the Palm Hall pin on Alex's map */
      let fo = 0, fx = 0, fy = 0, fs = 1;
      if (t > 1.3 && t < 2.8) {   // v5.2: leaves once Posted shows, from above the button
        const e = GLIDE(seg(t, 1.5, 1.02)), sink = FADE(seg(t, 2.36, .24));
        const p0 = scaled(M.from, M.cj, sj), p1 = scaled(M.to, M.ca, sa);
        const arc = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * .22 * Math.sin(Math.PI * e);
        fx = p0[0] + (p1[0] - p0[0]) * e; fy = p0[1] + (p1[1] - p0[1]) * e - arc;
        fo = FADE(seg(t, 1.3, .18)) * (1 - sink);
        fs = (.6 + .4 * bounce(t - 1.3, .42, .7)) * (1 - .5 * sink);
      }
      op(el.fly, fo); vis(el.fly, fo > 0);
      tf(el.fly, `translate(${r4(fx)}px,${r4(fy)}px) translate(-50%,-50%) scale(${r4(fs)})`);

      /* caption and progress */
      el.caps.forEach((c, i) => {
        const v = i === 0
          ? (t < 8 ? 1 - FADE(seg(t, STEP[1], .24)) : FADE(seg(t, 15.58, .4)))
          : FADE(seg(t, STEP[i] + .16, .36)) * (1 - FADE(seg(t, i < 3 ? STEP[i + 1] : RESET, .24)));
        op(c, v); tf(c, `translateY(${r4((1 - v) * .3)}em)`);
      });
      el.bars.forEach((b, i) => {
        tf(b, `scaleX(${r4(clamp((t - STEP[i]) / (FILL[i] - STEP[i])))})`); op(b, fade);
      });
    }
    return { render, measure, stage };
  }
  /* ---------- wiring ---------- */
  const duo = Duo(hero);
  const pauseBtn = hero.querySelector('.pause');
  const RM = matchMedia('(prefers-reduced-motion: reduce)');

  const H = { t: 0, paused: false, onScreen: !('IntersectionObserver' in window) };

  function show(t) { H.t = t; duo.render(t, RM.matches); }

  let raf = 0, prev = null;
  const heroRuns = () => !RM.matches && !H.paused && H.onScreen && !document.hidden;
  function tick(now) {
    raf = 0;
    // A frame can see a new motion preference before the change event arrives.
    if (RM.matches) {
      setMode();
      return;
    }
    const dt = prev == null ? 0 : Math.min(.1, (now - prev) / 1000);
    prev = now;
    if (heroRuns()) show((H.t + dt) % DL);
    if (heroRuns()) raf = requestAnimationFrame(tick);
    else prev = null;
  }
  function wake() { if (!raf && (heroRuns())) { prev = null; raf = requestAnimationFrame(tick); } }

  function setMode() {
    if (pauseBtn) pauseBtn.hidden = RM.matches;
    if (RM.matches) {
      show(DSTILL);
    } else show(H.t);
    wake();
  }

  if (pauseBtn) pauseBtn.addEventListener('click', () => {
    H.paused = !H.paused;
    hero.classList.toggle('paused', H.paused);
    pauseBtn.setAttribute('aria-label', H.paused ? 'Play the example' : 'Pause the example');
    wake();
  });
  document.addEventListener('visibilitychange', wake);
  RM.addEventListener('change', setMode);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { H.onScreen = es[es.length - 1].isIntersecting; wake(); }).observe(duo.stage);
  }

  const remeasure = () => { duo.measure(); duo.render(H.t, RM.matches); };
  if ('ResizeObserver' in window) {
    new ResizeObserver(remeasure).observe(duo.stage);
  }
  if (document.fonts) document.fonts.ready.then(remeasure);

  window.__tbMotion = { confetti, end: CFEND };   // motion.js throws the same confetti in How it works
  window.__tbFilm = {
    len: () => DL, t: () => H.t, mode: () => RM.matches ? 'still' : 'loop',
    seek: t => show(t), paused: () => H.paused, still: DSTILL, steps: STEP
  };
  setMode();
})();
