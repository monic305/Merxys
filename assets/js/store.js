/* ============================================================
   Merxys · Store (capa de datos simulada)
   ------------------------------------------------------------
   Todo lo que hay aquí lo hará el backend más adelante.
   Cada función pública de `Store` equivale a un endpoint de la
   API; cuando exista el back, basta con reemplazar el cuerpo de
   la función por un `fetch()` manteniendo la misma firma.
   Persistencia temporal: localStorage.
   ============================================================ */
'use strict';

const SUPPORT_EMAIL = 'soporte@merxys.co';

/* ---------- Tipos de negocio (categorías) ---------- */
const CATEGORIES = [
  { id: 'belleza',           name: 'Belleza',              icon: 'belleza',
    keywords: 'belleza peluqueria barberia spa unas manicure pedicure maquillaje estetica cabello salon cejas pestanas',
    productTypes: ['Servicios', 'Cabello', 'Uñas', 'Facial', 'Productos'] },
  { id: 'comida',            name: 'Comida',               icon: 'comida',
    keywords: 'comida restaurante asadero lichigo almuerzo corrientazo pizza hamburguesa panaderia cafe cafeteria carne pollo comer piqueteadero comidas rapidas postres desayuno',
    productTypes: ['Platos fuertes', 'Entradas', 'Bebidas', 'Postres', 'Combos'] },
  { id: 'electricidad',      name: 'Electricidad',         icon: 'electricidad',
    keywords: 'electricidad electricista electrico electricos cable instalaciones iluminacion bombillo tomas breaker',
    productTypes: ['Materiales', 'Iluminación', 'Herramientas', 'Servicios'] },
  { id: 'electrodomesticos', name: 'Electrodomésticos',    icon: 'electrodomesticos',
    keywords: 'electrodomestico nevera lavadora televisor estufa licuadora horno microondas reparacion',
    productTypes: ['Cocina', 'Lavado', 'Televisores', 'Pequeños', 'Reparación'] },
  { id: 'tecnologia',        name: 'Tecnología',           icon: 'tecnologia',
    keywords: 'tecnologia portatil computador laptop pc celular telefono tablet gamer accesorio impresora mantenimiento',
    productTypes: ['Portátiles', 'Celulares', 'Accesorios', 'Servicio técnico'] },
  { id: 'supermercados',     name: 'Supermercados',        icon: 'supermercados',
    keywords: 'supermercado mercado viveres abarrotes tienda granos aseo fruver',
    productTypes: ['Despensa', 'Aseo', 'Frutas y verduras', 'Bebidas'] },
  { id: 'ropa',              name: 'Ropa',                 icon: 'ropa',
    keywords: 'ropa boutique moda ruana zapato camisa jean vestido calzado lana',
    productTypes: ['Mujer', 'Hombre', 'Niños', 'Calzado', 'Accesorios'] },
  { id: 'barreprecios',      name: 'Barreprecios',         icon: 'barreprecios',
    keywords: 'barreprecios miscelanea economico remate variedades ofertas todo a mil cacharreria',
    productTypes: ['Hogar', 'Papelería', 'Juguetes', 'Variedades'] },
  { id: 'construccion',      name: 'Construcción',         icon: 'construccion',
    keywords: 'construccion ferreteria cemento ladrillo material deposito ceramica pintura obra acabados',
    productTypes: ['Obra gris', 'Acabados', 'Herramientas', 'Pinturas'] },
  { id: 'vehiculos',         name: 'Lujos para vehículos', icon: 'vehiculos',
    keywords: 'lujos vehiculo carro moto accesorios polarizado lavadero sonido rines exploradoras',
    productTypes: ['Accesorios', 'Sonido', 'Iluminación', 'Estética'] },
  { id: 'agropecuario',      name: 'Agropecuario',         icon: 'agropecuario',
    keywords: 'agropecuario agro semilla abono ganado insumo fertilizante campo concentrado agricola',
    productTypes: ['Semillas', 'Fertilizantes', 'Concentrados', 'Herramientas'] },
  { id: 'inmobiliario',      name: 'Inmobiliario',         icon: 'inmobiliario',
    keywords: 'inmobiliario inmobiliaria arriendo casa apartamento lote venta finca local oficina',
    productTypes: ['Arriendo', 'Venta', 'Lotes', 'Locales'] },
  { id: 'veterinarias',      name: 'Veterinarias',         icon: 'veterinarias',
    keywords: 'veterinaria mascota perro gato concentrado vacuna peluqueria canina clinica animal',
    productTypes: ['Consultas', 'Alimento', 'Accesorios', 'Peluquería'] }
];

const DEPARTMENTS = 'Amazonas|Antioquia|Arauca|Atlántico|Bogotá D. C.|Bolívar|Boyacá|Caldas|Caquetá|Casanare|Cauca|Cesar|Chocó|Córdoba|Cundinamarca|Guainía|Guaviare|Huila|La Guajira|Magdalena|Meta|Nariño|Norte de Santander|Putumayo|Quindío|Risaralda|San Andrés y Providencia|Santander|Sucre|Tolima|Valle del Cauca|Vaupés|Vichada'.split('|');

/* ---------- Datos de demostración ---------- */
function buildSeed() {
  const day = 864e5;
  const now = Date.now();
  const ago = d => new Date(now - d * day).toISOString();

  const users = [
    { id: 'u-admin', role: 'admin', name: 'Administrador Merxys', email: 'admin@merxys.co', password: 'admin123', status: 'activo' }
  ];
  const businesses = [];
  const products = [];

  // [nombre, categoría, municipio, departamento, estado, díasAtrás, descripción, propietario, emailDemo, foto]
  const rows = [
    ['Asadero El Llanerito', 'comida', 'Sogamoso', 'Boyacá', 'verificado', 120, 'Carne a la llanera, pollo asado al carbón y mazorca. Almuerzos ejecutivos de lunes a sábado.', 'Jorge Rincón', 'llanerito@demo.co'],
    ['Lichigo Doña Rosa', 'comida', 'Sogamoso', 'Boyacá', 'verificado', 95, 'Frutas, verduras, granos y todo el lichigo de la semana a precio de plaza.', 'Rosa Pérez', 'rosa@demo.co'],
    ['Pizzería Napoli', 'comida', 'Duitama', 'Boyacá', 'verificado', 80, 'Pizza artesanal en horno de leña, lasañas y pastas.', 'Marco Salazar', 'napoli@demo.co'],
    ['Café de la Loma', 'comida', 'Salento', 'Quindío', 'verificado', 200, 'Café de origen tostado en grano y molido, métodos de filtrado.', 'Lucía Giraldo', 'cafeloma@demo.co', 'cafe'],
    ['Panadería La Espiga', 'comida', 'Tunja', 'Boyacá', 'pendiente', 1, 'Pan artesanal, almojábanas, mantecadas y tortas por encargo.', 'Hernán Cely', 'espiga@demo.co'],
    ['Taller de Uñas Lila', 'belleza', 'Sogamoso', 'Boyacá', 'verificado', 150, 'Manicure, pedicure y diseño de uñas por cita.', 'Liliana Mesa', 'lila@demo.co', 'unas'],
    ['Barbería Clásica 1950', 'belleza', 'Duitama', 'Boyacá', 'verificado', 60, 'Cortes clásicos, perfilado de barba y afeitado con toalla caliente.', 'Andrés Fonseca', 'barberia@demo.co'],
    ['Spa Raíces', 'belleza', 'Paipa', 'Boyacá', 'pendiente', 2, 'Masajes relajantes, faciales y circuito termal.', 'Paola Niño', 'spa@demo.co'],
    ['Eléctricos Sugamuxi', 'electricidad', 'Sogamoso', 'Boyacá', 'verificado', 110, 'Cables, tomas, breakers, iluminación LED e instalaciones residenciales.', 'Fabio Torres', 'electricos@demo.co'],
    ['Instalaciones JR', 'electricidad', 'Tunja', 'Boyacá', 'verificado', 45, 'Electricistas certificados RETIE para hogar y comercio.', 'Julián Roa', 'jr@demo.co'],
    ['Electrohogar Boyacá', 'electrodomesticos', 'Duitama', 'Boyacá', 'verificado', 70, 'Neveras, lavadoras, estufas y televisores con crédito.', 'Sandra Vargas', 'electrohogar@demo.co'],
    ['Servitécnicos del Sol', 'electrodomesticos', 'Sogamoso', 'Boyacá', 'pendiente', 3, 'Reparación de neveras, lavadoras y hornos microondas a domicilio.', 'Camilo Sol', 'servisol@demo.co'],
    ['TecnoPortátiles', 'tecnologia', 'Sogamoso', 'Boyacá', 'verificado', 90, 'Venta de portátiles nuevos y reacondicionados, accesorios y servicio técnico.', 'Diego Becerra', 'tecno@demo.co'],
    ['Celulares & Más', 'tecnologia', 'Tunja', 'Boyacá', 'verificado', 40, 'Celulares libres, forros, cargadores y reparación de pantallas.', 'Natalia Ruiz', 'celulares@demo.co'],
    ['Gamer Zone', 'tecnologia', 'Duitama', 'Boyacá', 'pendiente', 0, 'Computadores gamer, periféricos y consolas.', 'Kevin Moreno', 'gamer@demo.co'],
    ['Supermercado El Ahorro', 'supermercados', 'Sogamoso', 'Boyacá', 'verificado', 300, 'Víveres, aseo, carnes y fruver con domicilio gratis.', 'Gloria Patiño', 'ahorro@demo.co'],
    ['Mercaplaza Nobsa', 'supermercados', 'Nobsa', 'Boyacá', 'verificado', 130, 'Supermercado de barrio con los mejores precios de Nobsa.', 'Óscar Lemus', 'mercaplaza@demo.co'],
    ['Boutique Alma', 'ropa', 'Tunja', 'Boyacá', 'verificado', 55, 'Ropa femenina, vestidos y accesorios de diseñadoras colombianas.', 'Valentina Ortiz', 'alma@demo.co'],
    ['Ruanas de Nobsa', 'ropa', 'Nobsa', 'Boyacá', 'verificado', 210, 'Ruanas, cobijas y ponchos de lana virgen tejidos a mano.', 'Pedro Chaparro', 'ruanas@demo.co'],
    ['Barreprecios La Feria', 'barreprecios', 'Sogamoso', 'Boyacá', 'verificado', 75, 'Todo para el hogar, papelería y juguetes desde $2.000.', 'Martha Díaz', 'laferia@demo.co'],
    ['Miscelánea El Remate', 'barreprecios', 'Duitama', 'Boyacá', 'verificado', 33, 'Variedades, cacharrería y artículos de fiesta.', 'Rubén Acosta', 'remate@demo.co'],
    ['Ofertas Express', 'barreprecios', 'Tunja', 'Boyacá', 'rechazado', 20, 'Negocio reportado como inexistente.', 'Usuario Bloqueado', 'bloqueado@demo.co'],
    ['Depósito El Constructor', 'construccion', 'Sogamoso', 'Boyacá', 'verificado', 160, 'Cemento, varilla, ladrillo, arena y herramienta con entrega en obra.', 'Germán Reyes', 'constructor@demo.co'],
    ['Cerámicas de Ráquira', 'construccion', 'Ráquira', 'Boyacá', 'verificado', 140, 'Tejas, ladrillo artesanal, materas y acabados en barro.', 'Ana Suárez', 'raquira@demo.co', 'barro'],
    ['Car Spa Premium', 'vehiculos', 'Tunja', 'Boyacá', 'verificado', 50, 'Polarizados, sonido, exploradoras y lavado detallado.', 'Felipe Castro', 'carspa@demo.co'],
    ['Lujos El Pique', 'vehiculos', 'Sogamoso', 'Boyacá', 'pendiente', 4, 'Accesorios y lujos para motos y carros.', 'Wilson Pinzón', 'pique@demo.co'],
    ['Agro Sugamuxi', 'agropecuario', 'Sogamoso', 'Boyacá', 'verificado', 180, 'Semillas, abonos, fertilizantes y concentrados para ganado.', 'Ramiro Ávila', 'agro@demo.co'],
    ['Agrovet El Campo', 'agropecuario', 'Duitama', 'Boyacá', 'verificado', 65, 'Insumos agrícolas y veterinarios para el campo boyacense.', 'Edith Molina', 'agrovet@demo.co'],
    ['Inmobiliaria Horizonte', 'inmobiliario', 'Tunja', 'Boyacá', 'verificado', 100, 'Arriendo y venta de casas, apartamentos y lotes.', 'Claudia Rojas', 'horizonte@demo.co'],
    ['Arriendos Sogamoso', 'inmobiliario', 'Sogamoso', 'Boyacá', 'verificado', 85, 'Apartamentos y locales comerciales en arriendo.', 'Mauricio León', 'arriendos@demo.co'],
    ['Veterinaria Huellitas', 'veterinarias', 'Sogamoso', 'Boyacá', 'verificado', 115, 'Consulta, vacunación, peluquería canina y concentrados.', 'Dra. Carolina Mejía', 'huellitas@demo.co'],
    ['Clínica Veterinaria Animalia', 'veterinarias', 'Duitama', 'Boyacá', 'pendiente', 1, 'Urgencias 24 horas, cirugía y hospitalización.', 'Dr. Iván Pardo', 'animalia@demo.co']
  ];

  rows.forEach((r, i) => {
    const [name, category, city, dept, status, days, description, owner, email, photo] = r;
    const uid = 'u-' + (i + 1);
    const bid = 'b-' + (i + 1);
    users.push({ id: uid, role: 'owner', name: owner, email, password: 'demo123', status: status === 'rechazado' ? 'bloqueado' : 'activo', businessId: bid });
    businesses.push({
      id: bid, ownerId: uid, name, category, city, dept, status, description,
      nit: String(900100200 + i * 7311) + '-' + (i % 9),
      owner, cedula: String(1052300000 + i * 48127),
      email, phone: '3' + String(101234567 + i * 1234567).slice(0, 9),
      address: ['Cra. 11 # 14-32', 'Calle 12 # 9-45', 'Av. Central # 20-10', 'Cra. 9 # 5-60', 'Calle 18 # 11-02'][i % 5],
      hours: 'Lun a sáb · 8:00 a. m. – 7:00 p. m.',
      logo: null, photo: photo ? 'img/' + photo + '.webp' : null,
      createdAt: ago(days + (i % 3) * 0.1), verifiedAt: status === 'verificado' ? ago(Math.max(days - 1, 0)) : null
    });
  });

  const addProducts = (bid, list) => list.forEach(([name, category, price, description, photos], i) => {
    products.push({ id: bid + '-p' + i, businessId: bid, name, category, price, description, photos: photos || [], createdAt: ago(30 - i) });
  });

  addProducts('b-13', [
    ['Portátil Lenovo IdeaPad 3', 'Portátiles', 2450000, 'Ryzen 5, 16 GB RAM, SSD 512 GB, pantalla 15.6" Full HD.'],
    ['HP Pavilion 15', 'Portátiles', 3100000, 'Intel Core i7 de 12.ª generación, 16 GB RAM, SSD 1 TB.'],
    ['Asus Vivobook Go', 'Portátiles', 1650000, 'Ideal para estudiantes. 8 GB RAM, SSD 256 GB.'],
    ['Samsung Galaxy A55', 'Celulares', 1599000, '256 GB, cámara de 50 MP, pantalla Super AMOLED.'],
    ['Mouse Logitech M170', 'Accesorios', 45000, 'Inalámbrico, batería de larga duración.'],
    ['Teclado mecánico Redragon', 'Accesorios', 189000, 'Switches rojos, retroiluminación RGB, español.'],
    ['Mantenimiento preventivo', 'Servicio técnico', 80000, 'Limpieza interna, cambio de pasta térmica y optimización.']
  ]);
  addProducts('b-1', [
    ['Carne a la llanera', 'Platos fuertes', 32000, 'Porción de 400 g con papa salada, yuca y ají.'],
    ['Pollo asado entero', 'Platos fuertes', 38000, 'Pollo al carbón con arepas y papa criolla.'],
    ['Mazorca desgranada', 'Entradas', 14000, 'Con queso, tocineta y salsas de la casa.'],
    ['Limonada de coco', 'Bebidas', 9000, 'Vaso de 16 oz.']
  ]);
  addProducts('b-4', [
    ['Café en grano 500 g', 'Café', 38000, 'Tostión media, notas a panela y cítricos.', ['img/cafe.webp']],
    ['Café molido 250 g', 'Café', 21000, 'Molienda media para greca o filtro.']
  ]);
  addProducts('b-6', [
    ['Manicure semipermanente', 'Uñas', 45000, 'Incluye limpieza, esmaltado y diseño sencillo.', ['img/unas.webp']],
    ['Pedicure spa', 'Uñas', 50000, 'Exfoliación, hidratación y esmaltado.']
  ]);
  addProducts('b-24', [
    ['Teja de barro', 'Obra gris', 3500, 'Teja colonial artesanal, precio por unidad.', ['img/barro.webp']],
    ['Matera grande', 'Acabados', 65000, 'Hecha a mano, 45 cm de diámetro.']
  ]);

  return { version: 3, users, businesses, products };
}

/* ---------- Persistencia ---------- */
const DB_KEY = 'merxys.db.v3';
const SESSION_KEY = 'merxys.session.v1';

const Store = (() => {
  let db = null;

  function load() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(DB_KEY)); } catch { db = null; }
    if (!db || db.version !== 3) { db = buildSeed(); persist(); }
    return db;
  }
  function persist() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); return true; }
    catch (e) { console.warn('No se pudo guardar', e); return false; }
  }
  const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const norm = t => String(t || '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
  const statusRank = { pendiente: 0, verificado: 1, rechazado: 2 };

  return {
    norm,
    categories: CATEGORIES,
    departments: DEPARTMENTS,
    category: id => CATEGORIES.find(c => c.id === id),

    /* ----- Sesión (back: POST /auth/login, /auth/logout) ----- */
    session() {
      try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY));
        if (!s) return null;
        const user = load().users.find(u => u.id === s.userId);
        return user ? { ...user } : null;
      } catch { return null; }
    },
    login(email, password) {
      const user = load().users.find(u => norm(u.email) === norm(email));
      if (!user || user.password !== password) return { ok: false, error: 'invalid' };
      if (user.status === 'bloqueado') return { ok: false, error: 'blocked' };
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, at: Date.now() }));
      return { ok: true, user };
    },
    logout() { localStorage.removeItem(SESSION_KEY); },
    /** Redirige si el rol no coincide. Devuelve el usuario. */
    guard(role) {
      const user = this.session();
      if (!user) { location.replace('login.html'); return null; }
      if (user.status === 'bloqueado') { this.logout(); location.replace('login.html?bloqueado=1'); return null; }
      if (user.role !== role) { location.replace(user.role === 'admin' ? 'admin.html' : 'negocio.html'); return null; }
      return user;
    },
    updateUser(id, patch) {
      const u = load().users.find(x => x.id === id);
      if (!u) return null;
      if (patch.email && load().users.some(x => x.id !== id && norm(x.email) === norm(patch.email))) return { error: 'Ese correo ya está en uso.' };
      Object.assign(u, patch); persist(); return u;
    },

    /* ----- Registro (back: POST /negocios) ----- */
    register(data) {
      const d = load();
      if (d.users.some(u => norm(u.email) === norm(data.email))) return { ok: false, error: 'Ya existe una cuenta con ese correo.' };
      if (d.businesses.some(b => b.nit.replace(/\D/g, '') === data.nit.replace(/\D/g, ''))) return { ok: false, error: 'Ese NIT ya está registrado.' };
      const userId = uid('u'), businessId = uid('b');
      d.users.push({ id: userId, role: 'owner', name: data.owner, email: data.email, password: data.password, status: 'activo', businessId });
      d.businesses.push({
        id: businessId, ownerId: userId, name: data.name, category: data.category, city: data.city, dept: data.dept,
        status: 'pendiente', description: data.description, nit: data.nit, owner: data.owner, cedula: data.cedula,
        email: data.email, phone: data.phone, address: data.address, hours: data.hours || '', logo: null, photo: null,
        createdAt: new Date().toISOString(), verifiedAt: null
      });
      persist();
      localStorage.setItem(SESSION_KEY, JSON.stringify({ userId, at: Date.now() }));
      return { ok: true };
    },

    /* ----- Negocios (back: GET /negocios, PATCH /negocios/:id) ----- */
    businesses({ category, status, publicOnly } = {}) {
      return load().businesses
        .filter(b => (!category || b.category === category) && (!status || b.status === status) && (!publicOnly || b.status === 'verificado'))
        .sort((a, b) => statusRank[a.status] - statusRank[b.status] || byNewest(a, b));
    },
    business: id => load().businesses.find(b => b.id === id),
    businessOf(user) { return load().businesses.find(b => b.ownerId === user.id); },
    owner(business) { return load().users.find(u => u.id === business.ownerId); },
    updateBusiness(id, patch) {
      const b = this.business(id);
      if (!b) return null;
      delete patch.nit; delete patch.cedula; delete patch.status; // datos sensibles: el back también debe impedirlo
      Object.assign(b, patch);
      const u = this.owner(b);
      if (u) { u.name = b.owner; u.email = b.email; }
      return persist() ? b : null;
    },
    stats() {
      const all = load().businesses;
      const count = s => all.filter(b => b.status === s).length;
      return {
        total: all.length, verificados: count('verificado'), pendientes: count('pendiente'), bloqueados: count('rechazado'),
        porCategoria: CATEGORIES.map(c => ({ ...c, total: all.filter(b => b.category === c.id).length, pendientes: all.filter(b => b.category === c.id && b.status === 'pendiente').length }))
      };
    },

    /* ----- Verificación (back: POST /admin/negocios/:id/aprobar|rechazar) ----- */
    approve(id) {
      const b = this.business(id); if (!b) return;
      b.status = 'verificado'; b.verifiedAt = new Date().toISOString();
      const u = this.owner(b); if (u) u.status = 'activo';
      persist();
    },
    reject(id) {
      const b = this.business(id); if (!b) return;
      b.status = 'rechazado'; b.verifiedAt = null;
      const u = this.owner(b); if (u) u.status = 'bloqueado';
      persist();
    },
    unblock(id) {
      const b = this.business(id); if (!b) return;
      b.status = 'pendiente';
      const u = this.owner(b); if (u) u.status = 'activo';
      persist();
    },

    /* ----- Productos (back: CRUD /negocios/:id/productos) ----- */
    products(businessId) { return load().products.filter(p => p.businessId === businessId).sort(byNewest); },
    saveProduct(product) {
      const d = load();
      const snapshot = JSON.stringify(d.products);
      if (product.id) {
        const p = d.products.find(x => x.id === product.id);
        Object.assign(p, product);
      } else {
        d.products.push({ ...product, id: uid('p'), createdAt: new Date().toISOString() });
      }
      if (persist()) return true;
      d.products = JSON.parse(snapshot); // sin espacio (fotos muy pesadas): se deshace el cambio
      return false;
    },
    deleteProduct(id) { const d = load(); d.products = d.products.filter(p => p.id !== id); persist(); },

    /* ----- Búsqueda pública (back: GET /buscar?q=) ----- */
    search(query, { category, city } = {}) {
      const stop = new Set(['en', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'por', 'un', 'una', 'cerca', 'mi', 'a', 'con', 'que', 'donde', 'venden', 'busco']);
      const stem = w => w.length > 4 ? w.replace(/(es|s)$/, '') : w;
      const d = load();
      const places = new Set(d.businesses.flatMap(b => [norm(b.city), norm(b.dept)]));
      let tokens = norm(query).split(/[\s,.;]+/).filter(t => t && !stop.has(t));
      let place = city ? norm(city) : '';
      // "comida en sogamoso" → detecta el municipio dentro del texto
      tokens = tokens.filter(t => { if (!place && places.has(t)) { place = t; return false; } return true; }).map(stem);

      return d.businesses.filter(b => b.status === 'verificado').map(b => {
        const cat = this.category(b.category);
        const prods = d.products.filter(p => p.businessId === b.id);
        if (category && b.category !== category) return null;
        if (place && norm(b.city) !== place && norm(b.dept) !== place) return null;
        const base = norm([b.name, cat.name, cat.keywords, b.description, b.city, b.dept].join(' '));
        const matched = [];
        let score = 0;
        for (const t of tokens) {
          const inBase = base.includes(t);
          const hits = prods.filter(p => norm(p.name + ' ' + p.category + ' ' + p.description).includes(t));
          if (!inBase && !hits.length) return null;
          if (norm(b.name).includes(t)) score += 3;
          if (inBase) score += 2;
          if (hits.length) { score += 1; hits.forEach(h => matched.includes(h) || matched.push(h)); }
        }
        return { business: b, category: cat, products: prods, matched, score };
      }).filter(Boolean).sort((a, b) => b.score - a.score || a.business.name.localeCompare(b.business.name, 'es'));
    },
    cities() { return [...new Set(this.businesses({ publicOnly: true }).map(b => b.city))].sort((a, b) => a.localeCompare(b, 'es')); },

    reset() { db = buildSeed(); persist(); }
  };
})();
