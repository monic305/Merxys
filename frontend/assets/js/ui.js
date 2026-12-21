/* ============================================================
   Merxys · UI helpers compartidos (iconos, modal, alertas, toasts)
   ============================================================ */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Iconos (trazo 1.75, estilo lineal) ---------- */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  store: '<path d="M4 4h16l1 5H3z"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 11.5V20h14v-8.5"/><path d="M10 20v-5h4v5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.7 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.9 0 3.6-.6 5-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  upload: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  package: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  tagSmall: '<path d="M12 3H4a1 1 0 0 0-1 1v8l9 9 9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
  // categorías
  belleza: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  comida: '<path d="M4 3v7a3 3 0 0 0 3 3v8"/><path d="M10 3v7a3 3 0 0 1-3 3"/><path d="M7 3v6"/><path d="M17 21V3c-2.2 1-4 3.5-4 7v4h4"/>',
  electricidad: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  electrodomesticos: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M4 7h16"/><circle cx="12" cy="14" r="4"/><path d="M8 4.5h.01M11 4.5h.01"/>',
  tecnologia: '<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  supermercados: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.4a1.5 1.5 0 0 0 1.5 1.1h8.7a1.5 1.5 0 0 0 1.5-1.2L21 8H6"/>',
  ropa: '<path d="M20.4 6.6 16 3a4 4 0 0 1-8 0L3.6 6.6a1 1 0 0 0-.3 1.2l1.4 3a1 1 0 0 0 1.2.5L8 10.5V21h8V10.5l2.1.8a1 1 0 0 0 1.2-.5l1.4-3a1 1 0 0 0-.3-1.2z"/>',
  barreprecios: '<path d="M12 3H4a1 1 0 0 0-1 1v8l9 9 9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  construccion: '<path d="M2 19h20"/><path d="M4 19v-3a8 8 0 0 1 16 0v3"/><path d="M10 8V5h4v3"/><path d="M12 8v5"/>',
  vehiculos: '<path d="M5 17H3v-5l2-5h14l2 5v5h-2"/><path d="M3 12h18"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5"/>',
  agropecuario: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 4 3 4c0 5 4 8 9 8z"/><path d="M12 10c0-4 3-7 9-7 0 5-3 8-9 8"/>',
  inmobiliario: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v12h14V9"/><path d="M10 21v-6h4v6"/>',
  otro: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  veterinarias: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.05Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>'
};
const icon = (name, size = 20, cls = '') =>
  `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;


/* ---------- Formatos ---------- */
const formatCOP = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
const initials = name => String(name || '?').trim().split(/\s+/)
  .filter(w => !/^(el|la|los|las|de|del|y|&|dr\.?|dra\.?)$/i.test(w) && /[a-záéíóúñ0-9]/i.test(w))
  .slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
/** Página web del negocio: solo direcciones http(s) (la API ya lo valida); '' si no hay. */
const webUrl = url => /^https?:\/\/[^\s]+$/i.test(url || '') ? url : '';
/** "https://www.minegocio.com/" -> "www.minegocio.com" (texto visible del enlace). */
const webLabel = url => String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
/** Enlace seguro a la página web: pestaña nueva, sin dar acceso a esta página. */
const webLink = (url, text = webLabel(url)) =>
  webUrl(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(text)}</a>` : '';
const formatDate = iso => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'hace un momento';
  const m = s / 60, h = m / 60, d = h / 24;
  if (m < 60) return `hace ${Math.floor(m)} min`;
  if (h < 24) return `hace ${Math.floor(h)} h`;
  if (d < 2) return 'ayer';
  if (d < 30) return `hace ${Math.floor(d)} días`;
  return formatDate(iso);
}

const STATUS = {
  pendiente: { label: 'Pendiente', cls: 'badge-wait' },
  verificado: { label: 'Verificado', cls: 'badge-ok' },
  rechazado: { label: 'Bloqueado', cls: 'badge-bad' }
};
const badge = status => `<span class="badge ${STATUS[status].cls}"><i></i>${STATUS[status].label}</span>`;

/** Avatar del negocio: logo, foto o iniciales sobre un tono derivado del nombre. */
function avatar(b, size = 40) {
  const src = b.logo || b.photo;
  if (src) return `<span class="avatar" style="--s:${size}px"><img src="${esc(src)}" alt=""></span>`;
  return `<span class="avatar avatar-text" style="--s:${size}px">${esc(initials(b.name))}</span>`;
}

/* ---------- Modal genérico ---------- */
const Modal = (() => {
  let dlg;
  function ensure() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    // El evento 'close' llega después; si ya se abrió otro modal en su lugar, no se toca.
    dlg.addEventListener('close', () => { if (dlg.open) return; dlg.innerHTML = ''; document.body.classList.remove('no-scroll'); });
    document.body.append(dlg);
    return dlg;
  }
  function open({ title = '', subtitle = '', body = '', footer = '', size = 'md', bare = false }) {
    const d = ensure();
    d.className = `modal modal-${size}`;
    d.innerHTML = bare ? body : `
      <header class="modal-head">
        <div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
        <button class="icon-btn" data-close aria-label="Cerrar">${icon('x')}</button>
      </header>
      <div class="modal-body">${body}</div>
      ${footer ? `<footer class="modal-foot">${footer}</footer>` : ''}`;
    $$('[data-close]', d).forEach(b => b.addEventListener('click', close));
    if (!d.open) d.showModal();
    document.body.classList.add('no-scroll');
    d.scrollTop = 0;
    return d;
  }
  function close() { if (dlg?.open) dlg.close(); }
  return { open, close, get el() { return dlg; } };
})();

/* ---------- Diálogos de alerta / confirmación ---------- */
function alertBox({ tone = 'danger', iconName = 'alert', title, message, primary = 'Entendido', secondary, secondaryHref }) {
  return new Promise(resolve => {
    const d = Modal.open({
      size: 'sm', bare: true,
      body: `<div class="alertbox alert-${tone}">
        <div class="alert-icon">${icon(iconName, 28)}</div>
        <h2>${title}</h2>
        <p>${message}</p>
        <div class="alert-actions">
          ${secondary ? (secondaryHref ? `<a class="btn btn-soft" href="${secondaryHref}">${secondary}</a>` : `<button class="btn btn-soft" data-no>${secondary}</button>`) : ''}
          <button class="btn ${tone === 'danger' ? 'btn-primary' : tone === 'success' ? 'btn-dark' : 'btn-dark'}" data-ok>${primary}</button>
        </div>
      </div>`
    });
    $('[data-ok]', d).onclick = () => { Modal.close(); resolve(true); };
    const no = $('[data-no]', d); if (no) no.onclick = () => { Modal.close(); resolve(false); };
    d.addEventListener('close', () => resolve(false), { once: true });
    $('[data-ok]', d).focus();
  });
}
const confirmBox = opts => alertBox({ secondary: 'Cancelar', ...opts });

/* ---------- Nueva categoría (tipo de negocio) ----------
   La usan el administrador y el dueño del negocio. Resuelve con la categoría creada
   ({ id, name, icon… }) o con null si se cancela. */
function categoryDialog() {
  return new Promise(resolve => {
    let created = null;
    const d = Modal.open({
      size: 'sm',
      title: 'Agregar categoría',
      subtitle: 'Si tu tipo de negocio no está en la lista, agrégalo. Quedará disponible en el registro, en los perfiles y en el buscador.',
      body: `<form id="categoryForm" class="stack" novalidate>
        <label class="field"><span>Nombre</span>
          <input class="input" name="name" required maxlength="60" placeholder="Ej. Mascotas"></label>
        <label class="field"><span>Otros nombres <small>· opcional</small></span>
          <input class="input" name="keywords" maxlength="300" placeholder="Ej. tienda de mascotas, accesorios">
          <small>Palabras con las que la gente busca esta categoría. Buscar una de ellas mostrará todos sus negocios.</small></label>
        <p class="form-error" role="alert"></p></form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" form="categoryForm">Agregar</button>`
    });
    d.addEventListener('close', () => resolve(created), { once: true });
    const form = $('#categoryForm', d);
    const err = $('.form-error', form);
    form.elements.name.focus();
    form.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      const name = form.elements.name.value.replace(/\s+/g, ' ').trim();
      const keywords = form.elements.keywords.value.trim();
      if (!name) { err.textContent = 'Escribe el nombre de la categoría.'; return form.elements.name.focus(); }
      const same = Store.categories.find(c => Store.norm(c.name) === Store.norm(name));
      if (same) { err.textContent = `Ya existe la categoría “${same.name}”: elígela en la lista.`; return form.elements.name.focus(); }
      const submit = $('[form=categoryForm]', d);
      submit.disabled = true;
      try { created = await Store.createCategory(name, keywords); }
      catch (e2) { err.textContent = e2.message; return; }
      finally { submit.disabled = false; }
      Modal.close(); // dispara 'close' y resuelve con la categoría creada
    };
  });
}

/* ---------- Toasts ---------- */
function toast(message, tone = 'ok') {
  let wrap = $('.toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; wrap.setAttribute('role', 'status'); document.body.append(wrap); }
  const t = document.createElement('div');
  t.className = `toast toast-${tone}`;
  t.innerHTML = `${icon(tone === 'ok' ? 'check' : tone === 'bad' ? 'x' : 'alert', 18)}<span>${esc(message)}</span>`;
  wrap.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 3200);
}

/* ---------- Imágenes: lee y comprime a dataURL ---------- */
function readImage(file, max = 1000, quality = .8) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Formato no válido'));
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; // fondo blanco para PNG transparentes (JPEG no tiene alfa)
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- Iconos declarativos en HTML: <span data-icon="mail"></span> ---------- */
function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach(el => {
    const svg = icon(el.dataset.icon, +el.dataset.size || 18);
    if (el.tagName === 'SPAN' && !el.textContent.trim()) el.outerHTML = svg;
    else { el.insertAdjacentHTML('afterbegin', svg); el.removeAttribute('data-icon'); }
  });
}

/* ---------- Layout de panel: menú móvil ---------- */
function initShell() {
  const app = $('.app');
  if (!app) return;
  $$('[data-menu]').forEach(b => b.addEventListener('click', () => app.classList.toggle('menu-open')));
  $('.scrim')?.addEventListener('click', () => app.classList.remove('menu-open'));
  $('.side-nav')?.addEventListener('click', e => { if (e.target.closest('a')) app.classList.remove('menu-open'); });
}

/**
 * Menú lateral de los paneles. Cada grupo: { title, action?, items[] }.
 * Item: { href, icon, label, count?, pill?, external? } o { note } para un texto vacío.
 */
function renderSideNav(root, groups) {
  const here = location.hash;
  root.innerHTML = groups.map((g, gi) => `
    <div class="side-group">
      ${g.title ? `<div class="side-title">${esc(g.title)}${g.action ? `<button type="button" data-group-action="${gi}" title="${esc(g.action.label)}" aria-label="${esc(g.action.label)}">${icon(g.action.icon, 16)}</button>` : ''}</div>` : ''}
      ${g.items.map(it => it.note ? `<p class="side-note">${esc(it.note)}</p>` : `
        <a class="side-link${it.href === here ? ' active' : ''}" href="${esc(it.href)}"${it.href === here ? ' aria-current="page"' : ''}${it.external ? ' target="_blank" rel="noopener"' : ''}>
          ${icon(it.icon, 18)}<span>${esc(it.label)}</span>
          ${it.pill ? `<b class="pill">${it.pill}</b>` : it.count != null ? `<small>${it.count}</small>` : ''}
        </a>`).join('')}
    </div>`).join('');
  $$('[data-group-action]', root).forEach(b => b.onclick = groups[b.dataset.groupAction].action.onClick);
}

/** Reinicia la animación de entrada del contenido al cambiar de vista. */
function replayEnter(el) { el.style.animation = 'none'; void el.offsetHeight; el.style.animation = ''; }
const isRecent = iso => Date.now() - new Date(iso) < 2 * 864e5;
