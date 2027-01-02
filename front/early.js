'use strict';
/* Early access form. It also works without this script: the server then sends people
   to /request-received/ or /try-again/. */
(() => {
  const form = document.querySelector('#signup');
  if (!form) return;
  const el = id => document.getElementById(id);
  const btn = form.querySelector('button'), label = btn.textContent, fail = el('failure'), done = el('success');
  const email = el('join-email'), building = el('join-building'), roles = [...form.querySelectorAll('[name=role]')];
  const role = () => (roles.find(r => r.checked) || {}).value || '';
  form.noValidate = true;
  const rules = {
    email: () => /^[^\s@]+@([a-z0-9-]+\.)*miami\.edu$/i.test(email.value.trim()),
    role: () => role() !== '',
    building: () => building.value !== '',
  };
  const fields = { email: [email], role: roles, building: [building] };
  function check(name) {
    const ok = rules[name](), msg = name + '-error';
    for (const f of fields[name]) {
      const desc = name === 'building' ? ['join-building-help'] : [];
      if (ok) f.removeAttribute('aria-invalid');
      else { f.setAttribute('aria-invalid', 'true'); desc.unshift(msg); }
      if (desc.length) f.setAttribute('aria-describedby', desc.join(' '));
      else f.removeAttribute('aria-describedby');
    }
    el(msg).hidden = ok;
    return ok;
  }
  for (const type of ['input', 'change']) form.addEventListener(type, e => {
    if (e.target.hasAttribute('aria-invalid')) check(e.target.name);
    fail.hidden = true;
  });
  /* if the server can't be reached, the same answers go into an email */
  function byMail() {
    const use = { poster: 'get help', tasker: 'earn', both: 'get help and earn' }[role()];
    el('by-mail').href = 'mailto:support@taskbook.live?subject=' + encodeURIComponent('Early access') +
      '&body=' + encodeURIComponent('I would like early access to Taskbook.\n\nMy UM email: ' + email.value.trim() +
      '\nI want to: ' + use + '\nMy building: ' + building.value + '\nI am 18 or older.');
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const bad = Object.keys(rules).filter(n => !check(n));
    if (bad.length) { fields[bad[0]][0].focus(); return; }
    email.value = email.value.trim();
    fail.hidden = true;
    el('company').value = ''; /* autofill may fill this hidden box, and the server would refuse the request */
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
    const data = new URLSearchParams(new FormData(form));
    btn.disabled = true;
    btn.textContent = 'Sending…';
    btn.setAttribute('aria-busy', 'true');
    let why = navigator.onLine === false ? 'You seem to be offline. Please try again when you’re connected.' : 'Please try again.';
    try {
      const r = await fetch(form.action, { method: 'POST', credentials: 'omit', redirect: 'error',
        body: data, headers: { Accept: 'application/json' }, signal: stop.signal });
      if (r.status === 400) why = 'Check your email address for a typo.';
      if (r.status === 429) why = 'A lot of people are asking right now. Please try again in a minute.';
      if (!r.ok || (await r.json()).received !== true) throw Error();
      form.reset();
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'center' });
    } catch {
      el('why').textContent = why;
      byMail();
      fail.hidden = false;
      fail.focus();
    } finally {
      clearTimeout(timer);
      btn.disabled = false;
      btn.textContent = label;
      btn.removeAttribute('aria-busy');
    }
  });
})();
