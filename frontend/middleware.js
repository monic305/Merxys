/* ============================================================
   Merxys · Vista previa al compartir una ficha (Vercel Routing Middleware)

   WhatsApp, Facebook, Telegram… no ejecutan JavaScript: al pegar un enlace
   https://merxys.vercel.app/?negocio=<id> solo verían el título general del sitio.
   Este middleware responde SOLO a esos robots de vista previa con una página
   mínima que trae el nombre, la descripción y la foto de portada del negocio
   (etiquetas Open Graph). Las personas reciben el index.html de siempre, sin demora.

   Corre en Vercel antes de servir los archivos (matcher: "/" e "/index.html").
   MERXYS_API_URL (opcional, en Vercel): dirección de la API en Render.
   ============================================================ */

export const config = { matcher: ['/', '/index.html'] };

const DEFAULT_API = 'https://merxys-api.onrender.com';
/** Robots que arman la tarjeta del enlace. Los buscadores (Google) no: ellos sí ejecutan el JavaScript. */
const PREVIEW_BOTS = /facebookexternalhit|facebot|whatsapp|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|pinterest|skypeuripreview|redditbot|embedly|vkshare|snapchat|mastodon/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLOUDINARY_UPLOAD = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//;
/** WhatsApp espera la respuesta pocos segundos: si la API está dormida, se usa la tarjeta general. */
const API_TIMEOUT_MS = 4000;

export const isPreviewBot = userAgent => PREVIEW_BOTS.test(userAgent || '');

export default async function middleware(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('negocio');
  if (!id || !UUID.test(id) || !isPreviewBot(request.headers.get('user-agent'))) return; // sigue: index.html normal

  const business = await fetchBusiness(id, globalThis.process?.env?.MERXYS_API_URL || DEFAULT_API);
  return new Response(previewHtml(business, url.origin, id), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, max-age=300' },
  });
}

/** La ficha pública (solo negocios verificados) o null si no existe, no está publicada o la API no responde a tiempo. */
export async function fetchBusiness(id, apiBase) {
  try {
    const res = await fetch(`${apiBase.replace(/\/+$/, '')}/api/businesses/${id}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Página mínima con las etiquetas que leen WhatsApp, Facebook, X, Telegram… */
export function previewHtml(business, origin, id) {
  const pageUrl = `${origin}/?negocio=${id}`;
  const place = business ? [business.municipality?.name, business.department?.name].filter(Boolean).join(', ') : '';
  const title = business
    ? `${business.name}${business.category?.name ? ` · ${business.category.name}` : ''}${place ? ` en ${place}` : ''}`
    : 'Merxys · Encuentra negocios cerca de ti';
  const description = business
    ? truncate(business.description || `Mira los productos, el horario y cómo llegar a ${business.name}.`, 180)
    : 'Busca restaurantes, tiendas, servicios y negocios locales de Colombia.';
  const image = previewImage(business) || `${origin}/img/logo-merxys.png`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${esc(title)} | Merxys</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(pageUrl)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Merxys">
<meta property="og:locale" content="es_CO">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(business ? `Foto de ${business.name}` : 'Merxys')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(description)}</p>
<p><a href="${esc(pageUrl)}">Ver en Merxys</a></p>
</body>
</html>`;
}

/**
 * Foto de portada (o, si no hay, el logo) recortada por Cloudinary a 1200×630, el tamaño de las
 * tarjetas de WhatsApp y Facebook. Las imágenes que no están en Cloudinary (p. ej. base64 de
 * desarrollo) no sirven para una vista previa: se usa la imagen general.
 */
export function previewImage(business) {
  if (!business) return null;
  const cover = business.coverUrl || business.photos?.[0];
  if (cover && CLOUDINARY_UPLOAD.test(cover)) return cover.replace('/image/upload/', '/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/');
  if (business.logoUrl && CLOUDINARY_UPLOAD.test(business.logoUrl)) {
    return business.logoUrl.replace('/image/upload/', '/image/upload/c_pad,b_white,w_1200,h_630,f_jpg,q_auto/');
  }
  return null;
}

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
