// Tipos de negocio de Merxys (los mismos ids que usa el frontend en src/app/core/categories.ts).
//
// `keywords` = otros NOMBRES de la categoría completa. Buscar una de estas palabras trae
// TODOS los negocios de la categoría ("belleza" -> salones, spas y barberías).
// Aquí NO van productos ni servicios concretos ("uñas", "zapatos"…): esos se buscan en lo
// que cada negocio dice que ofrece, con ayuda de los sinónimos de src/search/synonyms.ts.
// Así "uñas" muestra solo donde hacen uñas, no todas las barberías.
// Se guardan en minúsculas y sin tildes (con ñ), una palabra por término, en singular.
/** Categoría "Otro": su orden es muy alto para que quede de última, también después de las que se creen. */
export const OTHER_CATEGORY_ID = 'otro';
export const OTHER_CATEGORY_ORDER = 1000;

export const CATEGORIES = [
  { id: 'belleza', name: 'Belleza', keywords: 'belleza estetica' },
  { id: 'comida', name: 'Comida', keywords: 'comida' },
  { id: 'electricidad', name: 'Electricidad', keywords: 'electricidad' },
  { id: 'electrodomesticos', name: 'Electrodomésticos', keywords: 'electrodomestico' },
  { id: 'tecnologia', name: 'Tecnología', keywords: 'tecnologia tecnologico' },
  { id: 'supermercados', name: 'Supermercados', keywords: 'supermercado mercado viveres abarrotes' },
  { id: 'ropa', name: 'Ropa', keywords: 'ropa moda prenda' },
  { id: 'barreprecios', name: 'Barreprecios', keywords: 'barreprecios miscelanea variedades cacharreria' },
  { id: 'construccion', name: 'Construcción', keywords: 'construccion' },
  { id: 'vehiculos', name: 'Lujos para vehículos', keywords: 'lujo' },
  { id: 'agropecuario', name: 'Agropecuario', keywords: 'agropecuario agro agricola' },
  { id: 'inmobiliario', name: 'Inmobiliario', keywords: 'inmobiliario inmobiliaria inmueble' },
  { id: 'veterinarias', name: 'Veterinarias', keywords: 'veterinaria veterinario' },
  // Para negocios que no encajan en ningún tipo. Siempre va de última (ver OTHER_CATEGORY_ORDER).
  { id: OTHER_CATEGORY_ID, name: 'Otro', keywords: 'otro' },
] as const;
