-- Merxys · nombres en español, roles EMPRENDEDOR/EMPRESA, foto de perfil y orden de fotos sin "position".
--
-- Escrita a mano con RENAME para CONSERVAR los datos (Prisma, por defecto, borraría y
-- recrearía las tablas). Lo único que se elimina es la columna "position" de las fotos
-- (su orden pasa al id numérico) y el id UUID antiguo de esas fotos.

-- ===== 1. Tipos enumerados (los valores se guardan por referencia: renombrar no toca filas) =====
ALTER TYPE "DepartmentKind"   RENAME TO tipo_departamento;
ALTER TYPE "MunicipalityKind" RENAME TO tipo_municipio;

ALTER TYPE "Role" RENAME VALUE 'ADMIN' TO 'ADMINISTRADOR';
ALTER TYPE "Role" RENAME VALUE 'OWNER' TO 'EMPRESA'; -- todos los dueños actuales tienen NIT
ALTER TYPE "Role" ADD VALUE 'EMPRENDEDOR' BEFORE 'EMPRESA';
ALTER TYPE "Role" RENAME TO rol;

ALTER TYPE "UserStatus" RENAME VALUE 'ACTIVE'  TO 'ACTIVO';
ALTER TYPE "UserStatus" RENAME VALUE 'BLOCKED' TO 'BLOQUEADO';
ALTER TYPE "UserStatus" RENAME TO estado_usuario;

ALTER TYPE "BusinessStatus" RENAME VALUE 'PENDING'  TO 'PENDIENTE';
ALTER TYPE "BusinessStatus" RENAME VALUE 'VERIFIED' TO 'VERIFICADO';
ALTER TYPE "BusinessStatus" RENAME VALUE 'REJECTED' TO 'RECHAZADO';
ALTER TYPE "BusinessStatus" RENAME TO estado_negocio;

ALTER TYPE "ProductType" RENAME VALUE 'PRODUCT' TO 'PRODUCTO';
ALTER TYPE "ProductType" RENAME VALUE 'SERVICE' TO 'SERVICIO';
ALTER TYPE "ProductType" RENAME TO tipo_producto;

-- ===== 2. departamentos =====
ALTER TABLE departments RENAME TO departamentos;
ALTER TABLE departamentos RENAME COLUMN code TO codigo;
ALTER TABLE departamentos RENAME COLUMN name TO nombre;
ALTER TABLE departamentos RENAME COLUMN kind TO tipo;
ALTER TABLE departamentos RENAME CONSTRAINT departments_pkey TO departamentos_pkey;

-- ===== 3. municipios =====
ALTER TABLE municipalities RENAME TO municipios;
ALTER TABLE municipios RENAME COLUMN code TO codigo;
ALTER TABLE municipios RENAME COLUMN name TO nombre;
ALTER TABLE municipios RENAME COLUMN kind TO tipo;
ALTER TABLE municipios RENAME COLUMN department_code TO departamento_codigo;
ALTER TABLE municipios RENAME CONSTRAINT municipalities_pkey TO municipios_pkey;
ALTER TABLE municipios RENAME CONSTRAINT municipalities_department_code_fkey TO municipios_departamento_codigo_fkey;
ALTER INDEX municipalities_department_code_idx RENAME TO municipios_departamento_codigo_idx;

-- ===== 4. categorias =====
ALTER TABLE categories RENAME TO categorias;
ALTER TABLE categorias RENAME COLUMN name TO nombre;
ALTER TABLE categorias RENAME COLUMN keywords TO palabras_clave;
ALTER TABLE categorias RENAME COLUMN sort_order TO orden;
ALTER TABLE categorias RENAME CONSTRAINT categories_pkey TO categorias_pkey;
ALTER INDEX categories_name_key RENAME TO categorias_nombre_key;

-- ===== 5. usuarios =====
ALTER TABLE users RENAME TO usuarios;
ALTER TABLE usuarios RENAME COLUMN email TO correo_electronico;
ALTER TABLE usuarios RENAME COLUMN password_hash TO contrasena;
ALTER TABLE usuarios RENAME COLUMN name TO propietario;
ALTER TABLE usuarios RENAME COLUMN document_number TO cedula;
ALTER TABLE usuarios RENAME COLUMN role TO rol;
ALTER TABLE usuarios RENAME COLUMN status TO estado;
ALTER TABLE usuarios RENAME COLUMN created_at TO creado_en;
ALTER TABLE usuarios RENAME COLUMN updated_at TO actualizado_en;
ALTER TABLE usuarios ALTER COLUMN rol DROP DEFAULT; -- el rol se elige siempre al crear la cuenta
ALTER TABLE usuarios ADD COLUMN foto_perfil TEXT;
ALTER TABLE usuarios RENAME CONSTRAINT users_pkey TO usuarios_pkey;
ALTER INDEX users_email_key RENAME TO usuarios_correo_electronico_key;
COMMENT ON COLUMN usuarios.contrasena IS 'Contraseña cifrada (hash scrypt). Nunca se guarda la contraseña real.';

-- ===== 6. negocios =====
ALTER TABLE businesses RENAME TO negocios;
ALTER TABLE negocios RENAME COLUMN owner_id TO propietario_id;
ALTER TABLE negocios RENAME COLUMN name TO nombre_negocio;
ALTER TABLE negocios RENAME COLUMN category_id TO categoria_id;
ALTER TABLE negocios RENAME COLUMN description TO descripcion;
ALTER TABLE negocios RENAME COLUMN phone TO telefono;
ALTER TABLE negocios RENAME COLUMN address TO direccion;
ALTER TABLE negocios RENAME COLUMN hours TO horario;
ALTER TABLE negocios RENAME COLUMN logo_url TO logo;
ALTER TABLE negocios RENAME COLUMN cover_url TO foto_portada;
ALTER TABLE negocios RENAME COLUMN municipality_code TO municipio_codigo;
ALTER TABLE negocios RENAME COLUMN status TO estado;
ALTER TABLE negocios RENAME COLUMN verified_at TO verificado_en;
ALTER TABLE negocios RENAME COLUMN created_at TO creado_en;
ALTER TABLE negocios RENAME COLUMN updated_at TO actualizado_en;
ALTER TABLE negocios RENAME CONSTRAINT businesses_pkey TO negocios_pkey;
ALTER TABLE negocios RENAME CONSTRAINT businesses_owner_id_fkey TO negocios_propietario_id_fkey;
ALTER TABLE negocios RENAME CONSTRAINT businesses_category_id_fkey TO negocios_categoria_id_fkey;
ALTER TABLE negocios RENAME CONSTRAINT businesses_municipality_code_fkey TO negocios_municipio_codigo_fkey;
ALTER INDEX businesses_owner_id_key RENAME TO negocios_propietario_id_key;
ALTER INDEX businesses_nit_key RENAME TO negocios_nit_key;
ALTER INDEX businesses_status_category_id_idx RENAME TO negocios_estado_categoria_id_idx;
ALTER INDEX businesses_municipality_code_idx RENAME TO negocios_municipio_codigo_idx;
ALTER INDEX businesses_name_trgm_idx RENAME TO negocios_nombre_trgm_idx;
ALTER INDEX businesses_description_trgm_idx RENAME TO negocios_descripcion_trgm_idx;

-- ===== 7. productos =====
ALTER TABLE products RENAME TO productos;
ALTER TABLE productos RENAME COLUMN business_id TO negocio_id;
ALTER TABLE productos RENAME COLUMN type TO tipo;
ALTER TABLE productos RENAME COLUMN name TO nombre;
ALTER TABLE productos RENAME COLUMN description TO descripcion;
ALTER TABLE productos RENAME COLUMN price TO precio;
ALTER TABLE productos RENAME COLUMN category TO categoria;
ALTER TABLE productos RENAME COLUMN created_at TO creado_en;
ALTER TABLE productos RENAME COLUMN updated_at TO actualizado_en;
ALTER TABLE productos RENAME CONSTRAINT products_pkey TO productos_pkey;
ALTER TABLE productos RENAME CONSTRAINT products_business_id_fkey TO productos_negocio_id_fkey;
ALTER INDEX products_business_id_created_at_idx RENAME TO productos_negocio_id_creado_en_idx;
ALTER INDEX products_name_trgm_idx RENAME TO productos_nombre_trgm_idx;
ALTER INDEX products_text_trgm_idx RENAME TO productos_texto_trgm_idx;

-- ===== 8. imagenes_producto: sin "position"; el orden lo da un id numérico =====
ALTER TABLE product_images RENAME TO imagenes_producto;
ALTER TABLE imagenes_producto RENAME COLUMN product_id TO producto_id;
ALTER TABLE imagenes_producto RENAME CONSTRAINT product_images_product_id_fkey TO imagenes_producto_producto_id_fkey;
ALTER TABLE imagenes_producto DROP CONSTRAINT product_images_pkey;
ALTER TABLE imagenes_producto RENAME COLUMN id TO id_anterior;

-- Nuevo id 1, 2, 3… asignado en el orden actual de las fotos (producto, posición): la portada sigue primero.
CREATE SEQUENCE imagenes_producto_id_seq AS integer;
ALTER TABLE imagenes_producto ADD COLUMN id INTEGER;
UPDATE imagenes_producto i
SET id = o.n
FROM (SELECT id_anterior, row_number() OVER (ORDER BY producto_id, position) AS n FROM imagenes_producto) o
WHERE o.id_anterior = i.id_anterior;
SELECT setval('imagenes_producto_id_seq', COALESCE((SELECT max(id) FROM imagenes_producto), 0) + 1, false);
ALTER TABLE imagenes_producto ALTER COLUMN id SET NOT NULL;
ALTER TABLE imagenes_producto ALTER COLUMN id SET DEFAULT nextval('imagenes_producto_id_seq');
ALTER SEQUENCE imagenes_producto_id_seq OWNED BY imagenes_producto.id;
ALTER TABLE imagenes_producto ADD CONSTRAINT imagenes_producto_pkey PRIMARY KEY (id);

ALTER TABLE imagenes_producto DROP COLUMN id_anterior;
ALTER TABLE imagenes_producto DROP COLUMN position; -- también elimina el índice único (product_id, position)
CREATE INDEX imagenes_producto_producto_id_idx ON imagenes_producto (producto_id);

-- ===== 9. Vista de consulta: productos con el nombre de su negocio =====
-- La tabla "productos" guarda negocio_id (el identificador), no el nombre: el nombre puede
-- repetirse o cambiar. Esta vista muestra el nombre del negocio para leer los datos en pgAdmin.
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
