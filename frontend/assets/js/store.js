/* ============================================================
   Merxys · Store (cliente de la API REST)
   ------------------------------------------------------------
   Única puerta entre la interfaz y el backend NestJS.
   - Envía el token JWT en `Authorization: Bearer …`.
   - Traduce las respuestas de la API al formato que ya usan
     las vistas (b.city, b.dept, b.status = 'verificado'…), para
     no reescribir la interfaz.
   - Si la sesión vence o la cuenta es bloqueada, cierra la sesión
     y lleva al login.
   ============================================================ */
'use strict';

const SUPPORT_EMAIL = 'soporte@merxys.co';

/* ---------- Tipos de negocio ----------
   La lista REAL sale de la API (GET /categories, tabla `categorias`): ahí están también
   las que crea el administrador. Esta lista local solo aporta el ícono y las sugerencias
   de categorías de producto de las 13 iniciales, y sirve de respaldo si la API no responde.
   Una categoría nueva usa el ícono genérico y no trae sugerencias. */
const CATEGORIES = [
  { id: 'belleza', name: 'Belleza', icon: 'belleza', productTypes: ['Servicios', 'Cabello', 'Uñas', 'Facial', 'Productos'] },
  { id: 'comida', name: 'Comida', icon: 'comida', productTypes: ['Platos fuertes', 'Entradas', 'Bebidas', 'Postres', 'Combos'] },
  { id: 'electricidad', name: 'Electricidad', icon: 'electricidad', productTypes: ['Materiales', 'Iluminación', 'Herramientas', 'Servicios'] },
  { id: 'electrodomesticos', name: 'Electrodomésticos', icon: 'electrodomesticos', productTypes: ['Cocina', 'Lavado', 'Televisores', 'Pequeños', 'Reparación'] },
  { id: 'tecnologia', name: 'Tecnología', icon: 'tecnologia', productTypes: ['Portátiles', 'Celulares', 'Accesorios', 'Servicio técnico'] },
  { id: 'supermercados', name: 'Supermercados', icon: 'supermercados', productTypes: ['Despensa', 'Aseo', 'Frutas y verduras', 'Bebidas'] },
  { id: 'ropa', name: 'Ropa', icon: 'ropa', productTypes: ['Mujer', 'Hombre', 'Niños', 'Calzado', 'Accesorios'] },
  { id: 'barreprecios', name: 'Barreprecios', icon: 'barreprecios', productTypes: ['Hogar', 'Papelería', 'Juguetes', 'Variedades'] },
  { id: 'construccion', name: 'Construcción', icon: 'construccion', productTypes: ['Obra gris', 'Acabados', 'Herramientas', 'Pinturas'] },
  { id: 'vehiculos', name: 'Lujos para vehículos', icon: 'vehiculos', productTypes: ['Accesorios', 'Sonido', 'Iluminación', 'Estética'] },
  { id: 'agropecuario', name: 'Agropecuario', icon: 'agropecuario', productTypes: ['Semillas', 'Fertilizantes', 'Concentrados', 'Herramientas'] },
  { id: 'inmobiliario', name: 'Inmobiliario', icon: 'inmobiliario', productTypes: ['Arriendo', 'Venta', 'Lotes', 'Locales'] },
  { id: 'veterinarias', name: 'Veterinarias', icon: 'veterinarias', productTypes: ['Consultas', 'Alimento', 'Accesorios', 'Peluquería'] },
  { id: 'otro', name: 'Otro', icon: 'otro', productTypes: ['Productos', 'Servicios'] } // siempre de última
];
const UNKNOWN_CATEGORY = { id: '', name: 'Otro', icon: 'store', productTypes: [] };
/** { id, name } de la API + ícono y sugerencias locales (si las hay). */
const withCategoryUi = c => ({ ...UNKNOWN_CATEGORY, ...CATEGORIES.find(x => x.id === c.id), id: c.id, name: c.name });
let categoryList = CATEGORIES; // se reemplaza con la lista de la API al cargarla

const SESSION_KEY = 'merxys.session.v2';

/** Error de la API con el código HTTP y, si existe, el código propio (p. ej. USER_BLOCKED). */
class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

const Store = (() => {
  /* ----- Sesión local: token + usuario (el servidor valida el token en cada petición) ----- */
  function readSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY));
      if (!s?.token || Date.now() >= s.expiresAt) return null;
      return s;
    } catch { return null; }
  }
  function saveSession({ accessToken, expiresIn, user }) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token: accessToken, expiresAt: Date.now() + expiresIn * 1000, user: toUser(user) }));
  }
  const clearSession = () => localStorage.removeItem(SESSION_KEY);
  const onPanel = () => /\/(admin|negocio)\.html$/.test(location.pathname);

  /* ----- Petición HTTP ----- */
  async function api(path, { method = 'GET', body, query } = {}) {
    const session = readSession();
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (session) headers.Authorization = `Bearer ${session.token}`;
    const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '' && v !== null)) : '';

    let res;
    try {
      res = await fetch(API_URL + path + qs, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError(0, 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
    }
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) return data;

    const raw = Array.isArray(data?.message) ? data.message[0] : data?.message;
    const message = String(raw || 'Ocurrió un error inesperado.').replace(/^\w+: /, ''); // "email: Escribe…" -> "Escribe…"
    const error = new ApiError(res.status, message, data?.errorCode);

    // Sesión vencida o cuenta bloqueada mientras estaba abierta: salir del panel
    if (session && (res.status === 401 || error.code === 'USER_BLOCKED')) {
      clearSession();
      if (onPanel()) location.replace('login.html' + (error.code === 'USER_BLOCKED' ? '?bloqueado=1' : ''));
    }
    throw error;
  }

  /* ----- Traducción API -> formato de la interfaz ----- */
  const STATUS_TO_UI = { PENDING: 'pendiente', VERIFIED: 'verificado', REJECTED: 'rechazado' };
  // Persona natural y persona jurídica son dueños de negocio con los mismos permisos (rol 'owner' en la interfaz).
  const KIND_TO_UI = { PERSONA_NATURAL: 'natural', PERSONA_JURIDICA: 'juridica' };
  function toUser(u) {
    return {
      id: u.id, name: u.name, email: u.email, role: u.role === 'ADMIN' ? 'admin' : 'owner', kind: KIND_TO_UI[u.role] || null,
      status: u.status === 'BLOCKED' ? 'bloqueado' : 'activo', businessId: u.businessId, avatar: u.avatarUrl || null
    };
  }
  function toBusiness(b) {
    return {
      id: b.id, name: b.name, category: b.category.id, description: b.description,
      city: b.municipality.name, dept: b.department.name, municipalityCode: b.municipality.code, departmentCode: b.department.code,
      status: STATUS_TO_UI[b.status], phone: b.phone, email: b.email, address: b.address, hours: b.hours || '', website: b.website || '',
      logo: b.logoUrl, photo: b.coverUrl, createdAt: b.createdAt, verifiedAt: b.verifiedAt,
      // Solo en vistas privadas (dueño y administrador):
      nit: b.nit, owner: b.owner?.name, cedula: b.owner?.documentNumber, ownerId: b.owner?.id, ownerKind: KIND_TO_UI[b.owner?.role],
      productCount: b.productCount
    };
  }
  const toProduct = p => ({ ...p, category: p.category || 'General', photos: p.photos || [] });

  const norm = t => String(t || '').toLocaleLowerCase('es').normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const cache = {};
  const once = (key, fn) => (cache[key] ??= fn().catch(e => { delete cache[key]; throw e; }));

  return {
    ApiError, norm,
    get categories() { return categoryList; },
    category: id => categoryList.find(c => c.id === id) || UNKNOWN_CATEGORY,
    /** Carga los tipos de negocio de la API (una vez por página). Sin conexión, deja la lista local. */
    loadCategories: () => once('cats', async () => { categoryList = (await api('/categories')).map(withCategoryUi); })
      .catch(() => {}).then(() => categoryList),

    /* ----- Sesión (POST /auth/login, POST /auth/register, GET /auth/me) ----- */
    session: () => readSession()?.user ?? null,
    logout: clearSession,
    /** Redirige si no hay sesión o el rol no corresponde. Devuelve el usuario guardado. */
    guard(role) {
      const user = this.session();
      if (!user) { location.replace('login.html'); return null; }
      if (user.role !== role) { location.replace(user.role === 'admin' ? 'admin.html' : 'negocio.html'); return null; }
      return user;
    },
    async login(email, password) {
      try {
        const res = await api('/auth/login', { method: 'POST', body: { email, password } });
        saveSession(res);
        return { ok: true, user: toUser(res.user) };
      } catch (e) {
        if (e.code === 'USER_BLOCKED') return { ok: false, error: 'blocked' };
        if (e.status === 401) return { ok: false, error: 'invalid' };
        return { ok: false, error: 'other', message: e.message };
      }
    },
    async register(data) {
      try {
        saveSession(await api('/auth/register', { method: 'POST', body: data }));
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    /** Confirma con el servidor que el token sigue siendo válido y refresca los datos del usuario. */
    async refreshSession() {
      const user = toUser(await api('/auth/me'));
      const s = readSession();
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, user }));
      return user;
    },

    /* ----- Ubicaciones (DIVIPOLA en el backend) ----- */
    departments: () => once('deps', () => api('/departments')),
    municipalities: code => once('mun:' + code, () => api(`/departments/${code}/municipalities`)),
    places: () => once('places', () => api('/search/places')),

    /* ----- Buscador público (GET /search) ----- */
    async search(q, { departmentCode, municipalityCode, categoryId, page = 1 } = {}) {
      const r = await api('/search', { query: { q, departmentCode, municipalityCode, categoryId, page, limit: 30 } });
      return {
        total: r.total, categoryCounts: r.categoryCounts, place: r.interpreted.place, partial: !!r.interpreted.partial,
        results: r.items.map(b => {
          const products = b.products.map(toProduct);
          return { business: toBusiness(b), category: this.category(b.category.id), products, matched: products.filter(p => p.matched), productCount: b.productCount };
        })
      };
    },
    /** Ficha pública con productos (GET /businesses/:id). */
    async business(id) {
      const b = await api(`/businesses/${id}`);
      return { business: toBusiness(b), products: b.products.map(toProduct) };
    },

    /* ----- Panel del empresario (/my-business) ----- */
    myBusiness: async () => toBusiness(await api('/my-business')),
    updateMyBusiness: async patch => toBusiness(await api('/my-business', { method: 'PATCH', body: patch })),
    myProducts: async () => (await api('/my-business/products')).map(toProduct),
    saveProduct: async ({ id, ...data }) => toProduct(await api(id ? `/my-business/products/${id}` : '/my-business/products', { method: id ? 'PATCH' : 'POST', body: data })),
    deleteProduct: id => api(`/my-business/products/${id}`, { method: 'DELETE' }),
    /* Tipos de producto del negocio: cada llamada devuelve la lista completa [{ name, productCount }] */
    myProductTypes: () => api('/my-business/product-categories'),
    createProductType: name => api('/my-business/product-categories', { method: 'POST', body: { name } }),
    renameProductType: (from, to) => api('/my-business/product-categories', { method: 'PATCH', body: { from, to } }),
    deleteProductType: name => api('/my-business/product-categories', { method: 'DELETE', query: { name } }),

    /* ----- Perfil de usuario (/users/me) ----- */
    async updateProfile(patch) {
      const user = toUser(await api('/users/me', { method: 'PATCH', body: patch }));
      const s = readSession();
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, user }));
      return user;
    },
    changePassword: (currentPassword, newPassword) => api('/users/me/password', { method: 'PATCH', body: { currentPassword, newPassword } }),

    /* ----- Administración (/admin) ----- */
    async stats() {
      const s = await api('/admin/stats');
      categoryList = s.byCategory.map(withCategoryUi); // la API trae todas, incluidas las recién creadas
      return {
        total: s.total, verificados: s.verified, pendientes: s.pending, bloqueados: s.rejected,
        nuevosSemana: s.newThisWeek, pendienteMasAntiguo: s.oldestPendingAt, municipios: s.topMunicipalities,
        porCategoria: s.byCategory.map(c => ({ ...withCategoryUi(c), total: c.total, pendientes: c.pending }))
      };
    },
    /**
     * Crea un tipo de negocio (POST /categories): lo pueden hacer el administrador y los dueños.
     * La agrega a la lista local para que aparezca sin recargar. Devuelve { id, name } con su ícono.
     */
    async createCategory(name, keywords) {
      const created = withCategoryUi(await api('/categories', { method: 'POST', body: { name, ...(keywords ? { keywords } : {}) } }));
      categoryList = [...categoryList, created];
      return created;
    },
    /** Corrige el NIT ({ nit }) o la cédula ({ documentNumber }) del dueño. */
    updateLegalId: async (id, body) => toBusiness(await api(`/admin/businesses/${id}/legal-id`, { method: 'PATCH', body })),
    /** Hasta 100 negocios (la API pagina); el filtro fino se hace en la vista. */
    async adminBusinesses({ category, status } = {}) {
      const toApi = { pendiente: 'PENDING', verificado: 'VERIFIED', rechazado: 'REJECTED' };
      const r = await api('/admin/businesses', { query: { categoryId: category, status: toApi[status], limit: 100 } });
      return r.items.map(toBusiness);
    },
    async adminBusiness(id) {
      const b = await api(`/admin/businesses/${id}`);
      return { business: toBusiness(b), products: b.products.map(toProduct) };
    },
    approve: id => api(`/admin/businesses/${id}/approve`, { method: 'POST' }),
    reject: id => api(`/admin/businesses/${id}/reject`, { method: 'POST' }),
    unblock: id => api(`/admin/businesses/${id}/unblock`, { method: 'POST' })
  };
})();
