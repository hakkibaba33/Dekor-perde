// ==========================================
// CLOUDFLARE PAGES FUNCTIONS - GSC & SEO INFRASTRUCTURE (DEKOR PERDE)
// ==========================================

const PRIMARY_HOST = 'www.dekorperde.com.tr';
const BASE_URL = `https://${PRIMARY_HOST}`;
const SITE_NAME = 'DEKOR PERDE';

// Yeni Supabase bilgilerini buraya da yaz (veya Cloudflare Pages Environment Variables'dan çek)
const DEFAULT_SUPABASE_URL = 'YENI_SUPABASE_URL_BURAYA';
const DEFAULT_SUPABASE_ANON_KEY = 'YENI_SUPABASE_ANON_KEY_BURAYA';

const MAIN_CATEGORY_SLUGS = [
  'tum-urunler',
  'perdeler',
  'tul-perde',
  'fon-perde',
  'stor-zebra',
  'kampanyalar'
];

const DEFAULT_CATEGORY_META = {
  'tum-urunler': {
    title: 'Tüm Ürünler | DEKOR PERDE',
    description: 'DEKOR PERDE koleksiyonundaki tüm tül perde, fon perde, stor ve zebra perde modellerini keşfedin.'
  },
  'perdeler': {
    title: 'Perde Modelleri | DEKOR PERDE',
    description: 'Özel ölçü ve hazır perde çeşitlerini uygun fiyatlarla DEKOR PERDE online mağazasında inceleyin.'
  },
  'tul-perde': {
    title: 'Tül Perde Modelleri | DEKOR PERDE',
    description: 'Evinize ferahlık ve şıklık katacak modern ve klasik tül perde modelleri DEKOR PERDE\'de.'
  },
  'fon-perde': {
    title: 'Fon Perde Modelleri | DEKOR PERDE',
    description: 'Salon ve yatak odası için kadife, keten ve dokuma fon perde çeşitleri DEKOR PERDE\'de.'
  },
  'stor-zebra': {
    title: 'Stor & Zebra Perde | DEKOR PERDE',
    description: 'Özel ölçü stor perde, zebra perde ve güneşlik modelleri online sipariş imkanı ile DEKOR PERDE\'de.'
  },
  'kampanyalar': {
    title: 'Kampanyalar & İndirimler | DEKOR PERDE',
    description: 'DEKOR PERDE güncel indirimler, özel fırsatlar ve kampanyalı perde modelleri.'
  }
};

const LEGACY_REDIRECTS = {};

const STATIC_TRAILING_SLASH_PATHS = [
  '/mesafeli-satis-sozlesmesi',
  '/iptal-iade-kosullari',
  '/gizlilik-politikasi',
  '/iletisim'
];

const NOINDEX_PREFIXES = [
  '/favoriler',
  '/odeme',
  '/tesekkurler',
  '/admin'
];

const STATIC_SITEMAP_PATHS = [
  '/',
  '/tum-urunler/',
  '/perdeler/',
  '/tul-perde/',
  '/fon-perde/',
  '/stor-zebra/',
  '/kampanyalar/',
  '/mesafeli-satis-sozlesmesi/',
  '/iptal-iade-kosullari/',
  '/gizlilik-politikasi/',
  '/iletisim/'
];

function getSupabaseConfig(env) {
  return {
    url: (env?.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, ''),
    key: env?.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY
  };
}

function getEffectiveBaseUrl(url) {
  // Geçici Cloudflare .pages.dev veya localhost testlerinde kendi adresini koru
  if (url.hostname.endsWith('.pages.dev') || url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return `${url.protocol}//${url.host}`;
  }
  return BASE_URL;
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtmlAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url, key, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchActiveRows(env, tableName, selectCols) {
  const { url: supabaseUrl, key: supabaseKey } = getSupabaseConfig(env);
  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('YENI_SUPABASE')) return [];

  const endpoint = new URL(`${supabaseUrl}/rest/v1/${tableName}`);
  endpoint.searchParams.set('select', selectCols);
  endpoint.searchParams.set('active', 'eq.true');

  const rows = await fetchJson(endpoint.toString(), supabaseKey);
  return Array.isArray(rows) ? rows : [];
}

async function buildDynamicSitemap(env, effectiveBaseUrl) {
  const urls = new Map();
  const addUrl = (loc, lastmod = null) => {
    const cleanLoc = loc.startsWith('http') ? loc : `${effectiveBaseUrl}${loc}`;
    if (!urls.has(cleanLoc)) {
      urls.set(cleanLoc, { loc: cleanLoc, lastmod });
    }
  };

  STATIC_SITEMAP_PATHS.forEach((p) => addUrl(p));

  const [categories, products] = await Promise.all([
    fetchActiveRows(env, 'categories', 'slug,created_at'),
    fetchActiveRows(env, 'products', 'slug,updated_at')
  ]);

  categories.forEach((cat) => {
    const slug = String(cat?.slug || '').trim();
    if (slug) {
      const lastmod = cat.created_at ? String(cat.created_at).slice(0, 10) : null;
      addUrl(`/${encodeURIComponent(slug)}/`, lastmod);
    }
  });

  products.forEach((prod) => {
    const slug = String(prod?.slug || '').trim();
    if (slug) {
      const lastmod = prod.updated_at ? String(prod.updated_at).slice(0, 10) : null;
      addUrl(`/urun/${encodeURIComponent(slug)}`, lastmod);
    }
  });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...Array.from(urls.values()).map((item) => {
      const lastmodTag = item.lastmod ? `\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(item.loc)}</loc>${lastmodTag}\n  </url>`;
    }),
    '</urlset>'
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600'
    }
  });
}

function isNoindexPath(pathname) {
  return NOINDEX_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function getRobotsTxt(effectiveBaseUrl) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /favoriler/',
    'Disallow: /odeme/',
    'Disallow: /tesekkurler/',
    'Disallow: /admin/',
    '',
    `Sitemap: ${effectiveBaseUrl}/sitemap.xml`
  ].join('\n');
}

async function resolveCategoryAsset(request, env, categorySlug) {
  const categoryAssetUrl = new URL(`/${encodeURIComponent(categorySlug)}/index.html`, request.url);
  const categoryRes = await env.ASSETS.fetch(categoryAssetUrl);
  if (categoryRes && categoryRes.status === 200) {
    return categoryRes;
  }
  return env.ASSETS.fetch(new URL('/index.html', request.url));
}

function injectSeoIntoHtml(response, seoPayload, statusOverride = null) {
  const {
    title,
    description,
    canonical,
    ogType = 'website',
    ogImage = '',
    noindex = false,
    jsonLdObjects = []
  } = seoPayload;

  let hasOgImageTag = false;
  const jsonLdScriptHtml = jsonLdObjects
    .filter(Boolean)
    .map((obj) => `<script type="application/ld+json" data-worker-seo="true">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`)
    .join('\n');

  const transformed = new HTMLRewriter()
    .on('title', {
      element(el) {
        if (title) el.setInnerContent(title);
      }
    })
    .on('meta[name="description"]', {
      element(el) {
        if (description) el.setAttribute('content', description);
      }
    })
    .on('meta[name="robots"]', {
      element(el) {
        el.setAttribute('content', noindex ? 'noindex, nofollow' : 'index, follow');
      }
    })
    .on('link[rel="canonical"]', {
      element(el) {
        if (canonical) el.setAttribute('href', canonical);
      }
    })
    .on('meta[property="og:type"]', {
      element(el) {
        el.setAttribute('content', ogType);
      }
    })
    .on('meta[property="og:title"]', {
      element(el) {
        if (title) el.setAttribute('content', title);
      }
    })
    .on('meta[property="og:description"]', {
      element(el) {
        if (description) el.setAttribute('content', description);
      }
    })
    .on('meta[property="og:url"]', {
      element(el) {
        if (canonical) el.setAttribute('content', canonical);
      }
    })
    .on('meta[property="og:image"]', {
      element(el) {
        hasOgImageTag = true;
        if (ogImage) el.setAttribute('content', ogImage);
      }
    })
    .on('head', {
      element(el) {
        if (ogImage && !hasOgImageTag) {
          el.append(`<meta property="og:image" content="${escapeHtmlAttr(ogImage)}">`, { html: true });
        }
        if (jsonLdScriptHtml) {
          el.append(jsonLdScriptHtml, { html: true });
        }
      }
    })
    .transform(response);

  const headers = new Headers(transformed.headers);
  if (noindex) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return new Response(transformed.body, {
    status: statusOverride || transformed.status,
    statusText: transformed.statusText,
    headers
  });
}

async function handleProductRequest(request, env, path, effectiveBaseUrl) {
  const parts = path.split('/').filter(Boolean);
  const slug = parts[1] && parts[1] !== 'index.html' ? decodeURIComponent(parts[1]) : null;
  const assetResponse = await env.ASSETS.fetch(new URL('/urun/index.html', request.url));

  if (!slug) {
    return injectSeoIntoHtml(assetResponse, {
      title: `Ürün | ${SITE_NAME}`,
      description: `${SITE_NAME} online perde ve ev tekstili mağazası.`,
      canonical: `${effectiveBaseUrl}/tum-urunler/`,
      noindex: true
    }, 404);
  }

  const { url: supabaseUrl, key: supabaseKey } = getSupabaseConfig(env);
  const endpoint = new URL(`${supabaseUrl}/rest/v1/products`);
  endpoint.searchParams.set('select', '*');
  endpoint.searchParams.set('slug', `eq.${slug}`);
  endpoint.searchParams.set('active', 'eq.true');

  const rows = await fetchJson(endpoint.toString(), supabaseKey);
  const product = Array.isArray(rows) && rows[0] ? rows[0] : null;

  if (!product) {
    return injectSeoIntoHtml(assetResponse, {
      title: `Ürün Bulunamadı | ${SITE_NAME}`,
      description: `Aradığınız ürün ${SITE_NAME} mağazasında bulunamadı.`,
      canonical: `${effectiveBaseUrl}/urun/${encodeURIComponent(slug)}`,
      noindex: true
    }, 404);
  }

  const canonicalUrl = product.canonical_url
    ? String(product.canonical_url).trim()
    : `${effectiveBaseUrl}/urun/${encodeURIComponent(product.slug)}`;

  const cleanDesc = product.seo_description || stripHtml(product.description).slice(0, 160);
  const title = product.seo_title || `${product.name} | ${SITE_NAME}`;

  let imagesList = Array.isArray(product.images)
    ? product.images.map((u) => String(u || '').trim()).filter(Boolean)
    : [];

  if (imagesList.length === 0 && product.og_image) {
    imagesList = [String(product.og_image).trim()];
  }

  if (imagesList.length === 0 && product.id) {
    const varEndpoint = new URL(`${supabaseUrl}/rest/v1/product_variants`);
    varEndpoint.searchParams.set('select', 'variant_image');
    varEndpoint.searchParams.set('product_id', `eq.${product.id}`);
    const varRows = await fetchJson(varEndpoint.toString(), supabaseKey);
    if (Array.isArray(varRows)) {
      const collected = varRows
        .map((v) => (v.variant_image ? String(v.variant_image).trim() : ''))
        .filter(Boolean);
      imagesList = Array.from(new Set(collected));
    }
  }

  const ogImage = product.og_image || imagesList[0] || '';
  const price = product.discount_price || product.base_price || 0;
  const priceValidUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: imagesList,
    description: cleanDesc,
    sku: String(product.sku || product.id),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'TRY',
      price: String(price),
      priceValidUntil,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: SITE_NAME },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'TR'
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 3,
            unitCode: 'DAY'
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 4,
            unitCode: 'DAY'
          }
        }
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'TR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn'
      }
    }
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: `${effectiveBaseUrl}/` },
      { '@type': 'ListItem', position: 2, name: product.name, item: canonicalUrl }
    ]
  };

  return injectSeoIntoHtml(assetResponse, {
    title,
    description: cleanDesc,
    canonical: canonicalUrl,
    ogType: 'product',
    ogImage,
    noindex: Boolean(product.noindex),
    jsonLdObjects: [productSchema, breadcrumbSchema]
  });
}

async function handleCategoryRequest(request, env, url, categorySlug, effectiveBaseUrl) {
  const assetResponse = await resolveCategoryAsset(request, env, categorySlug);
  const subCategory = url.searchParams.get('kategori');
  const hasFilterParams = Array.from(url.searchParams.keys()).some((k) => k !== 'kategori');

  const { url: supabaseUrl, key: supabaseKey } = getSupabaseConfig(env);
  const seoEndpoint = new URL(`${supabaseUrl}/rest/v1/seo_content`);
  seoEndpoint.searchParams.set('select', '*');
  seoEndpoint.searchParams.set('page_slug', `eq.${categorySlug}`);
  seoEndpoint.searchParams.set('active', 'eq.true');

  const seoRows = await fetchJson(seoEndpoint.toString(), supabaseKey);
  const seoItem = Array.isArray(seoRows) && seoRows[0] ? seoRows[0] : null;

  const fallbackMeta = DEFAULT_CATEGORY_META[categorySlug] || {
    title: `${categorySlug.replace(/-/g, ' ')} | ${SITE_NAME}`,
    description: `${categorySlug.replace(/-/g, ' ')} modellerini ${SITE_NAME} online mağazasında inceleyin.`
  };

  const baseCanonical = seoItem?.canonical_url
    ? String(seoItem.canonical_url).trim()
    : `${effectiveBaseUrl}/${encodeURIComponent(categorySlug)}/`;

  const title = seoItem?.title || fallbackMeta.title;
  const description = seoItem?.meta_description || fallbackMeta.description;
  const ogImage = seoItem?.og_image || '';
  const shouldNoindex = Boolean(seoItem?.noindex || hasFilterParams || subCategory);

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': seoItem?.schema_type || 'CollectionPage',
    name: title,
    description,
    url: baseCanonical
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: `${effectiveBaseUrl}/` },
      { '@type': 'ListItem', position: 2, name: title, item: baseCanonical }
    ]
  };

  return injectSeoIntoHtml(assetResponse, {
    title,
    description,
    canonical: baseCanonical,
    ogType: 'website',
    ogImage,
    noindex: shouldNoindex,
    jsonLdObjects: [collectionSchema, breadcrumbSchema]
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const effectiveBaseUrl = getEffectiveBaseUrl(url);

    // 1. Gerçek domain bağlandığında apex -> www HTTPS 301 (geçici .pages.dev adresini bozmaz)
    const bareHost = PRIMARY_HOST.replace(/^www\./, '');
    if (url.hostname === bareHost || (url.hostname === PRIMARY_HOST && url.protocol === 'http:')) {
      url.hostname = PRIMARY_HOST;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    // 2. Tanımlı eski URL 301 yönlendirmeleri
    if (Object.prototype.hasOwnProperty.call(LEGACY_REDIRECTS, path)) {
      const target = LEGACY_REDIRECTS[path];
      const targetUrl = target.startsWith('http') ? target : `${effectiveBaseUrl}${target}`;
      return Response.redirect(targetUrl, 301);
    }

    // 3. robots.txt & sitemap.xml
    if (path === '/robots.txt') {
      return new Response(getRobotsTxt(effectiveBaseUrl), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    if (path === '/sitemap.xml') {
      return buildDynamicSitemap(env, effectiveBaseUrl);
    }

    // 4. Statik dosyalar
    if (path.match(/\.(css|js|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|eot|xml|txt|json)$/i)) {
      return env.ASSETS.fetch(request);
    }

    // 5. Statik sayfalarda trailing slash zorunluluğu (301)
    if (STATIC_TRAILING_SLASH_PATHS.includes(path)) {
      url.pathname = `${path}/`;
      return Response.redirect(url.toString(), 301);
    }

    // 6. Noindex tutulacak işlem/favori sayfaları
    if (isNoindexPath(path)) {
      const res = await env.ASSETS.fetch(request);
      const headers = new Headers(res.headers);
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }

    // 7. Ürün sayfaları (/urun/<slug>)
    if (path.startsWith('/urun/') && path !== '/urun/' && path !== '/urun/index.html') {
      return handleProductRequest(request, env, path, effectiveBaseUrl);
    }

    // 8. Kategori yolları
    const cleanParts = path.split('/').filter(Boolean);
    const firstSegment = cleanParts[0] || '';
    if (firstSegment && MAIN_CATEGORY_SLUGS.includes(firstSegment)) {
      if (cleanParts.length === 1 && !path.endsWith('/')) {
        url.pathname = `${path}/`;
        return Response.redirect(url.toString(), 301);
      }
      return handleCategoryRequest(request, env, url, firstSegment, effectiveBaseUrl);
    }

    return env.ASSETS.fetch(request);
  }
};