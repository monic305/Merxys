/**
 * Pruebas de extremo a extremo contra la API real y la base de datos merxys_test.
 * Cubren registro, inicio de sesión, permisos, propiedad de los recursos,
 * ubicaciones, productos, verificación del administrador y el buscador.
 */
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const DOMAIN = '@e2e.merxys.dev';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

let app: NestExpressApplication;
let prisma: PrismaService;
const api = () => request(app.getHttpServer());
/** Cookie de sesión ("sid=…") que la API envió en Set-Cookie al iniciar sesión o registrarse. */
const auth = (cookie: string) => ({ Cookie: cookie });
/** La última cookie "sid" no vacía, como hace el navegador (al cambiar la clave llegan dos: borrar y la nueva). */
function sessionCookie(res: request.Response): string {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? []).filter((c) => /^sid=[^;]+/.test(c)).at(-1);
  if (!header) throw new Error('La respuesta no trae la cookie de sesión');
  return header.split(';')[0];
}

let seq = 0;
/**
 * Datos válidos de registro; cada llamada usa correo, NIT y cédula distintos.
 * Por defecto, persona natural (nombre completo + cédula); con { role: 'PERSONA_JURIDICA' },
 * persona jurídica (razón social + NIT).
 */
function registration(overrides: Record<string, unknown> = {}) {
  seq++;
  const n = String(Date.now()).slice(-6) + String(seq).padStart(2, '0');
  const person = overrides.role === 'PERSONA_JURIDICA'
    ? { role: 'PERSONA_JURIDICA', legalName: `Inversiones Prueba ${n} S.A.S.`, nit: `9${n}-1`, representativeName: 'Representante Prueba' }
    : { role: 'PERSONA_NATURAL', ownerName: 'Prueba Propietario', documentNumber: `10${n}`, businessName: `Negocio Prueba ${n}` };
  return {
    ...person,
    phone: '3001234567', email: `owner${n}${DOMAIN}`, password: 'clave-segura-1',
    categoryId: 'ropa',
    description: 'Negocio de prueba automatizada.', departmentCode: '15', municipalityCode: '15238', // Duitama, Boyacá
    address: 'Calle 1 # 2-3',
    acceptTerms: true,
    ...overrides,
  };
}
const JURIDICA = { role: 'PERSONA_JURIDICA' };

async function registerOwner(overrides: Record<string, unknown> = {}) {
  const body = registration(overrides);
  const res = await api().post('/api/auth/register').send(body).expect(201);
  return { token: sessionCookie(res), user: res.body.user, body };
}

async function adminToken() {
  const res = await api().post('/api/auth/login')
    .send({ email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_ADMIN_PASSWORD }).expect(200);
  return sessionCookie(res);
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false }));
  await app.init();
  prisma = app.get(PrismaService);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } }); // limpia corridas anteriores (en cascada)
  await prisma.category.deleteMany({ where: { id: { startsWith: 'e2e-' } } });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  await prisma.category.deleteMany({ where: { id: { startsWith: 'e2e-' } } }); // categorías creadas por las pruebas
  await app.close();
});

describe('Rutas públicas', () => {
  it('health y categorías responden sin sesión', async () => {
    await api().get('/health').expect(200, { status: 'ok' });
    const res = await api().get('/api/categories').expect(200);
    expect(res.body.length).toBeGreaterThanOrEqual(14);
    expect(res.body.at(-1)).toEqual({ id: 'otro', name: 'Otro' }); // "Otro" siempre de última
  });
});

describe('Ubicaciones (DIVIPOLA)', () => {
  it('lista los 33 departamentos e identifica Bogotá como distrito capital', async () => {
    const res = await api().get('/api/departments').expect(200);
    expect(res.body).toHaveLength(33);
    expect(res.body.find((d: { code: string }) => d.code === '11')).toMatchObject({ name: 'Bogotá, D.C.', kind: 'DISTRITO_CAPITAL' });
  });

  it('devuelve solo los municipios del departamento y conserva los ceros iniciales', async () => {
    const res = await api().get('/api/departments/05/municipalities').expect(200);
    expect(res.body.length).toBe(125);
    expect(res.body.every((m: { code: string }) => m.code.startsWith('05'))).toBe(true);
  });

  it('distingue las áreas no municipalizadas', async () => {
    const res = await api().get('/api/municipalities/91263').expect(200);
    expect(res.body).toMatchObject({ name: 'El Encanto', kind: 'AREA_NO_MUNICIPALIZADA', department: { code: '91' } });
  });

  it('responde 400 a un código mal formado y 404 a uno inexistente', async () => {
    await api().get('/api/departments/5/municipalities').expect(400);
    await api().get('/api/departments/00/municipalities').expect(404);
  });
});

describe('Registro e inicio de sesión', () => {
  it('registra un empresario con su negocio en revisión y no expone el hash', async () => {
    const { user, token } = await registerOwner();
    expect(token).toEqual(expect.any(String));
    expect(user).toMatchObject({ role: 'PERSONA_NATURAL', status: 'ACTIVE', businessId: expect.any(String), avatarUrl: null });
    expect(JSON.stringify(user)).not.toMatch(/password/i);
    const business = await prisma.business.findUniqueOrThrow({ where: { id: user.businessId } });
    expect(business.status).toBe('PENDING');
  });

  it('rechaza correo o NIT duplicados con 409', async () => {
    const { body } = await registerOwner(JURIDICA);
    await api().post('/api/auth/register').send(registration({ email: body.email.toUpperCase() })).expect(409);
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, nit: body.nit })).expect(409);
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, nit: String(body.nit).split('-')[0] })).expect(409); // sin dígito de verificación
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, nit: String(body.nit).replace(/-\d$/, '-9') })).expect(409); // otro dígito de verificación
  });

  it('rechaza una cédula ya registrada, aunque cambien el correo y el nombre', async () => {
    const { body } = await registerOwner();
    const res = await api().post('/api/auth/register').send(registration({ documentNumber: body.documentNumber, ownerName: 'Otra Persona' })).expect(409);
    expect(res.body.message).toMatch(/cédula ya está registrada/);
    expect(await prisma.user.count({ where: { documentNumber: body.documentNumber } })).toBe(1);
  });

  it('una persona natural no puede usar como cédula el número de un NIT ya registrado, ni al revés', async () => {
    const empresa = await registerOwner(JURIDICA);
    const persona = await registerOwner();
    const nitBase = String(empresa.body.nit).split('-')[0];
    await api().post('/api/auth/register').send(registration({ documentNumber: nitBase })).expect(409);
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, nit: `${persona.body.documentNumber}-5` })).expect(409);
  });

  it('la base de datos impide documentos repetidos aunque se salte la API', async () => {
    const { user, body } = await registerOwner(JURIDICA);
    const otro = await registerOwner();
    // Mismo NIT con otro dígito de verificación, escrito directo en la tabla usuarios
    await expect(prisma.user.update({ where: { id: otro.user.id }, data: { documentNumber: String(body.nit).replace(/-\d$/, '-2') } }))
      .rejects.toMatchObject({ code: 'P2002' });
    const guardado = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { documentNumber: true } });
    expect(guardado.documentNumber).toBe(body.nit); // el NIT queda en usuarios.cedula_o_nit
  });

  it('valida los datos: campos obligatorios, formatos y campos no permitidos', async () => {
    await api().post('/api/auth/register').send({}).expect(400);
    await api().post('/api/auth/register').send(registration({ phone: '12345' })).expect(400);
    await api().post('/api/auth/register').send(registration({ password: 'corta' })).expect(400);
    await api().post('/api/auth/register').send(registration({ role: 'ADMIN' })).expect(400); // no puede auto-asignarse admin
    await api().post('/api/auth/register').send(registration({ categoryId: 'no-existe' })).expect(400);
  });

  it('persona natural: nombre completo y cédula, sin NIT', async () => {
    const { token, body, user } = await registerOwner();
    expect(user.role).toBe('PERSONA_NATURAL');
    const mine = await api().get('/api/my-business').set(auth(token)).expect(200); // permisos de dueño
    expect(mine.body).toMatchObject({ nit: null, owner: { name: body.ownerName, documentNumber: body.documentNumber, role: 'PERSONA_NATURAL' } });
    await api().get('/api/admin/stats').set(auth(token)).expect(403);
    await api().post('/api/auth/register').send(registration({ nit: '900123456-7' })).expect(400); // no registra NIT
  });

  it('persona jurídica: razón social (nombre en el buscador), NIT y representante, sin cédula', async () => {
    const { token, body, user } = await registerOwner(JURIDICA);
    expect(user).toMatchObject({ role: 'PERSONA_JURIDICA', name: body.representativeName });
    const mine = await api().get('/api/my-business').set(auth(token)).expect(200);
    expect(mine.body).toMatchObject({ nit: body.nit, name: body.legalName, owner: { name: body.representativeName, documentNumber: null, role: 'PERSONA_JURIDICA' } });
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, businessName: 'Nombre comercial' })).expect(400); // ya no se pide
    const sinRepresentante = registration(JURIDICA);
    delete (sinRepresentante as Record<string, unknown>).representativeName;
    await api().post('/api/auth/register').send(sinRepresentante).expect(400);

    const sinNit = registration(JURIDICA);
    delete (sinNit as Record<string, unknown>).nit;
    await api().post('/api/auth/register').send(sinNit).expect(400);
    await api().post('/api/auth/register').send(registration({ ...JURIDICA, documentNumber: '1234567' })).expect(400); // no registra cédula
    const sinTipo = await api().post('/api/auth/register').send(registration({ role: undefined })).expect(400);
    expect(JSON.stringify(sinTipo.body.message)).toMatch(/persona natural o persona jurídica/);
  });

  it('rechaza un municipio que no pertenece al departamento', async () => {
    const res = await api().post('/api/auth/register').send(registration({ departmentCode: '05', municipalityCode: '15238' })).expect(400);
    expect(res.body.message).toMatch(/no pertenece/);
  });

  it('responde igual a correo inexistente y a contraseña incorrecta', async () => {
    const { body } = await registerOwner();
    const wrong = await api().post('/api/auth/login').send({ email: body.email, password: 'otra-clave-123' }).expect(401);
    const unknown = await api().post('/api/auth/login').send({ email: `nadie${DOMAIN}`, password: 'otra-clave-123' }).expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
    await api().post('/api/auth/login').send({ email: body.email, password: body.password }).expect(200);
  });

  it('bloquea la cuenta 15 minutos tras 10 contraseñas incorrectas, aunque luego llegue la correcta', async () => {
    const { body } = await registerOwner();
    const other = await registerOwner();
    const login = (email: string, password: string) => api().post('/api/auth/login').send({ email, password });
    for (let i = 0; i < 10; i++) await login(body.email, 'otra-clave-123').expect(401);
    const blocked = await login(body.email.toUpperCase(), body.password).expect(429); // también con otra forma del correo
    expect(blocked.body).toMatchObject({ errorCode: 'TOO_MANY_FAILED_LOGINS', message: expect.stringContaining('15 minutos') });
    await login(other.body.email, other.body.password).expect(200); // las demás cuentas siguen entrando
  });

  it('protege las rutas privadas: sin sesión 401, cookie inválida 401', async () => {
    await api().get('/api/auth/me').expect(401);
    await api().get('/api/my-business').set(auth('sid=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')).expect(401);
    await api().get('/api/my-business').set({ Authorization: 'Bearer token.falso.123' }).expect(401); // ya no se usan tokens Bearer
  });

  it('la sesión viaja en una cookie HttpOnly y la respuesta no trae ningún token', async () => {
    const body = registration();
    const res = await api().post('/api/auth/register').send(body).expect(201);
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).join(';');
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(res.body).toEqual({ user: expect.any(Object), expiresAt: expect.any(String) });
    expect(JSON.stringify(res.body)).not.toMatch(/token/i);
    // En la base solo queda el SHA-256 del token, nunca el token de la cookie
    const raw = sessionCookie(res).slice('sid='.length);
    const sessions = await prisma.session.findMany({ where: { userId: res.body.user.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].id).not.toBe(raw);
    expect(sessions[0].id).toMatch(/^[A-Za-z0-9_-]{43}$/); // SHA-256 en base64url
  });

  it('exige aceptar los términos y condiciones y guarda cuándo se aceptaron', async () => {
    const sinAceptar = await api().post('/api/auth/register').send(registration({ acceptTerms: undefined })).expect(400);
    expect(JSON.stringify(sinAceptar.body.message)).toMatch(/términos y condiciones/);
    await api().post('/api/auth/register').send(registration({ acceptTerms: false })).expect(400);
    const { user } = await registerOwner();
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { termsAcceptedAt: true } });
    expect(saved.termsAcceptedAt).toBeInstanceOf(Date);
  });

  it('cerrar sesión invalida la cookie en el servidor', async () => {
    const { token } = await registerOwner();
    await api().get('/api/auth/me').set(auth(token)).expect(200);
    await api().post('/api/auth/logout').set(auth(token)).expect(204);
    await api().get('/api/auth/me').set(auth(token)).expect(401); // aunque alguien hubiera copiado la cookie
  });

  it('rechaza cambios enviados desde otro sitio web con la cookie del usuario (CSRF)', async () => {
    const { token } = await registerOwner();
    await api().patch('/api/my-business').set(auth(token)).set('Origin', 'https://sitio-malicioso.com')
      .send({ name: 'Hackeado' }).expect(403);
    await api().patch('/api/my-business').set(auth(token)).set('Sec-Fetch-Site', 'cross-site')
      .send({ name: 'Hackeado' }).expect(403);
    // El frontend autorizado (CORS_ORIGINS) sí puede
    await api().patch('/api/my-business').set(auth(token)).set('Origin', 'http://127.0.0.1:5501')
      .send({ name: 'Desde el frontend' }).expect(200);
  });
});

describe('Perfil y negocio propio', () => {
  it('el dueño ve sus datos privados (NIT o cédula) en su panel', async () => {
    const { token, body } = await registerOwner(JURIDICA);
    const res = await api().get('/api/my-business').set(auth(token)).expect(200);
    expect(res.body).toMatchObject({ nit: body.nit, municipality: { name: 'Duitama' } });
  });

  it('puede editar su negocio pero NO el NIT, la cédula ni el estado', async () => {
    const { token } = await registerOwner();
    await api().patch('/api/my-business').set(auth(token)).send({ name: 'Nuevo Nombre', hours: 'Lun a vie' }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ name: 'Nuevo Nombre', hours: 'Lun a vie' }));
    await api().patch('/api/my-business').set(auth(token)).send({ nit: '123456789-0' }).expect(400);
    await api().patch('/api/my-business').set(auth(token)).send({ status: 'VERIFIED' }).expect(400);
    await api().patch('/api/users/me').set(auth(token)).send({ documentNumber: '1' }).expect(400);
  });

  it('valida la ubicación al editar', async () => {
    const { token } = await registerOwner();
    await api().patch('/api/my-business').set(auth(token)).send({ departmentCode: '11', municipalityCode: '15238' }).expect(400);
    await api().patch('/api/my-business').set(auth(token)).send({ departmentCode: '11', municipalityCode: '11001' }).expect(200)
      .expect((r) => expect(r.body.department.code).toBe('11'));
  });

  it('el administrador pone, ve y quita su foto de perfil', async () => {
    const admin = await adminToken();
    await api().patch('/api/users/me').set(auth(admin)).send({ avatarUrl: PNG }).expect(200)
      .expect((r) => expect(r.body.avatarUrl).toBe(PNG));
    const me = await api().get('/api/auth/me').set(auth(admin)).expect(200);
    expect(me.body).toMatchObject({ role: 'ADMIN', avatarUrl: PNG });
    expect(JSON.stringify(me.body)).not.toMatch(/password|contrasena/i);
    await api().patch('/api/users/me').set(auth(admin)).send({ avatarUrl: 'https://sitio-externo.com/a.png' }).expect(400);
    await api().patch('/api/users/me').set(auth(admin)).send({ avatarUrl: null }).expect(200)
      .expect((r) => expect(r.body.avatarUrl).toBeNull());
  });

  it('cambia la contraseña solo con la actual correcta y cierra la sesión en todos los dispositivos', async () => {
    const { token, body, user } = await registerOwner();
    // Otro dispositivo con la misma cuenta abierta
    const otroDispositivo = sessionCookie(await api().post('/api/auth/login').send({ email: body.email, password: body.password }).expect(200));
    await api().get('/api/auth/me').set(auth(otroDispositivo)).expect(200);

    await api().patch('/api/users/me/password').set(auth(token)).send({ currentPassword: 'mala-clave-1', newPassword: 'nueva-clave-1' }).expect(400);
    await api().get('/api/auth/me').set(auth(otroDispositivo)).expect(200); // con la clave equivocada no cambia nada

    const res = await api().patch('/api/users/me/password').set(auth(token)).send({ currentPassword: body.password, newPassword: 'nueva-clave-1' }).expect(200);
    await api().get('/api/auth/me').set(auth(otroDispositivo)).expect(401); // el otro dispositivo quedó fuera
    await api().get('/api/auth/me').set(auth(token)).expect(401);           // la cookie anterior tampoco sirve
    await api().get('/api/auth/me').set(auth(sessionCookie(res))).expect(200); // este navegador sigue con una sesión nueva
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);

    await api().post('/api/auth/login').send({ email: body.email, password: body.password }).expect(401);
    await api().post('/api/auth/login').send({ email: body.email, password: 'nueva-clave-1' }).expect(200);
  });

  it('el dueño sube, ordena y quita sus fotos de portada', async () => {
    const { token, user } = await registerOwner();
    await api().patch('/api/my-business').set(auth(token)).send({ photos: [PNG2, PNG] }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ photos: [PNG2, PNG], coverUrl: PNG2 }));
    await api().patch('/api/my-business').set(auth(token)).send({ photos: [PNG, PNG2] }).expect(200)
      .expect((r) => expect(r.body.photos).toEqual([PNG, PNG2])); // el orden se respeta
    await api().get(`/api/businesses/${user.businessId}`).set(auth(token)).expect(200)
      .expect((r) => expect(r.body.photos).toEqual([PNG, PNG2]));
    await api().patch('/api/my-business').set(auth(token)).send({ photos: Array(9).fill(PNG) }).expect(400); // máximo 8
    await api().patch('/api/my-business').set(auth(token)).send({ photos: ['https://sitio-externo.com/a.png'] }).expect(400);
    await api().patch('/api/my-business').set(auth(token)).send({ photos: [] }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ photos: [], coverUrl: null }));
  });

  it('el dueño agrega, cambia y quita su página web; solo se aceptan direcciones http(s)', async () => {
    const { token, user } = await registerOwner();
    await api().patch('/api/my-business').set(auth(token)).send({ website: 'www.mi-negocio.com.co' }).expect(200)
      .expect((r) => expect(r.body.website).toBe('https://www.mi-negocio.com.co'));
    // También aparece en la ficha que ven los clientes
    await api().get(`/api/businesses/${user.businessId}`).set(auth(token)).expect(200)
      .expect((r) => expect(r.body.website).toBe('https://www.mi-negocio.com.co'));
    for (const bad of ['javascript:alert(1)', 'ftp://archivos.com', 'no es una web', 'localhost']) {
      await api().patch('/api/my-business').set(auth(token)).send({ website: bad }).expect(400);
    }
    await api().patch('/api/my-business').set(auth(token)).send({ website: '' }).expect(200)
      .expect((r) => expect(r.body.website).toBeNull());
  });

  it('un negocio en revisión no es público, pero su dueño puede previsualizarlo', async () => {
    const { token, user } = await registerOwner();
    await api().get(`/api/businesses/${user.businessId}`).expect(404);
    await api().get(`/api/businesses/${user.businessId}`).set(auth(token)).expect(200);
  });
});

describe('Tipos de producto del negocio', () => {
  const types = '/api/my-business/product-categories';

  it('crea un tipo vacío, lo muestra junto a los que usan los productos y evita repetidos', async () => {
    const { token } = await registerOwner();
    await api().post('/api/my-business/products').set(auth(token)).send({ name: 'Café', price: 3000, category: 'Bebidas' }).expect(201);
    const res = await api().post(types).set(auth(token)).send({ name: 'Postres' }).expect(201);
    expect(res.body).toEqual([{ name: 'Bebidas', productCount: 1 }, { name: 'Postres', productCount: 0 }]);
    await api().post(types).set(auth(token)).send({ name: 'bebidas' }).expect(409); // sin importar mayúsculas
    await api().post(types).set(auth(token)).send({ name: '  ' }).expect(400);
  });

  it('renombra un tipo con sus productos y solo elimina tipos vacíos', async () => {
    const { token } = await registerOwner();
    await api().post('/api/my-business/products').set(auth(token)).send({ name: 'Jugo', price: 4000, category: 'Bebidas' }).expect(201);
    await api().post(types).set(auth(token)).send({ name: 'Vacío' }).expect(201);
    await api().patch(types).set(auth(token)).send({ from: 'Bebidas', to: 'Bebidas frías' }).expect(200)
      .expect((r) => expect(r.body).toEqual([{ name: 'Bebidas frías', productCount: 1 }, { name: 'Vacío', productCount: 0 }]));
    const products = await api().get('/api/my-business/products').set(auth(token)).expect(200);
    expect(products.body[0].category).toBe('Bebidas frías');

    await api().delete(types).query({ name: 'Bebidas frías' }).set(auth(token)).expect(409); // tiene productos
    await api().delete(types).query({ name: 'Vacío' }).set(auth(token)).expect(200)
      .expect((r) => expect(r.body).toEqual([{ name: 'Bebidas frías', productCount: 1 }]));
    await api().delete(types).query({ name: 'No existe' }).set(auth(token)).expect(404);
  });

  it('cada negocio ve solo sus tipos; el administrador no usa esta ruta', async () => {
    const a = await registerOwner();
    const b = await registerOwner();
    await api().post(types).set(auth(a.token)).send({ name: 'Solo de A' }).expect(201);
    await api().get(types).set(auth(b.token)).expect(200).expect((r) => expect(r.body).toEqual([]));
    await api().get(types).set(auth(await adminToken())).expect(403);
  });
});

describe('Productos y servicios', () => {
  it('conserva el orden de las fotos (la primera es la portada) al crear y al reordenar', async () => {
    const { token } = await registerOwner();
    const base = { name: 'Bolso tejido', price: 80000, category: 'Accesorios' };
    const created = await api().post('/api/my-business/products').set(auth(token)).send({ ...base, photos: [PNG2, PNG] }).expect(201);
    expect(created.body.photos).toEqual([PNG2, PNG]);
    await api().patch(`/api/my-business/products/${created.body.id}`).set(auth(token)).send({ photos: [PNG, PNG2] }).expect(200)
      .expect((r) => expect(r.body.photos).toEqual([PNG, PNG2]));
    const list = await api().get('/api/my-business/products').set(auth(token)).expect(200);
    expect(list.body[0].photos).toEqual([PNG, PNG2]);
  });

  it('crea, lista, actualiza y elimina un producto propio', async () => {
    const { token } = await registerOwner();
    const created = await api().post('/api/my-business/products').set(auth(token))
      .send({ name: 'Botas de cuero', price: 210000, category: 'Calzado', description: 'Talla 38 a 44', photos: [PNG] }).expect(201);
    expect(created.body).toMatchObject({ name: 'Botas de cuero', price: 210000, type: 'PRODUCT', photos: [PNG] });

    const list = await api().get('/api/my-business/products').set(auth(token)).expect(200);
    expect(list.body).toHaveLength(1);

    // Conservar la foto existente y agregar otra; cambiar el precio
    await api().patch(`/api/my-business/products/${created.body.id}`).set(auth(token))
      .send({ price: 199000, photos: [PNG, PNG] }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ price: 199000, photos: [PNG, PNG] }));

    await api().delete(`/api/my-business/products/${created.body.id}`).set(auth(token)).expect(204);
    await api().get('/api/my-business/products').set(auth(token)).expect(200).expect((r) => expect(r.body).toHaveLength(0));
  });

  it('valida precio, fotos y archivos que no son imágenes', async () => {
    const { token } = await registerOwner();
    const base = { name: 'X', price: 1000, category: 'General' };
    await api().post('/api/my-business/products').set(auth(token)).send({ ...base, price: 0 }).expect(400);
    await api().post('/api/my-business/products').set(auth(token)).send({ ...base, photos: Array(9).fill(PNG) }).expect(400);
    await api().post('/api/my-business/products').set(auth(token)).send({ ...base, photos: ['https://sitio-externo.com/a.png'] }).expect(400);
    const fakePng = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    await api().post('/api/my-business/products').set(auth(token)).send({ ...base, photos: [fakePng] }).expect(400);
  });

  it('NO permite modificar ni borrar productos de otro negocio (404)', async () => {
    const owner = await registerOwner();
    const intruder = await registerOwner();
    const product = await api().post('/api/my-business/products').set(auth(owner.token))
      .send({ name: 'Producto ajeno', price: 5000, category: 'General' }).expect(201);
    await api().patch(`/api/my-business/products/${product.body.id}`).set(auth(intruder.token)).send({ price: 1 }).expect(404);
    await api().delete(`/api/my-business/products/${product.body.id}`).set(auth(intruder.token)).expect(404);
    const still = await prisma.product.findUniqueOrThrow({ where: { id: product.body.id } });
    expect(Number(still.price)).toBe(5000);
  });

  it('el administrador no usa las rutas de empresario (403)', async () => {
    await api().get('/api/my-business/products').set(auth(await adminToken())).expect(403);
  });
});

describe('Administrador: verificación y bloqueo', () => {
  it('solo el administrador accede al panel', async () => {
    const { token } = await registerOwner();
    await api().get('/api/admin/stats').expect(401);
    await api().get('/api/admin/stats').set(auth(token)).expect(403);
    const res = await api().get('/api/admin/stats').set(auth(await adminToken())).expect(200);
    expect(res.body).toMatchObject({ total: expect.any(Number), byCategory: expect.any(Array), topMunicipalities: expect.any(Array) });
    // El negocio recién registrado está pendiente y es de esta semana.
    expect(res.body.newThisWeek).toBeGreaterThanOrEqual(1);
    expect(res.body.pending).toBeGreaterThanOrEqual(1);
    expect(Date.parse(res.body.oldestPendingAt)).not.toBeNaN();
  });

  it('aprobar publica el negocio; rechazar bloquea al dueño de inmediato; desbloquear lo devuelve a revisión', async () => {
    const admin = await adminToken();
    const owner = await registerOwner();
    const id = owner.user.businessId;

    const detail = await api().get(`/api/admin/businesses/${id}`).set(auth(admin)).expect(200);
    expect(detail.body.owner.documentNumber).toBe(owner.body.documentNumber); // ficha completa para verificar

    await api().post(`/api/admin/businesses/${id}/approve`).set(auth(admin)).expect(200)
      .expect((r) => expect(r.body.status).toBe('VERIFIED'));
    const pub = await api().get(`/api/businesses/${id}`).expect(200);
    expect(pub.body.nit).toBeUndefined(); // la vista pública no expone NIT ni cédula
    expect(JSON.stringify(pub.body)).not.toContain(owner.body.documentNumber);

    await api().post(`/api/admin/businesses/${id}/approve`).set(auth(admin)).expect(409); // transición inválida

    await api().post(`/api/admin/businesses/${id}/reject`).set(auth(admin)).expect(200);
    const blocked = await api().get('/api/my-business').set(auth(owner.token)).expect(403); // su token deja de servir
    expect(blocked.body.errorCode).toBe('USER_BLOCKED');
    await api().post('/api/auth/login').send({ email: owner.body.email, password: owner.body.password }).expect(403);
    await api().get(`/api/businesses/${id}`).expect(404);

    await api().post(`/api/admin/businesses/${id}/unblock`).set(auth(admin)).expect(200)
      .expect((r) => expect(r.body.status).toBe('PENDING'));
    await api().post('/api/auth/login').send({ email: owner.body.email, password: owner.body.password }).expect(200);
  });

  it('corrige el NIT de una persona jurídica y la cédula de una persona natural', async () => {
    const admin = await adminToken();
    const empresa = await registerOwner(JURIDICA);
    const otra = await registerOwner(JURIDICA);
    const persona = await registerOwner();
    const otraPersona = await registerOwner();
    const nuevoNit = `8${String(Date.now()).slice(-8)}-3`;

    await api().patch(`/api/admin/businesses/${empresa.user.businessId}/legal-id`).set(auth(admin)).send({ nit: nuevoNit }).expect(200)
      .expect((r) => expect(r.body.nit).toBe(nuevoNit));
    await api().patch(`/api/admin/businesses/${persona.user.businessId}/legal-id`).set(auth(admin)).send({ documentNumber: '1098765432' }).expect(200)
      .expect((r) => expect(r.body.owner.documentNumber).toBe('1098765432'));

    // El documento debe corresponder al tipo de persona, y llegar solo uno y con formato válido
    await api().patch(`/api/admin/businesses/${empresa.user.businessId}/legal-id`).set(auth(admin)).send({ documentNumber: '1098765432' }).expect(400);
    await api().patch(`/api/admin/businesses/${persona.user.businessId}/legal-id`).set(auth(admin)).send({ nit: nuevoNit }).expect(400);
    await api().patch(`/api/admin/businesses/${persona.user.businessId}/legal-id`).set(auth(admin)).send({ documentNumber: '12a' }).expect(400);
    await api().patch(`/api/admin/businesses/${persona.user.businessId}/legal-id`).set(auth(admin)).send({}).expect(400);
    // NIT de otro negocio (con o sin dígito de verificación): 409
    await api().patch(`/api/admin/businesses/${otra.user.businessId}/legal-id`).set(auth(admin)).send({ nit: nuevoNit.split('-')[0] }).expect(409);
    // Cédula de otra persona: 409. Volver a guardar la misma cédula de la cuenta: permitido
    await api().patch(`/api/admin/businesses/${otraPersona.user.businessId}/legal-id`).set(auth(admin)).send({ documentNumber: '1098765432' }).expect(409);
    await api().patch(`/api/admin/businesses/${persona.user.businessId}/legal-id`).set(auth(admin)).send({ documentNumber: '1098765432' }).expect(200);
    // Solo el administrador
    await api().patch(`/api/admin/businesses/${empresa.user.businessId}/legal-id`).set(auth(empresa.token)).send({ nit: '900000001-1' }).expect(403);
  });

  it('crea una categoría que queda disponible para registrarse y en el buscador; 409 si se repite', async () => {
    const admin = await adminToken();
    const name = `E2E Mascotas ${String(Date.now()).slice(-6)}`;
    const created = await api().post('/api/categories').set(auth(admin)).send({ name, keywords: 'Peluquería canina, accesorios' }).expect(201);
    expect(created.body).toEqual({ id: `e2e-mascotas-${name.slice(-6)}`, name });
    const stored = await prisma.category.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(stored.keywords).toBe(`e2e mascotas ${name.slice(-6)} peluqueria canina accesorios`);

    await api().get('/api/categories').expect(200).expect((r) => expect(r.body.at(-2)).toEqual(created.body)); // al final, antes de "Otro"
    await api().post('/api/categories').set(auth(admin)).send({ name: name.toUpperCase() }).expect(409);
    await api().post('/api/categories').set(auth(admin)).send({ name: '  ' }).expect(400);
    await registerOwner({ categoryId: created.body.id });
    await api().post('/api/categories').send({ name: 'Sin sesión' }).expect(401); // un visitante no puede crearlas
  });

  it('el dueño de un negocio también crea una categoría y la usa para su negocio', async () => {
    const { token } = await registerOwner(JURIDICA);
    const name = `E2E Drones ${String(Date.now()).slice(-6)}`;
    const created = await api().post('/api/categories').set(auth(token)).send({ name }).expect(201);
    await api().patch('/api/my-business').set(auth(token)).send({ categoryId: created.body.id }).expect(200)
      .expect((r) => expect(r.body.category).toEqual(created.body));
    await api().post('/api/categories').set(auth(token)).send({ name: 'tecnología' }).expect(409); // ya existe "Tecnología"
  });

  it('lista los pendientes primero y permite filtrar por estado', async () => {
    const admin = await adminToken();
    await registerOwner();
    const res = await api().get('/api/admin/businesses?status=PENDING').set(auth(admin)).expect(200);
    expect(res.body.items.every((b: { status: string }) => b.status === 'PENDING')).toBe(true);
  });
});

describe('Buscador', () => {
  let businessId: string;

  beforeAll(async () => {
    // Negocio verificado cuyo nombre NO dice qué vende; lo encuentran sus productos.
    const admin = await adminToken();
    const owner = await registerOwner({ businessName: 'Almacén Los Pinos E2E', categoryId: 'ropa', description: 'Atención de lunes a sábado.' });
    businessId = owner.user.businessId;
    for (const name of ['Guayos para fútbol', 'Guayos de microfútbol']) {
      await api().post('/api/my-business/products').set(auth(owner.token)).send({ name, price: 150000, category: 'Deportes' }).expect(201);
    }
    await api().post('/api/my-business/products').set(auth(owner.token))
      .send({ name: 'Arreglo de calzado', type: 'SERVICE', price: 20000, category: 'Servicios', description: 'Cambio de suela y costura' }).expect(201);
    await api().post(`/api/admin/businesses/${businessId}/approve`).set(auth(admin)).expect(200);
  });

  const search = (params: Record<string, string>) => api().get('/api/search').query(params).expect(200);

  it('encuentra el negocio por sus productos, sin conocer su nombre, y lo devuelve una sola vez', async () => {
    const res = await search({ q: 'guayos' });
    const hits = res.body.items.filter((b: { id: string }) => b.id === businessId);
    expect(hits).toHaveLength(1);
    expect(hits[0].products.filter((p: { matched: boolean }) => p.matched)).toHaveLength(2);
  });

  it('con varias palabras: primero exige todas; si nada las tiene todas, muestra lo que coincide en parte', async () => {
    const all = await search({ q: 'guayos futbol' });
    expect(all.body.interpreted.partial).toBe(false);
    expect(all.body.items.map((b: { id: string }) => b.id)).toContain(businessId);

    const some = await search({ q: 'guayos zzqxw' }); // "zzqxw" no existe en ningún negocio
    expect(some.body.interpreted.partial).toBe(true);
    expect(some.body.items.map((b: { id: string }) => b.id)).toContain(businessId);

    const none = await search({ q: 'zzqxw wwqxz' });
    expect(none.body).toMatchObject({ total: 0, interpreted: { partial: false } });
  });

  it('ignora tildes, mayúsculas y plurales, y encuentra servicios', async () => {
    for (const q of ['GUAYO', 'futbol', 'Fútbol', 'arreglo de calzado', 'suelas']) {
      const res = await search({ q });
      expect(res.body.items.map((b: { id: string }) => b.id), q).toContain(businessId);
    }
  });

  it('filtra por departamento y municipio', async () => {
    expect((await search({ q: 'guayos', municipalityCode: '15238' })).body.total).toBeGreaterThan(0);
    expect((await search({ q: 'guayos', departmentCode: '15' })).body.total).toBeGreaterThan(0);
    expect((await search({ q: 'guayos', departmentCode: '05' })).body.total).toBe(0);
  });

  it('interpreta "<qué> en <municipio>"', async () => {
    const res = await search({ q: 'guayos en Duitama' });
    expect(res.body.interpreted.place).toBe('Duitama');
    expect(res.body.items.map((b: { id: string }) => b.id)).toContain(businessId);
    expect((await search({ q: 'guayos en Medellín' })).body.total).toBe(0);
  });

  describe('precisión: solo negocios que realmente ofrecen lo buscado', () => {
    const ids: Record<string, string> = {};

    beforeAll(async () => {
      const admin = await adminToken();
      const create = async (key: string, data: Record<string, unknown>, products: Record<string, unknown>[] = []) => {
        const owner = await registerOwner(data);
        for (const p of products) await api().post('/api/my-business/products').set(auth(owner.token)).send(p).expect(201);
        await api().post(`/api/admin/businesses/${owner.user.businessId}/approve`).set(auth(admin)).expect(200);
        ids[key] = owner.user.businessId;
      };
      // Salón que hace uñas sin decir "uñas" (lo encuentran los sinónimos)
      await create('salon', { businessName: 'Salón Lucía E2E', categoryId: 'belleza', description: 'Manicure, pedicure y esmaltado semipermanente.' });
      await create('barberia', { businessName: 'Barbería Don Pepe E2E', categoryId: 'belleza', description: 'Cortes clásicos y arreglo de barba.' });
      // Tecnología con "una" y "pantallas" en sus textos: no debe salir al buscar "uñas" ni "pan"
      await create('tecno', { businessName: 'Tecno Centro E2E', categoryId: 'tecnologia', description: 'Una tienda con reparación de pantallas.' },
        [{ name: 'Protector de pantalla', price: 20000, category: 'Accesorios' }]);
    });

    const idsOf = async (q: string) => (await search({ q, limit: '50' })).body.items.map((b: { id: string }) => b.id);

    it('"uñas" (también "uña" y "unas" sin ñ) encuentra el salón, no la barbería ni tecnología', async () => {
      for (const q of ['uñas', 'uña', 'UÑAS', 'unas']) {
        const found = await idsOf(q);
        expect(found, q).toContain(ids.salon);
        expect(found, q).not.toContain(ids.barberia);
        expect(found, q).not.toContain(ids.tecno);
      }
    });

    it('compara palabras completas: "pan" no encuentra "pantallas"', async () => {
      expect(await idsOf('pan')).not.toContain(ids.tecno);
      expect(await idsOf('pantallas')).toContain(ids.tecno);
    });

    it('el nombre de la categoría sí trae la categoría completa', async () => {
      const found = await idsOf('belleza');
      expect(found).toEqual(expect.arrayContaining([ids.salon, ids.barberia]));
      expect(found).not.toContain(ids.tecno);
    });

    it('un sinónimo encuentra lo que el negocio ofrece: "zapatos" -> "calzado"', async () => {
      expect(await idsOf('zapatos')).toContain(businessId); // "Arreglo de calzado"
      expect(await idsOf('barba')).toEqual([ids.barberia]);
    });

    it('si solo se escriben palabras vacías no lista todos los negocios', async () => {
      expect((await search({ q: 'de la en' })).body.total).toBe(0);
    });
  });

  it('pagina los resultados y valida los parámetros', async () => {
    const res = await search({ q: '', limit: '1', page: '1' });
    expect(res.body.items.length).toBeLessThanOrEqual(1);
    await api().get('/api/search').query({ limit: '500' }).expect(400);
  });
});

describe('Estadísticas de visitas', () => {
  const visitorA = crypto.randomUUID();
  const visitorB = crypto.randomUUID();

  it('cuenta las visitas a la ficha sin repetir ni contar al dueño, y las muestra en los paneles', async () => {
    const admin = await adminToken();
    const owner = await registerOwner();
    const businessId = owner.user.businessId as string;

    // En revisión: todavía no cuenta
    await api().post('/api/visits').send({ visitorId: visitorA, businessId }).expect(204);
    await api().post(`/api/admin/businesses/${businessId}/approve`).set(auth(admin)).expect(200);

    await api().post('/api/visits').send({ visitorId: visitorA, businessId }).expect(204);
    await api().post('/api/visits').send({ visitorId: visitorA, businessId }).expect(204); // misma persona enseguida: no se repite
    await api().post('/api/visits').send({ visitorId: visitorB, businessId }).expect(204);
    await api().post('/api/visits').set(auth(owner.token)).send({ visitorId: crypto.randomUUID(), businessId }).expect(204); // el dueño no cuenta
    await api().post('/api/visits').send({ visitorId: visitorA }).expect(204); // visita al buscador
    await api().post('/api/visits').send({ visitorId: 'no-es-uuid' }).expect(400);

    const stats = await api().get('/api/my-business/stats').set(auth(owner.token)).expect(200);
    expect(stats.body).toMatchObject({ total: 2, last7Days: 2, uniqueVisitors: 2 });
    expect(stats.body.daily).toHaveLength(14);
    expect(stats.body.daily.at(-1).views).toBe(2); // hoy

    const overview = await api().get('/api/admin/visits').set(auth(admin)).expect(200);
    expect(overview.body.page.total).toBeGreaterThanOrEqual(1);
    expect(overview.body.businesses.total).toBeGreaterThanOrEqual(2);
    expect(overview.body.page.daily).toHaveLength(14);

    await api().get('/api/admin/visits').set(auth(owner.token)).expect(403);
    await api().get('/api/my-business/stats').expect(401);
    await api().get('/api/my-business/stats').set(auth(admin)).expect(403);
  });
});
