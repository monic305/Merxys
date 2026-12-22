import type { Category } from './models';

/* ---------- Tipos de negocio ----------
   La lista REAL sale de la API (GET /categories, tabla `categorias`): ahí están también
   las que crea el administrador. Esta lista local solo aporta el ícono y las sugerencias
   de tipos de producto de las 13 iniciales, y sirve de respaldo si la API no responde.
   Una categoría nueva usa el ícono genérico y no trae sugerencias. */
export const CATEGORIES: Category[] = [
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

export const UNKNOWN_CATEGORY: Category = { id: '', name: 'Otro', icon: 'store', productTypes: [] };

/** { id, name } de la API + ícono y sugerencias locales (si las hay). */
export const withCategoryUi = (c: { id: string; name: string }): Category => ({
  ...UNKNOWN_CATEGORY,
  ...CATEGORIES.find(x => x.id === c.id),
  id: c.id,
  name: c.name
});

/** Ejemplo de nombre de producto por tipo de negocio (marcador del formulario). */
export const PRODUCT_EXAMPLES: Record<string, string> = {
  belleza: 'Manicure semipermanente', comida: 'Bandeja paisa', electricidad: 'Cable THHN calibre 12',
  electrodomesticos: 'Nevera Haceb 250 L', tecnologia: 'Portátil Lenovo IdeaPad 3', supermercados: 'Arroz Diana 5 kg',
  ropa: 'Jean clásico de mujer', barreprecios: 'Juego de vasos x 6', construccion: 'Cemento gris 50 kg',
  vehiculos: 'Exploradoras LED', agropecuario: 'Abono triple 15', inmobiliario: 'Apartamento en arriendo',
  veterinarias: 'Consulta general'
};
