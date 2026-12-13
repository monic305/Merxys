/* ============================================================
   Merxys · Inicio de sesión y registro
   ============================================================ */
'use strict';

hydrateIcons();

// Si ya hay sesión activa, se envía directo a su panel
const current = Store.session();
if (current && current.status !== 'bloqueado') location.replace(current.role === 'admin' ? 'admin.html' : 'negocio.html');

// Mostrar / ocultar contraseña
$$('.pass-toggle').forEach(btn => {
  const input = btn.parentElement.querySelector('input');
  const paint = () => { btn.innerHTML = icon(input.type === 'password' ? 'eye' : 'eyeOff', 18); };
  paint();
  btn.onclick = () => { input.type = input.type === 'password' ? 'text' : 'password'; paint(); input.focus(); };
});

function showBlocked() {
  return alertBox({
    tone: 'danger', iconName: 'lock',
    title: 'Lo sentimos, tu usuario está bloqueado',
    message: `No pudimos verificar la existencia de tu negocio, por eso tu cuenta fue bloqueada.<br>Para más información comunícate con nosotros al correo <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.`,
    primary: 'Entendido', secondary: 'Escribir a soporte', secondaryHref: `mailto:${SUPPORT_EMAIL}?subject=Cuenta%20bloqueada`
  });
}

/* ---------- Login ---------- */
const loginForm = $('#loginForm');
if (loginForm) {
  const error = $('.form-error', loginForm);
  loginForm.onsubmit = e => {
    e.preventDefault();
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    error.textContent = '';
    if (!email || !password) { error.textContent = 'Escribe tu correo y contraseña.'; return; }
    const res = Store.login(email, password);
    if (res.error === 'blocked') { showBlocked(); return; }
    if (!res.ok) { error.textContent = 'Correo o contraseña incorrectos.'; loginForm.elements.password.select(); return; }
    location.href = res.user.role === 'admin' ? 'admin.html' : 'negocio.html';
  };

  const demos = [
    ['Administrador', 'admin@merxys.co', 'admin123'],
    ['Negocio verificado', 'tecno@demo.co', 'demo123'],
    ['Negocio en revisión', 'gamer@demo.co', 'demo123'],
    ['Usuario bloqueado', 'bloqueado@demo.co', 'demo123']
  ];
  $('#demoList').innerHTML = demos.map(([t, m, p]) => `<button type="button" data-m="${m}" data-p="${p}"><b>${t}</b><span>${m}</span></button>`).join('');
  $$('#demoList button').forEach(b => b.onclick = () => {
    loginForm.elements.email.value = b.dataset.m;
    loginForm.elements.password.value = b.dataset.p;
    loginForm.requestSubmit();
  });

  if (new URLSearchParams(location.search).has('bloqueado')) showBlocked();
}

/* ---------- Registro en dos pasos ---------- */
const regForm = $('#registerForm');
if (regForm) {
  $('#catSelect').append(...Store.categories.map(c => new Option(c.name, c.id)));
  $('#deptSelect').append(...Store.departments.map(d => new Option(d, d)));
  const steps = $$('.form-step', regForm);
  const show = n => {
    steps.forEach(s => s.hidden = s.dataset.step !== String(n));
    $$('.step').forEach(s => s.classList.toggle('on', +s.dataset.step <= n));
    steps[n - 1].querySelector('input,select,textarea')?.focus();
  };
  const validate = fieldset => {
    const err = $('.form-error', fieldset);
    err.textContent = '';
    for (const el of $$('input,select,textarea', fieldset)) {
      if (!el.checkValidity() || !el.value.trim()) {
        const label = el.closest('.field')?.querySelector('span')?.textContent || 'Este campo';
        err.textContent = el.type === 'email' && el.value ? 'Escribe un correo válido.'
          : el.name === 'password' && el.value ? 'La contraseña debe tener mínimo 6 caracteres.'
          : `Completa: ${label}.`;
        el.focus();
        return false;
      }
    }
    const f = regForm.elements;
    if (fieldset.dataset.step === '1') {
      if (!/^\d{6,12}$/.test(f.cedula.value)) { err.textContent = 'La cédula debe tener solo números (6 a 12 dígitos).'; f.cedula.focus(); return false; }
      if (!/^3\d{9}$/.test(f.phone.value)) { err.textContent = 'Escribe un celular colombiano de 10 dígitos.'; f.phone.focus(); return false; }
    } else if (!/^\d{6,12}-?\d?$/.test(f.nit.value.replace(/\./g, ''))) { err.textContent = 'Revisa el NIT (ej. 900123456-7).'; f.nit.focus(); return false; }
    return true;
  };
  $('[data-next]', regForm).onclick = () => validate(steps[0]) && show(2);
  $('[data-prev]', regForm).onclick = () => show(1);
  regForm.onsubmit = async e => {
    e.preventDefault();
    if (!validate(steps[0])) return show(1);
    if (!validate(steps[1])) return;
    const data = Object.fromEntries(new FormData(regForm));
    for (const k in data) data[k] = String(data[k]).trim();
    const res = Store.register(data);
    if (!res.ok) { $('.form-error', steps[1]).textContent = res.error; return; }
    await alertBox({
      tone: 'success', iconName: 'check',
      title: '¡Tu negocio fue registrado!',
      message: 'Un administrador verificará tus datos. Mientras tanto ya puedes entrar a tu panel y subir tus productos.',
      primary: 'Ir a mi panel'
    });
    location.href = 'negocio.html';
  };
}
