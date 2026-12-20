'use strict';
/* Taskbook v5.2 demo. Hero: two phones side by side (Jordan needs help, Alex earns), one clock.
   How it works: the v5 single phone, step by step. render(t) is a pure function of film time t (seconds),
   so pausing, seeking, stills and recording all show exactly the same frames.
   Only transform, opacity and visibility change. No timers: a single requestAnimationFrame loop. */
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
  const IOS = bezier(.32, .72, 0, 1);     // pushes and sheets
  const INOUT = bezier(.45, 0, .2, 1);    // app switch
  const OUT = bezier(.16, 1, .3, 1);      // count-up
  const spring = (dt, w = 14, z = .75) => {
    if (dt <= 0) return 0;
    const wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * dt) * (Math.cos(wd * dt) + (z * w / wd) * Math.sin(wd * dt));
  };
  const press = (t, a) => t < a ? 0 : t < a + .09 ? IOS((t - a) / .09) : 1 - IOS(seg(t, a + .09, .3));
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

  /* ---------- How it works: the v5 single-phone film (timeline in seconds) ---------- */
  const L = 16.55;
  const SW = [ // app switches: J = Jordan (posting), A = Alex (earning)
    { at: 2.40, d: .85, to: 'A' },
    { at: 6.55, d: .85, to: 'J' },
    { at: 12.10, d: .85, to: 'A' },
    { at: 15.70, d: .85, to: 'J' }
  ];
  const TAPS = [['pb', .70], ['claim', 5.35]];
  const BUBBLES = [9.85, 10.25, 10.65, 11.05];

  function sides(t) {
    let cur = 'J';
    for (const s of SW) {
      if (t >= s.at + s.d) { cur = s.to; continue; }
      if (t >= s.at) {
        const p = INOUT(seg(t, s.at, s.d)), dip = 1 - .09 * Math.sin(Math.PI * p);
        const toA = s.to === 'A', x = 106 * p;
        return {
          j: [toA ? -x : -106 + x, dip], a: [toA ? 106 - x : x, dip],
          jv: true, av: true, f: toA ? p : 1 - p
        };
      }
      break;
    }
    return cur === 'J'
      ? { j: [0, 1], a: [106, 1], jv: true, av: false, f: 0 }
      : { j: [-106, 1], a: [0, 1], jv: false, av: true, f: 1 };
  }

  function Film(scr) {
    const q = s => scr.querySelector(s), qa = s => [...scr.querySelectorAll(s)];
    const el = {
      J: q('.ja'), A: q('.aa'), j1: q('.j1'), j2: q('.j2'), a0: q('.a0'), a3: q('.a3'),
      pb: q('.pb'), chips: [q('.c0'), q('.c1'), q('.c2')],
      tkb: qa('.tl .tk b'), tks: qa('.tl .tk svg'), lns: qa('.tl .ln'),
      pre: q('.pre'), post: q('.slot .post'), h0: qa('.slot .h0'), h1: qa('.slot .h1'),
      empty: q('.empty'), col: q('.col'), bbs: qa('.bb'), banner: q('.banner'),
      p1: q('.p1'), ring: q('.p1 .ring'), n0: q('.p1 .n0'), n1: q('.p1 .n1'), others: qa('.pin:not(.p1)'),
      sheet: q('.esheet'), claim: q('.claim'), k1: q('.k1'), k1s: q('.k1 svg'),
      keep: q('.keep'), kc: q('.kc'), kw: q('.kw'), kwi: q('.kw>span'),
      amt: q('.amt'), abg: q('.abg'), cur: q('.cur'), d1: q('.d1'), d2: q('.d2'), tap: q('.tap')
    };
    const last = new Map();
    function set(node, prop, val) {
      if (!node) return;
      let m = last.get(node);
      if (!m) last.set(node, m = {});
      if (m[prop] === val) return;
      m[prop] = val;
      node.style[prop] = val;
    }
    const tf = (n, v) => set(n, 'transform', v);
    const op = (n, v) => set(n, 'opacity', String(r4(clamp(v))));
    const vis = (n, on) => set(n, 'visibility', on ? 'visible' : 'hidden');

    /* layout reads happen only here, on load and on resize, never per frame */
    let M = null;
    function measure() {
      const at = node => {
        let x = 0, y = 0, n = node;
        while (n && n !== scr) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return [x + node.offsetWidth / 2, y + node.offsetHeight / 2];
      };
      const gap = parseFloat(getComputedStyle(el.col).rowGap) || 0;
      M = {
        tap: { pb: at(el.pb), claim: at(el.claim) },
        bh: el.bbs.map(b => b.offsetHeight + gap),
        dw: el.d1.parentNode.offsetWidth
      };
      last.clear();
    }

    function render(t) {
      if (!M || !M.dw) measure();
      t = ((t % L) + L) % L;
      const s = sides(t);
      tf(el.J, `translateX(${r4(s.j[0])}%) scale(${r4(s.j[1])})`); vis(el.J, s.jv);
      tf(el.A, `translateX(${r4(s.a[0])}%) scale(${r4(s.a[1])})`); vis(el.A, s.av);

      /* Jordan: post, push to the task, claim, chat, done */
      const wrap = t >= 15;
      const push = wrap ? 0 : IOS(seg(t, 1.10, .62));
      tf(el.j1, `translateX(${r4(-30 * push)}%)`); vis(el.j1, push < 1);
      tf(el.j2, `translateX(${r4(100 * (1 - push))}%)`); vis(el.j2, !wrap && t >= 1.10);
      tf(el.pb, `scale(${r4(1 - .035 * press(t, .70))})`);
      const ch1 = IOS(seg(t, 9.10, .35)), ch2 = IOS(seg(t, 11.45, .35));
      [1 - ch1, ch1 * (1 - ch2), ch2].forEach((v, i) => {
        op(el.chips[i], v); tf(el.chips[i], `scale(${r4(.9 + .1 * v)})`);
      });
      [1.62, 9.25, 11.55].forEach((a, i) => {
        const k = spring(t - a);
        tf(el.tkb[i], `scale(${r4(k)})`);
        op(el.tks[i], seg(t, a + .05, .15)); tf(el.tks[i], `scale(${r4(.5 + .5 * k)})`);
      });
      tf(el.lns[0], `scaleX(${r4(IOS(seg(t, 9.0, .4)))})`);
      tf(el.lns[1], `scaleX(${r4(IOS(seg(t, 11.3, .4)))})`);
      const rv = IOS(seg(t, 9.10, .5));
      op(el.pre, 1 - rv); op(el.post, rv); tf(el.post, `translateY(${r4((1 - rv) * .6)}em)`);
      const hd = IOS(seg(t, 11.55, .35));
      el.h0.forEach(n => op(n, 1 - hd)); el.h1.forEach(n => op(n, hd));
      op(el.empty, 1 - IOS(seg(t, 9.10, .3)));
      let lift = 0;
      el.bbs.forEach((b, i) => {
        const a = BUBBLES[i], k = spring(t - a, 16, .78);
        op(b, seg(t, a, .18));
        tf(b, `translateY(${r4((1 - k) * .45)}em) scale(${r4(.88 + .12 * k)})`);
        lift += (1 - IOS(seg(t, a, .42))) * M.bh[i];
      });
      tf(el.col, `translateY(${r4(lift)}px)`);
      const bd = spring(t - 7.55, 12, .72), bu = IOS(seg(t, 8.90, .5));
      tf(el.banner, `translateY(${r4(-170 + 170 * bd - 175 * bu)}%)`);
      vis(el.banner, t > 7.5 && t < 9.5);

      /* Alex: the map, the sheet, the claim, then the money */
      const money = t >= 9;
      vis(el.a0, !money); vis(el.a3, money); op(el.abg, money ? 1 : 0);
      let ring = 0, rs = 1;
      for (const a of [3.40, 4.25]) {
        const k = seg(t, a, .95);
        if (k > 0 && k < 1) { ring = .5 * (1 - k); rs = 1 + 1.9 * OUT(k); }
      }
      op(el.ring, ring); tf(el.ring, `scale(${r4(rs)})`);
      const lf = spring(t - 3.40, 12, .7);
      tf(el.p1, `translate(-50%,calc(-100% - .85em)) translateY(${r4(-.3 * lf)}em) scale(${r4(1 + .07 * lf)})`);
      const ns = IOS(seg(t, 3.55, .45));
      op(el.n0, 1 - ns); tf(el.n0, `translateY(${r4(-.6 * ns)}em)`);
      op(el.n1, ns); tf(el.n1, `translateY(${r4(.6 * (1 - ns))}em)`);
      const sp = IOS(seg(t, 4.20, .65));
      tf(el.sheet, `translateY(${r4(105 * (1 - sp))}%)`);
      el.others.forEach(n => op(n, 1 - .5 * sp));
      tf(el.claim, `scale(${r4(1 - .035 * press(t, 5.35))})`);
      const cl = IOS(seg(t, 5.47, .3));
      op(el.k1, cl); tf(el.k1s, `scale(${r4(.4 + .6 * spring(t - 5.5))})`);

      const kc = spring(t - 13.05, 13, .62);
      tf(el.kc, `scale(${r4(kc)})`);
      const w = IOS(seg(t, 13.3, .5));
      tf(el.kw, `translateX(${r4(-(1 - w) * 100)}%)`); tf(el.kwi, `translateX(${r4((1 - w) * 100)}%)`);
      const v = 12 * OUT(seg(t, 13.2, 1.25)), r1 = clamp(v - 9);
      tf(el.d2, `translateY(${r4(-v)}em)`); tf(el.d1, `translateY(${r4(-r1)}em)`);
      const gapx = (1 - IOS(r1)) * M.dw;
      tf(el.cur, `translateX(${r4(gapx)}px)`); tf(el.amt, `translateX(${r4(-gapx / 2)}px)`);
      tf(el.keep, `scale(${r4(1 + .018 * Math.sin(Math.PI * seg(t, 14.25, .55)))})`);

      /* the finger */
      let to = 0, ts = 1, tx = 0, ty = 0;
      for (const [k, a] of TAPS) {
        if (t > a - .25 && t < a + .5) {
          [tx, ty] = M.tap[k];
          to = t < a ? IOS(seg(t, a - .25, .2)) * .9 : .9 * (1 - IOS(seg(t, a + .12, .3)));
          ts = t < a ? 1.25 - .25 * IOS(seg(t, a - .25, .25)) : 1 - .15 * press(t, a) + .15 * seg(t, a + .12, .3);
        }
      }
      op(el.tap, to); tf(el.tap, `translate(${r4(tx)}px,${r4(ty)}px) scale(${r4(ts)})`);

    }
    return { render, measure };
  }


  /* ---------- Hero: two phones, one story (timeline in seconds) ---------- */
  const DL = 16;
  const STEP = [0, 3.0, 7.0, 11.0];          // captions 1-4
  const FILL = [3.0, 7.0, 11.0, 13.9];       // when each progress bar is full
  const RESET = 15.45;                        // both screens fade back to the start
  const DSTILL = 14.6;                        // reduced motion: the Done beat, both phones
  /* who acts: one phone at a time, the other dims a little. b = both (the Done beat) */
  const ACT = [[2.6, 'a'], [5.0, 'j'], [7.0, 'a'], [8.75, 'j'], [9.85, 'a'], [11.7, 'j'], [12.75, 'a'], [13.9, 'b'], [RESET, 'j']];
  const BB = [7.9, 9.05, 10.15];              // chat: Alex, Jordan, Alex. Each bubble lands on both phones at once
  const TJ = [['post', 1.0], ['ban', 6.2]], TA = [['pin', 3.35], ['claim', 4.85], ['done', 11.45]];
  function level(t, who) {
    let v = who === 'j' ? 1 : 0;
    for (const [a, w] of ACT) {
      if (t < a) break;
      v += ((w === who || w === 'b' ? 1 : 0) - v) * IOS(seg(t, a, .45));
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
      fly: q('.dfly'), caps: qa('.dc'), bars: qa('.dbars b')
    };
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
        ta: { pin: at(el.hot, A.scr), claim: at(el.claim, A.scr), done: at(el.done, A.scr) },
        from, to: at(el.q1, stage), cj: pc(J.p), ca: pc(A.p),
        hj: hs(J), ha: hs(A), w: J.p.offsetWidth
      };
      W.clear();
    }
    /* a point inside a phone, after that phone's scale (around its centre) */
    const scaled = (p, c, s) => [c[0] + s * (p[0] - c[0]), c[1] + s * (p[1] - c[1])];
    const push = (a, b, t0, t, back) => {   // b slides in over a, iOS push
      const k = IOS(seg(t, t0, .6));
      tf(a, `translateX(${r4(-30 * k)}%)`); tf(b, `translateX(${r4(100 * (1 - k))}%)`);
      return k;
    };
    function taps(s, list, pos, t) {
      let to = 0, ts = 1, x = 0, y = 0;
      for (const [k, a] of list) {
        if (t > a - .25 && t < a + .5) {
          [x, y] = pos[k];
          to = t < a ? IOS(seg(t, a - .25, .2)) * .9 : .9 * (1 - IOS(seg(t, a + .12, .3)));
          ts = t < a ? 1.25 - .25 * IOS(seg(t, a - .25, .25)) : 1 - .15 * press(t, a) + .15 * seg(t, a + .12, .3);
        }
      }
      op(s.tap, to); tf(s.tap, `translate(${r4(x)}px,${r4(y)}px) scale(${r4(ts)})`);
    }
    function chat(s, hs, t) {
      let lift = 0;
      s.bbs.forEach((b, i) => {
        const a = BB[i], k = spring(t - a, 16, .78);
        op(b, seg(t, a, .18));
        tf(b, `translateY(${r4((1 - k) * .45)}em) scale(${r4(.88 + .12 * k)})`);
        lift += (1 - IOS(seg(t, a, .42))) * hs[i];
      });
      tf(s.col, `translateY(${r4(lift)}px)`);
      op(s.empty, 1 - IOS(seg(t, BB[0], .3)));
    }
    function pressBtn(b, tp, tc, t, off) {
      const [b0, b1] = btn(b), k = off ? 0 : IOS(seg(t, tc, .3));
      tf(b, `scale(${r4(1 - .035 * press(t, tp))})`); op(b0, 1 - k); op(b1, k);
    }

    function render(t) {
      if (!M || !M.w) measure();
      t = ((t % DL) + DL) % DL;
      const rs = t >= RESET, fade = 1 - IOS(seg(t, RESET, .3)), back = rs ? IOS(seg(t, RESET + .2, .3)) : 1;   // out, then the start screens in: never two screens of text on top of each other
      /* which phone acts */
      const lj = level(t, 'j'), la = level(t, 'a'), sj = .97 + .03 * lj, sa = .97 + .03 * la;
      tf(J.p, `scale(${r4(sj)})`); op(J.p, .85 + .15 * lj);
      tf(A.p, `scale(${r4(sa)})`); op(A.p, .85 + .15 * la);

      /* Jordan: post, banner, chat, receipt */
      pressBtn(el.post, 1.0, 1.12, t, rs);
      const k2 = push(el.j1, el.j2, 6.35, t);
      /* v5.2: Done is not a tap on Jordan's phone, so the receipt fades in (no half-slid frame):
         the chat fades out first, then the receipt fades in. Never two screens of text at once */
      const jo = IOS(seg(t, 11.8, .18)), ji = IOS(seg(t, 11.98, .27));
      op(el.j2, 1 - jo);
      tf(el.j3, `scale(${r4(.97 + .03 * ji)})`);
      if (rs) tf(el.j1, 'translateX(0%)');
      vis(el.j1, k2 < 1 || rs); vis(el.j2, t >= 6.35 && jo < 1 && !rs); vis(el.j3, t >= 11.98);
      op(el.j3, fade * ji); op(el.j1, back);
      const bd = spring(t - 5.0, 12, .72), bu = IOS(seg(t, 6.3, .45));   // v5.2: 0.05 s earlier, the taller banner lands with Claimed
      tf(el.ban, `translateY(${r4(-170 + 170 * bd - 180 * bu)}%)`); vis(el.ban, t > 4.98 && t < 6.9);
      chat(J, M.hj, t);
      tf(el.jok, `scale(${r4(spring(t - 12.15, 13, .62))})`);
      op(el.jmoney, seg(t, 12.3, .2)); tf(el.jmoney, `scale(${r4(.88 + .12 * spring(t - 12.3, 13, .62))})`);
      op(el.jrc, seg(t, 12.5, .3)); tf(el.jrc, `translateY(${r4(.5 * (1 - IOS(seg(t, 12.5, .5))))}em)`);
      taps(J, TJ, M.tj, t);

      /* Alex: map, pin, sheet, claim, chat, done, money */
      const sp = rs ? 0 : IOS(seg(t, 3.5, .6));
      tf(el.sheet, `translateY(${r4(105 * (1 - sp))}%)`);
      el.others.forEach(n => op(n, 1 - .5 * sp));
      let ring = 0, rsz = 1;
      for (const a of [2.5, 2.95]) {
        const k = seg(t, a, .95);
        if (k > 0 && k < 1) { ring = .55 * (1 - k); rsz = 1 + 2.2 * OUT(k); }
      }
      op(el.ring, ring); tf(el.ring, `scale(${r4(rsz)})`);
      const lf = rs ? 0 : spring(t - 2.5, 12, .7);
      tf(el.hot, `translateX(-50%) translateY(${r4(-.3 * lf)}em) scale(${r4(1 + .08 * lf)})`);
      const ns = rs ? 0 : IOS(seg(t, 2.55, .4));
      op(el.m0, 1 - ns); tf(el.m0, `translateY(${r4(-.6 * ns)}em)`);
      op(el.m1, ns); tf(el.m1, `translateY(${r4(.6 * (1 - ns))}em)`);
      pressBtn(el.claim, 4.85, 4.97, t, rs);
      const a2 = push(el.a1, el.a2, 7.1, t), a3 = push(el.a2, el.a3, 12.85, t);
      if (rs) tf(el.a1, 'translateX(0%)');
      vis(el.a1, a2 < 1 || rs); vis(el.a2, t >= 7.1 && a3 < 1 && !rs); vis(el.a3, t >= 12.85);
      op(el.a3, fade); op(el.a1, back);
      chat(A, M.ha, t);
      pressBtn(el.done, 11.45, 11.57, t, false);
      tf(el.kc, `scale(${r4(spring(t - 13.2, 13, .62))})`);
      const w = IOS(seg(t, 13.4, .45));
      tf(el.kw, `translateX(${r4(-(1 - w) * 100)}%)`); tf(el.kwi, `translateX(${r4((1 - w) * 100)}%)`);
      op(el.amoney, seg(t, 13.45, .2)); tf(el.amoney, `scale(${r4(.86 + .14 * spring(t - 13.45, 13, .6))})`);
      op(el.arc, seg(t, 13.65, .3)); tf(el.arc, `translateY(${r4(.5 * (1 - IOS(seg(t, 13.65, .5))))}em)`);
      taps(A, TA, M.ta, t);

      /* the task travels from Jordan's Post button to the Thesis pin on Alex's map */
      let fo = 0, fx = 0, fy = 0, fs = 1;
      if (t > 1.34 && t < 2.8) {   // v5.2: leaves once Posted shows, from above the button
        const e = INOUT(seg(t, 1.5, 1.0)), land = IOS(seg(t, 2.42, .25));
        const p0 = scaled(M.from, M.cj, sj), p1 = scaled(M.to, M.ca, sa);
        const arc = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * .22 * Math.sin(Math.PI * e);
        fx = p0[0] + (p1[0] - p0[0]) * e; fy = p0[1] + (p1[1] - p0[1]) * e - arc;
        fo = seg(t, 1.34, .12) * (1 - land);
        fs = (.55 + .45 * spring(t - 1.34, 14, .7)) * (1 - .65 * land);
      }
      op(el.fly, fo); vis(el.fly, fo > 0);
      tf(el.fly, `translate(${r4(fx)}px,${r4(fy)}px) translate(-50%,-50%) scale(${r4(fs)})`);

      /* caption and progress */
      el.caps.forEach((c, i) => {
        const v = i === 0
          ? (t < 8 ? 1 - IOS(seg(t, STEP[1], .25)) : IOS(seg(t, 15.62, .38)))
          : IOS(seg(t, STEP[i] + .12, .4)) * (1 - IOS(seg(t, i < 3 ? STEP[i + 1] : RESET, .25)));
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
  const howHost = document.querySelector('.hwphone');
  const howFilm = howHost && howHost.querySelector('.scr') ? Film(howHost.querySelector('.scr')) : null;
  const pauseBtn = hero.querySelector('.pause');
  const RM = matchMedia('(prefers-reduced-motion: reduce)');

  const H = { t: 0, paused: false, onScreen: true };
  const W = { t: 0, end: 0, onScreen: false, step: -1 };
  const HOW = [[0, 2.35], [7.35, 11.3], [11.25, 15.6]];

  function show(t) { H.t = t; duo.render(t); }

  let raf = 0, prev = null;
  const heroRuns = () => !RM.matches && !H.paused && H.onScreen && !document.hidden;
  const howRuns = () => howFilm && !RM.matches && W.onScreen && !document.hidden && W.t < W.end;
  function tick(now) {
    raf = 0;
    const dt = prev == null ? 0 : Math.min(.1, (now - prev) / 1000);
    prev = now;
    if (heroRuns()) show((H.t + dt) % DL);
    if (howRuns()) { W.t = Math.min(W.end, W.t + dt); howFilm.render(W.t); }
    if (heroRuns() || howRuns()) raf = requestAnimationFrame(tick);
    else prev = null;
  }
  function wake() { if (!raf && (heroRuns() || howRuns())) { prev = null; raf = requestAnimationFrame(tick); } }

  function setMode() {
    if (pauseBtn) pauseBtn.hidden = RM.matches;
    if (RM.matches) {
      show(DSTILL);
      if (howFilm && W.step >= 0) { W.t = W.end = HOW[W.step][1]; howFilm.render(W.t); }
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
    if (howFilm) {
      new IntersectionObserver(es => { W.onScreen = es[es.length - 1].isIntersecting; wake(); }).observe(howHost);
      const steps = [...document.querySelectorAll('.steps li')];
      const activate = (i, instant) => {
        if (i === W.step) return;
        steps.forEach((li, j) => li.classList.toggle('on', j === i));
        W.step = i;
        const [a, b] = HOW[i];
        W.t = RM.matches || instant ? b : a;
        W.end = b;
        howFilm.render(W.t);
        wake();
      };
      const io = new IntersectionObserver(es => {
        for (const e of es) if (e.isIntersecting) activate(steps.indexOf(e.target));
      }, { rootMargin: '-48% 0px -48% 0px' });
      steps.forEach(li => io.observe(li));
      activate(0, false);
      window.__tbHow = { activate, seek: t => { W.t = t; howFilm.render(t); }, state: W };
    }
  }

  const remeasure = () => { duo.measure(); duo.render(H.t); };
  if ('ResizeObserver' in window) {
    new ResizeObserver(remeasure).observe(duo.stage);
    if (howFilm) new ResizeObserver(() => { howFilm.measure(); howFilm.render(W.t); }).observe(howHost);
  }
  if (document.fonts) document.fonts.ready.then(remeasure);

  window.__tbFilm = {
    len: () => DL, t: () => H.t, mode: () => RM.matches ? 'still' : 'loop',
    seek: t => show(t), paused: () => H.paused, how: window.__tbHow, still: DSTILL, steps: STEP
  };
  setMode();
})();
