// Pruebas de la vista previa al compartir (frontend/middleware.js). Ejecutar: node --test "frontend/tests/*.test.mjs"
import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import middleware, { isPreviewBot, previewHtml, previewImage } from '../middleware.js';

const ID = '812ed8a7-8e26-40c6-b97b-ec6ef2992941';
const COVER = 'https://res.cloudinary.com/demo/image/upload/v1/merxys/negocios/n1/portada.jpg';
const BUSINESS = {
  id: ID,
  name: 'Lichigo Doña Rosa',
  description: 'Frutas, verduras y granos a precio de plaza.',
  category: { id: 'comida', name: 'Comida' },
  municipality: { code: '15759', name: 'Sogamoso' },
  department: { code: '15', name: 'Boyacá' },
  logoUrl: null,
  photos: [COVER],
  coverUrl: COVER,
};
const WHATSAPP = 'WhatsApp/2.23.20.0 A';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const request = (path, userAgent) => new Request(`https://merxys.vercel.app${path}`, { headers: { 'user-agent': userAgent } });

afterEach(() => mock.restoreAll());

describe('middleware de vista previa', () => {
  it('reconoce los robots de WhatsApp y Facebook, no a las personas ni a Google', () => {
    assert.ok(isPreviewBot(WHATSAPP));
    assert.ok(isPreviewBot('facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'));
    assert.ok(!isPreviewBot(CHROME));
    assert.ok(!isPreviewBot('Mozilla/5.0 (compatible; Googlebot/2.1)'));
  });

  it('a las personas no les cambia nada (sigue al index.html)', async () => {
    const fetchMock = mock.method(globalThis, 'fetch');
    assert.equal(await middleware(request(`/?negocio=${ID}`, CHROME)), undefined);
    assert.equal(await middleware(request('/', WHATSAPP)), undefined); // sin ficha
    assert.equal(await middleware(request('/?negocio=../../admin', WHATSAPP)), undefined); // id inválido
    assert.equal(fetchMock.mock.callCount(), 0);
  });

  it('a WhatsApp le entrega nombre, lugar, descripción y la portada a 1200×630', async () => {
    const fetchMock = mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(BUSINESS), { status: 200 }));
    const res = await middleware(request(`/?negocio=${ID}`, WHATSAPP));
    const html = await res.text();
    assert.equal(fetchMock.mock.calls[0].arguments[0], `https://merxys-api.onrender.com/api/businesses/${ID}`);
    assert.match(html, /<meta property="og:title" content="Lichigo Doña Rosa · Comida en Sogamoso, Boyacá">/);
    assert.match(html, /<meta property="og:description" content="Frutas, verduras y granos a precio de plaza.">/);
    assert.match(html, /og:image" content="https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto\/v1\/merxys/);
    assert.match(html, new RegExp(`og:url" content="https://merxys.vercel.app/\\?negocio=${ID}"`));
  });

  it('si la API no responde o el negocio no está publicado, usa la tarjeta general de Merxys', async () => {
    mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 404 }));
    const html = await (await middleware(request(`/?negocio=${ID}`, WHATSAPP))).text();
    assert.match(html, /og:title" content="Merxys · Encuentra negocios cerca de ti"/);
    assert.match(html, /og:image" content="https:\/\/merxys.vercel.app\/img\/logo-merxys.png"/);
  });

  it('escapa el texto del negocio (no se puede inyectar HTML)', () => {
    const html = previewHtml({ ...BUSINESS, name: '"><script>alert(1)</script>' }, 'https://merxys.vercel.app', ID);
    assert.ok(!html.includes('<script>'));
    assert.match(html, /&quot;&gt;&lt;script&gt;/);
  });

  it('solo usa imágenes de Cloudinary (las base64 no sirven para la vista previa)', () => {
    assert.equal(previewImage({ ...BUSINESS, coverUrl: 'data:image/png;base64,AAAA', photos: [] }), null);
    assert.match(previewImage({ ...BUSINESS, coverUrl: null, photos: [], logoUrl: COVER }), /c_pad,b_white/);
  });
});
