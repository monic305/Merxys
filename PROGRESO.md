# Merxys: progreso del desarrollo

**Corte:** domingo 13 de diciembre de 2026 (madrugada), antes de la reunión con el propietario del lunes 14.
**Rama activa:** `feature/frontend-integration`. Los cambios del bloque 7 y los ajustes del 13 y 14 de diciembre están **guardados en disco y sin commit**: no se ha hecho commit ni push.

> **Actualización del 18 de diciembre, a pedido de la propietaria del proyecto:**
> - **Persona jurídica con representante:** ya no se pide "nombre comercial". Se registra con razón social (es el nombre que aparece en el buscador, `negocios.nombre_negocio`, ahora de hasta 120 caracteres), NIT y nombre del representante (`usuarios.propietario`, privado). Las cuentas jurídicas que ya existían pasaron su razón social al negocio y quedaron con "Representante por registrar": el panel les pide escribirlo. Las 24 empresas demo recibieron su representante con el seed.
> - **Tipos de producto propios:** el "+" del menú del dueño ya no abre "Añadir producto": crea un tipo de producto ("Bebidas", "Postres"…), aunque aún no tenga productos. Tabla nueva `tipos_producto`; API `/api/my-business/product-categories` (listar, crear, renombrar con sus productos y eliminar solo si está vacío). En el panel se dice "tipo de producto" en vez de "categoría de productos".
> - **Categoría "Otro":** para negocios que no encajan en ninguna. Siempre aparece de última, también después de las categorías que se creen.
> - Migración `20261218090000_representante_tipos_producto` (antes se sacó copia de seguridad). 
> - **Buscador arreglado:**
>   - Causa principal: Live Server abrió el frontend en el puerto 5500 y la API solo aceptaba el 5501 (CORS), así que el navegador bloqueaba todas las respuestas. En desarrollo la API ahora acepta cualquier puerto de localhost/127.0.0.1; en producción sigue usando solo `CORS_ORIGINS`.
>   - Varias palabras: si ningún negocio las tiene todas ("comida rápida"), se muestran los que coinciden con alguna, con un aviso (`interpreted.partial`).
>   - Una búsqueda nueva desde la barra de arriba ya no queda limitada a la categoría que se había tocado antes.
>   - Al limpiar el buscador (o tocarlo vacío) aparece un menú con las búsquedas recientes y las recomendadas.
> - Pruebas: 48 e2e y 9 unitarias.

> **Actualización del 15 de diciembre, a pedido de la propietaria del proyecto:**
> - **El administrador corrige el NIT o la cédula** del dueño desde la ficha del negocio (botón de lápiz): `PATCH /api/admin/businesses/:id/legal-id` con `{ nit }` (persona jurídica) o `{ documentNumber }` (persona natural). Valida el formato, que el dato corresponda al tipo de persona y que el NIT no sea de otro negocio (409). El dueño sigue sin poder cambiarlos.
> - **El administrador agrega categorías** (tipos de negocio): botón "Agregar categoría" en el Resumen y en el menú lateral; `POST /api/admin/categories` con `{ name, keywords? }`. El id se arma del nombre ("Mascotas y accesorios" → `mascotas-y-accesorios`) y las palabras clave del buscador se calculan solas. Responde 409 si el nombre ya existe.
> - **De dónde salen las categorías:** de la tabla `categorias` (API `GET /api/categories`). Las 13 iniciales se cargan con el seed desde `backend/prisma/data/categories.ts`. El frontend ya no usa su lista fija: la lee de la API; la lista de `store.js` solo aporta íconos y sugerencias de las 13 iniciales (las nuevas usan un ícono genérico).
> - **Página web opcional del negocio:** columna `negocios.pagina_web` (migración `20261215120000_pagina_web`, solo agrega la columna). El dueño la escribe en "Perfil del negocio"; se muestra en su perfil, en la ficha pública, en los resultados del buscador y en la ficha del administrador. Solo acepta direcciones http(s) y completa `https://` si falta.
> - **Cédula y NIT únicos y en la tabla `usuarios`:** la columna `usuarios.cedula` pasó a llamarse `usuarios.cedula_o_nit` y guarda la cédula (persona natural) o el NIT (persona jurídica); el rol indica cuál es. Se eliminó `negocios.nit` (los NIT se movieron, no se perdió ninguno). Un índice único sobre el número sin dígito de verificación (`split_part(cedula_o_nit, '-', 1)`) impide en la base de datos registrar dos veces la misma cédula o el mismo NIT, también si se intenta saltando la API. El registro y la corrección del administrador responden 409 con un mensaje claro. La API sigue devolviendo `nit` y `owner.documentNumber` como antes, así que el frontend no cambió. Migración `20261215140000_cedula_o_nit_unico`: si encuentra documentos repetidos, se detiene sin cambiar nada y los lista.
> - **Los dueños también crean categorías:** en "Perfil del negocio", junto a "Tipo de negocio", el enlace "Agregar otra categoría" la crea y la deja elegida. La ruta pasó a ser `POST /api/categories` (administrador y dueños; sin sesión 401; máximo 10 por minuto). Se quitó `POST /api/admin/categories`.
> - **Página web junto al correo:** en los resultados del buscador (Llamar · Correo · Página web), en la ficha pública (botones Correo y Página web juntos), en el perfil del dueño y en la ficha del administrador.
> - **Buscador en celular:** el texto ocupa casi todo el ancho; el filtro de lugar es solo un ícono (se pone rojo con un punto cuando hay un lugar elegido); categorías en 3 columnas con íconos más pequeños; pie centrado y sin salirse de la pantalla. Se corrigió que el buscador pequeño de arriba apareciera también en la portada (en el celular empujaba fuera "Iniciar sesión").
> - Pruebas e2e: 44.

> **Actualización del 14 de diciembre, a pedido de la propietaria del proyecto:**
> - **Registro por tipo de persona:**
>   - **Persona natural:** nombre completo, cédula y nombre del negocio.
>   - **Persona jurídica:** razón social, NIT y nombre comercial.
>   - **En los dos casos:** correo, celular, tipo de negocio, descripción, ubicación, dirección y contraseña.
>   - Roles en la base: `ADMINISTRADOR`, `PERSONA_NATURAL` y `PERSONA_JURIDICA`.
> - **Buscador preciso:**
>   - Compara palabras completas: "pan" ya no encuentra "pantallas".
>   - Distingue la ñ: "uñas" ya no se confunde con "una".
>   - Los sinónimos (`src/search/synonyms.ts`) encuentran solo negocios que mencionan lo buscado.
>   - El nombre de una categoría ("belleza") trae la categoría completa.
>   - "uñas" ya no muestra barberías ni tecnología.
> - Migración `20261214090000_tipo_persona_busqueda`: solo renombra roles y reconstruye índices; se sacó copia de seguridad antes.

> **Actualización del 13 de diciembre (noche), a pedido de la propietaria del proyecto:**
> - Base de datos en español: tablas, columnas y valores.
> - Roles de dueño (luego reemplazados el 14 de diciembre por persona natural y persona jurídica).
> - Foto de perfil del administrador.
> - Las fotos de producto ya no tienen la columna `position`: el orden lo da el id.
> - Vista `productos_con_negocio`.
>
> Migración `20261213233000_espanol_roles_foto_perfil`, aplicada a desarrollo y pruebas sin pérdida de datos (antes se sacó una copia de seguridad).

---

## 1. Resumen del estado

| Bloque | Estado |
|---|---|
| 1. Configuración del entorno | ✅ Terminado |
| 2. Base de datos (Prisma + PostgreSQL) | ✅ Terminado |
| 3. Autenticación y roles | ✅ Terminado |
| 4. Negocios | ✅ Terminado |
| 5. Productos y servicios | ✅ Terminado |
| 6. Buscador y ubicaciones (DIVIPOLA) | ✅ Terminado |
| 7. Integración con el frontend | ✅ Terminado y probado en el navegador; **falta el commit** |
| 8. Optimización | ⏳ Sin empezar |
| 9. Despliegue | ⏳ Sin empezar (no se hizo nada a propósito) |

**Arquitectura:**

```
frontend/ (HTML + CSS + JS sin framework)  ──fetch + JWT──▶  backend/ (NestJS 12, puerto 3000, prefijo /api)
                                                                 │  Prisma 7 (adaptador pg)
                                                                 ▼
                                               PostgreSQL 17 en Docker (127.0.0.1:5433)  ◀── pgAdmin (127.0.0.1:5050)
```

> **Diferencia con el documento de requisitos:** el PDF dice que el frontend está en Angular, pero el frontend real es HTML, CSS y JavaScript sin framework. Se conservó el frontend tal cual (sin cambios de diseño) y se conectó a la API reemplazando los datos simulados de `store.js`. Si el propietario necesita Angular, hay que planificarlo como un bloque aparte.

---

## 2. Funcionalidades desarrolladas

### Backend (API REST, `backend/`)

**Autenticación (`/api/auth`)**
- `POST /register`: crea en una sola operación la cuenta del dueño y su negocio, que queda en estado PENDING. El dueño elige `role`: `PERSONA_NATURAL` (nombre completo `ownerName` + cédula `documentNumber`, sin NIT) o `PERSONA_JURIDICA` (razón social `legalName` + NIT, sin cédula). En los dos casos se piden nombre del negocio o nombre comercial, correo, celular, categoría, descripción, ubicación, dirección y contraseña. Un campo que no corresponde al tipo elegido responde 400. Valida:
  - Correo, NIT y cédula.
  - Que el municipio pertenezca al departamento.
  - Que la categoría exista.
  - Duplicados de correo y NIT, respondiendo 409.
- `POST /login`: devuelve un JWT de 8 horas. Las credenciales incorrectas reciben 401 con un mensaje genérico. Una cuenta bloqueada recibe 403 `USER_BLOCKED`.
- `GET /me`: devuelve el usuario de la sesión.
- Contraseñas con scrypt (`PasswordHasher` de `@nestjs/authentication`), comparadas en tiempo constante.
- Guard global: toda ruta exige sesión salvo las marcadas con `@Public()`.
- Roles con `@RequireRole()`: `ADMIN` para el panel de administración; `PERSONA_NATURAL` y `PERSONA_JURIDICA` (los dos son dueños de negocio, con los mismos permisos) para "mi negocio".
- Límite de peticiones: 120 por minuto en general y 10 por minuto en login y registro.

**Usuario (`/api/users/me`)**
- `PATCH`: cambia el nombre, el correo y la foto de perfil (`avatarUrl`: imagen o `null`). La foto viene en el login, en `/auth/me` y en este PATCH, pero no se carga en cada petición.
- `PATCH /password`: cambia la contraseña; exige la actual.

**Negocios**
- `GET /api/businesses/:id`: ficha pública. Solo muestra negocios verificados; el dueño puede ver el suyo aunque no lo esté. Nunca expone el NIT ni la cédula.
- `GET /api/my-business` y `PATCH /api/my-business`: el dueño ve y edita su propio negocio. El id del negocio se toma de la sesión, no de la URL. **El NIT y la cédula no se pueden editar**: el esquema los rechaza.

**Productos y servicios (`/api/my-business/products`)**
- Listar, crear, editar y borrar, siempre filtrando por el negocio de quien tiene la sesión. Si alguien intenta tocar un producto ajeno, recibe 404.
- Hasta 8 fotos por producto, en JPEG, PNG o WebP. Se valida el tipo declarado y también la firma real de los bytes del archivo.

**Ubicaciones (públicas)**
- `GET /api/departments`.
- `GET /api/departments/:code/municipalities`.
- `GET /api/municipalities/:code`.
- Datos de DIVIPOLA guardados localmente: no dependen de ninguna API externa en tiempo de ejecución.

**Categorías:** `GET /api/categories` (pública).

**Buscador (público)**
- `GET /api/search?q=&departmentCode=&municipalityCode=&categoryId=&page=&limit=`:
  - Interpreta frases como "comida en Sogamoso".
  - Ignora tildes y mayúsculas pero distingue la ñ ("uña" ≠ "una"), quita palabras vacías y tolera plurales y errores de ortografía.
  - Compara **palabras completas** ("pan" ≠ "pantallas") y usa **sinónimos** (`src/search/synonyms.ts`: "uñas" = manicure y pedicure). Un sinónimo solo encuentra negocios que mencionen lo buscado. El **nombre de la categoría** (`keywords` de `categories.ts`, como "belleza") trae la categoría completa.
  - Si solo se escriben palabras vacías, no lista todos los negocios.
  - Ordena por relevancia y solo devuelve negocios verificados.
  - Usa SQL parametrizado con índices `pg_trgm`.
- `GET /api/search/places`: departamentos y municipios que tienen negocios.

**Administración (`/api/admin`, solo ADMIN)**
- `GET /stats`: totales por estado, nuevos de la semana, pendiente más antiguo, conteo por categoría y municipios con más negocios.
- `GET /businesses?status=&categoryId=&q=` y `GET /businesses/:id`: ficha completa, con NIT y cédula.
- Acciones de verificación:
  - `POST /businesses/:id/approve`: PENDING → VERIFIED; el dueño queda activo.
  - `POST /businesses/:id/reject`: el negocio pasa a REJECTED y la cuenta del dueño queda bloqueada.
  - `POST /businesses/:id/unblock`: REJECTED → PENDING; el dueño vuelve a quedar activo.
  - Una transición inválida responde 409.

**Salud:** `GET /health` (pública) comprueba que la API llega a la base de datos.

**Seguridad general**
- `helmet`.
- CORS solo para los orígenes de `CORS_ORIGINS`.
- Variables de entorno validadas con Zod al arrancar.
- Las respuestas nunca incluyen contraseñas ni hashes.

### Frontend (`frontend/`), conectado a la API real

- `assets/js/config.js` (nuevo): URL de la API. En local apunta a `http://localhost:3000/api`; para producción hay que llenar `API_URL_PRODUCTION`.
- `assets/js/store.js`: ya no usa datos simulados. Es un cliente de la API que:
  - Guarda la sesión en `localStorage` con la clave `merxys.session.v2`.
  - Maneja los errores 401 y 403 (cuenta bloqueada).
  - Traduce los datos de la API al formato que usan las vistas.
- `registro.html` + `auth.js`:
  - El registro va contra la API.
  - Departamento y municipio son listas dependientes cargadas desde DIVIPOLA.
  - Contraseña de mínimo 8 caracteres.
- `login.html` + `auth.js`: inicio de sesión real; aviso de cuenta bloqueada; botones de demostración solo en local.
- `index.html` + `buscar.js`: buscador real con filtro de lugar (departamento o municipio), pestañas por categoría con conteos y ficha del negocio.
- `admin.html` + `admin.js`: panel conectado a `/api/admin` (resumen, verificación, listados, ficha, aprobar, rechazar y desbloquear, perfil y contraseña).
- `negocio.html` + `negocio.js`: panel del empresario conectado a la API:
  - Resumen.
  - Productos: crear, editar, borrar, renombrar categoría y subir fotos.
  - Perfil: datos del negocio, ubicación con listas dependientes, logo, propietario y correo. El NIT y la cédula se muestran pero no se pueden editar.

---

## 3. Archivos creados y modificados

### Raíz del repositorio
| Archivo | Qué es |
|---|---|
| `docker-compose.yml` | PostgreSQL 17.12 y pgAdmin 9.20, con puertos solo en `127.0.0.1`, volúmenes y red propios con prefijo `merxys-` |
| `docker/pgadmin/servers.json` | Registra el servidor de Merxys en pgAdmin |
| `.env.example` | Variables de Docker con valores de ejemplo |
| `.env` | Valores reales. **Ignorado por Git** |
| `.gitignore`, `.gitattributes` | Ignoran `.env`, `node_modules`, `dist`, el cliente generado por Prisma y `contexto/`; fijan finales de línea LF |
| `.vscode/settings.json` | Live Server en el puerto 5501 con raíz `/frontend` |
| `PROGRESO.md` | Este documento |
| `frontend/` | El frontend original, movido aquí con `git mv` |

### `backend/`
| Ruta | Contenido |
|---|---|
| `package.json` | Scripts `db:*` y `postinstall: prisma generate` |
| `.env.example` | **Nuevo hoy.** Variables de la API con valores de ejemplo seguros |
| `.env` | Valores reales. **Ignorado por Git** |
| `prisma.config.ts` | Configuración de Prisma 7 (esquema, migraciones, seed y URL) |
| `prisma/schema.prisma` | Modelo de datos (ver la sección 5) |
| `prisma/migrations/20261213074506_init/` | Tablas, enums y llaves foráneas |
| `prisma/migrations/20261213074525_search_indexes/` | `pg_trgm`, la función `merxys_norm()` y los índices GIN del buscador |
| `prisma/seed.ts` | Seed repetible sin duplicados (upsert): DIVIPOLA, categorías, datos de demostración y administrador opcional |
| `prisma/data/divipola.json` | Copia local de DIVIPOLA (DANE, conjunto gdxc-w37w): 1.122 filas |
| `prisma/data/categories.ts` | 13 categorías; `keywords` = otros nombres de la categoría completa |
| `src/search/synonyms.ts` | Grupos de sinónimos del buscador (editable) |
| `prisma/migrations/20261214090000_tipo_persona_busqueda/` | Roles persona natural/jurídica y `merxys_norm()` que conserva la ñ |
| `prisma/data/demo.ts` | 32 negocios y sus productos, todos ficticios, para demostración |
| `src/main.ts`, `src/app.setup.ts`, `src/app.module.ts` | Arranque: helmet, CORS, prefijo `/api`, validación, throttler |
| `src/app.controller.ts` | `GET /health` (**hoy se corrigió**: le faltaba `@Public()`) |
| `src/config/env.ts` | Validación de variables con Zod |
| `src/prisma/` | `PrismaService` (adaptador pg) y módulo global |
| `src/common/` | Normalización de texto, esquemas Zod comunes (imágenes, códigos DIVIPOLA, celular, paginación) y errores de Prisma |
| `src/auth/` | Registro, login, `/me`, proveedor JWT (revisa si la cuenta está bloqueada) y guard de roles |
| `src/users/` | Perfil y cambio de contraseña |
| `src/locations/` | Departamentos, municipios y validación de pertenencia |
| `src/categories/` | Lista pública de categorías |
| `src/businesses/` | Ficha pública, "mi negocio" y transformación de datos públicos y privados |
| `src/products/` | CRUD de productos del dueño |
| `src/search/` | Interpretación del texto, consulta SQL por puntaje y lugares |
| `src/admin/` | Estadísticas, listados y verificación (**hoy se agregaron** `newThisWeek` y `oldestPendingAt`) |
| `src/generated/prisma/` | Cliente generado por Prisma. **Ignorado por Git**; se regenera con `npm install` |
| `vitest.config.e2e.ts`, `test/global-setup.ts` | Las pruebas e2e usan una base aparte, `merxys_test` |
| `test/api.e2e-spec.ts` | 28 pruebas e2e |
| `src/search/search-text.spec.ts` | 4 pruebas unitarias |

### `frontend/` (bloque 7, **sin commit**)
- **Nuevo:** `assets/js/config.js`.
- **Modificados:**
  - `assets/js/store.js`, `auth.js`, `buscar.js`, `admin.js` y `negocio.js`.
  - `index.html`, `login.html`, `registro.html`, `admin.html` y `negocio.html`: cargan `config.js`; en registro se ajustaron los nombres de los campos y las listas de ubicación.
- El diseño visual no cambió.

### Cambios sin commit, según `git status`
```
M backend/src/admin/admin.service.ts
M backend/src/app.controller.ts
M backend/test/api.e2e-spec.ts
M frontend/admin.html  frontend/index.html  frontend/login.html  frontend/negocio.html  frontend/registro.html
M frontend/assets/js/{admin,auth,buscar,negocio,store}.js
?? frontend/assets/js/config.js
?? backend/.env.example
?? PROGRESO.md
```

---

## 4. Dependencias instaladas (`backend/package.json`)

**Producción:**
- NestJS: `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` (12.x).
- `@nestjs/config` y `@nestjs/authentication` 1.0.
- `@nestjs/throttler` 6.8.
- `@prisma/client` y `@prisma/adapter-pg` 7.10.1.
- `zod` 4.
- `helmet` 9.
- `dotenv`.
- `reflect-metadata` y `rxjs`.

**Desarrollo:**
- `prisma` 7.10.1 (CLI).
- `tsx`, para ejecutar el seed.
- Vitest 4 y Vite 8.
- `@nestjs/testing` y `supertest`.
- `oxlint`.
- `prettier`.
- TypeScript 6.
- `@nestjs/cli`.

**Se quitaron** `@nestjs/observe` y `@nestjs/mau`, que traía la plantilla y envían telemetría a un servicio externo.

**Imágenes de Docker:** `postgres:17.12-alpine` y `dpage/pgadmin4:9.20`.

**Aviso conocido:** `npm audit` reporta 3 vulnerabilidades altas en `effect`.
- Llegan a través de la CLI de Prisma (`@prisma/config`), que es una herramienta de desarrollo y no se incluye en la API.
- Solo se corrigen pasando a Prisma 8, que sigue en versión preliminar (RC).

---

## 5. Estado de la base de datos

**Contenedores** (proyecto de Compose `merxys`):
- `merxys-postgres`: puerto `127.0.0.1:5433`. Se usa el 5433 porque el 5432 lo ocupa otro proyecto (`clinic-pet-postgres`), que no se tocó.
- `merxys-pgadmin`: `http://127.0.0.1:5050`.
- Volúmenes `merxys-pgdata` y `merxys-pgadmin`; red `merxys-net`.

**Bases de datos:**
- `merxys`: desarrollo.
- `merxys_test`: solo para las pruebas automatizadas; se limpia sola.

**Migraciones aplicadas:** `20261213074506_init`, `20261213074525_search_indexes` y `20261213233000_espanol_roles_foto_perfil`. El esquema coincide con la base: `prisma migrate diff` no reporta diferencias.

**Modelo de datos** (nombres reales en la base; en el código TypeScript siguen en inglés gracias a `@map`):
```
departamentos (codigo CHAR(2) PK, nombre, tipo: DEPARTAMENTO | DISTRITO_CAPITAL)
  └─< municipios (codigo CHAR(5) PK, nombre, tipo: MUNICIPIO | ISLA | AREA_NO_MUNICIPALIZADA, departamento_codigo FK)
categorias (id PK, nombre, palabras_clave, orden)
usuarios (id uuid, correo_electronico único, contrasena [cifrada], propietario, cedula, foto_perfil,
          rol: ADMINISTRADOR | PERSONA_NATURAL | PERSONA_JURIDICA, estado: ACTIVO | BLOQUEADO, creado_en, actualizado_en)
          propietario = nombre completo (natural) o razón social (jurídica); cedula solo en persona natural
  └─1 negocios (id uuid, propietario_id único FK, nombre_negocio [o nombre comercial], nit único [solo persona jurídica], categoria_id FK,
                descripcion, telefono, direccion, horario, logo, foto_portada, municipio_codigo FK,
                estado: PENDIENTE | VERIFICADO | RECHAZADO, verificado_en, creado_en, actualizado_en)
        └─< productos (id uuid, negocio_id FK, tipo: PRODUCTO | SERVICIO, nombre, descripcion, precio, categoria)
              └─< imagenes_producto (id 1, 2, 3…, producto_id FK, url)  — el orden del id es el orden de las fotos
Vista productos_con_negocio: cada producto con el nombre de su negocio (solo lectura, para pgAdmin).
```

**Contenido de la base de desarrollo al cierre:**

| Tabla | Filas |
|---|---|
| departments | 33 (incluye Bogotá D.C. como distrito capital) |
| municipalities | 1.122 (1.103 municipios, 1 isla y 18 áreas no municipalizadas) |
| categories | 13 |
| usuarios | 33 (1 administrador, 24 personas jurídicas, 8 personas naturales) |
| negocios | 32 (25 verificados, 5 pendientes, 2 rechazados); un dueño por negocio |
| productos | 27 |
| imagenes_producto | 3 |

**Registros de prueba en desarrollo:** ninguno. Los de las pruebas de navegador ya se quitaron. Copia de seguridad previa a la migración: `respaldo-merxys-antes-espanol.sql`, en la carpeta temporal de la sesión; no es permanente.

**Cuentas de demostración** (ficticias, solo para el entorno local):
- Administrador: `admin@merxys.co` / `admin1234`.
- Personas jurídicas, con razón social "<negocio> S.A.S." y NIT: `tecno@demo.co`, `gamer@demo.co` y los demás de `prisma/data/demo.ts`, con la clave `demo1234`.
- Personas naturales, con cédula: `rosa@demo.co`, `lila@demo.co`, `spa@demo.co` y los demás de `DEMO_PERSONAS_NATURALES`, con la clave `demo1234`.
- Cuenta bloqueada: `bloqueado@demo.co` / `demo1234`.

---

## 6. Pruebas realizadas

| Prueba | Resultado |
|---|---|
| `npm run test:e2e` (base `merxys_test`) | ✅ **37/37**. Incluye: persona natural y jurídica, campos que no corresponden al tipo, precisión del buscador ("uñas", "pan", categoría, sinónimos), foto de perfil y orden de fotos. Cubren health y categorías, DIVIPOLA, registro y login, cuenta bloqueada, perfil, negocio propio, productos (incluido el bloqueo de acceso a productos ajenos), administración y buscador |
| `npm test` (unitarias del buscador) | ✅ 7/7 |
| `npm run lint` | ✅ Sin errores |
| `npm run build` y `tsc --noEmit` | ✅ Sin errores |
| Seed ejecutado dos veces | ✅ Sin duplicados |
| Búsquedas manuales ("zapatos", "comida en Sogamoso", "portatl"…) | ✅ Resultados coherentes (ver `contexto/`) |
| Prueba de navegador (Chrome), 14 de diciembre | ✅ Registro como persona natural y como persona jurídica, perfil de cada tipo, fichas del administrador y "uñas" en el buscador (solo salones de uñas) |
| Prueba de navegador (Chrome), 13 de diciembre | ✅ 5/5: registro con listas de ubicación → foto de perfil del administrador → panel → perfil (cambio de municipio y horario) → producto nuevo → el administrador aprueba → el buscador encuentra "chaqueta impermeable en duitama" |

**Errores corregidos hoy:**
- `GET /health` respondía 401 porque le faltaba `@Public()`. Se corrigió y se agregó una prueba e2e.
- Las pruebas e2e fallaron una vez porque el contenedor de PostgreSQL se estaba reiniciando. Al esperar a que estuviera `healthy`, pasaron.

**Errores o avisos pendientes:**
- El adaptador `pg` muestra una advertencia de obsolescencia ("client.query() when already executing") durante las pruebas e2e. Viene de la librería y no afecta los resultados.
- `npm audit`: ver la sección 4.
- En la consola del navegador aparece un 404 porque el proyecto no tiene `favicon.ico` (ya estaba registrado antes del backend). Es solo estético.
- En el buscador, cuando el lugar se detecta desde el texto ("… en duitama"), el selector de lugar sigue mostrando "Toda Colombia". El resultado es correcto, pero el selector no lo refleja.

---

## 7. Lo que falta por desarrollar

1. **Cerrar el bloque 7 en Git** (no se hizo hoy por instrucción expresa): commit en `feature/frontend-integration` y fusión en `develop`.
2. **Documentación:** actualizar `README.md` en la raíz y en el backend con la instalación paso a paso. Por ahora, los comandos están en la sección 8 de este documento.
3. **Bloque 8, optimización:**
   - Guardar las imágenes en Supabase Storage. Hoy se guardan en base64 dentro de la base de datos, como solución temporal.
   - Paginación en la interfaz del administrador; hoy pide hasta 100 negocios.
   - Mejor manejo de la sesión: refresh token o cookie httpOnly en lugar de `localStorage`.
   - Documentación OpenAPI/Swagger (opcional).
   - Que el selector de lugar del buscador refleje el lugar detectado en el texto.
4. **Bloque 9, despliegue:**
   - Supabase (base de datos y almacenamiento).
   - Hosting de la API y del frontend.
   - Variables de producción y `API_URL_PRODUCTION` en `config.js`.
   - Crear el administrador inicial con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
5. **Decisiones para la reunión con el propietario:**
   - Si se mantiene el frontend actual o se migra a Angular.
   - Confirmar: un negocio por usuario; persona natural sin NIT y persona jurídica sin cédula; la razón social se puede editar en el perfil (el NIT no); contraseña de mínimo 8 caracteres; tokens de 8 horas.
   - Dónde se alojarán las cuentas y servicios, a nombre del propietario.

**Fuera de alcance**, según el documento de requisitos: pagos, carrito de compras, mensajería, inteligencia artificial y Elasticsearch.

---

## 8. Punto exacto para continuar

**Estado al cierre:**
- La API está **detenida**.
- Los contenedores de Docker siguen **encendidos**. No se borró ningún contenedor ni volumen.
- Rama: `feature/frontend-integration`, con los cambios del bloque 7 sin commit.

### Paso 1. Levantar el entorno
En PowerShell:
```powershell
# Carpeta: raíz del proyecto (C:\Users\User\Downloads\Merxys-frontend)
docker compose up -d                 # inicia PostgreSQL y pgAdmin
docker compose ps                    # verificar: merxys-postgres debe decir "healthy"

# Carpeta: backend
cd backend
npm install                          # solo si falta node_modules (también genera el cliente de Prisma)
npm run db:deploy                    # aplica migraciones pendientes (hoy no hay ninguna)
npm run start:dev                    # API en http://localhost:3000
# Verificar en el navegador: http://localhost:3000/health  →  {"status":"ok"}
```

Luego abre `frontend/index.html` con Live Server, que usa el puerto 5501.

### Paso 2. Verificar que todo sigue en verde
En la carpeta `backend`:
```powershell
npm run test:e2e        # debe dar 28 passed
npm test                # debe dar 4 passed
```

### Paso 3. Primera tarea pendiente: cerrar el bloque 7 en Git
Solo cuando se autorice:
```powershell
git add -A
git commit -m "feat: integra el frontend con la API real"
git checkout develop
git merge --no-ff feature/frontend-integration
```

### Paso 4. Después
Actualizar los README (punto 2 de la sección 7) y empezar el **bloque 8 (optimización)** con el almacenamiento de imágenes.
