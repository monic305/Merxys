import { Injectable, inject, signal } from '@angular/core';
import { Api, ApiError } from './api';
import { Session } from './session';
import { CATEGORIES, UNKNOWN_CATEGORY, withCategoryUi } from './categories';
import type {
  AdminStats, AdminVisits, Business, BusinessStatus, Category, Department, Municipality,
  OwnerStats, PlaceDepartment, Product, ProductType, SearchResponse, User
} from './models';

/* ============================================================
   Merxys · Store (cliente de la API REST)
   Traduce las respuestas de la API al formato de las vistas
   (b.city, b.dept, b.status = 'verificado'…).
   ============================================================ */

/* ----- Formas que entrega la API (solo los campos que se usan) ----- */
interface ApiUser {
  id: string; name: string; email: string; role: 'ADMIN' | 'PERSONA_NATURAL' | 'PERSONA_JURIDICA';
  status: 'ACTIVE' | 'BLOCKED'; businessId: string | null; avatarUrl?: string | null;
}
interface ApiSession { expiresAt: string; user: ApiUser }
interface ApiProduct { id: string; name: string; price: number; category?: string | null; description: string; photos?: string[]; matched?: boolean }
interface ApiBusiness {
  id: string; name: string; category: { id: string; name: string }; description: string;
  municipality: { code: string; name: string }; department: { code: string; name: string };
  status: 'PENDING' | 'VERIFIED' | 'REJECTED'; phone: string; email: string; address: string;
  hours?: string | null; website?: string | null; logoUrl: string | null; coverUrl: string | null; photos?: string[];
  createdAt: string; verifiedAt: string | null; nit?: string | null;
  owner?: { id: string; name: string; documentNumber?: string | null; role: ApiUser['role'] };
  productCount?: number; products?: ApiProduct[];
}

const STATUS_TO_UI: Record<ApiBusiness['status'], BusinessStatus> = { PENDING: 'pendiente', VERIFIED: 'verificado', REJECTED: 'rechazado' };
// Persona natural y persona jurídica son dueños de negocio con los mismos permisos (rol 'owner' en la interfaz).
const KIND_TO_UI = { PERSONA_NATURAL: 'natural', PERSONA_JURIDICA: 'juridica' } as const;

export function toUser(u: ApiUser): User {
  return {
    id: u.id, name: u.name, email: u.email, role: u.role === 'ADMIN' ? 'admin' : 'owner',
    kind: u.role === 'ADMIN' ? null : KIND_TO_UI[u.role] ?? null,
    status: u.status === 'BLOCKED' ? 'bloqueado' : 'activo', businessId: u.businessId, avatar: u.avatarUrl || null
  };
}

export function toBusiness(b: ApiBusiness): Business {
  const ownerRole = b.owner?.role;
  return {
    id: b.id, name: b.name, category: b.category.id, description: b.description,
    city: b.municipality.name, dept: b.department.name, municipalityCode: b.municipality.code, departmentCode: b.department.code,
    status: STATUS_TO_UI[b.status], phone: b.phone, email: b.email, address: b.address, hours: b.hours || '', website: b.website || '',
    logo: b.logoUrl, photo: b.coverUrl, photos: b.photos || [], createdAt: b.createdAt, verifiedAt: b.verifiedAt,
    // Solo en vistas privadas (dueño y administrador):
    nit: b.nit, owner: b.owner?.name, cedula: b.owner?.documentNumber, ownerId: b.owner?.id,
    ownerKind: ownerRole && ownerRole !== 'ADMIN' ? KIND_TO_UI[ownerRole] : undefined,
    productCount: b.productCount
  };
}

export const toProduct = (p: ApiProduct): Product => ({
  ...p, category: p.category || 'General', photos: p.photos || [], description: p.description || ''
});

/** Lo que el formulario de registro envía a la API. */
export type RegisterData = Record<string, string | boolean>;

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; error: 'blocked' | 'invalid' | 'other'; message?: string };

@Injectable({ providedIn: 'root' })
export class Store {
  private readonly api = inject(Api);
  private readonly session = inject(Session);

  /** Tipos de negocio: la lista local hasta que llega la de la API. */
  readonly categories = signal<Category[]>(CATEGORIES);

  private readonly cache = new Map<string, Promise<unknown>>();
  private once<T>(key: string, fn: () => Promise<T>): Promise<T> {
    let p = this.cache.get(key) as Promise<T> | undefined;
    if (!p) {
      p = fn().catch(e => { this.cache.delete(key); throw e; });
      this.cache.set(key, p);
    }
    return p;
  }

  category(id: string | null | undefined): Category {
    return this.categories().find(c => c.id === id) || UNKNOWN_CATEGORY;
  }

  /** Carga los tipos de negocio de la API (una vez). Sin conexión, deja la lista local. */
  loadCategories(): Promise<Category[]> {
    return this.once('cats', async () => {
      this.categories.set((await this.api.request<{ id: string; name: string }[]>('/categories')).map(withCategoryUi));
    }).catch(() => {}).then(() => this.categories());
  }

  /* ----- Sesión (POST /auth/login, POST /auth/register, GET /auth/me) ----- */
  /** Cierra la sesión en el servidor (borra la cookie) y en esta página. */
  async logout(): Promise<void> {
    try { await this.api.request('/auth/logout', { method: 'POST' }); } catch { /* sin conexión: igual se limpia aquí */ }
    this.session.clear();
  }

  async login(email: string, password: string): Promise<LoginResult> {
    try {
      const res = await this.api.request<ApiSession>('/auth/login', { method: 'POST', body: { email, password } });
      const user = toUser(res.user);
      this.session.save(res.expiresAt, user);
      return { ok: true, user };
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'USER_BLOCKED') return { ok: false, error: 'blocked' };
      if (err.status === 401) return { ok: false, error: 'invalid' };
      return { ok: false, error: 'other', message: err.message };
    }
  }

  async register(data: RegisterData): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      const res = await this.api.request<ApiSession>('/auth/register', { method: 'POST', body: data });
      this.session.save(res.expiresAt, toUser(res.user));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as ApiError).message };
    }
  }

  /* ----- Ubicaciones (DIVIPOLA en el backend) ----- */
  departments(): Promise<Department[]> { return this.once('deps', () => this.api.request<Department[]>('/departments')); }
  municipalities(code: string): Promise<Municipality[]> {
    return this.once('mun:' + code, () => this.api.request<Municipality[]>(`/departments/${code}/municipalities`));
  }
  places(): Promise<PlaceDepartment[]> { return this.once('places', () => this.api.request<PlaceDepartment[]>('/search/places')); }

  /* ----- Buscador público (GET /search) ----- */
  async search(q: string, opts: { departmentCode?: string; municipalityCode?: string; categoryId?: string; page?: number } = {}): Promise<SearchResponse> {
    const r = await this.api.request<{
      total: number; categoryCounts: Record<string, number>; interpreted: { place: string | null; partial?: boolean };
      items: (ApiBusiness & { products: ApiProduct[]; productCount: number })[];
    }>('/search', { query: { q, ...opts, page: opts.page ?? 1, limit: 30 } });
    return {
      total: r.total, categoryCounts: r.categoryCounts, place: r.interpreted.place, partial: !!r.interpreted.partial,
      results: r.items.map(b => {
        const products = b.products.map(toProduct);
        return {
          business: toBusiness(b), category: this.category(b.category.id), products,
          matched: products.filter(p => p.matched), productCount: b.productCount
        };
      })
    };
  }

  /** Ficha pública con productos (GET /businesses/:id). */
  async business(id: string): Promise<{ business: Business; products: Product[] }> {
    const b = await this.api.request<ApiBusiness>(`/businesses/${id}`);
    return { business: toBusiness(b), products: (b.products || []).map(toProduct) };
  }

  /* ----- Panel del empresario (/my-business) ----- */
  async myBusiness(): Promise<Business> { return toBusiness(await this.api.request<ApiBusiness>('/my-business')); }
  async updateMyBusiness(patch: Record<string, unknown>): Promise<Business> {
    return toBusiness(await this.api.request<ApiBusiness>('/my-business', { method: 'PATCH', body: patch }));
  }
  async myProducts(): Promise<Product[]> { return (await this.api.request<ApiProduct[]>('/my-business/products')).map(toProduct); }
  async saveProduct({ id, ...data }: Partial<Product> & { photos: string[] }): Promise<Product> {
    return toProduct(await this.api.request<ApiProduct>(id ? `/my-business/products/${id}` : '/my-business/products', {
      method: id ? 'PATCH' : 'POST', body: data
    }));
  }
  deleteProduct(id: string): Promise<unknown> { return this.api.request(`/my-business/products/${id}`, { method: 'DELETE' }); }
  /* Tipos de producto del negocio: cada llamada devuelve la lista completa [{ name, productCount }] */
  myProductTypes(): Promise<ProductType[]> { return this.api.request('/my-business/product-categories'); }
  createProductType(name: string): Promise<ProductType[]> { return this.api.request('/my-business/product-categories', { method: 'POST', body: { name } }); }
  renameProductType(from: string, to: string): Promise<ProductType[]> {
    return this.api.request('/my-business/product-categories', { method: 'PATCH', body: { from, to } });
  }
  deleteProductType(name: string): Promise<ProductType[]> {
    return this.api.request('/my-business/product-categories', { method: 'DELETE', query: { name } });
  }

  /* ----- Perfil de usuario (/users/me) ----- */
  async updateProfile(patch: Record<string, unknown>): Promise<User> {
    const user = toUser(await this.api.request<ApiUser>('/users/me', { method: 'PATCH', body: patch }));
    this.session.update({ user });
    return user;
  }
  /**
   * Cambia la contraseña. El servidor cierra la sesión en TODOS los dispositivos y abre una
   * nueva solo en este navegador (nueva cookie).
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const { expiresAt } = await this.api.request<{ expiresAt: string }>('/users/me/password', {
      method: 'PATCH', body: { currentPassword, newPassword }
    });
    this.session.update({ expiresAt: new Date(expiresAt).getTime() });
  }

  /* ----- Estadísticas de visitas ----- */
  /** Avisa una visita al buscador (sin businessId) o a una ficha. Nunca falla hacia la interfaz. */
  recordVisit(businessId?: string): void {
    const VISITOR_KEY = 'merxys.visitor.v1'; // número aleatorio de este navegador (no identifica a la persona)
    let visitorId: string;
    try {
      visitorId = localStorage.getItem(VISITOR_KEY) || '';
      if (!/^[0-9a-f-]{36}$/.test(visitorId)) { visitorId = crypto.randomUUID(); localStorage.setItem(VISITOR_KEY, visitorId); }
    } catch { visitorId = crypto.randomUUID(); }
    this.api.request('/visits', { method: 'POST', body: { visitorId, ...(businessId ? { businessId } : {}) } }).catch(() => {});
  }
  myStats(): Promise<OwnerStats> { return this.api.request('/my-business/stats'); }
  adminVisits(): Promise<AdminVisits> { return this.api.request('/admin/visits'); }

  /* ----- Administración (/admin) ----- */
  async stats(): Promise<AdminStats> {
    const s = await this.api.request<{
      total: number; verified: number; pending: number; rejected: number; newThisWeek: number; oldestPendingAt: string | null;
      topMunicipalities: { name: string; total: number }[]; byCategory: { id: string; name: string; total: number; pending: number }[];
    }>('/admin/stats');
    this.categories.set(s.byCategory.map(withCategoryUi)); // la API trae todas, incluidas las recién creadas
    return {
      total: s.total, verificados: s.verified, pendientes: s.pending, bloqueados: s.rejected,
      nuevosSemana: s.newThisWeek, pendienteMasAntiguo: s.oldestPendingAt, municipios: s.topMunicipalities,
      porCategoria: s.byCategory.map(c => ({ ...withCategoryUi(c), total: c.total, pendientes: c.pending }))
    };
  }
  /**
   * Crea un tipo de negocio (POST /categories): lo pueden hacer el administrador y los dueños.
   * La agrega a la lista local para que aparezca sin recargar.
   */
  async createCategory(name: string, keywords?: string): Promise<Category> {
    const created = withCategoryUi(await this.api.request<{ id: string; name: string }>('/categories', {
      method: 'POST', body: { name, ...(keywords ? { keywords } : {}) }
    }));
    this.categories.update(list => [...list, created]);
    return created;
  }
  /** Corrige el NIT ({ nit }) o la cédula ({ documentNumber }) del dueño. */
  async updateLegalId(id: string, body: { nit: string } | { documentNumber: string }): Promise<Business> {
    return toBusiness(await this.api.request<ApiBusiness>(`/admin/businesses/${id}/legal-id`, { method: 'PATCH', body }));
  }
  /** Hasta 100 negocios (la API pagina); el filtro fino se hace en la vista. */
  async adminBusinesses({ category, status }: { category?: string; status?: BusinessStatus } = {}): Promise<Business[]> {
    const toApi = { pendiente: 'PENDING', verificado: 'VERIFIED', rechazado: 'REJECTED' };
    const r = await this.api.request<{ items: ApiBusiness[] }>('/admin/businesses', {
      query: { categoryId: category, status: status ? toApi[status] : undefined, limit: 100 }
    });
    return r.items.map(toBusiness);
  }
  async adminBusiness(id: string): Promise<{ business: Business; products: Product[] }> {
    const b = await this.api.request<ApiBusiness>(`/admin/businesses/${id}`);
    return { business: toBusiness(b), products: (b.products || []).map(toProduct) };
  }
  approve = (id: string) => this.api.request(`/admin/businesses/${id}/approve`, { method: 'POST' });
  reject = (id: string) => this.api.request(`/admin/businesses/${id}/reject`, { method: 'POST' });
  unblock = (id: string) => this.api.request(`/admin/businesses/${id}/unblock`, { method: 'POST' });
}
