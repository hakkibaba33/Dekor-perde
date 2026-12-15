console.log('category.js yukleniyor...');
console.log('CONFIG durumu:', typeof CONFIG !== 'undefined' ? 'Yuklu' : 'YUKLU DEGIL!');

const ALL_PRODUCTS_SLUG = 'tum-urunler';
const SITE_BRAND_NAME = (typeof CONFIG !== 'undefined' && CONFIG.SITE?.NAME) ? CONFIG.SITE.NAME : 'DEKOR PERDE';
const SITE_BASE_URL = (typeof CONFIG !== 'undefined' && CONFIG.SITE?.DOMAIN)
    ? `https://${String(CONFIG.SITE.DOMAIN).replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : 'https://www.dekorperde.com.tr';

function getPageOrigin() {
    if (typeof window !== 'undefined' && window.location) {
        const host = window.location.hostname || '';
        if (host.endsWith('.pages.dev') || host === 'localhost' || host === '127.0.0.1') {
            return window.location.origin;
        }
    }
    return SITE_BASE_URL;
}

function isAllProductsPage() {
    return getCurrentCategory() === ALL_PRODUCTS_SLUG;
}

function getCurrentCategory() {
    const path = window.location.pathname;
    const cleanPath = path.replace(/^\/+|\/+$/g, '');
    const category = cleanPath.split('/')[0] || null;
    console.log('URL path:', path);
    console.log('Clean path:', cleanPath);
    console.log('Kategori:', category);
    return category;
}

function getCurrentSubCategory() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('kategori');
}

function hasActiveQueryFilters() {
    const urlParams = new URLSearchParams(window.location.search);
    return Array.from(urlParams.keys()).some((k) => k !== 'kategori');
}

function isKampanyaPage() {
    return window.location.pathname.includes('/kampanyalar/') || window.location.pathname.includes('/rea/');
}

function normalizeSlugOrWidth(val) {
    return String(val ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s*cm$/i, '')
        .trim();
}

const titleMap = {
    'tum-urunler': 'Tüm Ürünler',
    'perde': 'Perde',
    'hali': 'Halı',
    'sehpa': 'Sehpa',
    'kampanyalar': 'Kampanyalar',
    'tul-perde': 'Tül Perde',
    'fon-perde': 'Fon Perde',
    'keten-perde': 'Keten Perde',
    'karartma-perde': 'Karartma Perde',
    'stor-perde': 'Stor Perde',
    'zebra-perde': 'Zebra Perde',
    'salon-halisi': 'Salon Halısı',
    'yolluk': 'Yolluk',
    'banyo-halisi': 'Banyo Halısı',
    'metrekare-hali': 'Metrekare Halı',
    'iletisim': 'İletişim'
};

function formatCategorySubLabel(subCategory) {
    if (!subCategory) return '';
    const norm = normalizeSlugOrWidth(subCategory);
    const matched = (typeof activeSubCategoriesList !== 'undefined' && Array.isArray(activeSubCategoriesList))
        ? activeSubCategoriesList.find(s => normalizeSlugOrWidth(s.slug) === norm)
        : null;
    if (matched && matched.name) {
        return String(matched.name).trim();
    }
    const rawSub = String(subCategory).replace(/[-_]+/g, ' ').trim();
    return rawSub ? rawSub.charAt(0).toUpperCase() + rawSub.slice(1) : '';
}

function updatePageTitle(category, subCategory = null) {
    const activeSub = subCategory !== null ? subCategory : getCurrentSubCategory();
    const baseTitle = titleMap[category] || 'Ürünler';
    const subLabel = formatCategorySubLabel(activeSub);
    const newTitle = subLabel ? `${subLabel} – ${baseTitle}` : baseTitle;

    document.title = `${newTitle} | ${SITE_BRAND_NAME}`;

    const pageTitle = document.getElementById('category-main-title');
    if (pageTitle && pageTitle.textContent !== newTitle) {
        pageTitle.textContent = newTitle;
    }

    const breadcrumbCurrent = document.getElementById('breadcrumb-current');
    if (breadcrumbCurrent) {
        breadcrumbCurrent.textContent = newTitle;
    }
}

function updateChipsActiveState() {
    const urlParams = new URLSearchParams(window.location.search);
    const currentKategori = normalizeSlugOrWidth(urlParams.get('kategori'));

    document.querySelectorAll('.category-chip').forEach(chip => {
        chip.classList.remove('active');
        const chipKategori = normalizeSlugOrWidth(chip.dataset.chip);

        if (isAllProductsPage()) {
            if (!currentKategori && chipKategori === 'all') {
                chip.classList.add('active');
            } else if (currentKategori && currentKategori === chipKategori) {
                chip.classList.add('active');
            }
        } else if (currentKategori && currentKategori === chipKategori) {
            chip.classList.add('active');
        }
    });
}

function initChipsRouting() {
    const chipsContainer = document.getElementById('category-chips-list');
    if (!chipsContainer) return;

    chipsContainer.addEventListener('click', (e) => {
        const chip = e.target.closest('.category-chip');
        if (!chip) return;

        e.preventDefault();
        e.stopPropagation();

        const href = chip.getAttribute('href');
        if (!href) return;

        window.history.pushState({}, '', href);
        window.dispatchEvent(new Event('popstate'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

function upsertMetaTag(attrName, attrValue, content) {
    let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
    if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attrName, attrValue);
        document.head.appendChild(tag);
    }
    tag.setAttribute('content', content || '');
}

function normalizeStoreCanonicalUrl(rawCanonical, pathSlug) {
    const origin = getPageOrigin();
    const cleanPathSlug = String(pathSlug || '').replace(/^\/+|\/+$/g, '');
    const basePath = cleanPathSlug ? `/${encodeURIComponent(cleanPathSlug)}/` : '/';
    const fallbackUrl = `${origin}${basePath}`;

    if (!rawCanonical || !String(rawCanonical).trim()) {
        return fallbackUrl;
    }

    const trimmed = String(rawCanonical).trim();
    try {
        const parsed = trimmed.startsWith('http')
            ? new URL(trimmed)
            : new URL(trimmed.startsWith('/') ? trimmed : '/' + trimmed, origin);

        const bareSiteHost = SITE_BASE_URL.replace(/^https?:\/\/(www\.)?/, '');
        const wwwSiteHost = `www.${bareSiteHost}`;
        if (parsed.hostname === bareSiteHost || parsed.hostname === wwwSiteHost) {
            parsed.protocol = 'https:';
            parsed.hostname = wwwSiteHost;
        }
        let cleanPathname = parsed.pathname || '/';
        if (!cleanPathname.endsWith('/') && !cleanPathname.includes('.')) {
            cleanPathname += '/';
        }
        return `${parsed.origin}${cleanPathname}`;
    } catch (e) {
        return fallbackUrl;
    }
}

function updateCategoryMetaTags(seoData) {
    if (!seoData) return;

    const currentCategory = getCurrentCategory();
    const currentSubCategory = getCurrentSubCategory();
    const hasQueryFilters = hasActiveQueryFilters();

    const pageTitle = String(seoData.title || '').trim() || `Kategori | ${SITE_BRAND_NAME}`;
    const metaDescText = String(seoData.meta_description || '').trim();
    const canonicalUrl = normalizeStoreCanonicalUrl(
        seoData.canonical_url,
        currentCategory
    );
    const ogImage = String(seoData.og_image || '').trim();
    const isNoindex = Boolean(
        seoData.noindex === true ||
        String(seoData.noindex || '').toLowerCase() === 'true' ||
        String(seoData.robots || '').toLowerCase().includes('noindex') ||
        Boolean(currentSubCategory) ||
        hasQueryFilters
    );

    document.title = pageTitle;

    upsertMetaTag('name', 'description', metaDescText);
    upsertMetaTag('name', 'robots', isNoindex ? 'noindex, nofollow' : 'index, follow');

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    upsertMetaTag('property', 'og:type', 'website');
    upsertMetaTag('property', 'og:site_name', SITE_BRAND_NAME);
    upsertMetaTag('property', 'og:title', pageTitle);
    upsertMetaTag('property', 'og:description', metaDescText);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    if (ogImage) {
        upsertMetaTag('property', 'og:image', ogImage);
    }

    upsertMetaTag('name', 'twitter:card', ogImage ? 'summary_large_image' : 'summary');
    upsertMetaTag('name', 'twitter:title', pageTitle);
    upsertMetaTag('name', 'twitter:description', metaDescText);
    if (ogImage) {
        upsertMetaTag('name', 'twitter:image', ogImage);
    }

    if (!document.querySelector('script[data-worker-seo="true"]')) {
        const schemaType = seoData.schema_type || 'CollectionPage';
        const schemaData = {
            '@context': 'https://schema.org',
            '@type': schemaType,
            'name': pageTitle,
            'description': metaDescText,
            'url': canonicalUrl
        };

        const breadcrumbItems = [
            {
                '@type': 'ListItem',
                'position': 1,
                'name': 'Ana Sayfa',
                'item': `${getPageOrigin()}/`
            },
            {
                '@type': 'ListItem',
                'position': 2,
                'name': pageTitle,
                'item': canonicalUrl
            }
        ];

        const breadcrumbSchema = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': breadcrumbItems
        };

        let existingSchema = document.querySelector('script[data-category-schema="true"]');
        if (existingSchema) existingSchema.remove();

        const schemaScript = document.createElement('script');
        schemaScript.setAttribute('type', 'application/ld+json');
        schemaScript.setAttribute('data-category-schema', 'true');
        schemaScript.textContent = JSON.stringify([schemaData, breadcrumbSchema], null, 2);
        document.head.appendChild(schemaScript);
    }

    renderSeoContent(seoData);
}

function renderSeoContent(seoData) {
    const container = document.getElementById('seo-content');
    const inner = document.getElementById('seo-inner');

    if (!container || !inner) {
        console.log('[SEO Content] Container bulunamadi');
        return;
    }

    const htmlBody = seoData.content_html || seoData.content || '';
    if (!htmlBody && !seoData.meta_description) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';

    inner.innerHTML = `
        <div class="seo-content-wrapper">
            <h2 class="seo-auto-title">${seoData.title || ''}</h2>
            <div class="seo-text-body" id="seo-text-body">
                ${htmlBody || '<p>' + seoData.meta_description + '</p>'}
            </div>
            <div class="seo-read-more-wrapper">
                <button class="seo-read-more-btn" id="seo-read-more-btn" type="button" onclick="toggleSeoContent()">
                    Daha fazla oku
                    <svg class="seo-arrow-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M6 9l6 6 6-6"/>
                    </svg>
                </button>
            </div>
        </div>
    `;

    console.log('[SEO Content] Sayfa alti icerigi render edildi');
}

function toggleSeoContent() {
    const body = document.getElementById('seo-text-body');
    const btn = document.getElementById('seo-read-more-btn');

    if (!body || !btn) return;

    const isExpanded = body.classList.toggle('expanded');
    btn.classList.toggle('active', isExpanded);

    if (isExpanded) {
        btn.innerHTML = 'Daha az göster';
    } else {
        btn.innerHTML = 'Daha fazla oku';
        document.getElementById('seo-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ==========================================
// GÖRSEL MANTIĞI YARDIMCILARI (KATEGORİ KARTI & DETAY)
// ==========================================

function getCategoryOnlyUrlsForProduct(productId) {
    if (!productId) return new Set();
    try {
        const raw = localStorage.getItem('dkrug_category_only_imgs_' + productId);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(u => String(u).trim()).filter(Boolean) : []);
    } catch (_) {
        return new Set();
    }
}

function hasAnyVariantImages(prodVariants = []) {
    return (prodVariants || []).some(v => {
        if (!v) return false;
        if (Array.isArray(v.variant_images) && v.variant_images.some(u => String(u || '').trim())) return true;
        if (typeof v.variant_images === 'string' && v.variant_images.trim()) return true;
        if (typeof v.variant_image === 'string' && v.variant_image.trim()) return true;
        return false;
    });
}

function getFirstVariantImage(prodVariants = []) {
    for (const v of (prodVariants || [])) {
        if (!v) continue;
        if (Array.isArray(v.variant_images) && v.variant_images.length > 0) {
            const firstArr = String(v.variant_images[0] || '').split(',')[0].trim();
            if (firstArr) return firstArr;
        }
        if (typeof v.variant_images === 'string' && v.variant_images.trim()) {
            const firstStr = v.variant_images.split(',')[0].trim();
            if (firstStr) return firstStr;
        }
        if (typeof v.variant_image === 'string' && v.variant_image.trim()) {
            const firstImg = v.variant_image.split(',')[0].trim();
            if (firstImg) return firstImg;
        }
    }
    return '';
}

function getCategoryCardImage(product, prodVariants = []) {
    const rawImages = Array.isArray(product?.images)
        ? product.images.map(u => String(u || '').trim()).filter(Boolean)
        : [];
    return rawImages[0] || getFirstVariantImage(prodVariants);
}

function getDetailGalleryImages(product, prodVariants = []) {
    const rawImages = Array.isArray(product?.images)
        ? product.images.map(u => String(u || '').trim()).filter(Boolean)
        : [];
    const categoryOnlySet = getCategoryOnlyUrlsForProduct(product?.id);
    const filteredMainImages = rawImages.filter(url => !categoryOnlySet.has(url));

    if (product?.product_type === 'variable' && hasAnyVariantImages(prodVariants)) {
        return [];
    }

    return filteredMainImages;
}

document.addEventListener('DOMContentLoaded', async () => {

    if (window.__categoryInitDone) {
        console.log('category.js: init zaten calisti, atlaniyor.');
        return;
    }
    window.__categoryInitDone = true;

    let __fetchProductsInFlight = false;

    async function fetchProductsOnce() {
        if (__fetchProductsInFlight) return;
        __fetchProductsInFlight = true;
        try {
            await fetchProducts();
        } finally {
            __fetchProductsInFlight = false;
        }
    }

    let allProducts = [];
    let filteredProducts = [];
    let activeCategoriesList = [];
    let activeSubCategoriesList = [];
    let currentPage = 0;
    const ITEMS_PER_PAGE = 16;

    const grid = document.getElementById('product-grid');
    const loadMoreContainer = document.getElementById('load-more-container');
    const loadMoreBtn = document.getElementById('load-more-btn');
    const currentCountEl = document.getElementById('current-count');
    const totalCountEl = document.getElementById('total-count');
    const progressBar = document.getElementById('progress-bar-fill');

    const SUPABASE_URL = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.URL : '';
    const SUPABASE_KEY = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.ANON_KEY : '';

    function resolveProductPrice(product) {
        if (typeof window.getDisplayPrice === 'function') {
            return window.getDisplayPrice(product);
        }
        const variants = Array.isArray(product?.product_variants) ? product.product_variants : [];
        const prices = variants
            .map(v => v.discount_price || v.price)
            .filter(p => typeof p === 'number' && p > 0);
        if (prices.length > 0) return Math.min(...prices);
        return product?.discount_price || product?.base_price || 0;
    }

    function resolveColorSwatch(colorName) {
        if (typeof window.getColorStyle === 'function') {
            return window.getColorStyle(colorName);
        }
        return '#ccc';
    }

    async function supabaseGet(endpoint, params) {
        if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_URL.includes('YENI_SUPABASE')) {
            throw new Error('Supabase URL veya Anon Key ayarlanmamis.');
        }

        const url = new URL(SUPABASE_URL + '/rest/v1/' + endpoint);
        if (params) Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));

        const res = await fetch(url, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json'
            }
        });
        if (!res.ok) {
            const errText = await res.text();
            console.error('Supabase hata detayi:', errText);
            throw new Error('Supabase GET hatasi: ' + res.status);
        }
        return res.json();
    }

    async function fetchCategories() {
        try {
            const categories = await supabaseGet('categories', {
                select: '*',
                active: 'eq.true',
                order: 'sort_order.asc'
            });
            return categories || [];
        } catch (error) {
            console.error('Kategori cekme hatasi:', error);
            return [];
        }
    }

    async function fetchSubCategories() {
        try {
            const subCategories = await supabaseGet('sub_categories', {
                select: '*',
                active: 'eq.true',
                order: 'sort_order.asc'
            });
            return subCategories || [];
        } catch (error) {
            console.error('Alt kategori cekme hatasi:', error);
            return [];
        }
    }

    function renderChips(categories, subCategories) {
        const chipsContainer = document.getElementById('category-chips-list');
        const chipsWrapper = document.querySelector('.category-chips-wrapper');
        if (!chipsContainer) return;

        const currentCategory = getCurrentCategory();
        const urlParams = new URLSearchParams(window.location.search);
        const currentSubCategory = normalizeSlugOrWidth(urlParams.get('kategori'));

        const existingChips = chipsContainer.querySelectorAll('.category-chip');
        const existingSlugs = Array.from(existingChips).map(c => c.dataset.chip).join(',');

        let chipsHTML = '';

        if (currentCategory === ALL_PRODUCTS_SLUG) {
            if (chipsWrapper) chipsWrapper.style.display = '';

            chipsHTML += `<a href="/${ALL_PRODUCTS_SLUG}/" class="category-chip ${!currentSubCategory ? 'active' : ''}" data-chip="all">Tümü</a>`;

            const orderedMainSlugs = ['perde', 'hali', 'kampanyalar'];
            const dbCats = (categories || []).filter(c => c && c.slug && c.slug !== ALL_PRODUCTS_SLUG);

            const sortedCats = [...dbCats].sort((a, b) => {
                const idxA = orderedMainSlugs.indexOf(a.slug);
                const idxB = orderedMainSlugs.indexOf(b.slug);
                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                if (idxA !== -1) return -1;
                if (idxB !== -1) return 1;
                return (a.sort_order || 0) - (b.sort_order || 0);
            });

            if (sortedCats.length > 0) {
                sortedCats.forEach(cat => {
                    const isActive = currentSubCategory === normalizeSlugOrWidth(cat.slug);
                    const safeSlug = encodeURIComponent(cat.slug);
                    chipsHTML += `<a href="/${ALL_PRODUCTS_SLUG}/?kategori=${safeSlug}" class="category-chip ${isActive ? 'active' : ''}" data-chip="${cat.slug}">${cat.name}</a>`;
                });
            } else {
                const fallbackCats = [
                    { slug: 'perde', name: 'Perde' },
                    { slug: 'hali', name: 'Halı' },
                    { slug: 'kampanyalar', name: 'Kampanyalar' }
                ];
                fallbackCats.forEach(cat => {
                    const isActive = currentSubCategory === cat.slug;
                    chipsHTML += `<a href="/${ALL_PRODUCTS_SLUG}/?kategori=${cat.slug}" class="category-chip ${isActive ? 'active' : ''}" data-chip="${cat.slug}">${cat.name}</a>`;
                });
            }
        } else {
            const category = (categories || []).find(c => c.slug === currentCategory);

            if (category && Array.isArray(subCategories)) {
                const categorySubs = subCategories.filter(s => {
                    return s && String(s.category_id) === String(category.id) && s.active !== false;
                });

                if (categorySubs.length === 0) {
                    if (chipsWrapper) chipsWrapper.style.display = 'none';
                    chipsContainer.innerHTML = '';
                    return;
                }

                if (chipsWrapper) chipsWrapper.style.display = '';

                categorySubs.forEach(sub => {
                    const isActive = currentSubCategory === normalizeSlugOrWidth(sub.slug);
                    const safeSlug = encodeURIComponent(sub.slug);
                    chipsHTML += `<a href="/${currentCategory}/?kategori=${safeSlug}" class="category-chip ${isActive ? 'active' : ''}" data-chip="${sub.slug}">${sub.name}</a>`;
                });
            } else {
                if (chipsWrapper) chipsWrapper.style.display = 'none';
                chipsContainer.innerHTML = '';
                return;
            }
        }

        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = chipsHTML;
        const newSlugs = Array.from(tempDiv.querySelectorAll('.category-chip')).map(c => c.dataset.chip).join(',');

        if (existingSlugs === newSlugs && existingChips.length > 0) {
            updateChipsActiveState();
            return;
        }

        chipsContainer.innerHTML = chipsHTML;
        initChipsRouting();
        updateChipsActiveState();
        chipsContainer.style.opacity = '1';
    }

    function productMatchesSubCategory(product, targetSubSlug) {
        const target = normalizeSlugOrWidth(targetSubSlug);
        if (!target) return true;

        const prodSub = normalizeSlugOrWidth(product.sub_category);
        if (prodSub && prodSub === target) return true;

        const prodCats = (product.categories || []).map(c => normalizeSlugOrWidth(c));
        if (prodCats.includes(target)) return true;

        return false;
    }

    function parseProductCategories(rawCategories) {
        if (!rawCategories) return [];
        if (Array.isArray(rawCategories)) return rawCategories.map(c => String(c).trim()).filter(Boolean);
        if (typeof rawCategories === 'string') {
            const trimmed = rawCategories.trim();
            if (!trimmed) return [];
            if (trimmed.startsWith('[')) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) return parsed.map(c => String(c).trim()).filter(Boolean);
                } catch (e) {}
            }
            return trimmed.replace(/^\{|\}$/g, '').split(',').map(c => c.replace(/^"+|"+$/g, '').trim()).filter(Boolean);
        }
        return [];
    }

    function collectNormalizedColors(product, prodVariants = []) {
        const fromProduct = Array.isArray(product?.colors) ? product.colors : [];
        const fromVariants = (prodVariants || []).map(v => v && v.color).filter(Boolean);
        return Array.from(
            new Set(
                [...fromProduct, ...fromVariants]
                    .map(c => String(c || '').trim().toLowerCase())
                    .filter(Boolean)
            )
        );
    }

    async function fetchProducts() {
        try {
            if (grid) {
                grid.innerHTML = `
                    <div class="product-card skeleton-card">
                        <div class="skeleton-image"></div>
                        <div class="skeleton-body">
                            <div class="skeleton-line title"></div>
                            <div class="skeleton-line price"></div>
                            <div class="skeleton-line meta"></div>
                        </div>
                    </div>
                    <div class="product-card skeleton-card">
                        <div class="skeleton-image"></div>
                        <div class="skeleton-body">
                            <div class="skeleton-line title"></div>
                            <div class="skeleton-line price"></div>
                            <div class="skeleton-line meta"></div>
                        </div>
                    </div>
                    <div class="product-card skeleton-card">
                        <div class="skeleton-image"></div>
                        <div class="skeleton-body">
                            <div class="skeleton-line title"></div>
                            <div class="skeleton-line price"></div>
                            <div class="skeleton-line meta"></div>
                        </div>
                    </div>
                    <div class="product-card skeleton-card">
                        <div class="skeleton-image"></div>
                        <div class="skeleton-body">
                            <div class="skeleton-line title"></div>
                            <div class="skeleton-line price"></div>
                            <div class="skeleton-line meta"></div>
                        </div>
                    </div>
                `;
            }

            const currentCategory = getCurrentCategory();
            const subCategory = getCurrentSubCategory();

            const [categories, subCategories] = await Promise.all([
                fetchCategories(),
                fetchSubCategories()
            ]);

            activeCategoriesList = (categories || []).filter(c => c && c.slug && c.slug !== ALL_PRODUCTS_SLUG);
            activeSubCategoriesList = (subCategories || []).filter(s => s && s.slug && s.active !== false);

            renderChips(categories, subCategories);
            updatePageTitle(currentCategory, subCategory);

            const queryParams = {
                select: '*',
                active: 'eq.true'
            };

            if (isKampanyaPage()) {
                queryParams.discount_price = 'not.is.null';
            } else if (currentCategory === ALL_PRODUCTS_SLUG) {
                if (subCategory) {
                    const normalized = normalizeSlugOrWidth(subCategory);
                    if (normalized === 'kampanyalar' || normalized === 'indirimler' || normalized === 'erbjudande' || normalized === 'rea') {
                        queryParams.discount_price = 'not.is.null';
                    }
                }
            } else if (currentCategory) {
                queryParams.categories = 'cs.{"' + currentCategory + '"}';
            }

            const products = await supabaseGet('products', queryParams);
            const productIds = Array.from(
                new Set((products || []).map(p => p && p.id).filter(id => id != null))
            );

            let variants = [];
            if (productIds.length > 0) {
                variants = await supabaseGet('product_variants', {
                    product_id: 'in.(' + productIds.join(',') + ')',
                    select: '*'
                });
            }

            const data = (products || []).map(p => ({
                ...p,
                product_variants: (variants || []).filter(v => String(v.product_id) === String(p.id))
            }));

            let mappedProducts = data.map(product => {
                let productVariants = product.product_variants || [];

                if (productVariants.length === 0 && product.simple_size) {
                    productVariants = [{
                        size: product.simple_size,
                        color: null,
                        price: product.base_price || 0,
                        discount_price: product.discount_price || null,
                        stock: 999
                    }];
                }

                const rawWidths = Array.isArray(product.m2_available_widths)
                    ? product.m2_available_widths.map(w => normalizeSlugOrWidth(w)).filter(Boolean)
                    : [];

                const resolvedImage = getCategoryCardImage(product, productVariants);
                const detailImages = getDetailGalleryImages(product, productVariants);
                const normalizedColors = collectNormalizedColors(product, productVariants);

                return {
                    id: product.id,
                    name: product.name || 'Ürün',
                    price: resolveProductPrice({ ...product, product_variants: productVariants }),
                    base_price: product.base_price || 0,
                    discount_price: product.discount_price || null,
                    categories: parseProductCategories(product.categories),
                    sub_category: product.sub_category || null,
                    image: resolvedImage,
                    images: detailImages.length > 0 ? detailImages : (resolvedImage ? [resolvedImage] : []),
                    slug: product.slug || '',
                    description: product.description || '',
                    variants: productVariants,
                    colors: normalizedColors,
                    sizes: productVariants.map(v => v.size),
                    measurements: product.measurements || [],
                    m2_available_widths: rawWidths,
                    m2_calculator_active: Boolean(product.m2_calculator_active || rawWidths.length > 0),
                    gardin_measurements: product.gardin_measurements || [],
                    gardin_calculator_active: product.gardin_calculator_active || false,
                    stock: productVariants.length > 0
                        ? (productVariants.some(v => v.stock > 0) ? 'In Stock' : 'Out of Stock')
                        : 'In Stock',
                    delivery_time: product.delivery_time || '3-5 iş günü',
                    card_badge: product.card_badge || null,
                    card_badge_secondary: product.card_badge_secondary || null,
                };
            });

            if (subCategory) {
                const normalizedSub = normalizeSlugOrWidth(subCategory);
                if (currentCategory === ALL_PRODUCTS_SLUG && (normalizedSub === 'kampanyalar' || normalizedSub === 'indirimler' || normalizedSub === 'erbjudande' || normalizedSub === 'rea')) {
                    mappedProducts = mappedProducts.filter(p => p.discount_price && Number(p.discount_price) < Number(p.base_price));
                } else {
                    mappedProducts = mappedProducts.filter(p => productMatchesSubCategory(p, subCategory));
                }
            }

            allProducts = mappedProducts;
            filteredProducts = [...allProducts];

            console.log(allProducts.length + ' urun yuklendi');

            renderProducts();
            updateProgress();
            generateFilters();

            if (currentCategory && typeof updateCategoryMetaTags === 'function') {
                try {
                    const matchedSubObj = subCategory
                        ? activeSubCategoriesList.find(s => normalizeSlugOrWidth(s.slug) === normalizeSlugOrWidth(subCategory))
                        : null;

                    const lookupSlug = (matchedSubObj && matchedSubObj.seo_slug)
                        ? matchedSubObj.seo_slug
                        : currentCategory;

                    const seoData = await supabaseGet('seo_content', {
                        page_slug: 'eq.' + lookupSlug,
                        active: 'eq.true',
                        select: '*'
                    });

                    const baseLabel = titleMap[currentCategory] || 'Ürünler';
                    const subLabel = matchedSubObj?.name
                        || (subCategory ? subCategory.replace(/-/g, ' ') : '');

                    const effectiveHeading = subLabel
                        ? `${subLabel} – ${baseLabel}`
                        : baseLabel;

                    if (seoData && seoData.length > 0) {
                        const item = seoData[0];
                        const itemTitle = item.title || `${effectiveHeading} | ${SITE_BRAND_NAME}`;
                        const finalTitle = subLabel && !String(itemTitle).toLowerCase().includes(String(subLabel).toLowerCase())
                            ? `${subLabel} – ${itemTitle}`
                            : itemTitle;

                        updateCategoryMetaTags({
                            title: finalTitle,
                            meta_description: subLabel
                                ? `${SITE_BRAND_NAME} mağazasında ${subLabel.toLowerCase()} (${baseLabel.toLowerCase()}) modellerini keşfedin. ${item.meta_description || ''}`.trim()
                                : (item.meta_description || ''),
                            content: item.content || '',
                            og_image: item.og_image || '',
                            canonical_url: item.canonical_url || '',
                            noindex: item.noindex,
                            schema_type: item.schema_type || 'CollectionPage'
                        });
                    } else {
                        updateCategoryMetaTags({
                            title: `${effectiveHeading} | ${SITE_BRAND_NAME}`,
                            meta_description: `${SITE_BRAND_NAME} mağazasında ${effectiveHeading.toLowerCase()} çeşitlerini inceleyin, hızlı kargo ile sipariş verin.`,
                            content: '',
                            og_image: '',
                            canonical_url: '',
                            noindex: false,
                            schema_type: 'CollectionPage'
                        });
                    }
                } catch (e) {
                    console.error('[SEO] Kategori meta tag güncelleme hatasi:', e);
                }
            }

        } catch (error) {
            console.error('Urun cekme hatasi:', error);
            if (grid) {
                grid.innerHTML = `
                    <div style="grid-column:1/-1; text-align:center; padding:80px 20px;">
                        <p style="font-size:18px; color:#666; margin-bottom:20px;">Ürünler yüklenemedi.</p>
                        <p style="color:#999; margin-bottom:30px;">${error.message}</p>
                        <button onclick="location.reload()" type="button" class="visa-mer-btn">Tekrar Dene</button>
                    </div>
                `;
            }
        }
    }

    function setLoadMoreVisibility(hasMore) {
        const containerEl = loadMoreContainer || document.getElementById('load-more-container');
        const btnEl = loadMoreBtn || document.getElementById('load-more-btn');

        if (containerEl) {
            containerEl.style.display = hasMore ? 'block' : 'none';
        }
        if (btnEl) {
            btnEl.style.display = hasMore ? 'inline-flex' : 'none';
        }
    }

    function renderProducts(append = false) {
        if (!append) {
            grid.innerHTML = '';
            currentPage = 0;
        }

        const start = currentPage * ITEMS_PER_PAGE;
        const end = start + ITEMS_PER_PAGE;
        const productsToShow = filteredProducts.slice(start, end);

        if (productsToShow.length === 0 && !append) {
            grid.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:60px;">
                    <p style="font-size:18px; color:#666;">Gösterilecek ürün bulunamadı.</p>
                </div>
            `;
            setLoadMoreVisibility(false);
            return;
        }

        productsToShow.forEach((product, idx) => {
            const isWishlisted = typeof isInWishlist === 'function' ? isInWishlist(product.id) : false;
            const isEager = !append && idx < 4;
            const cardHTML = createProductCard(product, isWishlisted, { eager: isEager });
            grid.insertAdjacentHTML('beforeend', cardHTML);
        });

        if (typeof initLazyImages === 'function') initLazyImages();
        if (typeof attachWishlistEvents === 'function') attachWishlistEvents();

        const shown = Math.min((currentPage + 1) * ITEMS_PER_PAGE, filteredProducts.length);
        setLoadMoreVisibility(shown < filteredProducts.length);
    }

    let filterState = {
        categories: [],
        subCategories: [],
        colors: [],
        sizes: [],
        widths: []
    };

    function getCategoryOptions() {
        return activeCategoriesList.length > 0
            ? activeCategoriesList.map(c => ({ id: c.id, slug: c.slug, name: c.name }))
            : [
                { id: null, slug: 'perde', name: 'Perde' },
                { id: null, slug: 'hali', name: 'Halı' },
                { id: null, slug: 'kampanyalar', name: 'Kampanyalar' }
            ];
    }

    function getSubCategoriesForCategory(catSlug) {
        if (!catSlug) return [];
        const normalizedSlug = normalizeSlugOrWidth(catSlug);
        const catObj = activeCategoriesList.find(c => normalizeSlugOrWidth(c.slug) === normalizedSlug);

        if (catObj && catObj.id != null) {
            return activeSubCategoriesList.filter(s => String(s.category_id) === String(catObj.id));
        }

        return activeSubCategoriesList.filter(s => normalizeSlugOrWidth(s.category_slug) === normalizedSlug);
    }

    function renderCategorySubPanelContent(selectedCatSlug, selectedSubSlugs = []) {
        const categorySubPanel = document.getElementById('category-sub-panel');
        if (!categorySubPanel) return;

        const categoryOptions = getCategoryOptions();
        const availableSubs = selectedCatSlug ? getSubCategoriesForCategory(selectedCatSlug) : [];
        const validSubSet = new Set(availableSubs.map(s => normalizeSlugOrWidth(s.slug)));
        const keptSubs = (selectedSubSlugs || []).filter(s => validSubSet.has(normalizeSlugOrWidth(s)));

        let subSectionHTML = '';
        if (selectedCatSlug && availableSubs.length > 0) {
            subSectionHTML = `
                <div class="sub-category-block" style="margin-top:20px;padding-top:16px;border-top:1px solid #ece8e1;">
                    <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#6b665f;margin-bottom:12px;">
                        Alt Kategoriler
                    </div>
                    <div class="size-filter-grid">
                        ${availableSubs.map(sub => {
                            const safeId = 'subcat-' + String(sub.slug).replace(/[^a-zA-Z0-9_-]/g, '-');
                            const isChecked = keptSubs.some(s => normalizeSlugOrWidth(s) === normalizeSlugOrWidth(sub.slug));
                            return `
                                <div class="size-item">
                                    <input type="checkbox"
                                           class="filter-input"
                                           id="${safeId}"
                                           value="${sub.slug}"
                                           data-type="sub_category"
                                           ${isChecked ? 'checked' : ''}>
                                    <label class="size-box" for="${safeId}">
                                        <span class="size-text">${sub.name}</span>
                                    </label>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }

        const totalSelectedCount = (selectedCatSlug ? 1 : 0) + keptSubs.length;

        categorySubPanel.innerHTML = `
            <div class="sub-panel-header">
                <button class="back-to-main" type="button" data-target="category">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                    <span>Kategori</span>
                </button>
                <span class="sub-panel-count" id="category-sub-count">${totalSelectedCount} seçili</span>
            </div>
            <div class="size-filter-grid">
                ${categoryOptions.map(cat => {
                    const safeId = 'cat-' + String(cat.slug).replace(/[^a-zA-Z0-9_-]/g, '-');
                    const isChecked = selectedCatSlug && normalizeSlugOrWidth(selectedCatSlug) === normalizeSlugOrWidth(cat.slug);
                    return `
                        <div class="size-item">
                            <input type="checkbox"
                                   class="filter-input"
                                   id="${safeId}"
                                   value="${cat.slug}"
                                   data-type="category"
                                   ${isChecked ? 'checked' : ''}>
                            <label class="size-box" for="${safeId}">
                                <span class="size-text">${cat.name}</span>
                            </label>
                        </div>
                    `;
                }).join('')}
            </div>
            ${subSectionHTML}
        `;

        categorySubPanel.querySelector('.back-to-main')?.addEventListener('click', () => {
            closeSubPanel();
        });

        categorySubPanel.querySelectorAll('.filter-input').forEach(input => {
            input.addEventListener('change', (e) => {
                if (e.target.dataset.type === 'category') {
                    const currentCheckedCats = Array.from(
                        categorySubPanel.querySelectorAll('input[data-type="category"]:checked')
                    ).map(el => el.value);

                    const currentCheckedSubs = Array.from(
                        categorySubPanel.querySelectorAll('input[data-type="sub_category"]:checked')
                    ).map(el => el.value);

                    const nextSingleCat = currentCheckedCats.length === 1 ? currentCheckedCats[0] : null;
                    renderCategorySubPanelContent(nextSingleCat, nextSingleCat ? currentCheckedSubs : []);
                }

                updateFilterState();
                applyFilters();
                updateClearButtonVisibility();
                updateFilterPreview();
            });
        });
    }

    function getScopedProductsForFilterOptions() {
        const checkedCategories = filterState.categories.map(c => normalizeSlugOrWidth(c));
        const checkedSubCategories = filterState.subCategories.map(s => normalizeSlugOrWidth(s));

        if (checkedCategories.length === 0 && checkedSubCategories.length === 0) {
            return allProducts;
        }

        return allProducts.filter(product => {
            const productCats = (product.categories || []).map(c => normalizeSlugOrWidth(c));

            const categoryMatch = checkedCategories.length === 0 || checkedCategories.some(catSlug => {
                if (catSlug === 'kampanyalar' || catSlug === 'indirimler' || catSlug === 'erbjudande' || catSlug === 'rea') {
                    return Boolean(product.discount_price && Number(product.discount_price) < Number(product.base_price));
                }
                return productCats.includes(catSlug);
            });

            const subCategoryMatch = checkedSubCategories.length === 0 || checkedSubCategories.some(subSlug => {
                return productMatchesSubCategory(product, subSlug);
            });

            return categoryMatch && subCategoryMatch;
        });
    }

    function generateFilters() {
        const showCategoryFilter = isAllProductsPage();
        const categoryOptions = showCategoryFilter ? getCategoryOptions() : [];
        const scopedProducts = getScopedProductsForFilterOptions();

        const allColors = [...new Set(scopedProducts.flatMap(p => p.colors))].filter(Boolean).sort();
        const allSizes = [...new Set(scopedProducts.flatMap(p => p.sizes))].filter(Boolean).sort((a, b) => {
            const getArea = s => {
                const nums = s.match(/\d+/g);
                return nums ? nums.reduce((acc, n) => acc * parseInt(n), 1) : 0;
            };
            return getArea(a) - getArea(b);
        });

        const allWidths = [...new Set(scopedProducts.flatMap(p => {
            return Array.isArray(p.m2_available_widths) ? p.m2_available_widths : [];
        }))].filter(Boolean).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

        const showWidthFilter = allWidths.length > 0;

        const mainPanel = document.getElementById('main-panel');
        if (!mainPanel) return;

        let mainHTML = '';

        if (showCategoryFilter && categoryOptions.length > 0) {
            mainHTML += `
                <div class="filter-menu-item" data-filter-type="category">
                    <div class="filter-menu-content">
                        <span class="filter-menu-label">Kategori</span>
                        <span class="filter-menu-count" id="category-count" style="display:none;">0</span>
                    </div>
                    <i class="fa-solid fa-chevron-right"></i>
                </div>
            `;
        }

        if (allColors.length > 0) {
            mainHTML += `
                <div class="filter-menu-item" data-filter-type="color">
                    <div class="filter-menu-content">
                        <span class="filter-menu-label">Renk</span>
                        <div class="filter-menu-preview" id="color-preview"></div>
                    </div>
                    <i class="fa-solid fa-chevron-right"></i>
                </div>
            `;
        }

        if (allSizes.length > 0) {
            mainHTML += `
                <div class="filter-menu-item" data-filter-type="size">
                    <div class="filter-menu-content">
                        <span class="filter-menu-label">Ölçü</span>
                        <span class="filter-menu-count" id="size-count" style="display:none;">0</span>
                    </div>
                    <i class="fa-solid fa-chevron-right"></i>
                </div>
            `;
        }

        if (showWidthFilter) {
            mainHTML += `
                <div class="filter-menu-item" data-filter-type="width">
                    <div class="filter-menu-content">
                        <span class="filter-menu-label">En / Genişlik</span>
                        <span class="filter-menu-count" id="width-count" style="display:none;">0</span>
                    </div>
                    <i class="fa-solid fa-chevron-right"></i>
                </div>
            `;
        }

        mainPanel.innerHTML = mainHTML;

        let categorySubPanel = document.getElementById('category-sub-panel');
        if (showCategoryFilter && categoryOptions.length > 0) {
            if (!categorySubPanel && mainPanel.parentElement) {
                categorySubPanel = document.createElement('div');
                categorySubPanel.id = 'category-sub-panel';
                categorySubPanel.className = 'sub-panel';
                mainPanel.parentElement.appendChild(categorySubPanel);
            }
            const initialSingleCat = filterState.categories.length === 1 ? filterState.categories[0] : null;
            renderCategorySubPanelContent(initialSingleCat, filterState.subCategories);
        } else if (categorySubPanel) {
            categorySubPanel.innerHTML = '';
        }

        const colorSubPanel = document.getElementById('color-sub-panel');
        if (colorSubPanel && allColors.length > 0) {
            colorSubPanel.innerHTML = `
                <div class="sub-panel-header">
                    <button class="back-to-main" type="button" data-target="color">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                    <span>Renk</span>
                    </button>
                    <span class="sub-panel-count" id="color-sub-count">0 seçili</span>
                </div>
                <div class="color-filter-grid">
                    ${allColors.map(color => `
                        <div class="color-item">
                            <input type="checkbox"
                                   class="filter-input"
                                   id="color-${color.replace(/\s/g, '-')}"
                                   value="${color}"
                                   data-type="color">
                            <label class="color-circle-wrapper" for="color-${color.replace(/\s/g, '-')}">
                                <span class="color-circle" style="background: ${resolveColorSwatch(color)};"></span>
                                <span class="color-name">${color}</span>
                            </label>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        const sizeSubPanel = document.getElementById('size-sub-panel');
        if (sizeSubPanel && allSizes.length > 0) {
            sizeSubPanel.innerHTML = `
                <div class="sub-panel-header">
                  <button class="back-to-main" type="button" data-target="size">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                  <span>Ölçü</span>
                </button>
                    <span class="sub-panel-count" id="size-sub-count">0 seçili</span>
                </div>
                <div class="size-filter-grid">
                    ${allSizes.map(size => `
                        <div class="size-item">
                            <input type="checkbox"
                                   class="filter-input"
                                   id="size-${size.replace(/\s/g, '-')}"
                                   value="${size}"
                                   data-type="size">
                            <label class="size-box" for="size-${size.replace(/\s/g, '-')}">
                                <span class="size-text">${size}</span>
                            </label>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        const widthSubPanel = document.getElementById('width-sub-panel');
        if (widthSubPanel && showWidthFilter) {
            widthSubPanel.innerHTML = `
                <div class="sub-panel-header">
                  <button class="back-to-main" type="button" data-target="width">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                  <span>En / Genişlik</span>
                </button>
                    <span class="sub-panel-count" id="width-sub-count">0 seçili</span>
                </div>
                <div class="size-filter-grid">
                    ${allWidths.map(width => `
                        <div class="size-item">
                            <input type="checkbox"
                                   class="filter-input"
                                   id="width-${width}"
                                   value="${width}"
                                   data-type="width">
                            <label class="size-box" for="width-${width}">
                                <span class="size-text">${width} cm</span>
                            </label>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        setupFilterEvents();
    }

    const urlSizeParam = new URLSearchParams(window.location.search).get('size');
    if (urlSizeParam) {
        const normalizedParam = urlSizeParam.trim().toLowerCase();
        document.querySelectorAll('input[data-type="size"]').forEach(input => {
            if (input.value.trim().toLowerCase() === normalizedParam) {
                input.checked = true;
            }
        });
        updateFilterState();
        applyFilters();
        updateClearButtonVisibility();
        updateFilterPreview();
    }

    function setupFilterEvents() {
        document.querySelectorAll('.filter-menu-item').forEach(item => {
            item.addEventListener('click', () => {
                const type = item.dataset.filterType;
                openSubPanel(type);
            });
        });

        document.querySelectorAll('.back-to-main').forEach(btn => {
            btn.addEventListener('click', () => {
                closeSubPanel();
            });
        });

        document.querySelectorAll('.filter-input').forEach(input => {
            if (input.dataset.type === 'category') return;
            input.addEventListener('change', () => {
                updateFilterState();
                applyFilters();
                updateClearButtonVisibility();
                updateFilterPreview();
            });
        });
    }

    function openSubPanel(type) {
        const mainPanel = document.getElementById('main-panel');
        const subPanel = document.getElementById(type + '-sub-panel');

        if (mainPanel) mainPanel.classList.add('slide-out');
        if (subPanel) {
            subPanel.scrollTop = 0;
            subPanel.classList.add('slide-in');
        }
    }

    function closeSubPanel() {
        const mainPanel = document.getElementById('main-panel');
        const subPanels = document.querySelectorAll('.sub-panel');

        if (mainPanel) mainPanel.classList.remove('slide-out');
        subPanels.forEach(panel => panel.classList.remove('slide-in'));
    }

    function updateFilterState() {
        filterState.categories = Array.from(document.querySelectorAll('input[data-type="category"]:checked')).map(el => el.value);
        filterState.subCategories = Array.from(document.querySelectorAll('input[data-type="sub_category"]:checked')).map(el => el.value);
        filterState.colors = Array.from(document.querySelectorAll('input[data-type="color"]:checked')).map(el => el.value);
        filterState.sizes = Array.from(document.querySelectorAll('input[data-type="size"]:checked')).map(el => el.value);
        filterState.widths = Array.from(document.querySelectorAll('input[data-type="width"]:checked')).map(el => el.value);
    }

    function updateFilterPreview() {
        const totalCatSelected = filterState.categories.length + filterState.subCategories.length;
        const catCount = document.getElementById('category-count');
        if (catCount) {
            if (totalCatSelected > 0) {
                catCount.textContent = totalCatSelected;
                catCount.style.display = 'inline-flex';
            } else {
                catCount.style.display = 'none';
            }
        }
        const catSubCount = document.getElementById('category-sub-count');
        if (catSubCount) catSubCount.textContent = totalCatSelected + ' seçili';

        const colorPreview = document.getElementById('color-preview');
        if (colorPreview) {
            if (filterState.colors.length > 0) {
                colorPreview.innerHTML = filterState.colors.slice(0, 3).map(c =>
                    `<span class="preview-dot" style="background: ${resolveColorSwatch(c)};"></span>`
                ).join('') + (filterState.colors.length > 3 ? `<span class="preview-more">+${filterState.colors.length - 3}</span>` : '');
                colorPreview.style.display = 'flex';
            } else {
                colorPreview.innerHTML = '';
                colorPreview.style.display = 'none';
            }
        }

        const sizeCount = document.getElementById('size-count');
        if (sizeCount) {
            if (filterState.sizes.length > 0) {
                sizeCount.textContent = filterState.sizes.length;
                sizeCount.style.display = 'inline-flex';
            } else {
                sizeCount.style.display = 'none';
            }
        }

        const sizeSubCount = document.getElementById('size-sub-count');
        if (sizeSubCount) sizeSubCount.textContent = filterState.sizes.length + ' seçili';

        const widthSubCount = document.getElementById('width-sub-count');
        if (widthSubCount) widthSubCount.textContent = filterState.widths.length + ' seçili';

        const widthCount = document.getElementById('width-count');
        if (widthCount) {
            if (filterState.widths.length > 0) {
                widthCount.textContent = filterState.widths.length;
                widthCount.style.display = 'inline-flex';
            } else {
                widthCount.style.display = 'none';
            }
        }
    }

    function applyFilters() {
        const checkedCategories = filterState.categories.map(c => normalizeSlugOrWidth(c));
        const checkedSubCategories = filterState.subCategories.map(s => normalizeSlugOrWidth(s));
        const checkedColors = filterState.colors.map(c => String(c).toLowerCase());
        const checkedSizes = filterState.sizes.map(s => String(s).toLowerCase());
        const checkedWidths = filterState.widths.map(w => normalizeSlugOrWidth(w));

        filteredProducts = allProducts.filter(product => {
            const productCats = (product.categories || []).map(c => normalizeSlugOrWidth(c));
            const productColors = (product.colors || []).map(c => String(c).toLowerCase());
            const productSizes = (product.sizes || []).filter(Boolean).map(s => String(s).toLowerCase());
            const productWidths = (product.m2_available_widths || []).map(w => normalizeSlugOrWidth(w));

            const categoryMatch = checkedCategories.length === 0 || checkedCategories.some(catSlug => {
                if (catSlug === 'kampanyalar' || catSlug === 'indirimler' || catSlug === 'erbjudande' || catSlug === 'rea') {
                    return Boolean(product.discount_price && Number(product.discount_price) < Number(product.base_price));
                }
                return productCats.includes(catSlug);
            });

            const subCategoryMatch = checkedSubCategories.length === 0 || checkedSubCategories.some(subSlug => {
                return productMatchesSubCategory(product, subSlug);
            });

            const colorMatch = checkedColors.length === 0 || productColors.some(c => checkedColors.includes(c));
            const sizeMatch = checkedSizes.length === 0 || productSizes.some(s => checkedSizes.includes(s));
            const widthMatch = checkedWidths.length === 0 || productWidths.some(w => checkedWidths.includes(w));

            return categoryMatch && subCategoryMatch && colorMatch && sizeMatch && widthMatch;
        });

        currentPage = 0;
        renderProducts();
        updateProgress();
        updateFilterBadge(checkedCategories.length + checkedSubCategories.length + checkedColors.length + checkedSizes.length + checkedWidths.length);
    }

    function updateFilterBadge(count) {
        const badge = document.querySelector('.filter-badge');
        if (badge) {
            badge.textContent = count;
            badge.style.display = count > 0 ? 'inline-flex' : 'none';
        }
    }

    function clearAllFilters() {
        console.log('>>> clearAllFilters CAGIRILDI');

        document.querySelectorAll('.filter-input:checked').forEach(input => {
            input.checked = false;
        });

        document.querySelectorAll('input[name="orderby"]').forEach(radio => {
            radio.checked = radio.value === 'default';
        });

        filterState = { categories: [], subCategories: [], colors: [], sizes: [], widths: [] };
        if (isAllProductsPage() && getCategoryOptions().length > 0) {
            renderCategorySubPanelContent(null, []);
        }

        generateFilters();
        filteredProducts = [...allProducts];
        currentPage = 0;

        renderProducts();
        updateProgress();
        updateFilterBadge(0);
        updateFilterPreview();

        const clearBtn = document.getElementById('clear-all-filters');
        if (clearBtn) {
            clearBtn.classList.remove('visible');
            clearBtn.style.display = 'none';
        }

        const drawerClearBtn = document.getElementById('drawer-clear-filters');
        if (drawerClearBtn) {
            drawerClearBtn.style.display = 'none';
        }

        closeSubPanel();
        closeAllDrawers();

        setTimeout(() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 100);

        console.log('Tum filtreler temizlendi, urun sayisi:', filteredProducts.length);
    }

    function initClearFilters() {
        console.log('>>> initClearFilters CAGIRILDI');
        const mainClearBtn = document.getElementById('clear-all-filters');
        const drawerClearBtn = document.getElementById('drawer-clear-filters');

        const handleReset = function(e) {
            e.preventDefault();
            e.stopPropagation();
            console.log('>>> SIFIRLA butonuna tiklandi - TUMUNU SIFIRLA');
            clearAllFilters();
        };

        if (mainClearBtn) {
            mainClearBtn.addEventListener('click', handleReset);
        }

        if (drawerClearBtn) {
            drawerClearBtn.addEventListener('click', handleReset);
        }
    }

    function updateClearButtonVisibility() {
        const checkedFilters = document.querySelectorAll('.filter-input:checked').length;
        let hasSort = false;
        document.querySelectorAll('input[name="orderby"]').forEach(radio => {
            if (radio.checked && radio.value !== 'default') {
                hasSort = true;
            }
        });

        const totalActive = checkedFilters + (hasSort ? 1 : 0);
        const clearBtn = document.getElementById('clear-all-filters');
        const drawerClearBtn = document.getElementById('drawer-clear-filters');

        if (clearBtn) {
            if (totalActive > 0) {
                clearBtn.classList.add('visible');
                clearBtn.style.display = 'inline-flex';
                clearBtn.style.opacity = '1';
            } else {
                clearBtn.style.opacity = '0';
                setTimeout(() => {
                    clearBtn.classList.remove('visible');
                    clearBtn.style.display = 'none';
                }, 200);
            }
        }

        if (drawerClearBtn) {
            drawerClearBtn.style.display = totalActive > 0 ? 'inline-flex' : 'none';
        }

        console.log('Aktif filtre/siralama sayisi:', totalActive);
    }

    function resetFiltersForCategoryChange() {
        document.querySelectorAll('.filter-input:checked').forEach(input => {
            input.checked = false;
        });

        document.querySelectorAll('input[name="orderby"]').forEach(radio => {
            radio.checked = radio.value === 'default';
        });

        filterState = { categories: [], subCategories: [], colors: [], sizes: [], widths: [] };
        updateFilterBadge(0);
        updateFilterPreview();
        updateClearButtonVisibility();
    }

    function initSort() {
        document.querySelectorAll('input[name="orderby"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                const sortType = e.target.value;
                switch (sortType) {
                    case 'price-asc': filteredProducts.sort((a, b) => a.price - b.price); break;
                    case 'price-desc': filteredProducts.sort((a, b) => b.price - a.price); break;
                    case 'name-asc': filteredProducts.sort((a, b) => a.name.localeCompare(b.name, 'tr')); break;
                    case 'name-desc': filteredProducts.sort((a, b) => b.name.localeCompare(a.name, 'tr')); break;
                    default: filteredProducts.sort((a, b) => String(a.id).localeCompare(String(b.id)));
                }
                currentPage = 0;
                renderProducts();
                closeAllDrawers();
                updateClearButtonVisibility();
            });
        });
    }

    const handleLoadMore = (e) => {
        if (e) e.preventDefault();
        const shown = (currentPage + 1) * ITEMS_PER_PAGE;
        if (shown >= filteredProducts.length) {
            setLoadMoreVisibility(false);
            return;
        }
        currentPage++;
        renderProducts(true);
        updateProgress();
    };

    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', handleLoadMore);
        loadMoreBtn.onclick = handleLoadMore;
    }

    function updateProgress() {
        const shown = Math.min((currentPage + 1) * ITEMS_PER_PAGE, filteredProducts.length);
        const total = filteredProducts.length;
        if (currentCountEl) currentCountEl.textContent = shown;
        if (totalCountEl) totalCountEl.textContent = total;
        if (progressBar) {
            const percentage = total > 0 ? (shown / total) * 100 : 0;
            progressBar.style.width = percentage + '%';
        }
    }

    function initDrawers() {
        const openFilter = document.getElementById('open-filter-sidebar');
        const closeFilter = document.getElementById('close-filter-sidebar');
        const filterOverlay = document.getElementById('filter-overlay');
        const filterDrawer = document.getElementById('filter-sidebar');

        openFilter?.addEventListener('click', () => {
            filterDrawer?.classList.add('active');
            filterOverlay?.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        const closeFilterFn = () => {
            filterDrawer?.classList.remove('active');
            filterOverlay?.classList.remove('active');
            document.body.style.overflow = '';
            setTimeout(() => closeSubPanel(), 300);
        };

        closeFilter?.addEventListener('click', closeFilterFn);
        filterOverlay?.addEventListener('click', closeFilterFn);

        const openSort = document.getElementById('sort-menu-btn');
        const closeSort = document.getElementById('close-sort-drawer');
        const sortOverlay = document.getElementById('sort-overlay');
        const sortDrawer = document.getElementById('sort-drawer');

        openSort?.addEventListener('click', () => {
            sortDrawer?.classList.add('active');
            sortOverlay?.classList.add('active');
            document.body.style.overflow = 'hidden';
        });

        const closeSortFn = () => {
            sortDrawer?.classList.remove('active');
            sortOverlay?.classList.remove('active');
            document.body.style.overflow = '';
        };

        closeSort?.addEventListener('click', closeSortFn);
        sortOverlay?.addEventListener('click', closeSortFn);
    }

    function closeAllDrawers() {
        const filterDrawer = document.getElementById('filter-sidebar');
        const filterOverlay = document.getElementById('filter-overlay');
        if (filterDrawer) filterDrawer.classList.remove('active');
        if (filterOverlay) filterOverlay.classList.remove('active');

        const sortDrawer = document.getElementById('sort-drawer');
        const sortOverlay = document.getElementById('sort-overlay');
        if (sortDrawer) sortDrawer.classList.remove('active');
        if (sortOverlay) sortOverlay.classList.remove('active');

        document.body.style.overflow = '';
        setTimeout(() => closeSubPanel(), 300);
    }

    window.closeAll = closeAllDrawers;

    await fetchProductsOnce();
    initSort();
    initDrawers();
    initChipsRouting();
    initClearFilters();
    updateChipsActiveState();
    if (typeof updateWishlistBadge === 'function') updateWishlistBadge();

    const initialCategory = getCurrentCategory();
    const initialSubCategory = getCurrentSubCategory();
    console.log('>>> DOMContentLoaded sonu, initialCategory:', initialCategory);
    updatePageTitle(initialCategory, initialSubCategory);

    console.log('Category.js v6.4 baslatildi');

    window.addEventListener('popstate', () => {
        console.log('URL degisti, filtreler ve chip aktifligi guncelleniyor...');
        resetFiltersForCategoryChange();
        updateChipsActiveState();
        fetchProductsOnce();
    });
});