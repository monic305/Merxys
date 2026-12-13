// Tipos de negocio de Merxys (los mismos ids que usa el frontend en assets/js/store.js).
// `keywords` relaciona términos que el visitante puede escribir con la categoría
// (sinónimos sencillos): buscar "zapatos" encuentra negocios de Ropa aunque su
// nombre no tenga esa palabra. Se guardan sin tildes.
export const CATEGORIES = [
  { id: 'belleza', name: 'Belleza',
    keywords: 'belleza peluqueria barberia spa unas manicure pedicure maquillaje estetica cabello salon cejas pestanas corte barba masajes' },
  { id: 'comida', name: 'Comida',
    keywords: 'comida restaurante asadero lichigo almuerzo corrientazo pizza hamburguesa panaderia cafe cafeteria carne pollo comer piqueteadero comidas rapidas postres desayuno tortas pasteleria' },
  { id: 'electricidad', name: 'Electricidad',
    keywords: 'electricidad electricista electrico electricos cable instalaciones iluminacion bombillo tomas breaker' },
  { id: 'electrodomesticos', name: 'Electrodomésticos',
    keywords: 'electrodomestico electrodomesticos nevera lavadora televisor estufa licuadora horno microondas reparacion' },
  { id: 'tecnologia', name: 'Tecnología',
    keywords: 'tecnologia portatil computador computadores laptop pc celular telefono tablet gamer accesorio impresora mantenimiento reparacion' },
  { id: 'supermercados', name: 'Supermercados',
    keywords: 'supermercado mercado viveres abarrotes tienda granos aseo fruver' },
  { id: 'ropa', name: 'Ropa',
    keywords: 'ropa boutique moda ruana zapato zapatos calzado tenis camisa jean vestido lana deportiva' },
  { id: 'barreprecios', name: 'Barreprecios',
    keywords: 'barreprecios miscelanea economico remate variedades ofertas todo a mil cacharreria' },
  { id: 'construccion', name: 'Construcción',
    keywords: 'construccion ferreteria cemento ladrillo material deposito ceramica pintura obra acabados' },
  { id: 'vehiculos', name: 'Lujos para vehículos',
    keywords: 'lujos vehiculo vehiculos carro carros moto motos accesorios polarizado lavadero sonido rines exploradoras' },
  { id: 'agropecuario', name: 'Agropecuario',
    keywords: 'agropecuario agro semilla abono ganado insumo fertilizante campo concentrado agricola' },
  { id: 'inmobiliario', name: 'Inmobiliario',
    keywords: 'inmobiliario inmobiliaria arriendo casa apartamento lote venta finca local oficina' },
  { id: 'veterinarias', name: 'Veterinarias',
    keywords: 'veterinaria mascota mascotas perro gato concentrado vacuna peluqueria canina clinica animal' },
] as const;
