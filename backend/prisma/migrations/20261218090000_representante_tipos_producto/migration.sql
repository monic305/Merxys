-- Merxys · persona jurídica con representante, y tipos de producto propios del negocio.

-- ===== 1. Persona jurídica: razón social como nombre del negocio + nombre del representante =====
-- Antes: usuarios.propietario = razón social y negocios.nombre_negocio = nombre comercial.
-- Ahora: negocios.nombre_negocio = razón social (es lo que se ve en el buscador) y
--        usuarios.propietario = nombre del representante (privado).
-- La razón social puede tener hasta 120 caracteres. La vista productos_con_negocio usa la
-- columna, así que se borra y se vuelve a crear igual (PostgreSQL no deja cambiar el tipo antes).
DROP VIEW productos_con_negocio;
ALTER TABLE "negocios" ALTER COLUMN "nombre_negocio" SET DATA TYPE VARCHAR(120);
CREATE VIEW productos_con_negocio AS
SELECT p.id,
       n.nombre_negocio,
       p.tipo,
       p.nombre AS producto,
       p.categoria,
       p.precio,
       p.descripcion,
       (SELECT count(*) FROM imagenes_producto i WHERE i.producto_id = p.id)::int AS fotos,
       p.creado_en
FROM productos p
JOIN negocios n ON n.id = p.negocio_id;

-- Cuentas jurídicas que ya existían: la razón social pasa al negocio. El representante no se
-- conocía, así que queda "Representante por registrar" hasta que el dueño lo escriba en su perfil
-- (el panel se lo recuerda). El nombre comercial anterior deja de usarse.
UPDATE negocios n
SET nombre_negocio = u.propietario
FROM usuarios u
WHERE u.id = n.propietario_id AND u.rol = 'PERSONA_JURIDICA';

UPDATE usuarios SET propietario = 'Representante por registrar' WHERE rol = 'PERSONA_JURIDICA';

-- ===== 2. Tipos de producto que el dueño crea aunque aún no tengan productos =====
CREATE TABLE "tipos_producto" (
    "id" SERIAL NOT NULL,
    "negocio_id" UUID NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tipos_producto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tipos_producto_negocio_id_nombre_key" ON "tipos_producto"("negocio_id", "nombre");

ALTER TABLE "tipos_producto" ADD CONSTRAINT "tipos_producto_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
