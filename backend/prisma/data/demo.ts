// Datos FICTICIOS de demostración (solo desarrollo). Son los mismos negocios que
// mostraba el frontend con datos simulados, para que la demo se vea igual.
// Ningún nombre, NIT, cédula, correo ni teléfono corresponde a personas reales.

export const DEMO_PASSWORD = 'demo1234';
export const DEMO_ADMIN = { email: 'admin@merxys.co', password: 'admin1234', name: 'Administrador Merxys' };

type Status = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface DemoBusiness {
  name: string; category: string; city: string; dept: string; status: Status; daysAgo: number;
  description: string; owner: string; email: string; photo?: string;
}

export const DEMO_BUSINESSES: DemoBusiness[] = [
  ['Asadero El Llanerito', 'comida', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 120, 'Carne a la llanera, pollo asado al carbón y mazorca. Almuerzos ejecutivos de lunes a sábado.', 'Jorge Rincón', 'llanerito@demo.co'],
  ['Lichigo Doña Rosa', 'comida', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 95, 'Frutas, verduras, granos y todo el lichigo de la semana a precio de plaza.', 'Rosa Pérez', 'rosa@demo.co'],
  ['Pizzería Napoli', 'comida', 'DUITAMA', 'BOYACÁ', 'VERIFIED', 80, 'Pizza artesanal en horno de leña, lasañas y pastas.', 'Marco Salazar', 'napoli@demo.co'],
  ['Café de la Loma', 'comida', 'SALENTO', 'QUINDÍO', 'VERIFIED', 200, 'Café de origen tostado en grano y molido, métodos de filtrado.', 'Lucía Giraldo', 'cafeloma@demo.co', 'img/cafe.webp'],
  ['Panadería La Espiga', 'comida', 'TUNJA', 'BOYACÁ', 'PENDING', 1, 'Pan artesanal, almojábanas, mantecadas y tortas por encargo.', 'Hernán Cely', 'espiga@demo.co'],
  ['Taller de Uñas Lila', 'belleza', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 150, 'Manicure, pedicure y diseño de uñas por cita.', 'Liliana Mesa', 'lila@demo.co', 'img/unas.webp'],
  ['Barbería Clásica 1950', 'belleza', 'DUITAMA', 'BOYACÁ', 'VERIFIED', 60, 'Cortes clásicos, perfilado de barba y afeitado con toalla caliente.', 'Andrés Fonseca', 'barberia@demo.co'],
  ['Spa Raíces', 'belleza', 'PAIPA', 'BOYACÁ', 'PENDING', 2, 'Masajes relajantes, faciales y circuito termal.', 'Paola Niño', 'spa@demo.co'],
  ['Eléctricos Sugamuxi', 'electricidad', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 110, 'Cables, tomas, breakers, iluminación LED e instalaciones residenciales.', 'Fabio Torres', 'electricos@demo.co'],
  ['Instalaciones JR', 'electricidad', 'TUNJA', 'BOYACÁ', 'VERIFIED', 45, 'Electricistas certificados RETIE para hogar y comercio.', 'Julián Roa', 'jr@demo.co'],
  ['Electrohogar Boyacá', 'electrodomesticos', 'DUITAMA', 'BOYACÁ', 'VERIFIED', 70, 'Neveras, lavadoras, estufas y televisores con crédito.', 'Sandra Vargas', 'electrohogar@demo.co'],
  ['Servitécnicos del Sol', 'electrodomesticos', 'SOGAMOSO', 'BOYACÁ', 'PENDING', 3, 'Reparación de neveras, lavadoras y hornos microondas a domicilio.', 'Camilo Sol', 'servisol@demo.co'],
  ['TecnoPortátiles', 'tecnologia', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 90, 'Venta de portátiles nuevos y reacondicionados, accesorios y servicio técnico.', 'Diego Becerra', 'tecno@demo.co'],
  ['Celulares & Más', 'tecnologia', 'TUNJA', 'BOYACÁ', 'VERIFIED', 40, 'Celulares libres, forros, cargadores y reparación de pantallas.', 'Natalia Ruiz', 'celulares@demo.co'],
  ['Gamer Zone', 'tecnologia', 'DUITAMA', 'BOYACÁ', 'PENDING', 0, 'Computadores gamer, periféricos y consolas.', 'Kevin Moreno', 'gamer@demo.co'],
  ['Supermercado El Ahorro', 'supermercados', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 300, 'Víveres, aseo, carnes y fruver con domicilio gratis.', 'Gloria Patiño', 'ahorro@demo.co'],
  ['Mercaplaza Nobsa', 'supermercados', 'NOBSA', 'BOYACÁ', 'VERIFIED', 130, 'Supermercado de barrio con los mejores precios de Nobsa.', 'Óscar Lemus', 'mercaplaza@demo.co'],
  ['Boutique Alma', 'ropa', 'TUNJA', 'BOYACÁ', 'VERIFIED', 55, 'Ropa femenina, vestidos y accesorios de diseñadoras colombianas.', 'Valentina Ortiz', 'alma@demo.co'],
  ['Ruanas de Nobsa', 'ropa', 'NOBSA', 'BOYACÁ', 'VERIFIED', 210, 'Ruanas, cobijas y ponchos de lana virgen tejidos a mano.', 'Pedro Chaparro', 'ruanas@demo.co'],
  ['Barreprecios La Feria', 'barreprecios', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 75, 'Todo para el hogar, papelería y juguetes desde $2.000.', 'Martha Díaz', 'laferia@demo.co'],
  ['Miscelánea El Remate', 'barreprecios', 'DUITAMA', 'BOYACÁ', 'VERIFIED', 33, 'Variedades, cacharrería y artículos de fiesta.', 'Rubén Acosta', 'remate@demo.co'],
  ['Ofertas Express', 'barreprecios', 'TUNJA', 'BOYACÁ', 'REJECTED', 20, 'Negocio reportado como inexistente.', 'Usuario Bloqueado', 'bloqueado@demo.co'],
  ['Depósito El Constructor', 'construccion', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 160, 'Cemento, varilla, ladrillo, arena y herramienta con entrega en obra.', 'Germán Reyes', 'constructor@demo.co'],
  ['Cerámicas de Ráquira', 'construccion', 'RÁQUIRA', 'BOYACÁ', 'VERIFIED', 140, 'Tejas, ladrillo artesanal, materas y acabados en barro.', 'Ana Suárez', 'raquira@demo.co', 'img/barro.webp'],
  ['Car Spa Premium', 'vehiculos', 'TUNJA', 'BOYACÁ', 'VERIFIED', 50, 'Polarizados, sonido, exploradoras y lavado detallado.', 'Felipe Castro', 'carspa@demo.co'],
  ['Lujos El Pique', 'vehiculos', 'SOGAMOSO', 'BOYACÁ', 'PENDING', 4, 'Accesorios y lujos para motos y carros.', 'Wilson Pinzón', 'pique@demo.co'],
  ['Agro Sugamuxi', 'agropecuario', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 180, 'Semillas, abonos, fertilizantes y concentrados para ganado.', 'Ramiro Ávila', 'agro@demo.co'],
  ['Agrovet El Campo', 'agropecuario', 'DUITAMA', 'BOYACÁ', 'VERIFIED', 65, 'Insumos agrícolas y veterinarios para el campo boyacense.', 'Edith Molina', 'agrovet@demo.co'],
  ['Inmobiliaria Horizonte', 'inmobiliario', 'TUNJA', 'BOYACÁ', 'VERIFIED', 100, 'Arriendo y venta de casas, apartamentos y lotes.', 'Claudia Rojas', 'horizonte@demo.co'],
  ['Arriendos Sogamoso', 'inmobiliario', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 85, 'Apartamentos y locales comerciales en arriendo.', 'Mauricio León', 'arriendos@demo.co'],
  ['Veterinaria Huellitas', 'veterinarias', 'SOGAMOSO', 'BOYACÁ', 'VERIFIED', 115, 'Consulta, vacunación, peluquería canina y concentrados.', 'Dra. Carolina Mejía', 'huellitas@demo.co'],
  ['Clínica Veterinaria Animalia', 'veterinarias', 'DUITAMA', 'BOYACÁ', 'PENDING', 1, 'Urgencias 24 horas, cirugía y hospitalización.', 'Dr. Iván Pardo', 'animalia@demo.co'],
].map(([name, category, city, dept, status, daysAgo, description, owner, email, photo]) => ({
  name, category, city, dept, status, daysAgo, description, owner, email, photo,
} as DemoBusiness));

/**
 * Dueños registrados como PERSONA NATURAL (nombre completo + cédula, sin NIT).
 * Todos los demás son PERSONA JURÍDICA (razón social "<negocio> S.A.S." + NIT, sin cédula).
 * Cada negocio tiene un único dueño y cada dueño un único negocio.
 */
export const DEMO_PERSONAS_NATURALES = new Set([
  'rosa@demo.co', 'lila@demo.co', 'barberia@demo.co', 'spa@demo.co', 'jr@demo.co',
  'ruanas@demo.co', 'remate@demo.co', 'raquira@demo.co',
]);

type DemoProduct = [name: string, category: string, price: number, description: string, type?: 'SERVICE', photos?: string[]];

/** Productos y servicios por correo del dueño del negocio. */
export const DEMO_PRODUCTS: Record<string, DemoProduct[]> = {
  'tecno@demo.co': [
    ['Portátil Lenovo IdeaPad 3', 'Portátiles', 2450000, 'Ryzen 5, 16 GB RAM, SSD 512 GB, pantalla 15.6" Full HD.'],
    ['HP Pavilion 15', 'Portátiles', 3100000, 'Intel Core i7 de 12.ª generación, 16 GB RAM, SSD 1 TB.'],
    ['Asus Vivobook Go', 'Portátiles', 1650000, 'Ideal para estudiantes. 8 GB RAM, SSD 256 GB.'],
    ['Samsung Galaxy A55', 'Celulares', 1599000, '256 GB, cámara de 50 MP, pantalla Super AMOLED.'],
    ['Mouse Logitech M170', 'Accesorios', 45000, 'Inalámbrico, batería de larga duración.'],
    ['Teclado mecánico Redragon', 'Accesorios', 189000, 'Switches rojos, retroiluminación RGB, español.'],
    ['Mantenimiento preventivo', 'Servicio técnico', 80000, 'Limpieza interna, cambio de pasta térmica y optimización.', 'SERVICE'],
    ['Reparación de computadores', 'Servicio técnico', 120000, 'Diagnóstico y reparación de portátiles y computadores de escritorio.', 'SERVICE'],
  ],
  'llanerito@demo.co': [
    ['Carne a la llanera', 'Platos fuertes', 32000, 'Porción de 400 g con papa salada, yuca y ají.'],
    ['Pollo asado entero', 'Platos fuertes', 38000, 'Pollo al carbón con arepas y papa criolla.'],
    ['Mazorca desgranada', 'Entradas', 14000, 'Con queso, tocineta y salsas de la casa.'],
    ['Limonada de coco', 'Bebidas', 9000, 'Vaso de 16 oz.'],
  ],
  'cafeloma@demo.co': [
    ['Café en grano 500 g', 'Café', 38000, 'Tostión media, notas a panela y cítricos.', undefined, ['img/cafe.webp']],
    ['Café molido 250 g', 'Café', 21000, 'Molienda media para greca o filtro.'],
    ['Torta de café y nueces', 'Postres', 12000, 'Porción individual de torta casera.'],
  ],
  'lila@demo.co': [
    ['Manicure semipermanente', 'Uñas', 45000, 'Incluye limpieza, esmaltado y diseño sencillo.', 'SERVICE', ['img/unas.webp']],
    ['Pedicure spa', 'Uñas', 50000, 'Exfoliación, hidratación y esmaltado.', 'SERVICE'],
  ],
  'raquira@demo.co': [
    ['Teja de barro', 'Obra gris', 3500, 'Teja colonial artesanal, precio por unidad.', undefined, ['img/barro.webp']],
    ['Matera grande', 'Acabados', 65000, 'Hecha a mano, 45 cm de diámetro.'],
  ],
  'alma@demo.co': [
    ['Zapatos de cuero para dama', 'Calzado', 189000, 'Tacón bajo, cuero colombiano, tallas 35 a 40.'],
    ['Sudadera deportiva', 'Deportiva', 95000, 'Conjunto de chaqueta y pantalón en tela perchada.'],
    ['Vestido largo estampado', 'Mujer', 159000, 'Tela fresca, tallas S a L.'],
  ],
  'carspa@demo.co': [
    ['Polarizado completo', 'Estética', 350000, 'Película de seguridad con garantía de un año.', 'SERVICE'],
    ['Mantenimiento de motos', 'Servicios', 90000, 'Cambio de aceite, ajuste de cadena y revisión general.', 'SERVICE'],
  ],
  'napoli@demo.co': [
    ['Pizza familiar hawaiana', 'Pizzas', 52000, '8 porciones, masa delgada en horno de leña.'],
    ['Lasaña boloñesa', 'Pastas', 28000, 'Porción personal gratinada.'],
  ],
};
