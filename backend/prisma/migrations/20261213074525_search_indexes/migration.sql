-- Buscador de Merxys: normalización de texto + índices de trigramas.
--
-- merxys_norm(texto): minúsculas y sin tildes ("Panadería" -> "panaderia").
-- Se implementa con translate() en lugar de la extensión unaccent porque
-- translate es IMMUTABLE (se puede indexar) y funciona igual en PostgreSQL
-- local y en Supabase, sin depender del esquema donde se instale unaccent.
-- La misma regla existe en TypeScript (src/common/text.ts): deben coincidir.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION merxys_norm(input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
  SELECT translate(lower(input), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc')
$$;

-- Índices GIN de trigramas: aceleran las búsquedas parciales (LIKE '%palabra%')
-- y la tolerancia a errores (similitud) sobre los campos que consulta el buscador.
CREATE INDEX businesses_name_trgm_idx        ON businesses USING gin (merxys_norm(name) gin_trgm_ops);
CREATE INDEX businesses_description_trgm_idx ON businesses USING gin (merxys_norm(description) gin_trgm_ops);
CREATE INDEX products_name_trgm_idx          ON products   USING gin (merxys_norm(name) gin_trgm_ops);
CREATE INDEX products_text_trgm_idx          ON products   USING gin (merxys_norm(category || ' ' || description) gin_trgm_ops);
