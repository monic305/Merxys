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

let app: NestExpressApplication;
let prisma: PrismaService;
const api = () => request(app.getHttpServer());
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let seq = 0;
/** Datos válidos de registro; cada llamada usa correo, NIT y cédula distintos. */
function registration(overrides: Record<string, unknown> = {}) {
  seq++;
  const n = String(Date.now()).slice(-6) + String(seq).padStart(2, '0');
  return {
    ownerName: 'Prueba Propietario', documentNumber: `10${n}`, phone: '3001234567',
    email: `owner${n}${DOMAIN}`, password: 'clave-segura-1',
    businessName: `Negocio Prueba ${n}`, nit: `9${n}-1`, categoryId: 'ropa',
    description: 'Negocio de prueba automatizada.', departmentCode: '15', municipalityCode: '15238', // Duitama, Boyacá
    address: 'Calle 1 # 2-3',
    ...overrides,
  };
}

async function registerOwner(overrides: Record<string, unknown> = {}) {
  const body = registration(overrides);
  const res = await api().post('/api/auth/register').send(body).expect(201);
  return { token: res.body.accessToken as string, user: res.body.user, body };
}

async function adminToken() {
  const res = await api().post('/api/auth/login')
    .send({ email: process.env.TEST_ADMIN_EMAIL, password: process.env.TEST_ADMIN_PASSWORD }).expect(200);
  return res.body.accessToken as string;
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false }));
  await app.init();
  prisma = app.get(PrismaService);
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } }); // limpia corridas anteriores (en cascada)
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  await app.close();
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
    expect(user).toMatchObject({ role: 'OWNER', status: 'ACTIVE', businessId: expect.any(String) });
    expect(JSON.stringify(user)).not.toMatch(/password/i);
    const business = await prisma.business.findUniqueOrThrow({ where: { id: user.businessId } });
    expect(business.status).toBe('PENDING');
  });

  it('rechaza correo o NIT duplicados con 409', async () => {
    const { body } = await registerOwner();
    await api().post('/api/auth/register').send(registration({ email: body.email.toUpperCase() })).expect(409);
    await api().post('/api/auth/register').send(registration({ nit: body.nit })).expect(409);
  });

  it('valida los datos: campos obligatorios, formatos y campos no permitidos', async () => {
    await api().post('/api/auth/register').send({}).expect(400);
    await api().post('/api/auth/register').send(registration({ phone: '12345' })).expect(400);
    await api().post('/api/auth/register').send(registration({ password: 'corta' })).expect(400);
    await api().post('/api/auth/register').send(registration({ role: 'ADMIN' })).expect(400); // no puede auto-asignarse admin
    await api().post('/api/auth/register').send(registration({ categoryId: 'no-existe' })).expect(400);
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

  it('protege las rutas privadas: sin token 401, token inválido 401', async () => {
    await api().get('/api/auth/me').expect(401);
    await api().get('/api/my-business').set(bearer('token.falso.123')).expect(401);
  });
});

describe('Perfil y negocio propio', () => {
  it('el dueño ve sus datos privados (NIT y cédula) en su panel', async () => {
    const { token, body } = await registerOwner();
    const res = await api().get('/api/my-business').set(bearer(token)).expect(200);
    expect(res.body).toMatchObject({ nit: body.nit, owner: { documentNumber: body.documentNumber }, municipality: { name: 'Duitama' } });
  });

  it('puede editar su negocio pero NO el NIT, la cédula ni el estado', async () => {
    const { token } = await registerOwner();
    await api().patch('/api/my-business').set(bearer(token)).send({ name: 'Nuevo Nombre', hours: 'Lun a vie' }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ name: 'Nuevo Nombre', hours: 'Lun a vie' }));
    await api().patch('/api/my-business').set(bearer(token)).send({ nit: '123456789-0' }).expect(400);
    await api().patch('/api/my-business').set(bearer(token)).send({ status: 'VERIFIED' }).expect(400);
    await api().patch('/api/users/me').set(bearer(token)).send({ documentNumber: '1' }).expect(400);
  });

  it('valida la ubicación al editar', async () => {
    const { token } = await registerOwner();
    await api().patch('/api/my-business').set(bearer(token)).send({ departmentCode: '11', municipalityCode: '15238' }).expect(400);
    await api().patch('/api/my-business').set(bearer(token)).send({ departmentCode: '11', municipalityCode: '11001' }).expect(200)
      .expect((r) => expect(r.body.department.code).toBe('11'));
  });

  it('cambia la contraseña solo con la actual correcta', async () => {
    const { token, body } = await registerOwner();
    await api().patch('/api/users/me/password').set(bearer(token)).send({ currentPassword: 'mala-clave-1', newPassword: 'nueva-clave-1' }).expect(400);
    await api().patch('/api/users/me/password').set(bearer(token)).send({ currentPassword: body.password, newPassword: 'nueva-clave-1' }).expect(204);
    await api().post('/api/auth/login').send({ email: body.email, password: 'nueva-clave-1' }).expect(200);
  });

  it('un negocio en revisión no es público, pero su dueño puede previsualizarlo', async () => {
    const { token, user } = await registerOwner();
    await api().get(`/api/businesses/${user.businessId}`).expect(404);
    await api().get(`/api/businesses/${user.businessId}`).set(bearer(token)).expect(200);
  });
});

describe('Productos y servicios', () => {
  it('crea, lista, actualiza y elimina un producto propio', async () => {
    const { token } = await registerOwner();
    const created = await api().post('/api/my-business/products').set(bearer(token))
      .send({ name: 'Botas de cuero', price: 210000, category: 'Calzado', description: 'Talla 38 a 44', photos: [PNG] }).expect(201);
    expect(created.body).toMatchObject({ name: 'Botas de cuero', price: 210000, type: 'PRODUCT', photos: [PNG] });

    const list = await api().get('/api/my-business/products').set(bearer(token)).expect(200);
    expect(list.body).toHaveLength(1);

    // Conservar la foto existente y agregar otra; cambiar el precio
    await api().patch(`/api/my-business/products/${created.body.id}`).set(bearer(token))
      .send({ price: 199000, photos: [PNG, PNG] }).expect(200)
      .expect((r) => expect(r.body).toMatchObject({ price: 199000, photos: [PNG, PNG] }));

    await api().delete(`/api/my-business/products/${created.body.id}`).set(bearer(token)).expect(204);
    await api().get('/api/my-business/products').set(bearer(token)).expect(200).expect((r) => expect(r.body).toHaveLength(0));
  });

  it('valida precio, fotos y archivos que no son imágenes', async () => {
    const { token } = await registerOwner();
    const base = { name: 'X', price: 1000, category: 'General' };
    await api().post('/api/my-business/products').set(bearer(token)).send({ ...base, price: 0 }).expect(400);
    await api().post('/api/my-business/products').set(bearer(token)).send({ ...base, photos: Array(9).fill(PNG) }).expect(400);
    await api().post('/api/my-business/products').set(bearer(token)).send({ ...base, photos: ['https://sitio-externo.com/a.png'] }).expect(400);
    const fakePng = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    await api().post('/api/my-business/products').set(bearer(token)).send({ ...base, photos: [fakePng] }).expect(400);
  });

  it('NO permite modificar ni borrar productos de otro negocio (404)', async () => {
    const owner = await registerOwner();
    const intruder = await registerOwner();
    const product = await api().post('/api/my-business/products').set(bearer(owner.token))
      .send({ name: 'Producto ajeno', price: 5000, category: 'General' }).expect(201);
    await api().patch(`/api/my-business/products/${product.body.id}`).set(bearer(intruder.token)).send({ price: 1 }).expect(404);
    await api().delete(`/api/my-business/products/${product.body.id}`).set(bearer(intruder.token)).expect(404);
    const still = await prisma.product.findUniqueOrThrow({ where: { id: product.body.id } });
    expect(Number(still.price)).toBe(5000);
  });

  it('el administrador no usa las rutas de empresario (403)', async () => {
    await api().get('/api/my-business/products').set(bearer(await adminToken())).expect(403);
  });
});

describe('Administrador: verificación y bloqueo', () => {
  it('solo el administrador accede al panel', async () => {
    const { token } = await registerOwner();
    await api().get('/api/admin/stats').expect(401);
    await api().get('/api/admin/stats').set(bearer(token)).expect(403);
    const res = await api().get('/api/admin/stats').set(bearer(await adminToken())).expect(200);
    expect(res.body).toMatchObject({ total: expect.any(Number), byCategory: expect.any(Array) });
  });

  it('aprobar publica el negocio; rechazar bloquea al dueño de inmediato; desbloquear lo devuelve a revisión', async () => {
    const admin = await adminToken();
    const owner = await registerOwner();
    const id = owner.user.businessId;

    const detail = await api().get(`/api/admin/businesses/${id}`).set(bearer(admin)).expect(200);
    expect(detail.body.owner.documentNumber).toBe(owner.body.documentNumber); // ficha completa para verificar

    await api().post(`/api/admin/businesses/${id}/approve`).set(bearer(admin)).expect(200)
      .expect((r) => expect(r.body.status).toBe('VERIFIED'));
    const pub = await api().get(`/api/businesses/${id}`).expect(200);
    expect(pub.body.nit).toBeUndefined(); // la vista pública no expone NIT ni cédula
    expect(JSON.stringify(pub.body)).not.toContain(owner.body.documentNumber);

    await api().post(`/api/admin/businesses/${id}/approve`).set(bearer(admin)).expect(409); // transición inválida

    await api().post(`/api/admin/businesses/${id}/reject`).set(bearer(admin)).expect(200);
    const blocked = await api().get('/api/my-business').set(bearer(owner.token)).expect(403); // su token deja de servir
    expect(blocked.body.errorCode).toBe('USER_BLOCKED');
    await api().post('/api/auth/login').send({ email: owner.body.email, password: owner.body.password }).expect(403);
    await api().get(`/api/businesses/${id}`).expect(404);

    await api().post(`/api/admin/businesses/${id}/unblock`).set(bearer(admin)).expect(200)
      .expect((r) => expect(r.body.status).toBe('PENDING'));
    await api().post('/api/auth/login').send({ email: owner.body.email, password: owner.body.password }).expect(200);
  });

  it('lista los pendientes primero y permite filtrar por estado', async () => {
    const admin = await adminToken();
    await registerOwner();
    const res = await api().get('/api/admin/businesses?status=PENDING').set(bearer(admin)).expect(200);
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
      await api().post('/api/my-business/products').set(bearer(owner.token)).send({ name, price: 150000, category: 'Deportes' }).expect(201);
    }
    await api().post('/api/my-business/products').set(bearer(owner.token))
      .send({ name: 'Arreglo de calzado', type: 'SERVICE', price: 20000, category: 'Servicios', description: 'Cambio de suela y costura' }).expect(201);
    await api().post(`/api/admin/businesses/${businessId}/approve`).set(bearer(admin)).expect(200);
  });

  const search = (params: Record<string, string>) => api().get('/api/search').query(params).expect(200);

  it('encuentra el negocio por sus productos, sin conocer su nombre, y lo devuelve una sola vez', async () => {
    const res = await search({ q: 'guayos' });
    const hits = res.body.items.filter((b: { id: string }) => b.id === businessId);
    expect(hits).toHaveLength(1);
    expect(hits[0].products.filter((p: { matched: boolean }) => p.matched)).toHaveLength(2);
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

  it('pagina los resultados y valida los parámetros', async () => {
    const res = await search({ q: '', limit: '1', page: '1' });
    expect(res.body.items.length).toBeLessThanOrEqual(1);
    await api().get('/api/search').query({ limit: '500' }).expect(400);
  });
});
