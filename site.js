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
    byId('night').srcset = file + '-dark.webp';
    byId('shot').src = file + '-light.webp';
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
(() => {
  const form = document.querySelector('#signup');
  if (!form) return;
  const one = selector => document.querySelector(selector);
  const controls = [...form.querySelectorAll('[required]')];
  const btn = form.querySelector('button');
  const error = one('#failure');
  const draft = one('#draft');
  const success = one('#success');
  form.noValidate = true;
  function check(field) {
    const invalid = !field.validity.valid ||
      (field.name === 'email' && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(field.value.trim()));
    const fields = field.name === 'role' ? [...form.querySelectorAll('[name=role]')] : [field];
    fields.forEach(f => {
      const desc = f.name === 'building' ? ['join-building-help'] : [];
      if (invalid) {
        f.setAttribute('aria-invalid', 'true');
        desc.push(f.name+'-error');
      } else f.removeAttribute('aria-invalid');
      if (desc.length) f.setAttribute('aria-describedby',desc.join(' '));
      else f.removeAttribute('aria-describedby');
    });
    one('#'+field.name+'-error').hidden = !invalid;
    return !invalid;
  }
  form.addEventListener('input', e => {
    if (e.target.hasAttribute('aria-invalid')) check(e.target);
    error.hidden = true;
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const invalid = controls.filter(field => !check(field));
    if (invalid.length) { invalid[0].focus(); return; }
    if (draft) { draft.tabIndex = -1; draft.focus(); return; }
    error.hidden = true;
    const stop = new AbortController();
    const timeout = setTimeout(() => stop.abort(), 10000);
    const data = new URLSearchParams(new FormData(form));
    btn.disabled = true;
    btn.textContent = 'Requesting…';
    btn.setAttribute('aria-busy','true');
    for (const field of controls) field.disabled = true;
    try {
      const r = await fetch(form.action, { method:'POST', credentials:'omit', redirect:'error',
        body:data, headers:{Accept:'application/json'}, signal:stop.signal });
      if (!r.ok || (await r.json()).received !== true) throw Error();
      form.reset();
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      error.hidden = false;
      error.tabIndex = -1;
      error.focus();
    } finally {
      clearTimeout(timeout);
      btn.disabled = false;
      btn.textContent = 'Request access';
      btn.removeAttribute('aria-busy');
      for (const field of controls) field.disabled = false;
    }
  });
  let drag;
  const screen = one('.device');
  screen.addEventListener('pointerdown', e => {
    drag = e.isPrimary && e.button === 0 ? {x:e.clientX,y:e.clientY,id:e.pointerId} : null;
    if(drag) screen.setPointerCapture(drag.id);
  });
  screen.addEventListener('pointercancel', () => drag = null);
  screen.addEventListener('pointerup', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    drag=null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5*Math.abs(dy)) {
      one(dx < 0 ? '.pager button:last-of-type' : '.pager button:first-of-type').click();
    }
  });
  const receipt = one('.receipt');
  one('.examples').addEventListener('click', e => {
    if(e.target.closest('button')) receipt.classList.add('fresh');
  });
  receipt.addEventListener('animationend', () => receipt.classList.remove('fresh'));
})();
