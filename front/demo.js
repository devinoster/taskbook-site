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
  const DL = 20;
  const STEP = [0, 3.0, 7.0, 11.2, 14.1];    // captions 1-5
  const FILL = [3.0, 7.0, 11.2, 14.1, 18.4];  // when each progress bar is full
  const RESET = 19.0;                         // both screens fade back to the start
  const DSTILL = 17.5;                        // reduced motion: confirmed and paid, both phones
  /* who acts: one phone at a time, the other shrinks a little */
  const ACT = [[2.6, 'a'], [5.3, 'j'], [7.0, 'a'], [8.75, 'j'], [9.85, 'a'], [12.95, 'j'], [14.9, 'a'], [RESET, 'j']];
  const BB = [7.85, 9.0, 10.15];              // chat: Alex, Jordan, Alex. Each bubble lands on both phones at once
  const TJ = [['post', 1.0], ['ban', 6.2], ['conf', 14.3]], TA = [['card', 3.35], ['claim', 4.7], ['done', 12.2]];
  const CLAIM = 4.82, DONE = 12.32, CHARGE = 12.95, SURE = 14.42;
  const PAID = 15.0, DROP = PAID + .42;       // Alex's last screen, then the $12 lands on the bag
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
    const el = {
      j1: J.s('.j1'), j2: J.s('.j2'), j3: J.s('.j3'), post: J.s('.xpost'), conf: J.s('.xconfirm'), ban: J.s('.dban'),
      js: [J.s('.s0'), J.s('.s1'), J.s('.s2')], q0: J.s('.q0'), q1: J.s('.q1'),
      a1: A.s('.a1'), a2: A.s('.a2'), a4: A.s('.a4'), list: A.s('.lst'), sheet: A.s('.xsheet'),
      fresh: A.s('.new'), others: [...A.scr.querySelectorAll('.oth')], m0: A.s('.xn>span'), m1: A.s('.xn>span+span'),
      claim: A.s('.xclaim'), done: A.s('.xdone'), xsw: A.s('.xsw'), steps: [...A.scr.querySelectorAll('.xs span')],
      mid: A.s('.mid'), spw: A.s('.spw'), rest: A.s('.rest'), c: [A.s('.c0'), A.s('.c1'), A.s('.c2'), A.s('.c3')],
      h: A.s('.h'), bag: A.s('.bag'), amt: A.s('.amt'), sent: A.s('.sent'), f: A.s('.f'),
      clocks: qa('.dsb>span:first-child'), caps: qa('.dc'), bars: qa('.dbars b')
    };
    const W = writer(), { tf, op, vis } = W;
    let M = null;
    function measure() {
      const hs = el.xsw.offsetHeight, hp = el.spw.offsetHeight, up = (p, d) => [p[0], p[1] - d];
      M = {
        hs, hp, w: J.p.offsetWidth, sh: A.scr.offsetHeight, drop: el.others[0].offsetTop - el.fresh.offsetTop,
        tj: { post: at(el.post, J.scr), ban: at(el.ban, J.scr), conf: at(el.conf, J.scr) },
        ta: { card: at(el.fresh, A.scr), claim: up(at(el.claim, A.scr), hs), done: up(at(el.done, A.scr), hp) }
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
    const rise = (n, dt) => { op(n, FADE(seg(dt, 0, .24))); tf(n, `translateY(${r4(1 - glide(dt, .5))}em)`); };

    function render(now) {
      if (!M || !M.w) measure();
      now = ((now % DL) + DL) % DL;
      /* the loop: the last screens fade out, then the first ones fade in. Never both at once */
      const again = now >= RESET + .36, t = again ? 0 : Math.min(now, RESET);
      const fade = again ? FADE(seg(now, RESET + .4, .4)) : 1 - FADE(seg(now, RESET, .32));
      op(J.w, fade); op(A.w, fade);
      tf(J.p, `scale(${r4(.97 + .03 * level(now, 'j'))})`); tf(A.p, `scale(${r4(.97 + .03 * level(now, 'a'))})`);

      /* Jordan: the form, the task page, the alert, the chat, back to the page, confirm */
      down(el.post, t, 1.0);
      const p1 = glide(t - 1.16, .52), p2 = glide(t - 6.38, .52) - glide(t - CHARGE, .52);
      if (p2 > 0) { vis(el.j1, false); over(el.j3, el.j2, p2); }
      else { over(el.j1, el.j3, p1); vis(el.j2, false); }
      swap(el.js, [5.3, 7.4], t);
      const bd = bounce(t - 5.3, .52, .8), bu = glide(t - 6.34, .46);
      tf(el.ban, `translateY(${r4(-170 + 170 * bd - 180 * bu)}%)`); vis(el.ban, t > 5.3 && t < 7.0);
      chat(J, t);
      down(el.conf, t, 14.3); op(el.conf, 1 - FADE(seg(t, SURE, .16)));
      swap([el.q0, el.q1], [SURE], t);
      taps(J, TJ, M.tj, t);

      /* Alex: the list, the new task, its page, claim, chat, mark done, paid */
      const sp = glide(t - 3.5, .54);
      tf(el.sheet, `translateX(${r4(101 * (1 - sp))}%)`); tf(el.list, `translateX(${r4(-30 * sp)}%)`);
      const room = glide(t - 2.3, .46), lf = bounce(t - 2.46, .46, .7);
      el.others.forEach(n => tf(n, `translateY(${r4(-M.drop * (1 - room))}px)`));
      op(el.fresh, FADE(seg(t, 2.46, .16)));
      tf(el.fresh, `scale(${r4((.94 + .06 * lf) * (1 - .03 * press(t, 3.35)))})`);
      swap([el.m0, el.m1], [2.46], t);
      down(el.claim, t, 4.7); down(el.done, t, 12.2);
      const open = glide(t - CLAIM - .04, .46);        // the page makes room for the steps, as in the app
      op(el.xsw, FADE(seg(t, CLAIM + .14, .24)));
      tf(el.mid, `translateY(${r4(-M.hs * (1 - open))}px)`);
      tf(el.rest, `translateY(${r4(-M.hs + (M.hs - M.hp) * open)}px)`);
      op(el.spw, 1 - FADE(seg(t, CLAIM, .12)));
      const st = t >= DONE ? 3 : t >= 7.8 ? 2 : 1;
      el.steps.forEach((n, i) => { const c = i < st ? 'was' : i === st ? 'now' : ''; if (n.className !== c) n.className = c; });
      swap(el.c, [CLAIM, 7.8, DONE], t);
      const a2 = glide(t - 7.1, .52) - glide(t - 11.2, .52);
      over(el.a1, el.a2, a2);
      chat(A, t);
      const clock = t >= 11.2 ? '5:35' : '5:10';
      el.clocks.forEach(n => { if (n.textContent !== clock) n.textContent = clock; });
      taps(A, TA, M.ta, t);

      /* paid: the screen comes up, the $12 drops onto the bag and the bag feels it */
      const up = glide(t - PAID, .5);
      vis(el.a4, up > 0); tf(el.a4, `translateY(${r4(101 * (1 - up))}%)`);
      const fall = seg(t, DROP, .3), hit = t - DROP - .3;
      const hop = hit > 0 ? Math.abs(Math.sin(Math.min(hit / .3, 2) * Math.PI)) * (hit < .3 ? .09 : .025) : 0;
      op(el.amt, FADE(seg(t, DROP, .08)));
      tf(el.amt, `translateY(${r4((-.42 * (1 - fall * fall) - (hit < .6 ? hop * .6 : 0)) * M.sh)}px) rotate(${r4(-14 * (1 - fall))}deg)`);
      const sq = hit > 0 ? Math.exp(-hit * 7) * Math.sin(hit * 20) : 0;
      tf(el.bag, `scale(${r4(1 + .035 * sq)},${r4(1 - .055 * sq)})`);
      rise(el.sent, t - DROP - .5); rise(el.f, t - DROP - .62);

      /* caption and progress */
      const last = el.caps.length - 1;
      el.caps.forEach((c, i) => {
        const out = 1 - FADE(seg(now, i < last ? STEP[i + 1] : RESET, .24));
        const v = i === 0 ? Math.max(out, FADE(seg(now, RESET + .4, .4))) : FADE(seg(now, STEP[i] + .16, .36)) * out;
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
