'use strict';
(() => {
  const menu = document.querySelector('.compact');
  const close = () => { menu.open = false; };
  document.addEventListener('click', e => {
    if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) close();
  });
  document.addEventListener('focusin', e => {
    if (menu.open && !menu.contains(e.target)) close();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) {
      close();
      menu.querySelector('summary').focus();
    }
  });
  const byId = id => document.getElementById(id);
  if (!byId('money')) return;
  const samples = [...document.querySelectorAll('[data-price]')];
  const money = cents => '$' + (cents / 100).toFixed(2);
  samples.forEach(item => item.addEventListener('click', () => {
    const amount = Number(item.dataset.price) * 100;
    const fee = amount / 5;
    samples.forEach(s => s.setAttribute('aria-pressed', String(item === s)));
    byId('example').textContent = item.dataset.title;
    byId('price').textContent = money(amount);
    byId('fee').textContent = money(fee);
    byId('total').textContent = money(amount + fee);
  }));
  const steps = [...document.querySelectorAll('[data-screen]')];
  const pager = document.querySelector('.pager');
  const phone = document.querySelector('.onphone');
  let current = 0;
  function show(index) {
    current = (index + steps.length) % steps.length;
    const step = steps[current];
    const file = 'img/' + step.dataset.screen;
    steps.forEach(s => s.setAttribute('aria-pressed', String(s === step)));
    byId('night').srcset = file + '-dark.png';
    byId('shot').src = file + '-light.png';
    byId('shot').alt = step.dataset.alt;
    byId('caption').textContent = (current + 1) + ' of ' + steps.length + ' · ' + step.querySelector('strong').textContent;
    phone.textContent = step.querySelector('.stepbody span').textContent;
  }
  steps.forEach((step,i) => step.addEventListener('click', () => show(i)));
  pager.querySelectorAll('button').forEach((btn,i) => btn.addEventListener('click', () => show(current + (i ? 1 : -1))));
  [...samples, ...steps].forEach(item => item.disabled = false);
  show(0);
  pager.hidden = false;
  byId('how').classList.add('tour');
})();
