/* ============================================================
   Merxys · Panel del administrador (admin.html)
   Rutas (hash):
     #/resumen            estadísticas generales y por tipo
     #/verificacion       negocios nuevos por verificar
     #/negocios           todos los negocios
     #/bloqueados         cuentas bloqueadas
     #/categoria/<id>     negocios de un tipo (comida, tecnología…)
     #/perfil             datos del administrador
   ============================================================ */
'use strict';

const me = Store.guard('admin');
if (me) startAdmin();

function startAdmin() {
  hydrateIcons();
  initShell();

  const view = $('#view');
  const topSearch = $('#topSearch');
  const ui = { q: '', status: '' };      // filtros de las tablas
  let refreshTable = null;               // repinta solo la tabla (al escribir en el buscador)
  const LIST_VIEWS = ['negocios', 'verificacion', 'bloqueados', 'categoria'];

  const parse = () => {
    const [, sec = 'resumen', ...rest] = location.hash.split('/');
    return [sec, decodeURIComponent(rest.join('/'))];
  };

  if (!location.hash) history.replaceState(null, '', '#/resumen');
  window.addEventListener('hashchange', () => { ui.status = ''; route(); });

  topSearch.addEventListener('input', () => {
    ui.q = topSearch.value.trim();
    if (!LIST_VIEWS.includes(parse()[0])) location.hash = '#/negocios';
    else refreshTable?.();
  });

  let stats = null;     // estadísticas de la API (se recargan en cada cambio de vista)
  let routeId = 0;      // descarta vistas viejas si el usuario navega antes de que respondan
  route();

  /* ---------- Enrutador ---------- */
  async function route() {
    const [sec, arg] = parse();
    const id = ++routeId;
    refreshTable = null;
    try {
      stats = await Store.stats();
      if (id !== routeId) return;
      renderNav();
      const views = {
        resumen: viewHome,
        verificacion: id => viewList({ mode: 'verificacion' }, id),
        negocios: id => viewList({}, id),
        bloqueados: id => viewList({ mode: 'bloqueados' }, id),
        categoria: id => viewList({ category: arg }, id),
        perfil: viewProfile
      };
      await (views[sec] || viewHome)(id);
      if (id !== routeId) return;
    } catch (e) {
      if (id !== routeId) return;
      view.innerHTML = `<div class="empty"><div class="empty-ico">${icon('alert', 24)}</div><h3>No pudimos cargar la información</h3><p>${esc(e.message)}</p><button class="btn btn-soft" id="retry">Reintentar</button></div>`;
      $('#retry').onclick = route;
      return;
    }
    $$('[data-view]', view).forEach(b => b.onclick = () => openBusiness(b.dataset.view));
    replayEnter(view);
    window.scrollTo(0, 0);
  }

  /* ---------- Menú lateral ---------- */
  function renderNav() {
    const s = stats;
    renderSideNav($('#sideNav'), [
      { items: [
        { href: '#/resumen', icon: 'grid', label: 'Resumen' },
        { href: '#/verificacion', icon: 'inbox', label: 'Por verificar', pill: s.pendientes, count: 0 },
        { href: '#/negocios', icon: 'store', label: 'Todos los negocios', count: s.total },
        { href: '#/bloqueados', icon: 'ban', label: 'Cuentas bloqueadas', count: s.bloqueados }
      ] },
      { title: 'Tipos de negocio', action: { icon: 'plus', label: 'Agregar categoría', onClick: openCategoryForm },
        items: s.porCategoria.map(c => ({ href: '#/categoria/' + c.id, icon: c.icon, label: c.name, count: c.total })) },
      { title: 'Cuenta', items: [
        { href: '#/perfil', icon: 'user', label: 'Mi perfil' },
        { href: 'index.html', icon: 'external', label: 'Ver buscador público', external: true }
      ] }
    ]);
    const u = Store.session();
    $('#sideFoot').innerHTML = `
      <a class="side-user" href="#/perfil">
        ${avatar({ name: u.name, logo: u.avatar }, 36)}
        <div><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div>
      </a>
      <button class="icon-btn" id="logout" title="Cerrar sesión" aria-label="Cerrar sesión">${icon('logout', 18)}</button>`;
    $('#logout').onclick = () => { Store.logout(); location.href = 'login.html'; };
  }

  /* ---------- Resumen ---------- */
  async function viewHome(id) {
    const s = stats;
    const pending = await Store.adminBusinesses({ status: 'pendiente' });
    if (id !== routeId) return;
    const week = s.nuevosSemana;
    const pct = s.total ? Math.round(s.verificados / s.total * 100) : 0;
    const max = Math.max(1, ...s.porCategoria.map(c => c.total));
    const cities = s.municipios.slice(0, 6).map(m => [m.name, m.total]);
    const cmax = cities[0]?.[1] || 1;
    const today = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

    view.innerHTML = `
      <div class="page-head">
        <div><h1>Hola, ${esc((Store.session()?.name || '').split(' ')[0])}</h1><p>Así está el directorio hoy, ${today}.</p></div>
        <div class="actions">
          ${s.pendientes ? `<a class="btn btn-primary" href="#/verificacion">${icon('inbox', 18)}Revisar ${plural(s.pendientes, 'pendiente', 'pendientes')}</a>` : ''}
        </div>
      </div>

      <section class="kpis">
        <a class="kpi accent" href="#/negocios">
          <div class="kpi-top">Negocios registrados<span class="kpi-ico">${icon('store')}</span></div>
          <div class="kpi-value">${s.total}</div>
          <div class="kpi-foot">${icon('trend', 14)}${plural(week, 'nuevo', 'nuevos')} esta semana</div>
        </a>
        <a class="kpi" href="#/negocios">
          <div class="kpi-top">Verificados<span class="kpi-ico">${icon('shield')}</span></div>
          <div class="kpi-value">${s.verificados}</div>
          <div class="kpi-foot">${pct}% del total · visibles en el buscador</div>
        </a>
        <a class="kpi" href="#/verificacion">
          <div class="kpi-top">Por verificar<span class="kpi-ico">${icon('clock')}</span></div>
          <div class="kpi-value">${s.pendientes}</div>
          <div class="kpi-foot">${s.pendienteMasAntiguo ? `El más antiguo llegó ${timeAgo(s.pendienteMasAntiguo)}` : 'Todo al día'}</div>
        </a>
        <a class="kpi" href="#/bloqueados">
          <div class="kpi-top">Cuentas bloqueadas<span class="kpi-ico">${icon('ban')}</span></div>
          <div class="kpi-value">${s.bloqueados}</div>
          <div class="kpi-foot">Negocios que no existen</div>
        </a>
      </section>

      <div class="dash-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h2>Negocios por tipo</h2><p>Toca un tipo para ver los negocios que pertenecen a él</p></div>
            <button type="button" class="btn btn-soft btn-sm" id="addCategory">${icon('plus', 16)}Agregar categoría</button>
          </div>
          <div class="panel-body">
            <div class="cat-grid">
              ${s.porCategoria.map(c => `
                <a class="cat-tile" href="#/categoria/${c.id}">
                  ${c.pendientes ? `<span class="new">${plural(c.pendientes, 'nuevo', 'nuevos')}</span>` : ''}
                  <span class="ci">${icon(c.icon, 18)}</span>
                  <b>${c.total}</b>
                  <span>${esc(c.name)}</span>
                  <span class="bar"><i style="width:${c.total / max * 100}%"></i></span>
                </a>`).join('')}
            </div>
          </div>
        </section>

        <div>
          <section class="panel">
            <div class="panel-head">
              <div><h2>Nuevos por verificar</h2><p>Los más recientes aparecen primero</p></div>
              ${pending.length ? `<a class="more" href="#/verificacion">Ver todos${icon('arrowRight', 14)}</a>` : ''}
            </div>
            <div class="panel-body flush">
              ${pending.length ? pending.slice(0, 5).map(b => `
                <div class="list-item">
                  ${avatar(b, 36)}
                  <div class="grow"><b>${esc(b.name)}</b><small>${esc(Store.category(b.category).name)} · ${esc(b.city)} · ${timeAgo(b.createdAt)}</small></div>
                  <div class="list-actions"><button class="act" data-view="${b.id}" title="Ver negocio" aria-label="Ver ${esc(b.name)}">${icon('eye', 18)}</button></div>
                </div>`).join('') : `
                <div class="empty compact"><div class="empty-ico">${icon('check', 24)}</div><h3>Todo al día</h3><p>No hay negocios esperando revisión.</p></div>`}
            </div>
          </section>
          <section class="panel">
            <div class="panel-head"><div><h2>Municipios con más negocios</h2></div></div>
            <div class="panel-body">
              <div class="hbars">
                ${cities.map(([c, n]) => `<div class="hbar"><span>${esc(c)}</span><span class="track"><i style="width:${n / cmax * 100}%"></i></span><b>${n}</b></div>`).join('')}
              </div>
            </div>
          </section>
        </div>
      </div>`;
    $('#addCategory').onclick = openCategoryForm;
  }

  /* ---------- Nueva categoría (ventana compartida en ui.js) ---------- */
  async function openCategoryForm() {
    const created = await categoryDialog();
    if (!created) return;
    toast(`Categoría “${created.name}” agregada`);
    location.hash = '#/categoria/' + encodeURIComponent(created.id);
  }

  /* ---------- Listas: por verificar, todos, bloqueados y por tipo ---------- */
  async function viewList({ mode, category }, id) {
    const cat = category ? Store.categories.find(c => c.id === category) : null;
    if (category && !cat) { location.hash = '#/resumen'; return; }

    const fixed = mode === 'verificacion' ? 'pendiente' : mode === 'bloqueados' ? 'rechazado' : '';
    const scope = await Store.adminBusinesses({ category: cat?.id });
    if (id !== routeId) return;
    const count = st => scope.filter(b => b.status === st).length;

    let head;
    if (mode === 'verificacion') {
      head = `<h1>Por verificar</h1><p>Revisa los datos de cada negocio nuevo y confirma si existe. Los más recientes aparecen primero.</p>`;
    } else if (mode === 'bloqueados') {
      head = `<h1>Cuentas bloqueadas</h1><p>Negocios marcados como inexistentes. Sus propietarios no pueden ingresar.</p>`;
    } else if (cat) {
      head = `
        <div class="crumb"><a href="#/resumen">Resumen</a>${icon('chevronRight', 14)}Tipos de negocio</div>
        <div class="head-row">
          <span class="head-ico">${icon(cat.icon, 24)}</span>
          <div><h1>${esc(cat.name)}</h1>
          <p>${scope.length} ${scope.length === 1 ? 'negocio' : 'negocios'} · ${count('verificado')} verificados · ${count('pendiente')} por verificar</p></div>
        </div>`;
    } else {
      head = `<h1>Todos los negocios</h1><p>${scope.length} negocios registrados en el directorio.</p>`;
    }

    const filters = fixed ? `<span class="muted" id="listCount"></span>` : `
      <div class="chips" role="group" aria-label="Filtrar por estado">
        ${[['', 'Todos', scope.length], ['pendiente', 'Por verificar', count('pendiente')], ['verificado', 'Verificados', count('verificado')], ['rechazado', 'Bloqueados', count('rechazado')]]
          .map(([v, t, n]) => `<button class="chip" data-status="${v}" aria-pressed="${ui.status === v}">${t}<small>${n}</small></button>`).join('')}
      </div>`;

    view.innerHTML = `
      <div class="page-head"><div>${head}</div></div>
      <section class="panel">
        <div class="toolbar">${filters}${ui.q ? `<button class="chip active" id="clearQ">“${esc(ui.q)}”${icon('x', 14)}</button>` : ''}</div>
        <div id="tableHost"></div>
      </section>`;

    $('#clearQ')?.addEventListener('click', () => { ui.q = ''; topSearch.value = ''; route(); });
    $$('[data-status]', view).forEach(b => b.onclick = () => {
      ui.status = b.dataset.status;
      $$('[data-status]', view).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      refreshTable();
    });

    refreshTable = () => {
      const q = Store.norm(ui.q);
      const status = fixed || ui.status;
      const rows = scope.filter(b => (!status || b.status === status) &&
        (!q || Store.norm([b.name, b.owner, b.nit, b.cedula, b.city, b.dept, b.email].join(' ')).includes(q)));
      if ($('#listCount')) $('#listCount').textContent = `${rows.length} ${rows.length === 1 ? 'negocio' : 'negocios'}`;
      $('#tableHost').innerHTML = rows.length ? table(rows, !cat) : emptyState(q, mode);
      $$('[data-view]', $('#tableHost')).forEach(b => b.onclick = () => openBusiness(b.dataset.view));
    };
    refreshTable();
  }

  function table(rows, showCat) {
    return `<div class="table-wrap"><table class="table">
      <thead><tr>
        <th>Negocio</th>${showCat ? '<th class="hide-sm">Tipo</th>' : ''}<th class="hide-sm">Municipio</th>
        <th class="hide-sm">Registro</th><th>Estado</th><th><span class="sr-only">Acciones</span></th>
      </tr></thead>
      <tbody>${rows.map(b => {
        const c = Store.category(b.category);
        const fresh = b.status === 'pendiente' && isRecent(b.createdAt);
        return `<tr class="${fresh ? 'is-new' : ''}">
          <td><div class="cell-biz">${avatar(b, 36)}<div><b>${esc(b.name)}</b><small>${esc(b.owner)}</small></div></div></td>
          ${showCat ? `<td class="hide-sm"><span class="cell-cat">${icon(c.icon, 16)}${esc(c.name)}</span></td>` : ''}
          <td class="hide-sm">${esc(b.city)}<small class="cell-sub">${esc(b.dept)}</small></td>
          <td class="hide-sm">${timeAgo(b.createdAt)}${fresh ? '<span class="new-dot">Nuevo</span>' : ''}</td>
          <td>${badge(b.status)}</td>
          <td><div class="cell-actions"><button class="btn btn-soft btn-sm" data-view="${b.id}">${icon('eye', 16)}<span class="hide-xs">Ver negocio</span></button></div></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;
  }

  function emptyState(q, mode) {
    if (q) return `<div class="empty"><div class="empty-ico">${icon('search', 24)}</div><h3>Sin resultados</h3><p>No hay negocios que coincidan con “${esc(ui.q)}”.</p></div>`;
    if (mode === 'verificacion') return `<div class="empty"><div class="empty-ico">${icon('check', 24)}</div><h3>Todo al día</h3><p>No hay negocios esperando verificación.</p></div>`;
    if (mode === 'bloqueados') return `<div class="empty"><div class="empty-ico">${icon('shield', 24)}</div><h3>No hay cuentas bloqueadas</h3><p>Aquí aparecerán los negocios que marques como inexistentes.</p></div>`;
    return `<div class="empty"><div class="empty-ico">${icon('store', 24)}</div><h3>Aún no hay negocios aquí</h3><p>Cuando alguien registre un negocio de este tipo aparecerá en esta lista.</p></div>`;
  }

  /* ---------- Ficha del negocio + verificación (✓ existe / ✗ no existe) ---------- */
  async function openBusiness(id) {
    let b, prods;
    try { ({ business: b, products: prods } = await Store.adminBusiness(id)); }
    catch (e) { toast(e.message, 'bad'); return; }
    const c = Store.category(b.category);
    const item = (label, value, ic, full) =>
      `<div${full ? ' class="full"' : ''}><dt>${ic ? icon(ic, 14) : ''}${label}</dt><dd>${esc(value) || '<span class="muted">No indicado</span>'}</dd></div>`;
    // Página web junto al correo (enlace que abre en otra pestaña)
    const webItem = `<div><dt>${icon('globe', 14)}Página web</dt><dd>${webLink(b.website) || '<span class="muted">No indicada</span>'}</dd></div>`;
    // NIT o cédula con botón para corregirlo (solo el administrador puede cambiarlos)
    const legalLabel = b.ownerKind === 'juridica' ? 'NIT' : 'Cédula';
    const legalItem = value => `<div><dt>${icon('idcard', 14)}${legalLabel}</dt>
      <dd class="dd-edit">${esc(value) || '<span class="muted">No indicado</span>'}
        <button type="button" class="act" data-legal title="Corregir ${legalLabel.toLowerCase()}" aria-label="Corregir ${legalLabel.toLowerCase()}">${icon('edit', 16)}</button></dd></div>`;

    const footer = {
      pendiente: `
        <span class="foot-note">${icon('alert', 16)}¿El negocio existe?</span>
        <button class="btn btn-no" data-reject title="No existe: se bloquea la cuenta del propietario">${icon('x', 18)}No existe</button>
        <button class="btn btn-ok" data-approve title="Sí existe: se publica en el buscador">${icon('check', 18)}Sí existe</button>`,
      verificado: `
        <span class="foot-note">${icon('shield', 16)}Verificado${b.verifiedAt ? ' el ' + formatDate(b.verifiedAt) : ''}</span>
        <button class="btn btn-danger-ghost" data-reject>${icon('ban', 18)}Bloquear cuenta</button>`,
      rechazado: `
        <span class="foot-note">${icon('lock', 16)}Cuenta bloqueada</span>
        <button class="btn btn-soft" data-unblock>${icon('unlock', 18)}Desbloquear y revisar de nuevo</button>`
    }[b.status];

    const d = Modal.open({
      size: 'lg',
      title: 'Ficha del negocio',
      subtitle: `Registrado ${timeAgo(b.createdAt)} · ${formatDate(b.createdAt)}`,
      body: `
        <div class="detail-head">
          ${avatar(b, 64)}
          <div>
            <h2>${esc(b.name)}</h2>
            <p><span class="cell-cat">${icon(c.icon, 16)}${esc(c.name)}</span><span class="dot"></span>${esc(b.city)}, ${esc(b.dept)} ${badge(b.status)}</p>
          </div>
        </div>

        ${b.ownerKind === 'juridica' ? `
        <h3 class="section-title">Persona jurídica</h3>
        <dl class="dl">
          ${item('Razón social', b.name, 'store')}${legalItem(b.nit)}
          ${item('Nombre del representante', b.owner, 'user')}${item('Celular', b.phone, 'phone')}
          ${item('Correo', b.email, 'mail')}${webItem}
        </dl>` : `
        <h3 class="section-title">Persona natural</h3>
        <dl class="dl">
          ${item('Nombre completo', b.owner, 'user')}${legalItem(b.cedula)}
          ${item('Correo', b.email, 'mail')}${webItem}
          ${item('Celular', b.phone, 'phone')}
        </dl>`}

        <h3 class="section-title">Negocio</h3>
        <dl class="dl">
          ${b.ownerKind === 'juridica' ? '' : item('Nombre del negocio', b.name, 'store')}${item('Tipo de negocio', c.name, c.icon)}
          ${item('Dirección', `${b.address} · ${b.city}, ${b.dept}`, 'pin', true)}
          ${item('Horario', b.hours, 'clock', true)}
          ${item('Descripción', b.description, '', true)}
        </dl>

        <h3 class="section-title">Productos publicados · ${prods.length}</h3>
        ${prods.length ? `<div class="mini-products">${prods.slice(0, 10).map(p => `<span class="pchip">${esc(p.name)} <b>${formatCOP(p.price)}</b></span>`).join('')}${prods.length > 10 ? `<span class="pchip more">+${prods.length - 10}</span>` : ''}</div>`
          : '<p class="muted small-note">Aún no ha publicado productos.</p>'}

        ${b.status === 'pendiente' ? `<div class="verify-box">${icon('alert', 18)}<div>Antes de decidir, confirma que el negocio exista: llama al celular, ${b.ownerKind === 'juridica' ? 'consulta el NIT en el RUES' : 'confirma el nombre y la cédula del propietario'} y revisa la dirección. Si marcas <b>No existe</b>, la cuenta del propietario quedará bloqueada.</div></div>` : ''}`,
      footer
    });

    // Ejecuta la acción en el servidor; si falla, muestra el motivo y no cambia nada en pantalla.
    const act = async (action, message, tone) => {
      try { await action(id); } catch (e) { toast(e.message, 'bad'); return; }
      Modal.close();
      toast(message, tone);
      route();
    };
    $('[data-approve]', d)?.addEventListener('click', () => act(Store.approve, `${b.name} fue verificado y ya aparece en el buscador`));
    $('[data-reject]', d)?.addEventListener('click', async () => {
      const ok = await confirmBox({
        tone: 'danger', iconName: 'ban',
        title: '¿Bloquear esta cuenta?',
        message: `Marcarás <strong>${esc(b.name)}</strong> como un negocio que no existe. La cuenta de <strong>${esc(b.owner)}</strong> quedará bloqueada y, cuando intente ingresar, verá un aviso para comunicarse a <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.`,
        primary: 'Sí, bloquear'
      });
      if (!ok) return openBusiness(id);
      act(Store.reject, `Se bloqueó la cuenta de ${b.owner}`, 'bad');
    });
    $('[data-unblock]', d)?.addEventListener('click', () => act(Store.unblock, 'Cuenta desbloqueada. El negocio volvió a “Por verificar”'));
    $('[data-legal]', d).addEventListener('click', () => openLegalForm(b));
  }

  /* ---------- Corregir NIT (persona jurídica) o cédula (persona natural) ---------- */
  function openLegalForm(b) {
    const juridica = b.ownerKind === 'juridica';
    const label = juridica ? 'NIT' : 'cédula';
    const d = Modal.open({
      size: 'sm',
      title: `Corregir ${label}`,
      subtitle: `${b.name} · ${juridica ? 'persona jurídica' : 'persona natural'}`,
      body: `<form id="legalForm" class="stack" novalidate>
        <label class="field"><span>${juridica ? 'NIT' : 'Cédula'}</span>
          <input class="input" name="value" required inputmode="numeric" maxlength="${juridica ? 15 : 12}"
            placeholder="${juridica ? 'Ej. 900123456-7' : 'Solo números'}" value="${esc(juridica ? b.nit : b.cedula)}"></label>
        <div class="verify-box">${icon('alert', 18)}<div>Cambia este dato solo si confirmaste el correcto con un documento (${juridica ? 'RUT o certificado del RUES' : 'cédula del propietario'}). El dueño del negocio no puede modificarlo.</div></div>
        <p class="form-error" role="alert"></p></form>`,
      footer: `<button type="button" class="btn btn-ghost" data-back>Volver a la ficha</button><button class="btn btn-primary" form="legalForm">Guardar</button>`
    });
    const form = $('#legalForm', d);
    const input = form.elements.value;
    const err = $('.form-error', form);
    $('[data-back]', d).onclick = () => openBusiness(b.id);
    input.select();
    form.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      const value = juridica ? input.value.replace(/[.\s]/g, '') : input.value.trim();
      if (juridica && !/^\d{6,12}-?\d?$/.test(value)) { err.textContent = 'Revisa el NIT (ej. 900123456-7).'; return input.focus(); }
      if (!juridica && !/^\d{6,12}$/.test(value)) { err.textContent = 'La cédula debe tener solo números (6 a 12 dígitos).'; return input.focus(); }
      const submit = $('[form=legalForm]', d);
      submit.disabled = true;
      try { await Store.updateLegalId(b.id, juridica ? { nit: value } : { documentNumber: value }); }
      catch (e2) { err.textContent = e2.message; return; }
      finally { submit.disabled = false; }
      toast(`${juridica ? 'NIT' : 'Cédula'} actualizado${juridica ? '' : 'a'}`);
      route();             // refresca las tablas (el buscador del panel también usa NIT y cédula)
      openBusiness(b.id);  // vuelve a la ficha con el dato nuevo
    };
  }

  /* ---------- Perfil del administrador ---------- */
  function viewProfile() {
    const u = Store.session();
    const s = stats;
    view.innerHTML = `
      <div class="page-head"><div><h1>Mi perfil</h1><p>Datos de tu cuenta de administrador.</p></div></div>
      <div class="profile-grid">
        <section class="panel profile-card">
          ${avatar({ name: u.name, logo: u.avatar }, 88)}
          <h2>${esc(u.name)}</h2>
          <p>${esc(u.email)}</p>
          <span class="badge badge-bad"><i></i>Administrador</span>
          <ul class="profile-meta">
            <li>${icon('shield', 16)}<span>${s.verificados} negocios verificados</span></li>
            <li>${icon('inbox', 16)}<span>${s.pendientes} por verificar</span></li>
            <li>${icon('ban', 16)}<span>${s.bloqueados} cuentas bloqueadas</span></li>
          </ul>
        </section>

        <form class="panel" id="adminForm" novalidate>
          <div class="form-section">
            <h3>Foto de perfil</h3><p>Se muestra en tu panel. Usa una imagen cuadrada.</p>
            <div class="logo-edit">
              ${avatar({ name: u.name, logo: u.avatar }, 80)}
              <div class="btns">
                <button type="button" class="btn btn-soft" id="avatarUp">${icon('upload', 17)}${u.avatar ? 'Cambiar foto' : 'Subir foto'}</button>
                ${u.avatar ? `<button type="button" class="btn btn-danger-ghost" id="avatarRm">${icon('trash', 17)}Quitar</button>` : ''}
              </div>
              <input type="file" id="avatarFile" accept="image/*" hidden>
            </div>
          </div>
          <div class="form-section">
            <h3>Datos personales</h3><p>Con este correo inicias sesión.</p>
            <div class="grid-2">
              <label class="field"><span>Nombre</span><input class="input" name="name" required maxlength="80" value="${esc(u.name)}"></label>
              <label class="field"><span>Correo</span><input class="input" type="email" name="email" required maxlength="120" value="${esc(u.email)}"></label>
            </div>
          </div>
          <div class="form-section">
            <h3>Cambiar contraseña</h3><p>Déjalo vacío si no quieres cambiarla.</p>
            <div class="grid-2">
              <label class="field"><span>Contraseña actual</span><input class="input" type="password" name="current" autocomplete="current-password"></label>
              <label class="field"><span>Nueva contraseña</span><input class="input" type="password" name="next" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Mínimo 8 caracteres"></label>
            </div>
          </div>
          <p class="form-error form-error-pad" role="alert"></p>
          <div class="form-bar"><button class="btn btn-primary">Guardar cambios</button></div>
        </form>
      </div>`;

    /* Foto de perfil: se guarda al instante (igual que el logo del negocio) */
    const saveAvatar = async (avatarUrl, okMessage) => {
      try { await Store.updateProfile({ avatarUrl }); toast(okMessage); route(); }
      catch (e) { toast(e.status === 413 ? 'La foto pesa demasiado: usa una imagen más liviana' : e.message, 'bad'); }
    };
    const avatarFile = $('#avatarFile');
    $('#avatarUp').onclick = () => avatarFile.click();
    avatarFile.onchange = async () => {
      const file = avatarFile.files[0];
      avatarFile.value = '';
      if (!file) return;
      let photo;
      try { photo = await readImage(file, 320, .85); } catch { return toast('Ese archivo no es una imagen válida', 'bad'); }
      saveAvatar(photo, 'Foto de perfil actualizada');
    };
    $('#avatarRm')?.addEventListener('click', () => saveAvatar(null, 'Foto de perfil eliminada'));

    const form = $('#adminForm');
    const err = $('.form-error', form);
    form.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      const f = form.elements;
      const name = f.name.value.trim(), email = f.email.value.trim();
      if (!name) { err.textContent = 'Escribe tu nombre.'; return f.name.focus(); }
      if (!f.email.checkValidity() || !email) { err.textContent = 'Escribe un correo válido.'; return f.email.focus(); }
      if (f.next.value) {
        if (!f.current.value) { err.textContent = 'Escribe tu contraseña actual.'; return f.current.focus(); }
        if (f.next.value.length < 8) { err.textContent = 'La nueva contraseña debe tener mínimo 8 caracteres.'; return f.next.focus(); }
      }
      const submit = $('.form-bar .btn-primary', form);
      submit.disabled = true;
      try {
        if (name !== u.name || email !== u.email) await Store.updateProfile({ name, email });
        if (f.next.value) await Store.changePassword(f.current.value, f.next.value); // el servidor verifica la actual
        toast('Perfil actualizado');
        route();
      } catch (e2) {
        err.textContent = e2.message;
      } finally {
        submit.disabled = false;
      }
    };
  }
}
