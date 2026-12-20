'use strict';
(() => {
  const menu = document.querySelector('.compact');
  if (!menu) return;   // v5.2: no menu on this page, nothing to wire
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
})();
