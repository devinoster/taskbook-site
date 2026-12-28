'use strict';
/* The phone menu: three lines turn into a cross while the sheet drops from the top.
   It is a <details>, so it still opens without this script. */
(() => {
  const root = document.documentElement, menu = document.querySelector('.compact');
  root.classList.add('js');
  if (!menu) return;
  const sum = menu.querySelector('summary'), theme = document.querySelector('meta[name="theme-color"]'), bar = theme && theme.content;
  let timer = 0;
  const on = () => root.classList.contains('menu-on');
  /* keyboard use skips the movement */
  function open(now) {
    clearTimeout(timer);
    menu.open = true;
    root.classList.toggle('menu-now', now);
    menu.offsetWidth;                      // start the drop from the closed position
    root.classList.add('menu-on');
    if (theme) theme.content = '#ffffff';
  }
  function close(now) {
    if (!menu.open) return;
    clearTimeout(timer);
    root.classList.toggle('menu-now', !!now);
    root.classList.remove('menu-on');
    if (theme) theme.content = bar;
    if (now) menu.open = false;
    else timer = setTimeout(() => { menu.open = false; }, 340);
  }
  sum.addEventListener('click', e => {
    e.preventDefault();
    const now = e.detail === 0;
    if (on()) close(now); else open(now);
  });
  document.addEventListener('click', e => {
    if (on() && !sum.contains(e.target) && (!menu.contains(e.target) || e.target.closest('a'))) close();
  });
  document.addEventListener('focusin', e => { if (on() && !menu.contains(e.target)) close(true); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && on()) { close(true); sum.focus(); }
  });
  matchMedia('(max-width:60em)').addEventListener('change', e => { if (!e.matches) close(true); });
  addEventListener('pageshow', e => { if (e.persisted) close(true); });
})();
