-- Merxys · cédula o NIT en la tabla usuarios, sin repetidos.
--
-- Antes: la cédula (persona natural) estaba en usuarios.cedula y el NIT (persona jurídica) en
-- negocios.nit, y nada impedía registrar dos veces la misma cédula.
-- Ahora: los dos viven en una sola columna, usuarios.cedula_o_nit (el rol dice cuál es), y la base
-- de datos NO permite que dos cuentas tengan el mismo número. El NIT se compara sin dígito de
-- verificación: "900123456-7" y "900123456" son el mismo. Se mueven los datos; no se pierde ninguno.

-- ===== 0. Si ya hay documentos repetidos, no se cambia nada: hay que resolverlos primero =====
DO $$
DECLARE
  repetidos text;
BEGIN
  SELECT string_agg(numero || ' (' || cuentas || ')', ', ')
  INTO repetidos
  FROM (
    SELECT split_part(doc, '-', 1) AS numero, string_agg(correo, ' / ') AS cuentas
    FROM (
      SELECT u.cedula AS doc, u.correo_electronico AS correo FROM usuarios u WHERE u.cedula IS NOT NULL
      UNION ALL
      SELECT n.nit, u.correo_electronico FROM negocios n JOIN usuarios u ON u.id = n.propietario_id WHERE n.nit IS NOT NULL
    ) docs
    GROUP BY 1
    HAVING count(*) > 1
  ) t;
  IF repetidos IS NOT NULL THEN
    RAISE EXCEPTION 'Hay cédulas o NIT repetidos: %. Corrige o elimina las cuentas duplicadas y vuelve a aplicar la migración.', repetidos;
  END IF;
END $$;

-- ===== 1. Una sola columna para la cédula o el NIT =====
ALTER TABLE usuarios RENAME COLUMN cedula TO cedula_o_nit;
ALTER TABLE usuarios ALTER COLUMN cedula_o_nit TYPE VARCHAR(15); -- el NIT con guion ocupa hasta 15

-- ===== 2. Mover el NIT de cada negocio a la cuenta de su dueño =====
UPDATE usuarios u
SET cedula_o_nit = n.nit
FROM negocios n
WHERE n.propietario_id = u.id AND n.nit IS NOT NULL;

ALTER TABLE negocios DROP COLUMN nit; -- también elimina su índice único (negocios_nit_key)

-- ===== 3. Sin repetidos, comparando solo el número (sin dígito de verificación) =====
-- Vale también entre tipos: la cédula de una persona natural es su NIT ante la DIAN.
-- Las cuentas sin documento (administradores) quedan en NULL y no chocan entre sí.
CREATE UNIQUE INDEX usuarios_cedula_o_nit_numero_key ON usuarios (split_part(cedula_o_nit, '-', 1));
