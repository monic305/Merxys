/* ============================================================
   Merxys · Buscador público (index.html)
   El visitante no necesita cuenta: busca como en Google.
   ============================================================ */
'use strict';

// place: 'd:15' (todo un departamento) o 'm:15759' (un municipio), códigos DIVIPOLA
const state = { q: '', cat: '', place: '' };
const placeNames = new Map(); // 'm:15759' -> 'Sogamoso'

/** Filtro de ubicación: departamentos y municipios que tienen negocios publicados. */
async function loadPlaces() {
  try {
    const deps = await Store.places();
    const html = deps.map(d => {
      placeNames.set('d:' + d.code, d.name);
      d.municipalities.forEach(m => placeNames.set('m:' + m.code, m.name));
      return `<optgroup label="${esc(d.name)}">
        <option value="d:${d.code}">Todo ${esc(d.name)}</option>
        ${d.municipalities.map(m => `<option value="m:${m.code}">${esc(m.name)}</option>`).join('')}
      </optgroup>`;
    }).join('');
    for (const form of [$('#searchHome'), $('#searchTop')]) {
      form.elements.place.insertAdjacentHTML('beforeend', html);
      form.elements.place.value = state.place;
    }
  } catch { /* sin conexión: se puede buscar en toda Colombia */ }
}

/* ---------- Construcción de la interfaz ---------- */
function searchboxHTML(compact) {
  return `
    <span class="sb-ico">${icon('search', compact ? 18 : 20)}</span>
    <input class="sb-input" type="search" name="q" aria-label="¿Qué estás buscando?"
      placeholder="${compact ? 'Buscar en Merxys' : 'Busca “comida en Sogamoso”, portátiles, veterinarias…'}">
    <button type="button" class="sb-clear" aria-label="Borrar búsqueda" hidden>${icon('x', 18)}</button>
    <span class="sb-sep"></span>
    <label class="sb-place" title="Ubicación">${icon('pin', 18)}
      <select name="place" aria-label="Departamento o municipio"><option value="">Toda Colombia</option></select>
    </label>
    <button class="sb-go" aria-label="Buscar">${icon(compact ? 'search' : 'arrowRight', 18)}</button>`;
}

function setupSearchbox(form, compact) {
  form.innerHTML = searchboxHTML(compact);
  const input = form.elements.q, clear = $('.sb-clear', form);
  const sync = () => { clear.hidden = !input.value; };
  input.addEventListener('input', sync);
  clear.onclick = () => { input.value = ''; sync(); input.focus(); };
  form.elements.place.onchange = () => { if (!compact && !input.value.trim()) return; form.requestSubmit(); };
  form.onsubmit = e => {
    e.preventDefault();
    const q = input.value.trim(), place = form.elements.place.value;
    if (!q && !place && !state.cat && !compact) { input.focus(); return; }
    go({ q, place, cat: compact ? state.cat : '' });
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
  $$('#suggest [data-q]').forEach(b => b.onclick = () => go({ q: b.dataset.q, cat: '', place: '' }));

  $('#shortcuts').innerHTML = Store.categories.map(c => `
    <button class="shortcut" data-cat="${c.id}">
      <span class="shortcut-ico">${icon(c.icon, 22)}</span>
      <span class="shortcut-name">${esc(c.name)}</span>
    </button>`).join('');
  $$('#shortcuts [data-cat]').forEach(b => b.onclick = () => go({ q: '', cat: b.dataset.cat, place: '' }));
}

/* ---------- Navegación con URL compartible ---------- */
function go(next, replace) {
  Object.assign(state, next);
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat) p.set('cat', state.cat);
  if (state.place) p.set('lugar', state.place);
  const url = p.toString() ? '?' + p : location.pathname;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  render();
}
function readURL() {
  const p = new URLSearchParams(location.search);
  state.q = p.get('q') || '';
  state.cat = p.get('cat') || '';
  state.place = /^(d:\d{2}|m:\d{5})$/.test(p.get('lugar') || '') ? p.get('lugar') : '';
}

/* ---------- Resultados ---------- */
let lastRequest = 0; // descarta respuestas viejas si el usuario busca de nuevo antes de que lleguen

async function render() {
  const searching = !!(state.q || state.cat || state.place);
  document.body.classList.toggle('is-searching', searching);
  $('#home').hidden = searching;
  $('#results').hidden = !searching;
  for (const form of [$('#searchHome'), $('#searchTop')]) {
    form.elements.q.value = state.q;
    form.elements.place.value = state.place;
    $('.sb-clear', form).hidden = !state.q;
  }
  if (!searching) { document.title = 'Merxys · Encuentra negocios cerca de ti'; return; }

  const placeName = placeNames.get(state.place) || '';
  document.title = `${state.q || Store.category(state.cat)?.name || placeName} · Merxys`;
  const request = ++lastRequest;
  $('#resultsMeta').textContent = 'Buscando…';

  let data;
  try {
    const [kind, code] = state.place.split(':');
    data = await Store.search(state.q, {
      departmentCode: kind === 'd' ? code : undefined,
      municipalityCode: kind === 'm' ? code : undefined,
      categoryId: state.cat || undefined
    });
  } catch (e) {
    if (request !== lastRequest) return;
    $('#tabs').innerHTML = '';
    $('#resultsMeta').textContent = '';
    $('#resultsList').innerHTML = `<div class="empty"><div class="empty-ico">${icon('alert', 26)}</div><h3>No pudimos buscar</h3><p>${esc(e.message)}</p></div>`;
    return;
  }
  if (request !== lastRequest) return;

  // Pestañas de categoría tipo "Todo / Imágenes / Noticias" (conteos calculados por la API)
  const counts = data.categoryCounts;
  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = [{ id: '', name: 'Todo', icon: 'search' }, ...Store.categories];
  $('#tabs').innerHTML = `<div class="tabs-inner">${tabs.map(t => {
    const n = t.id ? counts[t.id] || 0 : totalAll;
    if (t.id && !n && t.id !== state.cat) return '';
    return `<button class="tab${state.cat === t.id ? ' active' : ''}" data-cat="${t.id}">${icon(t.icon, 16)}${esc(t.name)}${t.id ? `<small>${n}</small>` : ''}</button>`;
  }).join('')}</div>`;
  $$('#tabs [data-cat]').forEach(b => b.onclick = () => go({ cat: b.dataset.cat }));

  const results = data.results;
  const whereName = placeName || data.place; // filtro elegido o lugar escrito ("comida en Sogamoso")
  const where = whereName ? ` en <b>${esc(whereName)}</b>` : '';
  const what = state.q ? ` para <b>“${esc(state.q)}”</b>` : state.cat ? ` en <b>${esc(Store.category(state.cat).name)}</b>` : '';
  $('#resultsMeta').innerHTML = `${data.total} ${data.total === 1 ? 'negocio encontrado' : 'negocios encontrados'}${what}${where}`;

  if (!results.length) {
    $('#resultsList').innerHTML = `<div class="empty">
      <div class="empty-ico">${icon('search', 26)}</div>
      <h3>No encontramos resultados</h3>
      <p>Prueba con otra palabra, revisa la ortografía o busca en toda Colombia.</p>
      <button class="btn btn-soft" id="clearSearch">Limpiar búsqueda</button></div>`;
    $('#clearSearch').onclick = () => go({ q: '', cat: '', place: '' });
    return;
  }

  $('#resultsList').innerHTML = results.map(({ business: b, category: c, products, matched, productCount }) => {
    const shown = products; // la API ya ordena primero los productos que coinciden (máx. 3)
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
        ${shown.length ? `<div class="result-products">${shown.map(p => `<span class="pchip${matched.includes(p) ? ' hit' : ''}">${esc(p.name)} <b>${formatCOP(p.price)}</b></span>`).join('')}${productCount > shown.length ? `<span class="pchip more">+${productCount - shown.length}</span>` : ''}</div>` : ''}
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

async function openBusiness(id) {
  // La API solo entrega negocios verificados (o el propio, si el dueño tiene sesión)
  let b, products;
  try { ({ business: b, products } = await Store.business(id)); }
  catch (e) { toast(e.status === 404 ? 'Este negocio no está disponible' : e.message, 'bad'); return; }
  const c = Store.category(b.category);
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
            <p class="muted">${esc(b.city)}, ${esc(b.dept)} ${b.status === 'verificado' ? `<span class="verified">${icon('shield', 14)}Verificado</span>` : badge(b.status)}</p>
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
loadPlaces();
window.addEventListener('popstate', () => { readURL(); render(); });
window.addEventListener('scroll', () => $('#topnav').classList.toggle('scrolled', scrollY > 4), { passive: true });

const preview = new URLSearchParams(location.search).get('negocio');
if (preview) openBusiness(preview);
