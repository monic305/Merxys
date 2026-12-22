/* ============================================================
   Merxys · Modelos de la interfaz
   La API responde en inglés y con sus propios códigos (PENDING,
   PERSONA_NATURAL…). El servicio Store los traduce a estos
   modelos, que son los que usan las vistas.
   ============================================================ */

export type BusinessStatus = 'pendiente' | 'verificado' | 'rechazado';
export type PersonKind = 'natural' | 'juridica';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'owner';
  kind: PersonKind | null;
  status: 'activo' | 'bloqueado';
  businessId: string | null;
  avatar: string | null;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  productTypes: string[];
}

export interface Business {
  id: string;
  name: string;
  category: string;
  description: string;
  city: string;
  dept: string;
  municipalityCode: string;
  departmentCode: string;
  status: BusinessStatus;
  phone: string;
  email: string;
  address: string;
  hours: string;
  website: string;
  logo: string | null;
  photo: string | null;
  photos: string[];
  createdAt: string;
  verifiedAt: string | null;
  // Solo en vistas privadas (dueño y administrador):
  nit?: string | null;
  owner?: string;
  cedula?: string | null;
  ownerId?: string;
  ownerKind?: PersonKind;
  productCount?: number;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  photos: string[];
  matched?: boolean;
}

export interface SearchResult {
  business: Business;
  category: Category;
  products: Product[];
  matched: Product[];
  productCount: number;
}

export interface SearchResponse {
  total: number;
  categoryCounts: Record<string, number>;
  place: string | null;
  partial: boolean;
  results: SearchResult[];
}

export interface PlaceDepartment {
  code: string;
  name: string;
  municipalities: { code: string; name: string }[];
}

export interface Department {
  code: string;
  name: string;
}

export interface Municipality {
  code: string;
  name: string;
}

export interface ProductType {
  name: string;
  productCount: number;
}

export interface DailyVisits {
  date: string;
  views: number;
}

export interface OwnerStats {
  total: number;
  last7Days: number;
  previous7Days: number;
  uniqueVisitors: number;
  uniqueVisitors30Days: number;
  daily: DailyVisits[];
}

export interface AdminVisits {
  page: { uniqueVisitors: number; uniqueVisitors30Days: number; daily: DailyVisits[] };
  businesses: { uniqueVisitors: number };
  topBusinesses: { id: string; name: string; views: number }[];
}

export interface CategoryStat extends Category {
  total: number;
  pendientes: number;
}

export interface AdminStats {
  total: number;
  verificados: number;
  pendientes: number;
  bloqueados: number;
  nuevosSemana: number;
  pendienteMasAntiguo: string | null;
  municipios: { name: string; total: number }[];
  porCategoria: CategoryStat[];
}
