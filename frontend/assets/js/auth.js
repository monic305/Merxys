/* ============================================================
   Merxys · Inicio de sesión y registro (login.html, registro.html)
   ============================================================ */
'use strict';

hydrateIcons();

// Si ya hay sesión activa, se envía directo a su panel
const current = Store.session();
if (current) location.replace(current.role === 'admin' ? 'admin.html' : 'negocio.html');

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

/** Deshabilita el botón mientras se espera al servidor (evita envíos dobles). */
async function busy(button, task) {
  button.disabled = true;
  try { return await task(); } finally { button.disabled = false; }
}

/* ---------- Login ---------- */
const loginForm = $('#loginForm');
if (loginForm) {
  const error = $('.form-error', loginForm);
  const submit = $('button:not([type=button])', loginForm);
  loginForm.onsubmit = e => {
    e.preventDefault();
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    error.textContent = '';
    if (!email || !password) { error.textContent = 'Escribe tu correo y contraseña.'; return; }
    busy(submit, async () => {
      const res = await Store.login(email, password);
      if (res.error === 'blocked') { showBlocked(); return; }
      if (res.error === 'invalid') { error.textContent = 'Correo o contraseña incorrectos.'; loginForm.elements.password.select(); return; }
      if (!res.ok) { error.textContent = res.message; return; }
      location.href = res.user.role === 'admin' ? 'admin.html' : 'negocio.html';
    });
  };

  // Accesos rápidos de demostración: solo en el entorno local (datos ficticios del seed)
  if (IS_LOCAL) {
    const demos = [
      ['Administrador', 'admin@merxys.co', 'admin1234'],
      ['Negocio verificado', 'tecno@demo.co', 'demo1234'],
      ['Negocio en revisión', 'gamer@demo.co', 'demo1234'],
      ['Usuario bloqueado', 'bloqueado@demo.co', 'demo1234']
    ];
    $('#demoList').innerHTML = demos.map(([t, m, p]) => `<button type="button" data-m="${m}" data-p="${p}"><b>${t}</b><span>${m}</span></button>`).join('');
    $$('#demoList button').forEach(b => b.onclick = () => {
      loginForm.elements.email.value = b.dataset.m;
      loginForm.elements.password.value = b.dataset.p;
      loginForm.requestSubmit();
    });
  } else {
    $('#demoList')?.closest('.demo')?.remove();
  }

  if (new URLSearchParams(location.search).has('bloqueado')) showBlocked();
}

/* ---------- Registro en dos pasos ---------- */
const regForm = $('#registerForm');
if (regForm) {
  const f = regForm.elements;
  // Tipos de negocio desde la API (incluye los que agregue el administrador)
  Store.loadCategories().then(cats => $('#catSelect').append(...cats.map(c => new Option(c.name, c.id))));

  // Departamento -> solo sus municipios (datos DIVIPOLA servidos por la API)
  const deptSelect = $('#deptSelect'), munSelect = $('#munSelect');
  Store.departments()
    .then(deps => { deptSelect.options[0].textContent = 'Selecciona'; deptSelect.append(...deps.map(d => new Option(d.name, d.code))); })
    .catch(() => { deptSelect.options[0].textContent = 'No se pudo cargar'; toast('No pudimos cargar los departamentos. Recarga la página.', 'bad'); });
  deptSelect.onchange = async () => {
    munSelect.disabled = true;
    munSelect.replaceChildren(new Option(deptSelect.value ? 'Cargando…' : 'Primero elige el departamento', ''));
    if (!deptSelect.value) return;
    try {
      const muns = await Store.municipalities(deptSelect.value);
      munSelect.replaceChildren(new Option('Selecciona', ''), ...muns.map(m => new Option(m.name, m.code)));
      munSelect.disabled = false;
    } catch { munSelect.options[0].textContent = 'No se pudo cargar'; }
  };

  const steps = $$('.form-step', regForm);
  const show = n => {
    steps.forEach(s => s.hidden = s.dataset.step !== String(n));
    $$('.step').forEach(s => s.classList.toggle('on', +s.dataset.step <= n));
    steps[n - 1].querySelector('input,select,textarea')?.focus();
  };
  /* Tipo de persona: cada una ve y envía solo sus campos.
     Persona natural: nombre completo + cédula. Persona jurídica: razón social + NIT. */
  const identity = $('#identity');
  const syncPerson = () => {
    const person = f.role.value; // '' hasta que elija
    identity.hidden = !person;
    $$('[data-person]', regForm).forEach(field => {
      const active = field.dataset.person === person;
      field.hidden = !active;
      $$('input', field).forEach(i => i.disabled = !active); // los deshabilitados no se validan ni se envían
    });
    const juridica = person === 'PERSONA_JURIDICA';
    $('#lockNote').textContent = juridica
      ? 'El NIT se usa para verificar tu empresa y no podrá modificarse después.'
      : 'Tu cédula se usa para verificar tu negocio y no podrá modificarse después.';
  };
  $$('input[name=role]', regForm).forEach(r => r.addEventListener('change', () => {
    syncPerson();
    $('.form-error', steps[0]).textContent = '';
    $('[data-person]:not([hidden]) input', regForm)?.focus();
  }));
  syncPerson();

  // Validación en el navegador para ayudar al usuario; el backend vuelve a validar todo.
  const validate = fieldset => {
    const err = $('.form-error', fieldset);
    err.textContent = '';
    for (const el of $$('input,select,textarea', fieldset)) {
      if (el.disabled) continue;
      if (!el.checkValidity() || (el.required && !el.value.trim())) {
        const label = el.closest('.field')?.querySelector('span')?.textContent || 'Este campo';
        err.textContent = el.type === 'radio' ? 'Elige si te registras como persona natural o persona jurídica.'
          : el.type === 'email' && el.value ? 'Escribe un correo válido.'
          : el.name === 'password' && el.value ? 'La contraseña debe tener mínimo 8 caracteres.'
          : `Completa: ${label}.`;
        el.focus();
        return false;
      }
    }
    if (fieldset.dataset.step === '1') {
      if (!f.documentNumber.disabled && !/^\d{6,12}$/.test(f.documentNumber.value)) { err.textContent = 'La cédula debe tener solo números (6 a 12 dígitos).'; f.documentNumber.focus(); return false; }
      if (!f.nit.disabled && !/^\d{6,12}-?\d?$/.test(f.nit.value.replace(/[.\s]/g, ''))) { err.textContent = 'Revisa el NIT (ej. 900123456-7).'; f.nit.focus(); return false; }
      if (!/^3\d{9}$/.test(f.phone.value)) { err.textContent = 'Escribe un celular colombiano de 10 dígitos.'; f.phone.focus(); return false; }
    }
    return true;
  };
  $('[data-next]', regForm).onclick = () => validate(steps[0]) && show(2);
  $('[data-prev]', regForm).onclick = () => show(1);
  regForm.onsubmit = e => {
    e.preventDefault();
    if (!validate(steps[0])) return show(1);
    if (!validate(steps[1])) return;
    const data = Object.fromEntries(new FormData(regForm));
    for (const k in data) if (k !== 'password') data[k] = String(data[k]).trim();
    busy($('button:not([type=button])', steps[1]), async () => {
      const res = await Store.register(data);
      if (!res.ok) { $('.form-error', steps[1]).textContent = res.error; return; }
      await alertBox({
        tone: 'success', iconName: 'check',
        title: '¡Tu negocio fue registrado!',
        message: 'Un administrador verificará tus datos. Mientras tanto ya puedes entrar a tu panel y subir tus productos.',
        primary: 'Ir a mi panel'
      });
      location.href = 'negocio.html';
    });
  };
}
