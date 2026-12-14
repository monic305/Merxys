/**
 * Sinónimos del buscador: palabras que significan lo mismo para quien busca.
 * Buscar cualquier palabra de un grupo encuentra los negocios que mencionen
 * CUALQUIERA de ellas en su nombre, descripción o productos.
 *
 * Importante: un sinónimo NUNCA trae una categoría completa. "uñas" encuentra
 * los negocios que hablan de uñas, manicure o pedicure, no todos los de Belleza
 * (las barberías no aparecen). Para traer una categoría completa se usa su
 * nombre ("belleza", "comida"…), definido en prisma/data/categories.ts.
 *
 * Reglas para editar: minúsculas, sin tildes (pero con ñ), una sola palabra por término,
 * en singular. Si una palabra puede significar cosas distintas, mejor no agregarla.
 */
export const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  // Belleza
  ['uña', 'manicure', 'manicurista', 'pedicure', 'esmaltado', 'semipermanente'],
  ['peluqueria', 'peluquero', 'estilista'],
  ['barberia', 'barbero', 'barba'],
  ['cabello', 'pelo', 'cabellera'],
  ['masaje', 'spa', 'relajante'],
  ['maquillaje', 'maquilladora'],
  ['ceja', 'pestaña'],
  // Comida
  ['restaurante', 'asadero', 'pizzeria', 'comedor', 'almuerzo', 'corrientazo'],
  ['pan', 'panaderia', 'almojabana', 'mantecada'],
  ['torta', 'ponque', 'pastel', 'pasteleria'],
  ['cafe', 'cafeteria', 'tinto'],
  ['pizza', 'pizzeria'],
  ['fruta', 'verdura', 'fruver', 'lichigo'],
  // Tecnología
  ['computador', 'computadora', 'portatil', 'laptop', 'pc'],
  ['celular', 'smartphone', 'movil'],
  ['reparacion', 'arreglo', 'mantenimiento'],
  // Electrodomésticos
  ['nevera', 'refrigerador', 'nevecon'],
  ['televisor', 'tv', 'television'],
  // Ropa y calzado
  ['zapato', 'calzado', 'tenis', 'bota', 'sandalia', 'zapatilla'],
  ['ruana', 'poncho'],
  ['sudadera', 'deportiva'],
  // Vehículos
  ['carro', 'vehiculo', 'auto', 'automovil', 'camioneta'],
  ['moto', 'motocicleta'],
  ['polarizado', 'polarizar'],
  // Construcción y electricidad
  ['ferreteria', 'herramienta'],
  ['ladrillo', 'bloque'],
  ['electricista', 'electrico', 'instalacion'],
  ['bombillo', 'iluminacion', 'led', 'luminaria'],
  // Agro y veterinaria
  ['abono', 'fertilizante'],
  ['concentrado', 'alimento', 'purina'],
  ['perro', 'canino', 'cachorro'],
  ['gato', 'felino'],
  ['vacuna', 'vacunacion'],
  // Inmobiliario
  ['arriendo', 'alquiler', 'arrendamiento', 'arrendar'],
];
