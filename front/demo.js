'use strict';
/* Taskbook demo, with the app's real screens. Hero: two phones side by side (Jordan needs help, Alex earns), one clock.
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

  /* ---------- Hero: two phones, one story (timeline in seconds). The screens are the app's own ---------- */
  const DL = 21.2;
  const STEP = [0, 3.0, 7.0, 12.3, 15.2];     // captions 1-5
  const FILL = [3.0, 7.0, 12.3, 15.2, 19.6];  // when each progress bar is full
  const RESET = 20.2;                         // both screens fade back to the start
  const DSTILL = 18.7;                        // reduced motion: confirmed and paid, both phones
  /* who acts: one phone at a time, the other shrinks a little */
  const ACT = [[2.6, 'a'], [5.2, 'j'], [7.0, 'a'], [9.85, 'j'], [10.95, 'a'], [14.0, 'j'], [16.0, 'a'], [RESET, 'j']];
  const BB = [8.95, 10.1, 11.25];             // chat: Alex, Jordan, Alex. Each bubble lands on both phones at once
  const TJ = [['post', 1.0], ['msg', 6.25], ['conf', 15.4]], TA = [['card', 3.35], ['claim', 4.7], ['start', 7.35], ['done', 13.05]];
  /* what changes a screen: Claim, Jordan's page hears of it, Start, Done, the charge, Confirm, and the pay */
  const CLAIM = 4.82, HEARD = 5.2, START = 7.47, DONE = 13.17, CHARGE = 14.0, SURE = 15.52, PAID = 16.1, DROP = PAID + .42;
  function level(t, who) {
    let v = who === 'j' ? 1 : 0;
    for (const [a, w] of ACT) {
      if (t < a) break;
      v += ((w === who ? 1 : 0) - v) * glide(t - a, .6);
    }
    return v;
  }

  function Duo(root) {
    const stage = root.querySelector('.dstage');
    const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
    const side = c => {
      const p = q(c + ' .dph'), scr = p.querySelector('.dscr'), s = x => scr.querySelector(x);
      return { p, scr, s, w: s('.xw'), bbs: [...scr.querySelectorAll('.bb')], tap: s('.dtap') };
    };
    const J = side('.dj'), A = side('.da');
    const ks = (s, c) => [0, 1, 2].map(i => s(c + '.k' + i));
    const star = S => ({ el: S.s('.xstar'), h: ks(S.s, '.h'), say: ks(S.s, '.say'), f: ks(S.s, '.f') });
    const el = {
      j1: J.s('.j1'), j2: J.s('.j2'), j3: J.s('.j3'), jp: J.s('.jp'), js: star(J), ck: ks(J.s, '.ck>').slice(0, 2),
      post: J.s('.xpost'), msg: J.s('.xmsg'), conf: J.s('.xconfirm'),
      dash: J.s('.b-dash'), jpaper: J.s('.b-paper'), jcolor: J.s('.b-color'),
      a0: A.s('.a0'), a1: A.s('.a1'), a2: A.s('.a2'), busy: A.s('.ast'), as: star(A), list: A.s('.lst'), sheet: A.s('.xsheet'),
      fresh: A.s('.new'), others: [...A.scr.querySelectorAll('.oth')], m0: A.s('.xn>span'), m1: A.s('.xn>span+span'),
      claim: A.s('.xclaim'), start: A.s('.xstart'), done: A.s('.xdone'),
      mint: A.s('.mint'), bag: A.s('.bag'), acolor: A.s('.b-color'), marks: A.s('.b-marks'), wait: A.s('.a-wait'), sent: A.s('.a-sent'),
      clocks: qa('.dsb>span:first-child'), caps: qa('.dc'), bars: qa('.dbars b')
    };
    const W = writer(), { tf, op, vis } = W;
    let M = null;
    function measure() {
      M = {
        w: J.p.offsetWidth, sh: A.scr.offsetHeight, drop: el.others[0].offsetTop - el.fresh.offsetTop,
        tj: { post: at(el.post, J.scr), msg: at(el.msg, J.scr), conf: at(el.conf, J.scr) },
        ta: { card: at(el.fresh, A.scr), claim: at(el.claim, A.scr), start: at(el.start, A.scr), done: at(el.done, A.scr) }
      };
      W.clear();
    }
    /* b slides in over a, like the app; k runs 0 to 1, and back to 0 when b is closed again */
    const over = (a, b, k) => { tf(a, `translateX(${r4(-30 * k)}%)`); tf(b, `translateX(${r4(101 * (1 - k))}%)`); vis(a, k < 1); vis(b, k > 0); };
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
    const chat = (s, t) => s.bbs.forEach((b, i) => {
      const k = bounce(t - BB[i], .42, .78);
      op(b, FADE(seg(t, BB[i], .18)));
      tf(b, `translateY(${r4((1 - k) * .7)}em) scale(${r4(.86 + .14 * k)})`);
    });
    const down = (b, t, a) => tf(b, `scale(${r4(1 - .04 * press(t, a))})`);
    /* one text gives way to the next: the old one is gone before the new one arrives */
    const swap = (list, times, t) => list.forEach((n, i) => {
      const a = i ? FADE(seg(t, times[i - 1] + .14, .22)) : 1, b = i < times.length ? 1 - FADE(seg(t, times[i], .14)) : 1;
      op(n, a * b);
    });
    const out = (t, a) => 1 - FADE(seg(t, a, .14)), come = (t, a) => FADE(seg(t, a + .14, .22));
    const words = (s, times, t) => { swap(s.h, times, t); swap(s.say, times, t); swap(s.f, times, t); };
    /* the drawing is filled in from the left, as in the app */
    const wipe = (n, k) => { op(n, k > 0 ? 1 : 0); tf(n, `translateX(${r4(-100 * (1 - k))}%)`); tf(n.firstElementChild, `translateX(${r4(100 * (1 - k))}%)`); };
    const run = (t, a, d) => 1 - (1 - seg(t, a, d)) ** 2;

    function render(now) {
      if (!M || !M.w) measure();
      now = ((now % DL) + DL) % DL;
      /* the loop: the last screens fade out, then the first ones fade in. Never both at once */
      const again = now >= RESET + .36, t = again ? 0 : Math.min(now, RESET);
      const fade = again ? FADE(seg(now, RESET + .4, .4)) : 1 - FADE(seg(now, RESET, .32));
      op(J.w, fade); op(A.w, fade);
      tf(J.p, `scale(${r4(.97 + .03 * level(now, 'j'))})`); tf(A.p, `scale(${r4(.97 + .03 * level(now, 'a'))})`);

      /* Jordan: the form, posted, claimed, the chat, did it arrive, confirmed */
      down(el.post, t, 1.0); down(el.msg, t, 6.25); down(el.conf, t, 15.4);
      const p1 = glide(t - 1.16, .52), p2 = glide(t - 6.42, .52) - glide(t - CHARGE, .52);
      if (p2 > 0) { vis(el.j1, false); over(el.j3, el.j2, p2); }
      else { over(el.j1, el.j3, p1); vis(el.j2, false); }
      words(el.js, [HEARD, 12.6], t);                       // the third one waits behind the chat
      wipe(el.dash, run(t, 1.5, .9) * (t < HEARD + .4 ? 1 : 0));
      op(el.jpaper, FADE(seg(t, HEARD + .1, .28))); wipe(el.jcolor, run(t, CHARGE + .4, .7));
      op(el.js.el, out(t, SURE)); op(el.jp, come(t, SURE));
      swap(el.ck, [START], t);
      chat(J, t);
      taps(J, TJ, M.tj, t);

      /* Alex: the list, the new task, claimed, started, the chat, dropped off, paid */
      const sp = glide(t - 3.5, .54);
      tf(el.sheet, `translateX(${r4(101 * (1 - sp))}%)`); tf(el.list, `translateX(${r4(-30 * sp)}%)`);
      const room = glide(t - 2.3, .46), lf = bounce(t - 2.46, .46, .7);
      el.others.forEach(n => tf(n, `translateY(${r4(-M.drop * (1 - room))}px)`));
      op(el.fresh, FADE(seg(t, 2.46, .16)));
      tf(el.fresh, `scale(${r4((.94 + .06 * lf) * (1 - .03 * press(t, 3.35)))})`);
      swap([el.m0, el.m1], [2.46], t);
      down(el.claim, t, 4.7); down(el.start, t, 7.35); down(el.done, t, 13.05);
      op(el.a1, out(t, CLAIM));
      op(el.as.el, t < 10 ? come(t, CLAIM) * out(t, START) : come(t, DONE));
      op(el.busy, come(t, START) * out(t, DONE));
      over(el.a0, el.a2, glide(t - 8.2, .52) - glide(t - 12.3, .52));
      chat(A, t);
      words(el.as, [10, PAID], t);                          // the second one waits behind the chat
      wipe(el.acolor, run(t, DONE + .3, .7));
      const clock = t >= 12.3 ? '5:35' : '5:10';
      el.clocks.forEach(n => { if (n.textContent !== clock) n.textContent = clock; });
      taps(A, TA, M.ta, t);

      /* paid: the page turns mint, the $12 drops onto the bag and the bag feels it */
      op(el.mint, FADE(seg(t, PAID, .4))); op(el.wait, out(t, PAID));
      const fall = seg(t, DROP, .3), hit = t - DROP - .3;
      const hop = hit > 0 ? Math.abs(Math.sin(Math.min(hit / .3, 2) * Math.PI)) * (hit < .3 ? .09 : .025) : 0;
      op(el.sent, FADE(seg(t, DROP, .08)));
      tf(el.sent, `translateY(${r4((-.42 * (1 - fall * fall) - (hit < .6 ? hop * .6 : 0)) * M.sh)}px) rotate(${r4(-14 * (1 - fall))}deg)`);
      const sq = hit > 0 ? Math.exp(-hit * 7) * Math.sin(hit * 20) : 0;
      tf(el.bag, `scale(${r4(1 + .035 * sq)},${r4(1 - .055 * sq)})`); op(el.marks, FADE(seg(hit, 0, .2)));

      /* caption and progress */
      const last = el.caps.length - 1;
      el.caps.forEach((c, i) => {
        const gone = 1 - FADE(seg(now, i < last ? STEP[i + 1] : RESET, .24));
        const v = i === 0 ? Math.max(gone, FADE(seg(now, RESET + .4, .4))) : FADE(seg(now, STEP[i] + .16, .36)) * gone;
        op(c, v); tf(c, `translateY(${r4((1 - v) * .3)}em)`);
      });
      el.bars.forEach((b, i) => {
        tf(b, `scaleX(${r4(clamp((t - STEP[i]) / (FILL[i] - STEP[i])))})`); op(b, again ? 0 : fade);
      });
    }
    return { render, measure, stage };
  }
  /* ---------- wiring ---------- */
  const duo = Duo(hero);
  const pauseBtn = hero.querySelector('.pause');
  const RM = matchMedia('(prefers-reduced-motion: reduce)');

  const H = { t: 0, paused: false, onScreen: !('IntersectionObserver' in window) };

  function show(t) { H.t = t; duo.render(t); }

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

  const remeasure = () => { duo.measure(); duo.render(H.t); };
  if ('ResizeObserver' in window) {
    new ResizeObserver(remeasure).observe(duo.stage);
  }
  if (document.fonts) document.fonts.ready.then(remeasure);

  window.__tbFilm = {
    len: () => DL, t: () => H.t, mode: () => RM.matches ? 'still' : 'loop',
    seek: t => show(t), paused: () => H.paused, still: DSTILL, steps: STEP
  };
  setMode();
})();
