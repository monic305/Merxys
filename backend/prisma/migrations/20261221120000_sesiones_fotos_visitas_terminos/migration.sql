-- Seguridad, portadas tipo galería, estadísticas de visitas y términos y condiciones.
--   1. usuarios.terminos_aceptados_en: cuándo aceptó los términos al registrarse.
--   2. sesiones: sesiones del navegador (cookie HttpOnly). Solo se guarda el SHA-256 del token.
--   3. fotos_negocio: varias fotos de portada por negocio (reemplaza negocios.foto_portada).
--   4. visitas: visitas al buscador y a cada ficha, para las estadísticas de los paneles.

-- 1. Términos y condiciones
ALTER TABLE "usuarios" ADD COLUMN "terminos_aceptados_en" TIMESTAMP(3);

-- 2. Sesiones
CREATE TABLE "sesiones" (
    "id" VARCHAR(64) NOT NULL,
    "usuario_id" UUID NOT NULL,
    "creada_en" TIMESTAMP(3) NOT NULL,
    "vence_en" TIMESTAMP(3) NOT NULL,
    "ultima_actividad" TIMESTAMP(3) NOT NULL,
    "mfa" VARCHAR(10),
    "datos" JSONB,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "sesiones_usuario_id_idx" ON "sesiones"("usuario_id");
CREATE INDEX "sesiones_vence_en_idx" ON "sesiones"("vence_en");
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Fotos de portada del negocio
CREATE TABLE "fotos_negocio" (
    "id" SERIAL NOT NULL,
    "negocio_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "posicion" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "fotos_negocio_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "fotos_negocio_negocio_id_posicion_idx" ON "fotos_negocio"("negocio_id", "posicion");
ALTER TABLE "fotos_negocio" ADD CONSTRAINT "fotos_negocio_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- La portada que ya tenía cada negocio pasa a ser su primera foto (no se pierde nada).
INSERT INTO "fotos_negocio" ("negocio_id", "url", "posicion")
SELECT "id", "foto_portada", 0 FROM "negocios" WHERE "foto_portada" IS NOT NULL AND "foto_portada" <> '';

ALTER TABLE "negocios" DROP COLUMN "foto_portada";

-- 4. Visitas
CREATE TABLE "visitas" (
    "id" BIGSERIAL NOT NULL,
    "negocio_id" UUID,
    "visitante" UUID NOT NULL,
    "creada_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitas_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "visitas_negocio_id_creada_en_idx" ON "visitas"("negocio_id", "creada_en");
CREATE INDEX "visitas_creada_en_idx" ON "visitas"("creada_en");
ALTER TABLE "visitas" ADD CONSTRAINT "visitas_negocio_id_fkey" FOREIGN KEY ("negocio_id") REFERENCES "negocios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
