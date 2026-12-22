# Cómo desplegar Merxys (paso a paso)

Esta guía pone Merxys en Internet con tres servicios gratuitos:

| Servicio | Qué hace en Merxys | Archivo del proyecto que lo configura |
| --- | --- | --- |
| **Cloudinary** | Guarda las fotos (portadas, logos, productos, perfiles). | `backend/src/images/` |
| **Render** | Corre la API (NestJS) y la base de datos PostgreSQL. | `render.yaml` |
| **Vercel** | Compila y publica el frontend Angular y reenvía `/api` a Render. | `frontend/vercel.json`, `frontend/middleware.js` |

```
 Visitante ──► Vercel (merxys.vercel.app)
                 │  aplicación Angular compilada (HTML, CSS, JS) e imágenes del sitio
                 │  /api/...  ──reenvío──►  Render: merxys-api  ──►  Render: merxys-db (PostgreSQL)
                 │                                │
                 └─ fotos de negocios ◄───────────┴──►  Cloudinary
```

Por qué Vercel reenvía `/api` en vez de llamar directo a Render: así el navegador ve la API en el
**mismo dominio** que las páginas, y la cookie de sesión (HttpOnly, `__Host-sid`) funciona como
cookie propia del sitio, sin problemas de cookies de terceros.

**Orden de los pasos y por qué:** primero Cloudinary (Render la necesita para arrancar), luego
GitHub (Render y Vercel leen el código de ahí), luego Vercel (para saber su dirección) y al final
Render (que necesita la dirección de Vercel en `CORS_ORIGINS`).

Tiempo aproximado: 45 a 60 minutos la primera vez.

---

## Paso 0 · Antes de empezar

Necesitas:

- Tu cuenta de GitHub con el repositorio `Merxys` (ya existe: `github.com/monic305/Merxys`).
- Un correo para crear las cuentas de Cloudinary, Render y Vercel (puedes entrar a Render y
  Vercel con tu cuenta de GitHub, es lo más fácil).
- Un correo y una contraseña **nuevos y seguros** para el administrador de producción
  (mínimo 12 caracteres; no uses `admin1234`, que es la de demostración).

Revisa en tu PC que todo funciona antes de subirlo:

```bash
cd backend
npm run lint
npm run build
npm test
npm run test:e2e      # necesita Docker con la base de datos encendida

cd ../frontend
npm ci                # solo la primera vez o si cambió package-lock.json
npm run build         # compila Angular igual que lo hará Vercel
npm test              # pruebas unitarias del frontend (Vitest)
npm run test:middleware
```

Todas deben terminar sin errores.

Para trabajar en tu PC: con la API encendida (`cd backend && npm run start:dev`, puerto 3000),
abre otra terminal y ejecuta `cd frontend && npm start`. El sitio queda en
<http://localhost:4200> y `ng serve` reenvía `/api` a la API local (`frontend/proxy.conf.json`).
Angular 21 necesita Node 20.19, 22.12 o 24 en adelante.

> **Nunca** pegues contraseñas, `DATABASE_URL` ni `CLOUDINARY_URL` en el chat, en un commit ni en
> un archivo del repositorio. Solo van en los paneles de Render y Vercel (y en tu `backend/.env`
> local, que git ignora).

---

## Paso 1 · Cloudinary (fotos)

1. Entra a <https://cloudinary.com> y crea una cuenta gratuita (**Sign up for free**).
2. Al terminar, abre el **Dashboard** (en el menú: *Home* o *Dashboard*, según la versión).
3. Busca el recuadro **API Environment variable**. Tiene esta forma:

   ```
   CLOUDINARY_URL=cloudinary://123456789012345:AbCdEf...@tu-cloud-name
   ```

4. Copia **solo lo que va después del `=`** (empieza por `cloudinary://`). Lo vas a pegar en Render
   en el Paso 4. Si aparece con asteriscos, toca el ícono del ojo para mostrarlo.

Qué hace Merxys con esto: la API sube cada foto nueva a la carpeta `merxys/` de tu cuenta
(`merxys/negocios/<id>`, `merxys/productos/<id>`, `merxys/usuarios/<id>`) y en la base de datos solo
guarda la dirección (`https://res.cloudinary.com/...`). Si un dueño quita una foto, también se borra
de Cloudinary.

**Opcional, para probar en tu PC:** agrega la misma línea en `backend/.env`. Las fotos de
desarrollo irán a otra carpeta (`merxys-dev/`), separadas de las de producción.

---

## Paso 2 · Subir el código a GitHub

Todo lo nuevo (sesiones con cookie, fotos en Cloudinary, estadísticas, vista previa, etc.) está
solo en tu PC. Render y Vercel despliegan lo que hay en GitHub.

1. Revisa qué vas a subir:

   ```bash
   git status
   ```

   Comprueba que **no** aparezcan `.env`, `backend/.env` ni la carpeta `backups/` (están en
   `.gitignore`; si aparecen, no los agregues).

2. Haz el commit y el push a `main` como haces siempre.

3. En GitHub, abre tu repositorio → pestaña **Actions**. Verás el flujo **CI** ejecutándose
   (`.github/workflows/ci.yml`). Tarda unos 3 a 5 minutos:
   - **API · compilar y probar**: linter, compilación, pruebas unitarias y pruebas de punta a punta
     con una base de datos temporal.
   - **Frontend Angular · compilar y probar**: compila Angular para producción, corre sus pruebas
     unitarias, las de la vista previa al compartir y revisa `vercel.json`.

   Espera el ✓ verde antes de seguir. Si sale ✗ rojo, abre el paso que falló y lee el error: no
   despliegues código que no pasa las pruebas.

---

## Paso 3 · Vercel (frontend)

1. Entra a <https://vercel.com> → **Sign Up** → **Continue with GitHub**. Elige el plan **Hobby**
   (gratis).
2. **Add New… → Project**. Si no ves tu repositorio, toca **Adjust GitHub App Permissions** y dale
   acceso al repositorio `Merxys`.
3. Junto a `Merxys`, toca **Import**.
4. Configura el proyecto así (esto es lo más importante):

   | Campo | Valor | Por qué |
   | --- | --- | --- |
   | **Project Name** | `merxys` | Define la dirección: `https://merxys.vercel.app`. Si ese nombre está ocupado, Vercel te dará otra; anótala. |
   | **Root Directory** | `frontend` (toca **Edit** y elige la carpeta) | Ahí están `package.json`, `angular.json`, `vercel.json` y `middleware.js`. |
   | **Framework Preset** | `Angular` (Vercel lo detecta solo al elegir la carpeta) | El frontend es una aplicación Angular 21. |
   | **Build Command** | `npm run build` (no hace falta tocarlo) | Ya está en `vercel.json`. |
   | **Output Directory** | `dist/merxys/browser` (no hace falta tocarlo) | Ya está en `vercel.json`: es donde Angular deja el sitio compilado. |
   | **Install Command** | `npm ci` (no hace falta tocarlo) | Ya está en `vercel.json`. |
   | **Environment Variables** | ninguna por ahora | Ver el Paso 5 si Render te da otra dirección. |

5. Toca **Deploy**. En uno o dos minutos (instala Angular y compila) verás *Congratulations*.
6. Anota la dirección de producción, por ejemplo `https://merxys.vercel.app`. Es la que va en
   `CORS_ORIGINS` (sin `/` al final).

En este momento el sitio abre, pero **el buscador todavía no carga datos**: la API aún no existe.
Es normal; lo resuelve el Paso 4.

Qué publicó Vercel:
- `frontend/vercel.json`: cómo compilar Angular, reenvía `/api/*` a `https://merxys-api.onrender.com/api/*`,
  envía a `index.html` las rutas de la aplicación (`/login`, `/mi-negocio`, `/admin`…) para que
  funcionen al recargar o al abrirlas desde un enlace, y agrega los encabezados de seguridad
  (CSP, `X-Frame-Options`, etc.).
- `frontend/.vercelignore`: deja fuera `_version-anterior/`, `tests/` y las carpetas que se
  generan al compilar.
- `frontend/middleware.js`: arma la vista previa cuando alguien comparte una ficha por WhatsApp o
  Facebook.

---

## Paso 4 · Render (API y base de datos)

`render.yaml` describe todo; Render lo lee con la opción **Blueprint** y crea los dos servicios.

1. Entra a <https://render.com> → **Get Started** → **GitHub**. Autoriza el acceso al repositorio
   `Merxys`.
2. En el panel: **New +** → **Blueprint**.
3. Elige el repositorio `Merxys`, rama `main`. Render encuentra `render.yaml` y muestra lo que va a
   crear:
   - **merxys-db**: PostgreSQL gratuito, región Virginia, sin acceso desde Internet
     (`ipAllowList: []`; solo la API lo alcanza por la red interna de Render).
   - **merxys-api**: servicio web Node 24, gratuito, región Virginia.
4. Ponle un nombre al Blueprint (por ejemplo `merxys`).
5. Render te pide las variables marcadas con `sync: false` (son secretas o dependen de ti).
   Escríbelas aquí, **en el panel de Render**:

   | Variable | Qué poner | Ejemplo |
   | --- | --- | --- |
   | `CORS_ORIGINS` | La dirección de Vercel del Paso 3, **sin `/` al final**. | `https://merxys.vercel.app` |
   | `CLOUDINARY_URL` | Lo que copiaste en el Paso 1. | `cloudinary://1234…:AbCd…@tu-cloud` |
   | `ADMIN_EMAIL` | El correo del administrador de producción. | `admin@tudominio.co` |
   | `ADMIN_PASSWORD` | Su contraseña segura (mínimo 12 caracteres). | — |

   Las demás ya vienen en `render.yaml` y no hay que tocarlas: `NODE_ENV=production`,
   `NODE_VERSION=24`, `TRUST_PROXY_HOPS=2` (Vercel + Render) y `DATABASE_URL` (Render la llena sola
   con la conexión interna a `merxys-db`).

6. Toca **Apply**. Render crea primero la base de datos y luego la API.

### Qué pasa durante el despliegue (para entender los registros)

Abre **merxys-api → Logs**. Verás, en orden:

1. **Build** (`npm ci --include=dev && npm run build`): instala dependencias, genera el cliente de
   Prisma y compila TypeScript. Tarda 2 a 4 minutos.
2. **Start** (`npm run start:render`), que hace tres cosas:
   - `prisma migrate deploy`: crea todas las tablas (usuarios, negocios, sesiones, visitas…).
   - `prisma db seed`: carga los 33 departamentos y 1.122 municipios (DIVIPOLA), las categorías y
     crea el administrador de `ADMIN_EMAIL`. **No** carga negocios de demostración: en producción
     el directorio empieza vacío.
   - `node dist/main`: inicia la API.
3. Render consulta `GET /health`. Cuando responde `{"status":"ok"}`, el servicio queda **Live**.

El primer arranque tarda más (carga los municipios). Los siguientes son rápidos porque el seed
detecta que ya están.

### Revisa la dirección de la API

Arriba, en **merxys-api**, aparece su dirección. Lo normal es `https://merxys-api.onrender.com`.

- **Si es exactamente esa:** no tienes que cambiar nada. Pasa al Paso 6.
- **Si Render le agregó algo** (por ejemplo `https://merxys-api-x7k2.onrender.com`, porque el nombre
  estaba ocupado): haz el Paso 5.

---

## Paso 5 · Solo si la dirección de Render es distinta

1. En tu PC, abre `frontend/vercel.json` y cambia el destino del reenvío por tu dirección real:

   ```json
   { "source": "/api/:path*", "destination": "https://merxys-api-x7k2.onrender.com/api/:path*" }
   ```

2. Haz commit y push. Vercel vuelve a desplegar solo.
3. En Vercel → tu proyecto → **Settings → Environment Variables**, agrega
   `MERXYS_API_URL` = `https://merxys-api-x7k2.onrender.com` (para la vista previa al compartir).
   Luego **Deployments → … → Redeploy** para que la tome.

---

## Paso 6 · Comprobar que todo funciona

Haz estas pruebas en orden, con la dirección de Vercel (cámbiala si la tuya es otra).

### 6.1 La API responde

```bash
curl https://merxys-api.onrender.com/health
# → {"status":"ok"}

curl https://merxys.vercel.app/api/categories
# → lista de categorías en JSON: el reenvío de Vercel a Render funciona
```

Si la primera vez tarda casi un minuto, es normal: el servicio gratuito estaba dormido.

### 6.2 El sitio y la sesión

1. Abre `https://merxys.vercel.app`. Debe cargar el buscador (todavía sin negocios).
2. Abre **Sobre nosotros** y **Términos**: deben verse bien.
3. Entra a `/login` con `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Debe abrir el panel del
   administrador.
4. Comprueba la cookie segura: en el navegador, **F12 → Application → Cookies →
   https://merxys.vercel.app**. Debe existir `__Host-sid` con **HttpOnly** ✓, **Secure** ✓ y
   **SameSite: Strict**. No debe haber ningún token en *Local Storage*, solo
   `merxys.session.v3` con tu nombre y rol.
5. **Mi perfil → cambia la contraseña del administrador** y vuelve a entrar con la nueva. Así
   compruebas el cambio de contraseña, y la de `ADMIN_PASSWORD` deja de valer (el seed nunca la
   vuelve a poner, porque solo crea el administrador si no existe).

### 6.3 Un negocio de prueba completo

1. Cierra sesión y entra a **Registra tu negocio**. Completa los datos y marca **Acepto los términos
   y condiciones**.
2. En el panel del dueño → **Perfil del negocio → Fotos de portada**: sube 2 fotos y toca
   **Guardar portada**.
3. Abre Cloudinary → **Media Library** → carpeta `merxys/negocios/…`: deben estar las dos fotos.
   Si no, revisa el Paso 8 (Cloudinary).
4. Entra como administrador → **Por verificar** → verifica el negocio.
5. Abre el buscador en una ventana de incógnito y busca el negocio. Abre su ficha: debe verse la
   portada tipo Facebook.
6. Vuelve al panel del dueño → **Resumen**: en unos segundos aparece la visita en "Visitas en 7
   días" (la visita del propio dueño no cuenta; la de incógnito sí).

### 6.4 La vista previa al compartir

Copia el enlace de la ficha (algo como `https://merxys.vercel.app/?negocio=<id>`) y pruébalo así:

```bash
curl -A "WhatsApp/2.23.20.0" "https://merxys.vercel.app/?negocio=<id>"
```

Debe responder una página corta con `<meta property="og:title" content="Nombre · Categoría en
Municipio, Departamento">` y `og:image` apuntando a `res.cloudinary.com/…/c_fill,…,w_1200,h_630…`.

Después pega el enlace en <https://developers.facebook.com/tools/debug/> o envíatelo por WhatsApp:
debe salir la tarjeta con la foto y el nombre.

> Si el `curl` devuelve el `index.html` normal (con `<title>Merxys · Encuentra negocios…`), Vercel no
> está ejecutando `middleware.js`. Revisa en Vercel → **Deployments → (el último) → Functions** que
> aparezca *Middleware*, y que el Root Directory sea `frontend`.

### 6.5 Los límites de intentos

Entra a `/login` con un correo real y una contraseña incorrecta varias veces. Al intento 11
aparece: *"Demasiados intentos fallidos con esta cuenta…"* o *"Hiciste demasiadas solicitudes
seguidas…"*. Espera 15 minutos antes de volver a probar con esa cuenta.

### 6.6 Borra el negocio de prueba

Como administrador, **bloquea** el negocio de prueba para que no aparezca en el buscador.

---

## Paso 7 · Mantener el servidor despierto (opcional, recomendado)

El plan gratuito de Render **duerme la API tras 15 minutos sin visitas**. La siguiente visita
tarda cerca de un minuto; mientras tanto el sitio muestra **"Despertando el servidor…"** (si la
respuesta tarda más de 5 s).

Para evitarlo, usa UptimeRobot (gratis), que visita la API cada 5 minutos:

1. Crea una cuenta en <https://uptimerobot.com>.
2. **+ New monitor** → tipo **HTTP(s)**.
3. **URL**: `https://merxys-api.onrender.com/health` (o tu dirección real).
4. **Monitoring interval**: 5 minutes.
5. Guarda. Además te avisará por correo si la API se cae.

Cuentas de horas: Render da **750 horas gratis al mes** por cuenta. Tener `merxys-api` despierto
todo el mes usa unas 744. Alcanza para **un solo** servicio gratuito despierto todo el tiempo: no
crees otro servicio web gratuito en la misma cuenta.

---

## Paso 8 · Si algo falla

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Render: el despliegue falla con `Variables de entorno inválidas: CLOUDINARY_URL…` | Falta `CLOUDINARY_URL` o está mal copiada. | merxys-api → **Environment** → corrígela (debe empezar por `cloudinary://`) → **Save Changes** (redespliega solo). |
| Render: `Variables de entorno inválidas: DATABASE_URL…` | El Blueprint no conectó la base. | Revisa que `merxys-db` exista y esté *Available*; en Environment, `DATABASE_URL` debe venir *From database*. |
| El sitio carga pero el buscador dice "No pudimos conectar con el servidor" | La API está dormida, caída o la dirección de `vercel.json` no es la real. | Abre `https://<tu-api>.onrender.com/health`. Si responde, revisa el Paso 5. |
| Al iniciar sesión: **403** | `CORS_ORIGINS` no coincide exactamente con la dirección del sitio. | Debe ser idéntica: `https://merxys.vercel.app` (con `https`, sin `/` final, sin `www`). Corrígela en Render → Environment. |
| Iniciar sesión funciona en `merxys.vercel.app` pero no en `merxys-git-…vercel.app` | Las direcciones de vista previa de Vercel no están autorizadas. | Es a propósito: prueba siempre en la dirección de producción. |
| Guardar fotos responde *"No pudimos guardar las fotos en este momento"* | Cloudinary rechazó la subida (clave equivocada o límite del plan). | Render → merxys-api → **Logs**: busca `Fallo al subir imágenes` y el motivo. Revisa `CLOUDINARY_URL`. |
| Las fotos no se ven en la ficha | La CSP bloquea otro dominio. | Solo se permiten `res.cloudinary.com` y el propio sitio; no cambies las direcciones a mano. |
| Error **504** al primer intento del día | La API tardó más de lo que Vercel espera mientras despertaba. | Recarga en unos segundos. Configura UptimeRobot (Paso 7). |
| GitHub Actions en rojo | Una prueba o el linter fallan. | Abre el paso con ✗, lee el error y corrígelo en tu PC (`npm run lint`, `npm test`, `npm run test:e2e`). |

Para ver errores de la API en producción: Render → **merxys-api → Logs**. Para ver errores del
navegador: **F12 → Console**.

---

## Paso 9 · Después del despliegue

### Cada vez que hagas cambios

Render y Vercel están conectados a `main`: **cada push a `main` se despliega solo** (primero corre
GitHub Actions, pero el despliegue no lo espera). Si prefieres decidir tú cuándo desplegar:

- Render → merxys-api → **Settings → Build & Deploy → Auto-Deploy: No**. Despliegas con
  **Manual Deploy → Deploy latest commit**.
- Vercel → **Settings → Git** → *Ignored Build Step* o desconectar el repositorio.

Recomendación: trabaja en otra rama y pasa a `main` solo cuando GitHub Actions esté en verde.

### La base de datos gratuita vence

- La base gratuita de Render **vence a los 30 días** de creada (hay 14 días de gracia para pasarla
  a un plan pago; después se borra). Anota la fecha en tu calendario el mismo día que la crees.
- Tiene **1 GB** y **no tiene copias de seguridad automáticas**.
- Opciones: pasarla al plan pago más barato antes de que venza (Render → merxys-db → **Upgrade**), o
  hacer copias manuales.

### Copia de seguridad manual

La base no acepta conexiones desde Internet (`ipAllowList: []`). Para sacar una copia:

1. Render → merxys-db → **Networking / Access Control** → agrega **tu IP** (Render te la sugiere).
2. Copia la **External Database URL** (no la pegues en ningún chat ni archivo del repositorio).
3. En tu PC, con Docker encendido:

   ```bash
   docker exec -i merxys-postgres pg_dump "<External Database URL>" > backups/merxys_prod_$(date +%Y%m%d).sql
   ```

   La carpeta `backups/` está en `.gitignore`: la copia **no** se sube a GitHub (tiene datos
   personales).

4. **Quita tu IP** de la lista de acceso al terminar.

### Antes de anunciar el sitio

- Revisa y completa los **Términos y condiciones** (`frontend/src/app/shared/legal.ts`): falta el
  responsable del tratamiento de datos (nombre o razón social, NIT y dirección), como pide la
  Ley 1581 de 2012.
- Confirma que el correo `soporte@merxys.co` existe y alguien lo lee; si no, cámbialo en
  `SUPPORT_EMAIL` (`frontend/src/app/core/format.ts`): todo el sitio lo toma de ahí.
- Carga los primeros negocios reales: en producción el directorio empieza vacío.

---

## Resumen de variables

**Render (merxys-api → Environment)**

| Variable | Valor | Origen |
| --- | --- | --- |
| `NODE_ENV` | `production` | `render.yaml` |
| `NODE_VERSION` | `24` | `render.yaml` |
| `DATABASE_URL` | conexión interna a merxys-db | Render (automático) |
| `TRUST_PROXY_HOPS` | `2` | `render.yaml` |
| `CORS_ORIGINS` | `https://merxys.vercel.app` | tú (Paso 4) |
| `CLOUDINARY_URL` | `cloudinary://…` | tú (Paso 1 y 4) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | administrador inicial | tú (Paso 4) |
| `SESSION_TTL` / `SESSION_IDLE_TTL` | no hace falta: `7d` y `1d` por defecto | opcional |

**Vercel (Settings → Environment Variables)**

| Variable | Valor | Cuándo |
| --- | --- | --- |
| `MERXYS_API_URL` | dirección de la API en Render | solo si no es `https://merxys-api.onrender.com` (Paso 5) |

**Variables que ya no se usan:** `JWT_SECRET` y `ACCESS_TOKEN_TTL` (la sesión ahora es una cookie
guardada en la base de datos). No las agregues en Render; puedes borrarlas de tu `backend/.env`.
