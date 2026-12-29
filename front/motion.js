'use strict';
/* Home page movement. Things arrive once, then stay put. Nothing is tied to the scroll:
   the page moves with your finger and that is all. Each phone picture still plays its own
   small move while you can see it. With reduced motion on, none of this runs. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  if (!('IntersectionObserver' in window)) return;
  const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

  /* ---------- arrive once ---------- */
  let io = null;
  function arrivals() {
    const list = $$('.how>h2,.how>.intro2,.money h2,.money .intro2,.safe h2,.does h3,.does li,.meet,.sos,.menu h2,.menu .intro2,.jobs li,.menu .tag,.soon h2,.soon p,.soon .btn');
    list.push(...$$('.step'));
    io = new IntersectionObserver(es => {
      let n = 0;
      es.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        io.unobserve(el);
        const wait = Math.min(n++, 5) * 60;
        el.style.transitionDelay = wait + 'ms';
        el.classList.add('in');
        setTimeout(() => { el.classList.remove('rv', 'in'); el.style.transitionDelay = ''; }, wait + 1000);
      });
    }, { rootMargin: '0px 0px -4% 0px' });
    /* anything already on screen stays put */
    const vh = innerHeight;
    list.forEach(el => { if (el.getBoundingClientRect().top > vh * .92) { el.classList.add('rv'); io.observe(el); } });
  }

  /* ---------- the phone pictures ---------- */
  const el = { shots: $$('.shot').map(s => ({ box: s, seen: false })) };
  /* each phone makes its move when you reach it, then rests. The third one throws confetti from its tick, once */
  const loop = q => {
    const on = live && q.seen; q.box.classList.toggle('on', on);
    if (on === !!q.on) return;
    q.on = on;
    if (on) party(q); else { (q.film || []).forEach(a => a.cancel()); q.film = null; }
  };
  function party(q) {
    const bits = [...q.box.querySelectorAll('.cft rect')], k = window.__tbMotion;
    if (!bits.length || !k || !bits[0].animate || $('.demo.paused')) return;
    const steps = Math.round(k.end * 30);
    q.film = bits.map(n => {
      const p = n.dataset.v.split(' ').map(Number), frames = [];
      for (let i = 0; i <= steps; i++) {
        const c = k.confetti(p, i / steps * k.end, .55);   // thrown lower: the tick sits close under the title bar here
        frames.push({ opacity: i === steps ? 0 : c.o, transform: `translate(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px) rotate(${c.r.toFixed(1)}deg) scale(${c.sx.toFixed(3)},${c.sy.toFixed(3)})` });
      }
      return n.animate(frames, { duration: k.end * 1000, delay: 450, fill: 'backwards' });
    });
  }

  const look = (es, far) => es.forEach(e => {
    const q = el.shots.find(x => x.box === e.target);
    if (e.intersectionRatio >= far) q.seen = true; else if (!e.isIntersecting) q.seen = false;
    loop(q);
  });
  const eyes = new IntersectionObserver(es => look(es, .35), { threshold: [0, .35] });
  let live = false;

  function start() {
    if (live) return;
    live = true;
    root.classList.add('mo');
    arrivals();
    el.shots.forEach(q => eyes.observe(q.box));
  }
  function stop() {
    live = false;
    root.classList.remove('mo');
    if (io) io.disconnect();
    eyes.disconnect();
    el.shots.forEach(q => { q.seen = false; q.box.classList.remove('on'); });
    $$('.rv').forEach(n => n.classList.remove('rv', 'in'));
  }
  RM.addEventListener('change', () => RM.matches ? stop() : start());
  if (!RM.matches) start();
})();
