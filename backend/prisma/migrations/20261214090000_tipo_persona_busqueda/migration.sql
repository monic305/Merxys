-- Merxys · tipo de persona (natural / jurídica) y buscador que distingue la ñ.
-- Solo renombra y ajusta: no se pierde ningún dato.

-- ===== 1. Roles: EMPRENDEDOR -> PERSONA_NATURAL, EMPRESA -> PERSONA_JURIDICA =====
ALTER TYPE rol RENAME VALUE 'EMPRENDEDOR' TO 'PERSONA_NATURAL';
ALTER TYPE rol RENAME VALUE 'EMPRESA' TO 'PERSONA_JURIDICA';

-- "propietario" guarda el nombre completo (persona natural) o la razón social (persona jurídica),
-- que puede ser más larga.
ALTER TABLE usuarios ALTER COLUMN propietario TYPE VARCHAR(120);

-- ===== 2. Normalización del buscador: la ñ se conserva ("uña" ya no es "una") =====
-- Debe coincidir con normalizeText() de src/common/text.ts.
CREATE OR REPLACE FUNCTION merxys_norm(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
  SELECT translate(lower(input), 'áàäâãéèëêíìïîóòöôõúùüûç', 'aaaaaeeeeiiiiooooouuuuc')
$$;

-- Los índices guardan el resultado de la función: hay que reconstruirlos con la nueva versión.
REINDEX INDEX negocios_nombre_trgm_idx;
REINDEX INDEX negocios_descripcion_trgm_idx;
REINDEX INDEX productos_nombre_trgm_idx;
REINDEX INDEX productos_texto_trgm_idx;
