/* ============================================================
   Merxys · Panel del empresario / dueño del negocio (negocio.html)
   Rutas (hash):
     #/resumen              estado del negocio y de su catálogo
     #/productos            todos los productos
     #/productos/<categoría> productos de una categoría propia
     #/perfil               editar el perfil (NIT y cédula bloqueados)
   Las "categorías de productos" no se crean aparte: salen del campo
   "Categoría" de cada producto, así el menú lateral se arma solo.
   ============================================================ */
'use strict';

const me = Store.guard('owner');
if (me) startOwner();

function startOwner() {
  hydrateIcons();
  initShell();

  const view = $('#view');
  const topSearch = $('#topSearch');
  const ui = { q: '' };
  const MAX_PHOTOS = 8;

  const biz = () => Store.businessOf(me);
  if (!biz()) { Store.logout(); location.replace('login.html'); return; }

  const products = () => Store.products(biz().id);
  const typeOf = p => p.category || 'General';
  /** [[categoría, cantidad], …] ordenado alfabéticamente */
  const types = () => [...products().reduce((m, p) => m.set(typeOf(p), (m.get(typeOf(p)) || 0) + 1), new Map())]
    .sort((a, b) => a[0].localeCompare(b[0], 'es'));
  const typeHref = t => '#/productos/' + encodeURIComponent(t);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const parse = () => {
    const [, sec = 'resumen', ...rest] = location.hash.split('/');
    return [sec, decodeURIComponent(rest.join('/'))];
  };
  const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };

  if (!location.hash) history.replaceState(null, '', '#/resumen');
  window.addEventListener('hashchange', route);
  $('#addTop').onclick = () => openProduct(null, parse()[0] === 'productos' ? parse()[1] : '');
  topSearch.addEventListener('input', () => {
    ui.q = topSearch.value.trim();
    if (parse()[0] !== 'productos') location.hash = '#/productos';
    else paintGrid?.();
  });

  let paintGrid = null;
  route();

  /* ---------- Enrutador ---------- */
  function route() {
    // Si el administrador bloqueó la cuenta mientras estaba abierta la sesión
    if (!Store.guard('owner')) return;
    const [sec, arg] = parse();
    paintGrid = null;
    renderNav();
    ({ resumen: viewHome, productos: () => viewProducts(arg), perfil: viewProfile }[sec] || viewHome)();
    replayEnter(view);
    window.scrollTo(0, 0);
  }

  /* ---------- Menú lateral ---------- */
  function renderNav() {
    const b = biz();
    const t = types();
    renderSideNav($('#sideNav'), [
      { items: [
        { href: '#/resumen', icon: 'grid', label: 'Resumen' },
        { href: '#/productos', icon: 'package', label: 'Mis productos', count: products().length },
        { href: '#/perfil', icon: 'store', label: 'Perfil del negocio' }
      ] },
      { title: 'Categorías de productos', action: { icon: 'plus', label: 'Añadir producto', onClick: () => openProduct() },
        items: t.length ? t.map(([name, n]) => ({ href: typeHref(name), icon: 'folder', label: name, count: n }))
          : [{ note: 'Tus categorías aparecerán aquí cuando añadas productos.' }] },
      { title: 'Cuenta', items: [
        { href: 'index.html?negocio=' + b.id, icon: 'external', label: 'Ver mi ficha pública', external: true }
      ] }
    ]);
    $('#sideFoot').innerHTML = `
      <a class="side-user" href="#/perfil">${avatar(b, 36)}<div><b>${esc(b.name)}</b><small>${esc(b.email)}</small></div></a>
      <button class="icon-btn" id="logout" title="Cerrar sesión" aria-label="Cerrar sesión">${icon('logout', 18)}</button>`;
    $('#logout').onclick = () => { Store.logout(); location.href = 'login.html'; };
  }

  function statusBanner(withOk) {
    const b = biz();
    if (b.status === 'pendiente') return `
      <div class="banner banner-wait">${icon('clock', 22)}
        <div><b>Tu negocio está en revisión</b><p>Un administrador está verificando tus datos. Mientras tanto no apareces en el buscador, pero ya puedes subir tus productos.</p></div>
      </div>`;
    if (b.status === 'verificado' && withOk) return `
      <div class="banner banner-ok">${icon('shield', 22)}
        <div><b>Tu negocio está verificado</b><p>Ya apareces en las búsquedas de ${esc(b.city)} y de todo ${esc(b.dept)}.</p></div>
        <a class="btn btn-sm btn-ghost" href="index.html?negocio=${b.id}" target="_blank" rel="noopener">Ver mi ficha</a>
      </div>`;
    return '';
  }

  /* ---------- Resumen ---------- */
  function viewHome() {
    const b = biz();
    const c = Store.category(b.category);
    const prods = products();
    const t = types();
    const photos = prods.reduce((n, p) => n + (p.photos?.length || 0), 0);
    const tmax = t.reduce((m, x) => Math.max(m, x[1]), 1);
    const checks = [
      [!!b.logo, 'Sube el logo de tu negocio', '#/perfil'],
      [(b.description || '').length >= 60, 'Describe bien tu negocio', '#/perfil'],
      [!!b.hours, 'Indica tu horario de atención', '#/perfil'],
      [prods.length > 0, 'Publica tu primer producto', 'add'],
      [prods.some(p => p.photos?.length), 'Añade fotos a tus productos', '#/productos'],
      [prods.length >= 5, 'Ten al menos 5 productos publicados', 'add']
    ];
    const done = checks.filter(x => x[0]).length;
    const pct = Math.round(done / checks.length * 100);

    view.innerHTML = `
      ${statusBanner(true)}
      <div class="page-head">
        <div><h1>Hola, ${esc(b.owner.split(' ')[0])}</h1><p>${esc(b.name)} · ${esc(c.name)} en ${esc(b.city)}</p></div>
        <div class="actions">
          <a class="btn btn-soft" href="#/perfil">${icon('edit', 17)}Editar perfil</a>
        </div>
      </div>

      <section class="kpis">
        <a class="kpi accent" href="#/productos">
          <div class="kpi-top">Productos publicados<span class="kpi-ico">${icon('package')}</span></div>
          <div class="kpi-value">${prods.length}</div>
          <div class="kpi-foot">en ${plural(t.length, 'categoría', 'categorías')}</div>
        </a>
        <a class="kpi" href="#/productos">
          <div class="kpi-top">Fotos subidas<span class="kpi-ico">${icon('image')}</span></div>
          <div class="kpi-value">${photos}</div>
          <div class="kpi-foot">${prods.length ? (photos / prods.length).toFixed(1).replace('.', ',') : 0} por producto</div>
        </a>
        <a class="kpi" href="${t.length ? typeHref(t[0][0]) : '#/productos'}">
          <div class="kpi-top">Categorías<span class="kpi-ico">${icon('folder')}</span></div>
          <div class="kpi-value">${t.length}</div>
          <div class="kpi-foot">Organizan tu catálogo</div>
        </a>
        <a class="kpi" href="#/perfil">
          <div class="kpi-top">Estado<span class="kpi-ico">${icon(b.status === 'verificado' ? 'shield' : 'clock')}</span></div>
          <div class="kpi-value is-text">${b.status === 'verificado' ? 'Verificado' : 'En revisión'}</div>
          <div class="kpi-foot">${b.verifiedAt ? 'Desde el ' + formatDate(b.verifiedAt) : 'Registrado ' + timeAgo(b.createdAt)}</div>
        </a>
      </section>

      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Productos recientes</h2><p>Lo último que añadiste a tu catálogo</p></div>
            ${prods.length ? `<a class="more" href="#/productos">Ver todos${icon('arrowRight', 14)}</a>` : ''}
          </div>
          <div class="panel-body flush">
            ${prods.length ? prods.slice(0, 6).map(p => `
              <div class="list-item">
                <span class="thumb-sm">${p.photos?.[0] ? `<img src="${esc(p.photos[0])}" alt="">` : icon(c.icon, 18)}</span>
                <div class="grow"><b>${esc(p.name)}</b><small>${esc(typeOf(p))} · ${formatCOP(p.price)}</small></div>
                <div class="list-actions"><button class="act" data-edit="${p.id}" title="Editar" aria-label="Editar ${esc(p.name)}">${icon('edit', 17)}</button></div>
              </div>`).join('') : `
              <div class="empty compact">
                <div class="empty-ico">${icon('package', 24)}</div>
                <h3>Aún no tienes productos</h3>
                <p>Publica lo que vendes con fotos y precio para que te encuentren.</p>
                <button class="btn btn-primary" data-add>${icon('plus', 18)}Añadir mi primer producto</button>
              </div>`}
          </div>
        </section>

        <div>
          <section class="panel">
            <div class="panel-head">
              <div><h2>Completa tu ficha</h2><p>Una ficha completa genera más confianza</p></div>
              <span class="pct">${pct}%</span>
            </div>
            <div class="panel-body">
              <div class="progress"><i style="width:${pct}%"></i></div>
              <ul class="checklist">
                ${checks.map(([ok, text, to]) => {
                  const inner = `<span class="c">${icon('check', 13)}</span><span class="t">${text}</span>${ok ? '' : icon('chevronRight', 16, 'go')}`;
                  return `<li class="${ok ? 'done' : ''}">${ok ? `<div>${inner}</div>` : to === 'add' ? `<button type="button" data-add>${inner}</button>` : `<a href="${to}">${inner}</a>`}</li>`;
                }).join('')}
              </ul>
            </div>
          </section>
          ${t.length ? `
          <section class="panel">
            <div class="panel-head"><div><h2>Productos por categoría</h2></div></div>
            <div class="panel-body">
              <div class="hbars">${t.map(([name, n]) => `<a class="hbar" href="${typeHref(name)}"><span>${esc(name)}</span><span class="track"><i style="width:${n / tmax * 100}%"></i></span><b>${n}</b></a>`).join('')}</div>
            </div>
          </section>` : ''}
        </div>
      </div>`;

    wireProductButtons(view);
  }

  /* ---------- Productos ---------- */
  function viewProducts(type) {
    const all = products();
    const t = types();
    if (type && !t.some(([name]) => name === type)) { location.replace('#/productos'); return; }

    view.innerHTML = `
      ${statusBanner(false)}
      <div class="page-head">
        <div>
          ${type ? `<div class="crumb"><a href="#/productos">Mis productos</a>${icon('chevronRight', 14)}Categoría</div>` : ''}
          <h1>${type ? esc(type) : 'Mis productos'}</h1>
          <p id="prodCount"></p>
        </div>
        ${type ? `<div class="actions"><button class="btn btn-soft" id="renameType">${icon('edit', 17)}Renombrar categoría</button></div>` : ''}
      </div>
      ${t.length > 1 ? `
      <div class="prod-toolbar">
        <div class="chips">
          <a class="chip${type ? '' : ' active'}" href="#/productos">Todos<small>${all.length}</small></a>
          ${t.map(([name, n]) => `<a class="chip${name === type ? ' active' : ''}" href="${typeHref(name)}">${esc(name)}<small>${n}</small></a>`).join('')}
        </div>
      </div>` : ''}
      <div class="pgrid" id="pgrid"></div>`;

    paintGrid = () => {
      const q = Store.norm(ui.q);
      const list = all.filter(p => (!type || typeOf(p) === type) &&
        (!q || Store.norm([p.name, p.description, p.category].join(' ')).includes(q)));
      $('#prodCount').textContent = `${plural(list.length, 'producto', 'productos')}${ui.q ? ` para “${ui.q}”` : type ? ' en esta categoría' : ' en tu catálogo'}`;
      const grid = $('#pgrid');
      if (!list.length && q) {
        grid.innerHTML = `<div class="empty span-all"><div class="empty-ico">${icon('search', 24)}</div><h3>Sin resultados</h3><p>No tienes productos que coincidan con “${esc(ui.q)}”.</p></div>`;
        return;
      }
      grid.innerHTML = list.map(productCard).join('') + `
        <button class="pcard-add" data-add>
          <span class="c">${icon('plus', 22)}</span>
          <b>Añadir producto</b>
          <small>${type ? `en ${esc(type)}` : 'Nombre, precio y varias fotos'}</small>
        </button>`;
      wireProductButtons(grid);
      wireGalleries(grid);
    };
    paintGrid();
    wireProductButtons(view.querySelector('.page-head'));
    $('#renameType')?.addEventListener('click', () => renameType(type));
  }

  function productCard(p) {
    const c = Store.category(biz().category);
    const photos = p.photos || [];
    return `<article class="pcard" data-i="0">
      <div class="pcard-tools">
        <button type="button" data-edit="${p.id}" title="Editar" aria-label="Editar ${esc(p.name)}">${icon('edit', 16)}</button>
        <button type="button" data-del="${p.id}" title="Eliminar" aria-label="Eliminar ${esc(p.name)}">${icon('trash', 16)}</button>
      </div>
      <div class="pcard-media">
        ${photos.length ? photos.map((src, i) => `<img src="${esc(src)}" alt="${esc(p.name)}"${i ? ' hidden' : ''}>`).join('') : `<span class="pcard-ph">${icon(c.icon, 28)}</span>`}
        ${photos.length > 1 ? `<button class="pnav prev" aria-label="Foto anterior">${icon('chevronLeft', 16)}</button><button class="pnav next" aria-label="Foto siguiente">${icon('chevronRight', 16)}</button><span class="pcount">${photos.length} fotos</span>` : ''}
      </div>
      <div class="pcard-body">
        <span class="pcard-cat">${esc(typeOf(p))}</span>
        <h4>${esc(p.name)}</h4>
        <p>${esc(p.description)}</p>
        <strong>${formatCOP(p.price)}</strong>
      </div>
    </article>`;
  }

  function wireGalleries(root) {
    $$('.pcard', root).forEach(card => {
      const imgs = $$('.pcard-media img', card);
      const show = step => {
        const i = (+card.dataset.i + step + imgs.length) % imgs.length;
        card.dataset.i = i;
        imgs.forEach((im, k) => im.hidden = k !== i);
      };
      $('.prev', card)?.addEventListener('click', () => show(-1));
      $('.next', card)?.addEventListener('click', () => show(1));
    });
  }

  function wireProductButtons(root) {
    if (!root) return;
    $$('[data-add]', root).forEach(b => b.onclick = () => openProduct(null, parse()[0] === 'productos' ? parse()[1] : ''));
    $$('[data-edit]', root).forEach(b => b.onclick = () => openProduct(products().find(p => p.id === b.dataset.edit)));
    $$('[data-del]', root).forEach(b => b.onclick = () => removeProduct(b.dataset.del));
  }

  async function removeProduct(id) {
    const p = products().find(x => x.id === id);
    if (!p) return;
    const ok = await confirmBox({
      tone: 'danger', iconName: 'trash',
      title: '¿Eliminar este producto?',
      message: `<strong>${esc(p.name)}</strong> dejará de aparecer en tu ficha. Esta acción no se puede deshacer.`,
      primary: 'Eliminar'
    });
    if (!ok) return;
    Store.deleteProduct(id);
    toast('Producto eliminado');
    route();
  }

  function renameType(type) {
    const list = products().filter(p => typeOf(p) === type);
    const d = Modal.open({
      size: 'sm', title: 'Renombrar categoría',
      subtitle: `Se actualizará en ${plural(list.length, 'producto', 'productos')}.`,
      body: `<form id="renameForm" class="stack" novalidate>
        <label class="field"><span>Nuevo nombre</span><input class="input" name="name" maxlength="40" required value="${esc(type)}"></label>
        <p class="form-error" role="alert"></p></form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" form="renameForm">Guardar</button>`
    });
    const form = $('#renameForm', d);
    form.elements.name.select();
    form.onsubmit = e => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      if (!name) { $('.form-error', form).textContent = 'Escribe un nombre.'; return; }
      const final = types().map(([n]) => n).find(n => Store.norm(n) === Store.norm(name)) || capitalize(name);
      list.forEach(p => Store.saveProduct({ ...p, category: final }));
      Modal.close();
      toast(`Categoría renombrada a “${final}”`);
      go(typeHref(final));
    };
  }

  const capitalize = s => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

  /* ---------- Modal: añadir / editar producto ---------- */
  function openProduct(p = null, presetType = '') {
    const b = biz();
    const c = Store.category(b.category);
    const existing = types().map(([n]) => n);
    const suggestions = [...new Set([...existing, ...c.productTypes])];
    let photos = p ? [...(p.photos || [])] : [];

    const d = Modal.open({
      size: 'md',
      title: p ? 'Editar producto' : 'Nuevo producto',
      subtitle: p ? 'Actualiza la información que ven tus clientes.' : 'Añade un producto o servicio a tu catálogo.',
      body: `
        <form id="productForm" class="stack" novalidate>
          <div class="field">
            <span>Fotos <small>· hasta ${MAX_PHOTOS}, la primera es la portada</small></span>
            <div class="dropzone" tabindex="0" role="button" aria-label="Subir fotos del producto">
              <span class="dz-ico">${icon('upload', 20)}</span>
              <b></b>
              <small>JPG, PNG o WEBP · puedes elegir varias a la vez · arrástralas para ordenarlas</small>
            </div>
            <input type="file" accept="image/*" multiple hidden>
            <div class="thumbs"></div>
          </div>
          <label class="field"><span>Nombre del producto</span>
            <input class="input" name="name" required maxlength="80" placeholder="Ej. ${esc(examples[c.id] || 'Nombre del producto')}" value="${esc(p?.name || '')}"></label>
          <div class="grid-2">
            <label class="field"><span>Precio</span>
              <div class="input-wrap"><span class="prefix">$</span>
                <input class="input" name="price" inputmode="numeric" required maxlength="13" placeholder="0" value="${p ? Number(p.price).toLocaleString('es-CO') : ''}"></div></label>
            <label class="field"><span>Categoría del producto</span>
              <input class="input" name="category" required maxlength="40" list="typeList" placeholder="Ej. ${esc(c.productTypes[0])}" value="${esc(p ? typeOf(p) : presetType)}">
              <datalist id="typeList">${suggestions.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
          </div>
          <div class="suggest-types" aria-label="Categorías sugeridas">${suggestions.map(s => `<button type="button" data-type="${esc(s)}">${esc(s)}</button>`).join('')}</div>
          <label class="field"><span>Descripción</span>
            <textarea class="textarea" name="description" maxlength="500" placeholder="Características, tamaño, materiales, qué incluye…">${esc(p?.description || '')}</textarea>
            <small class="counter"></small></label>
          <p class="form-error" role="alert"></p>
        </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Cancelar</button>
        <button class="btn btn-primary" type="submit" form="productForm">${p ? 'Guardar cambios' : 'Publicar producto'}</button>`
    });

    const form = $('#productForm', d);
    const f = form.elements;
    const drop = $('.dropzone', d), file = $('input[type=file]', d), thumbs = $('.thumbs', d), err = $('.form-error', d);

    /* Fotos */
    const paintPhotos = () => {
      thumbs.innerHTML = photos.map((src, i) => `
        <div class="thumb" draggable="true" data-i="${i}" title="${i ? 'Toca para usarla como portada · arrastra para ordenar' : 'Portada'}">
          <img src="${esc(src)}" alt="Foto ${i + 1}">${i === 0 ? '<span class="cover">Portada</span>' : ''}
          <button type="button" data-rm="${i}" aria-label="Quitar foto ${i + 1}">${icon('x', 14)}</button>
        </div>`).join('');
      const full = photos.length >= MAX_PHOTOS;
      drop.classList.toggle('full', full);
      $('b', drop).innerHTML = full ? 'Llegaste al máximo de fotos'
        : photos.length ? `Añade más fotos <em>(${photos.length}/${MAX_PHOTOS})</em>` : 'Arrastra tus fotos aquí o <em>búscalas en tu equipo</em>';
    };
    const addFiles = async files => {
      const imgs = [...files].filter(x => x.type.startsWith('image/'));
      const room = MAX_PHOTOS - photos.length;
      if (!imgs.length || room <= 0) return;
      if (imgs.length > room) toast(`Solo se agregaron ${room} de ${imgs.length} fotos (máximo ${MAX_PHOTOS})`, 'warn');
      drop.classList.add('busy');
      for (const img of imgs.slice(0, room)) {
        try { photos.push(await readImage(img, 1000, .8)); paintPhotos(); }
        catch { toast(`No se pudo leer “${img.name}”`, 'bad'); }
      }
      drop.classList.remove('busy');
    };
    const pick = () => { if (photos.length < MAX_PHOTOS) file.click(); };
    drop.onclick = pick;
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
    file.onchange = () => { addFiles(file.files); file.value = ''; };
    const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
    drop.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });

    let dragFrom = null;
    thumbs.addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]');
      if (rm) { photos.splice(+rm.dataset.rm, 1); return paintPhotos(); }
      const th = e.target.closest('.thumb');
      if (th && +th.dataset.i > 0) { photos.unshift(...photos.splice(+th.dataset.i, 1)); paintPhotos(); }
    });
    thumbs.addEventListener('dragstart', e => {
      const th = e.target.closest('.thumb'); if (!th) return;
      dragFrom = +th.dataset.i; th.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    thumbs.addEventListener('dragover', e => {
      if (dragFrom === null) return;
      e.preventDefault();
      $$('.thumb', thumbs).forEach(t => t.classList.toggle('over', t === e.target.closest('.thumb')));
    });
    thumbs.addEventListener('drop', e => {
      const th = e.target.closest('.thumb');
      if (dragFrom === null || !th) return;
      e.preventDefault();
      photos.splice(+th.dataset.i, 0, ...photos.splice(dragFrom, 1));
      paintPhotos();
    });
    thumbs.addEventListener('dragend', () => { dragFrom = null; paintPhotos(); });
    paintPhotos();

    /* Categoría sugerida, precio y contador */
    const markType = () => $$('[data-type]', d).forEach(x => x.classList.toggle('on', Store.norm(x.dataset.type) === Store.norm(f.category.value)));
    $$('[data-type]', d).forEach(x => x.onclick = () => { f.category.value = x.dataset.type; markType(); });
    f.category.addEventListener('input', markType);
    markType();
    f.price.addEventListener('input', () => {
      const digits = f.price.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);
      f.price.value = digits ? Number(digits).toLocaleString('es-CO') : '';
    });
    const counter = $('.counter', d);
    const count = () => counter.textContent = `${f.description.value.length}/500`;
    f.description.addEventListener('input', count);
    count();
    (p ? f.name : drop).focus();

    /* Guardar */
    form.onsubmit = e => {
      e.preventDefault();
      err.textContent = '';
      const name = f.name.value.trim();
      const price = Number(f.price.value.replace(/\D/g, ''));
      let category = f.category.value.trim();
      const description = f.description.value.trim();
      if (!name) { err.textContent = 'Escribe el nombre del producto.'; return f.name.focus(); }
      if (!price) { err.textContent = 'Escribe el precio del producto.'; return f.price.focus(); }
      if (!category) { err.textContent = 'Elige o escribe una categoría para organizar tu catálogo.'; return f.category.focus(); }
      category = existing.find(n => Store.norm(n) === Store.norm(category)) || capitalize(category);

      const ok = Store.saveProduct({ ...(p ? { id: p.id } : {}), businessId: b.id, name, price, category, description, photos });
      if (!ok) { err.textContent = 'No hay espacio para guardar tantas fotos en este navegador. Quita algunas o usa imágenes más livianas.'; return; }
      Modal.close();
      toast(p ? 'Producto actualizado' : 'Producto publicado');
      const [sec] = parse();
      go(sec === 'resumen' ? '#/resumen' : typeHref(category));
    };
  }

  const examples = {
    belleza: 'Manicure semipermanente', comida: 'Bandeja paisa', electricidad: 'Cable THHN calibre 12',
    electrodomesticos: 'Nevera Haceb 250 L', tecnologia: 'Portátil Lenovo IdeaPad 3', supermercados: 'Arroz Diana 5 kg',
    ropa: 'Jean clásico de mujer', barreprecios: 'Juego de vasos x 6', construccion: 'Cemento gris 50 kg',
    vehiculos: 'Exploradoras LED', agropecuario: 'Abono triple 15', inmobiliario: 'Apartamento en arriendo',
    veterinarias: 'Consulta general'
  };

  /* ---------- Perfil del negocio ---------- */
  function viewProfile() {
    const b = biz();
    const c = Store.category(b.category);
    const opt = (value, label, current) => `<option value="${esc(value)}"${value === current ? ' selected' : ''}>${esc(label)}</option>`;

    view.innerHTML = `
      ${statusBanner(false)}
      <div class="page-head">
        <div><h1>Perfil del negocio</h1><p>Esta es la información que ven tus clientes en el buscador.</p></div>
        <div class="actions"><a class="btn btn-soft" href="index.html?negocio=${b.id}" target="_blank" rel="noopener">${icon('external', 17)}Ver ficha pública</a></div>
      </div>

      <div class="profile-grid">
        <section class="panel profile-card">
          ${avatar(b, 96)}
          <h2>${esc(b.name)}</h2>
          <p>${esc(c.name)} · ${esc(b.city)}</p>
          ${badge(b.status)}
          <ul class="profile-meta">
            <li>${icon('user', 16)}<span>${esc(b.owner)}</span></li>
            <li>${icon('mail', 16)}<span>${esc(b.email)}</span></li>
            <li>${icon('phone', 16)}<span>${esc(b.phone)}</span></li>
            <li>${icon('pin', 16)}<span>${esc(b.address)}</span></li>
            <li>${icon('clock', 16)}<span>${esc(b.hours || 'Sin horario')}</span></li>
          </ul>
        </section>

        <form class="panel" id="profileForm" novalidate>
          <div class="form-section">
            <h3>Logo</h3><p>Aparece en el buscador y en tu ficha. Usa una imagen cuadrada.</p>
            <div class="logo-edit">
              ${avatar(b, 80)}
              <div class="btns">
                <button type="button" class="btn btn-soft" id="logoUp">${icon('upload', 17)}${b.logo ? 'Cambiar logo' : 'Subir logo'}</button>
                ${b.logo ? `<button type="button" class="btn btn-danger-ghost" id="logoRm">${icon('trash', 17)}Quitar</button>` : ''}
              </div>
              <input type="file" id="logoFile" accept="image/*" hidden>
            </div>
          </div>

          <div class="form-section">
            <h3>Información del negocio</h3><p>Explica qué vendes y qué servicios ofreces: así te encuentran más fácil.</p>
            <div class="stack">
              <div class="grid-2">
                <label class="field"><span>Nombre del negocio</span><input class="input" name="name" required maxlength="75" value="${esc(b.name)}"></label>
                <label class="field"><span>Tipo de negocio</span><select class="select" name="category" required>${Store.categories.map(x => opt(x.id, x.name, b.category)).join('')}</select></label>
              </div>
              <label class="field"><span>Descripción</span><textarea class="textarea" name="description" required maxlength="400">${esc(b.description)}</textarea><small class="counter"></small></label>
              <label class="field"><span>Horario de atención</span><input class="input" name="hours" maxlength="80" placeholder="Lun a sáb · 8:00 a. m. – 7:00 p. m." value="${esc(b.hours || '')}"></label>
            </div>
          </div>

          <div class="form-section">
            <h3>Propietario y contacto</h3><p>Tus clientes podrán llamarte o escribirte. Con este correo también inicias sesión.</p>
            <div class="stack">
              <label class="field"><span>Nombre del propietario</span><input class="input" name="owner" required maxlength="80" value="${esc(b.owner)}"></label>
              <div class="grid-2">
                <label class="field"><span>Correo electrónico</span><input class="input" type="email" name="email" required maxlength="120" value="${esc(b.email)}"></label>
                <label class="field"><span>Celular</span><input class="input" type="tel" name="phone" inputmode="numeric" required maxlength="10" value="${esc(b.phone)}"></label>
              </div>
            </div>
          </div>

          <div class="form-section">
            <h3>Ubicación</h3><p>Dónde pueden encontrarte.</p>
            <div class="stack">
              <div class="grid-2">
                <label class="field"><span>Departamento</span><select class="select" name="dept" required>${Store.departments.map(x => opt(x, x, b.dept)).join('')}</select></label>
                <label class="field"><span>Municipio</span><input class="input" name="city" required maxlength="55" value="${esc(b.city)}"></label>
              </div>
              <label class="field"><span>Dirección</span><input class="input" name="address" required maxlength="100" value="${esc(b.address)}"></label>
            </div>
          </div>

          <div class="form-section">
            <h3>Datos legales</h3>
            <p>Por seguridad, el NIT y la cédula no se pueden modificar. Si hay un error, escríbenos a <a class="red" href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p>
            <div class="grid-2">
              <label class="field"><span>NIT</span>
                <div class="input-wrap locked"><input class="input" value="${esc(b.nit)}" readonly aria-readonly="true" title="Dato protegido"><span class="lock-ico">${icon('lock', 16)}</span></div></label>
              <label class="field"><span>Cédula del propietario</span>
                <div class="input-wrap locked"><input class="input" value="${esc(b.cedula)}" readonly aria-readonly="true" title="Dato protegido"><span class="lock-ico">${icon('lock', 16)}</span></div></label>
            </div>
          </div>

          <p class="form-error form-error-pad" role="alert"></p>
          <div class="form-bar">
            <button type="reset" class="btn btn-ghost">Descartar cambios</button>
            <button class="btn btn-primary">Guardar cambios</button>
          </div>
        </form>
      </div>`;

    const form = $('#profileForm');
    const f = form.elements;
    const err = $('.form-error', form);
    const counter = $('.counter', form);
    const count = () => counter.textContent = `${f.description.value.length}/400`;
    f.description.addEventListener('input', count);
    form.addEventListener('reset', () => setTimeout(count));
    count();

    /* Logo: se guarda al instante */
    const logoFile = $('#logoFile');
    $('#logoUp').onclick = () => logoFile.click();
    logoFile.onchange = async () => {
      const file = logoFile.files[0];
      logoFile.value = '';
      if (!file) return;
      try {
        const logo = await readImage(file, 400, .85);
        const prev = biz().logo;
        if (!Store.updateBusiness(b.id, { logo })) { biz().logo = prev; return toast('No se pudo guardar el logo: usa una imagen más liviana', 'bad'); }
        toast('Logo actualizado');
        route();
      } catch { toast('Ese archivo no es una imagen válida', 'bad'); }
    };
    $('#logoRm')?.addEventListener('click', () => { Store.updateBusiness(b.id, { logo: null }); toast('Logo eliminado'); route(); });

    /* Guardar datos (nunca NIT ni cédula) */
    form.onsubmit = e => {
      e.preventDefault();
      err.textContent = '';
      const data = {};
      for (const k of ['name', 'category', 'description', 'hours', 'owner', 'email', 'phone', 'dept', 'city', 'address']) data[k] = f[k].value.trim();
      for (const k of ['name', 'description', 'owner', 'email', 'phone', 'city', 'address']) {
        if (!data[k]) { err.textContent = `Completa: ${f[k].closest('.field').querySelector('span').textContent}.`; return f[k].focus(); }
      }
      if (!f.email.checkValidity()) { err.textContent = 'Escribe un correo válido.'; return f.email.focus(); }
      if (!/^3\d{9}$/.test(data.phone)) { err.textContent = 'Escribe un celular colombiano de 10 dígitos.'; return f.phone.focus(); }
      const res = Store.updateUser(me.id, { email: data.email, name: data.owner });
      if (res?.error) { err.textContent = res.error; return f.email.focus(); }
      if (!Store.updateBusiness(b.id, data)) { err.textContent = 'No se pudieron guardar los cambios. Inténtalo de nuevo.'; return; }
      toast('Perfil actualizado');
      route();
    };
  }
}
