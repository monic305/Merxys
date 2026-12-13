/* ============================================================
   Merxys · Buscador público (index.html)
   El visitante no necesita cuenta: busca como en Google.
   ============================================================ */
'use strict';

const state = { q: '', cat: '', city: '' };

/* ---------- Construcción de la interfaz ---------- */
function searchboxHTML(compact) {
  const cities = Store.cities().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  return `
    <span class="sb-ico">${icon('search', compact ? 18 : 20)}</span>
    <input class="sb-input" type="search" name="q" aria-label="¿Qué estás buscando?"
      placeholder="${compact ? 'Buscar en Merxys' : 'Busca “comida en Sogamoso”, portátiles, veterinarias…'}">
    <button type="button" class="sb-clear" aria-label="Borrar búsqueda" hidden>${icon('x', 18)}</button>
    <span class="sb-sep"></span>
    <label class="sb-place" title="Municipio">${icon('pin', 18)}
      <select name="city" aria-label="Municipio"><option value="">Toda Colombia</option>${cities}</select>
    </label>
    <button class="sb-go" aria-label="Buscar">${icon(compact ? 'search' : 'arrowRight', 18)}</button>`;
}

function setupSearchbox(form, compact) {
  form.innerHTML = searchboxHTML(compact);
  const input = form.elements.q, clear = $('.sb-clear', form);
  const sync = () => { clear.hidden = !input.value; };
  input.addEventListener('input', sync);
  clear.onclick = () => { input.value = ''; sync(); input.focus(); };
  form.elements.city.onchange = () => { if (!compact && !input.value.trim()) return; form.requestSubmit(); };
  form.onsubmit = e => {
    e.preventDefault();
    const q = input.value.trim(), city = form.elements.city.value;
    if (!q && !city && !state.cat && !compact) { input.focus(); return; }
    go({ q, city, cat: compact ? state.cat : '' });
  };
}

function renderAuthLinks() {
  const user = Store.session();
  const nav = $('#authLinks');
  if (user) {
    const href = user.role === 'admin' ? 'admin.html' : 'negocio.html';
    nav.innerHTML = `<a class="toplink" href="${href}">Mi panel</a>
      <a href="${href}" class="avatar avatar-text" style="--s:34px" title="${esc(user.name)}">${esc(initials(user.name))}</a>`;
  } else {
    nav.innerHTML = `<a class="toplink" href="registro.html">Registra tu negocio</a>
      <a class="toplink toplink-strong" href="login.html">Iniciar sesión</a>`;
  }
}

function renderHome() {
  const tips = ['comida en Sogamoso', 'portátiles', 'veterinaria', 'ferretería en Sogamoso', 'barbería en Duitama'];
  $('#suggest').innerHTML = tips.map(t => `<button class="suggest-item" data-q="${esc(t)}">${icon('search', 14)}${esc(t)}</button>`).join('');
  $$('#suggest [data-q]').forEach(b => b.onclick = () => go({ q: b.dataset.q, cat: '', city: '' }));

  const counts = Store.stats().porCategoria;
  $('#shortcuts').innerHTML = counts.map(c => `
    <button class="shortcut" data-cat="${c.id}">
      <span class="shortcut-ico">${icon(c.icon, 22)}</span>
      <span class="shortcut-name">${esc(c.name)}</span>
    </button>`).join('');
  $$('#shortcuts [data-cat]').forEach(b => b.onclick = () => go({ q: '', cat: b.dataset.cat, city: '' }));
}

/* ---------- Navegación con URL compartible ---------- */
function go(next, replace) {
  Object.assign(state, next);
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat) p.set('cat', state.cat);
  if (state.city) p.set('ciudad', state.city);
  const url = p.toString() ? '?' + p : location.pathname;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  render();
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.q = p.get('q') || '';
  state.cat = p.get('cat') || '';
  state.city = p.get('ciudad') || '';
}

/* ---------- Resultados ---------- */
function render() {
  const searching = !!(state.q || state.cat || state.city);
  document.body.classList.toggle('is-searching', searching);
  $('#home').hidden = searching;
  $('#results').hidden = !searching;
  for (const form of [$('#searchHome'), $('#searchTop')]) {
    form.elements.q.value = state.q;
    form.elements.city.value = state.city;
    $('.sb-clear', form).hidden = !state.q;
  }
  if (!searching) { document.title = 'Merxys · Encuentra negocios cerca de ti'; return; }

  document.title = `${state.q || Store.category(state.cat)?.name || state.city} · Merxys`;

  // Pestañas de categoría tipo "Todo / Imágenes / Noticias"
  const all = Store.search(state.q, { city: state.city });
  const tabs = [{ id: '', name: 'Todo', icon: 'search' }, ...Store.categories];
  $('#tabs').innerHTML = `<div class="tabs-inner">${tabs.map(t => {
    const n = t.id ? all.filter(r => r.business.category === t.id).length : all.length;
    if (t.id && !n && t.id !== state.cat) return '';
    return `<button class="tab${state.cat === t.id ? ' active' : ''}" data-cat="${t.id}">${icon(t.icon, 16)}${esc(t.name)}${t.id ? `<small>${n}</small>` : ''}</button>`;
  }).join('')}</div>`;
  $$('#tabs [data-cat]').forEach(b => b.onclick = () => go({ cat: b.dataset.cat }));

  const results = state.cat ? all.filter(r => r.business.category === state.cat) : all;
  const where = state.city ? ` en <b>${esc(state.city)}</b>` : '';
  const what = state.q ? ` para <b>“${esc(state.q)}”</b>` : state.cat ? ` en <b>${esc(Store.category(state.cat).name)}</b>` : '';
  $('#resultsMeta').innerHTML = `${results.length} ${results.length === 1 ? 'negocio encontrado' : 'negocios encontrados'}${what}${where}`;

  if (!results.length) {
    $('#resultsList').innerHTML = `<div class="empty">
      <div class="empty-ico">${icon('search', 26)}</div>
      <h3>No encontramos resultados</h3>
      <p>Prueba con otra palabra, revisa la ortografía o busca en toda Colombia.</p>
      <button class="btn btn-soft" id="clearSearch">Limpiar búsqueda</button></div>`;
    $('#clearSearch').onclick = () => go({ q: '', cat: '', city: '' });
    return;
  }

  $('#resultsList').innerHTML = results.map(({ business: b, category: c, products, matched }) => {
    const shown = (matched.length ? matched : products).slice(0, 3);
    return `
    <article class="result">
      ${avatar(b, 44)}
      <div class="result-body">
        <div class="result-top">
          <span class="result-cat">${icon(c.icon, 14)}${esc(c.name)}</span>
          <span class="dot"></span>
          <span>${esc(b.city)}, ${esc(b.dept)}</span>
          <span class="verified" title="Negocio verificado por Merxys">${icon('shield', 14)}Verificado</span>
        </div>
        <h3><button class="result-title" data-open="${b.id}">${esc(b.name)}</button></h3>
        <p class="result-desc">${esc(b.description)}</p>
        ${shown.length ? `<div class="result-products">${shown.map(p => `<span class="pchip${matched.includes(p) ? ' hit' : ''}">${esc(p.name)} <b>${formatCOP(p.price)}</b></span>`).join('')}${products.length > shown.length ? `<span class="pchip more">+${products.length - shown.length}</span>` : ''}</div>` : ''}
        <div class="result-links">
          <a href="tel:+57${esc(b.phone)}">${icon('phone', 15)}Llamar</a>
          <span>${icon('pin', 15)}${esc(b.address)}</span>
          <span>${icon('clock', 15)}${esc(b.hours || 'Horario no indicado')}</span>
        </div>
      </div>
      ${b.photo ? `<button class="result-thumb" data-open="${b.id}" aria-label="Ver ${esc(b.name)}"><img src="${esc(b.photo)}" alt=""></button>` : ''}
    </article>`;
  }).join('');
  $$('#resultsList [data-open]').forEach(el => el.onclick = () => openBusiness(el.dataset.open));
}

/* ---------- Ficha del negocio ---------- */
function productCard(p, cat) {
  const photos = p.photos || [];
  return `<article class="pcard" data-i="0">
    <div class="pcard-media">
      ${photos.length ? photos.map((src, i) => `<img src="${esc(src)}" alt="${esc(p.name)}" ${i ? 'hidden' : ''}>`).join('') : `<span class="pcard-ph">${icon(cat.icon, 28)}</span>`}
      ${photos.length > 1 ? `<button class="pnav prev" aria-label="Anterior">${icon('chevronLeft', 16)}</button><button class="pnav next" aria-label="Siguiente">${icon('chevronRight', 16)}</button><span class="pcount">${photos.length} fotos</span>` : ''}
    </div>
    <div class="pcard-body">
      <span class="pcard-cat">${esc(p.category || 'General')}</span>
      <h4>${esc(p.name)}</h4>
      <p>${esc(p.description)}</p>
      <strong>${formatCOP(p.price)}</strong>
    </div>
  </article>`;
}
function wireGalleries(root) {
  $$('.pcard', root).forEach(card => {
    const imgs = $$('.pcard-media img', card);
    const show = d => { let i = (+card.dataset.i + d + imgs.length) % imgs.length; card.dataset.i = i; imgs.forEach((im, k) => im.hidden = k !== i); };
    $('.prev', card)?.addEventListener('click', () => show(-1));
    $('.next', card)?.addEventListener('click', () => show(1));
  });
}

function openBusiness(id) {
  const b = Store.business(id);
  // Solo negocios verificados; el dueño puede previsualizar el suyo aunque esté en revisión
  if (!b || (b.status !== 'verificado' && Store.session()?.id !== b.ownerId)) return;
  const c = Store.category(b.category);
  const products = Store.products(b.id);
  const types = [...new Set(products.map(p => p.category || 'General'))];
  const wa = '57' + String(b.phone).replace(/\D/g, '');

  const d = Modal.open({
    size: 'lg', bare: true,
    body: `
      <div class="biz">
        <button class="icon-btn biz-close" data-close aria-label="Cerrar">${icon('x')}</button>
        <header class="biz-head">
          ${avatar(b, 72)}
          <div>
            <span class="result-cat">${icon(c.icon, 14)}${esc(c.name)}</span>
            <h2>${esc(b.name)}</h2>
            <p class="muted">${esc(b.city)}, ${esc(b.dept)} <span class="verified">${icon('shield', 14)}Verificado</span></p>
          </div>
        </header>
        <p class="biz-desc">${esc(b.description)}</p>
        <div class="biz-actions">
          <a class="btn btn-primary" href="tel:+57${esc(b.phone)}">${icon('phone', 17)}Llamar</a>
          <a class="btn btn-soft" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>
          <a class="btn btn-soft" href="mailto:${esc(b.email)}">${icon('mail', 17)}Correo</a>
        </div>
        <ul class="biz-info">
          <li>${icon('pin', 18)}<span>${esc(b.address)} · ${esc(b.city)}</span></li>
          <li>${icon('clock', 18)}<span>${esc(b.hours || 'Horario no indicado')}</span></li>
          <li>${icon('phone', 18)}<span>${esc(b.phone)}</span></li>
          <li>${icon('mail', 18)}<span>${esc(b.email)}</span></li>
        </ul>
        <section class="biz-products">
          <div class="biz-products-head">
            <h3>Productos y servicios <span class="muted">${products.length}</span></h3>
            ${types.length > 1 ? `<div class="chips">${['Todos', ...types].map((t, i) => `<button class="chip" aria-pressed="${!i}" data-type="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
          </div>
          <div class="pgrid">${products.length ? products.map(p => productCard(p, c)).join('') : `<p class="muted">Este negocio aún no ha publicado productos.</p>`}</div>
        </section>
      </div>`
  });
  wireGalleries(d);
  $$('[data-type]', d).forEach(chip => chip.onclick = () => {
    $$('[data-type]', d).forEach(x => x.setAttribute('aria-pressed', String(x === chip)));
    const t = chip.dataset.type;
    $$('.pcard', d).forEach((card, i) => card.hidden = t !== 'Todos' && (products[i].category || 'General') !== t);
  });
}

/* ---------- Arranque ---------- */
$$('.mark-slot').forEach(s => s.outerHTML = LOGO);
$('#promoIco').innerHTML = icon('store', 22);
setupSearchbox($('#searchHome'), false);
setupSearchbox($('#searchTop'), true);
renderAuthLinks();
renderHome();
readURL();
render();
window.addEventListener('popstate', () => { readURL(); render(); });
window.addEventListener('scroll', () => $('#topnav').classList.toggle('scrolled', scrollY > 4), { passive: true });

const preview = new URLSearchParams(location.search).get('negocio');
if (preview) openBusiness(preview);
