if (window.__productPageInitialized) {
    console.log("product.ui_2.js zaten calistirilmis, atlaniyor.");
} else {
    window.__productPageInitialized = true;

    const SITE_NAME = 'DEKOR PERDE';
    const SITE_ORIGIN = 'https://www.dekorperde.com.tr';

    let currentProduct = null;
    let productImages = [];
    let currentImages = [];
    let currentVariants = [];
    let currentFilteredVariants = [];
    let selectedVariant = null;
    let selectedColor = null;
    let selectedImageIndex = 0;
    let isZoomed = false;
    let isMobile = window.innerWidth <= 768;
    let isHydratingFromUrl = false;

    let touchStartX = 0;
    let touchCurrentX = 0;
    let isDragging = false;

    const SUPABASE_URL = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.URL : '';
    const SUPABASE_KEY = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.ANON_KEY : '';

    function formatTryPrice(num) {
        const val = Number(num);
        if (!val || isNaN(val)) return '0 ₺';
        const formatted = Number.isInteger(val)
            ? val.toLocaleString('tr-TR', { maximumFractionDigits: 0 })
            : val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return `${formatted} ₺`;
    }

    function toSlug(value) {
        if (!value) return '';
        return String(value)
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/ı/g, 'i')
            .replace(/İ/g, 'I')
            .replace(/ğ/g, 'g')
            .replace(/Ğ/g, 'G')
            .replace(/ü/g, 'u')
            .replace(/Ü/g, 'U')
            .replace(/ş/g, 's')
            .replace(/Ş/g, 'S')
            .replace(/ö/g, 'o')
            .replace(/Ö/g, 'O')
            .replace(/ç/g, 'c')
            .replace(/Ç/g, 'C')
            .replace(/å/g, 'a')
            .replace(/ä/g, 'a')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    function getCanonicalProductUrl(product) {
        if (product && product.canonical_url) {
            return String(product.canonical_url).trim();
        }
        return `${SITE_ORIGIN}/urun/${encodeURIComponent(product?.slug || '')}`;
    }

    function syncVariantUrl(productSlug, colorName, sizeName) {
        if (!productSlug || isHydratingFromUrl) return;

        const basePath = `/urun/${encodeURIComponent(productSlug)}`;
        const colorSlug = toSlug(colorName);
        const sizeSlug = toSlug(sizeName);

        const nextPath = colorSlug ? `${basePath}/${encodeURIComponent(colorSlug)}` : basePath;
        const params = new URLSearchParams(window.location.search);

        params.delete('slug');
        params.delete('color');
        params.delete('farg');
        params.delete('renk');
        params.delete('variant');
        params.delete('id');

        if (sizeSlug) {
            params.set('olcu', sizeSlug);
            params.delete('storlek');
        } else {
            params.delete('olcu');
            params.delete('storlek');
        }

        const queryString = params.toString();
        const nextUrl = queryString ? `${nextPath}?${queryString}` : nextPath;
        const currentFull = `${window.location.pathname}${window.location.search}`;

        if (currentFull !== nextUrl) {
            window.history.replaceState(
                { productSlug, color: colorName || null, size: sizeName || null },
                '',
                nextUrl
            );
        }

        if (currentProduct) {
            const canonical = document.querySelector('link[rel="canonical"]');
            if (canonical) {
                canonical.setAttribute('href', getCanonicalProductUrl(currentProduct));
            }
        }
    }

    async function supabaseGet(endpoint, params, options) {
        const url = new URL(SUPABASE_URL + '/rest/v1/' + endpoint);
        if (params) {
            Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));
        }

        const headers = {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json'
        };

        if (options && options.limit) {
            headers['Range'] = '0-' + (options.limit - 1);
            headers['Prefer'] = 'count=exact';
        }

        const res = await fetch(url, { headers });
        if (!res.ok) {
            const errText = await res.text();
            console.error('Supabase hata detayi:', errText);
            throw new Error('Supabase GET hatasi: ' + res.status);
        }
        return res.json();
    }

    const COLOR_MAP = {
        'kirmizi': '#D32F2F', 'kırmızı': '#D32F2F', 'rod': '#D32F2F', 'roed': '#D32F2F', 'röd': '#D32F2F', 'red': '#D32F2F',
        'mavi': '#1976D2', 'bla': '#1976D2', 'blaa': '#1976D2', 'blå': '#1976D2', 'blue': '#1976D2',
        'yesil': '#388E3C', 'yeşil': '#388E3C', 'gron': '#388E3C', 'groen': '#388E3C', 'grön': '#388E3C', 'green': '#388E3C',
        'sari': '#FBC02D', 'sarı': '#FBC02D', 'gul': '#FBC02D', 'yellow': '#FBC02D',
        'turuncu': '#F57C00', 'orange': '#F57C00',
        'pembe': '#E91E63', 'rosa': '#E91E63', 'pink': '#E91E63',
        'mor': '#7B1FA2', 'lila': '#7B1FA2', 'purple': '#7B1FA2',
        'siyah': '#212121', 'svart': '#212121', 'black': '#212121',
        'beyaz': '#FAFAFA', 'vit': '#FAFAFA', 'white': '#FAFAFA',
        'gri': '#9E9E9E', 'graa': '#9E9E9E', 'grå': '#9E9E9E', 'gra': '#9E9E9E', 'grey': '#9E9E9E', 'gray': '#9E9E9E',
        'kahverengi': '#5D4037', 'brun': '#5D4037', 'brown': '#5D4037',
        'bej': '#D7CCC8', 'beige': '#D7CCC8',
        'turkuaz': '#00BCD4', 'turkos': '#00BCD4', 'turquoise': '#00BCD4',
        'altin': '#FFD700', 'altın': '#FFD700', 'guld': '#FFD700', 'gold': '#FFD700',
        'gumus': '#C0C0C0', 'gümüş': '#C0C0C0', 'silver': '#C0C0C0',
        'bronz': '#CD7F32', 'bronze': '#CD7F32', 'brons': '#CD7F32',
        'krem': '#FFF8E1', 'cream': '#FFF8E1',
        'zeytin': '#556B2F', 'oliv': '#556B2F', 'olive': '#556B2F',
        'lacivert': '#1A237E', 'marin': '#1A237E', 'navy': '#1A237E',
        'mint': '#98FF98',
        'mercan': '#FF7F50', 'korall': '#FF7F50', 'coral': '#FF7F50',
        'bordo': '#722F37', 'vinrod': '#722F37', 'vinröd': '#722F37', 'burgundy': '#722F37',
        'vizont': '#8B7355', 'taupe': '#483C32', 'mullvad': '#8B7355',
        'cok renkli': 'linear-gradient(135deg, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4)',
        'çok renkli': 'linear-gradient(135deg, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4)',
        'multicolor': 'linear-gradient(135deg, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4)',
        'cizgili': 'repeating-linear-gradient(90deg, #fff 0px, #fff 10px, #333 10px, #333 20px)',
        'çizgili': 'repeating-linear-gradient(90deg, #fff 0px, #fff 10px, #333 10px, #333 20px)',
        'striped': 'repeating-linear-gradient(90deg, #fff 0px, #fff 10px, #333 10px, #333 20px)',
        'puantiyeli': 'radial-gradient(circle, #333 2px, transparent 2px)',
        'dotted': 'radial-gradient(circle, #333 2px, transparent 2px)',
        'cicekli': 'linear-gradient(45deg, #FFB6C1, #FFF0F5)',
        'çiçekli': 'linear-gradient(45deg, #FFB6C1, #FFF0F5)',
        'floral': 'linear-gradient(45deg, #FFB6C1, #FFF0F5)',
        'seffaf': 'rgba(200,200,200,0.3)',
        'şeffaf': 'rgba(200,200,200,0.3)',
        'transparent': 'rgba(200,200,200,0.3)'
    };

    function getColorStyle(colorName) {
        if (!colorName) return '#ccc';
        const normalized = colorName.toLowerCase().trim();
        if (COLOR_MAP[normalized]) return COLOR_MAP[normalized];
        for (const [key, value] of Object.entries(COLOR_MAP)) {
            if (normalized.includes(key) || key.includes(normalized)) return value;
        }
        if (/^#[0-9A-F]{6}$/i.test(normalized)) return normalized;
        return '#ccc';
    }

    function normalizeVariantImages(v) {
        const list = [];
        if (!v) return list;

        if (Array.isArray(v.variant_images)) {
            v.variant_images.forEach(item => {
                if (typeof item === 'string') {
                    item.split(',').forEach(part => {
                        const clean = part.trim();
                        if (clean && !list.includes(clean)) list.push(clean);
                    });
                }
            });
        } else if (typeof v.variant_images === 'string') {
            v.variant_images.split(',').forEach(part => {
                const clean = part.trim();
                if (clean && !list.includes(clean)) list.push(clean);
            });
        }

        if (typeof v.variant_image === 'string') {
            v.variant_image.split(',').forEach(part => {
                const clean = part.trim();
                if (clean && !list.includes(clean)) list.push(clean);
            });
        }

        return list;
    }

    function getColorGalleryImages(colorVariants) {
        const imgs = [];
        (colorVariants || []).forEach(v => {
            normalizeVariantImages(v).forEach(u => {
                if (!imgs.includes(u)) imgs.push(u);
            });
        });
        return imgs;
    }

    function getExcludedDetailImageSet(product) {
        const excluded = new Set();
        if (!product || !product.id) return excluded;
        try {
            const raw = localStorage.getItem('dkrug_category_only_imgs_' + product.id);
            const list = raw ? JSON.parse(raw) : [];
            if (Array.isArray(list)) {
                list.forEach(u => {
                    if (u) excluded.add(String(u).trim());
                });
            }
        } catch (_) {}
        return excluded;
    }

    function buildProductDetailImages(product, variants = []) {
        if (!product) return [];
        const excludedSet = getExcludedDetailImageSet(product);
        const hasVariantImages = (variants || []).some(v => normalizeVariantImages(v).length > 0);

        if (product.product_type === 'variable' && hasVariantImages) {
            const firstColor = variants.find(v => v.color)?.color || null;
            if (firstColor) {
                const firstColorImgs = getColorGalleryImages(variants.filter(v => v.color === firstColor));
                if (firstColorImgs.length > 0) return firstColorImgs;
            }
            return getColorGalleryImages(variants);
        }

        const baseList = Array.isArray(product.images)
            ? product.images.map(u => String(u || '').trim()).filter(Boolean)
            : [];

        return baseList.filter(url => !excludedSet.has(url));
    }

    function getProductCardImage(product) {
        if (Array.isArray(product?.images)) {
            const firstArrImg = product.images.find(img => typeof img === 'string' && img.trim());
            if (firstArrImg) return firstArrImg.trim();
        } else if (typeof product?.images === 'string' && product.images.trim()) {
            try {
                const parsed = JSON.parse(product.images);
                if (Array.isArray(parsed)) {
                    const firstParsed = parsed.find(img => typeof img === 'string' && img.trim());
                    if (firstParsed) return firstParsed.trim();
                }
            } catch (_) {
                const firstSplit = product.images.split(',')[0]?.trim();
                if (firstSplit) return firstSplit;
            }
        }

        if (typeof product?.image === 'string' && product.image.trim()) {
            return product.image.trim();
        }

        const variants = Array.isArray(product?.product_variants)
            ? product.product_variants
            : (Array.isArray(product?.variants) ? product.variants : []);

        for (const v of variants) {
            const vImgs = normalizeVariantImages(v);
            if (vImgs.length > 0) return vImgs[0];
        }

        return '';
    }

    function toAbsoluteSchemaUrl(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return '';
        const trimmed = rawUrl.trim();
        if (!trimmed) return '';
        if (/^https?:\/\//i.test(trimmed)) return trimmed;
        if (trimmed.startsWith('//')) return 'https:' + trimmed;
        if (trimmed.startsWith('/')) return SITE_ORIGIN + trimmed;
        return SITE_ORIGIN + '/' + trimmed.replace(/^\/+/, '');
    }

    function getSchemaProductImages(product) {
        const urls = [];
        const seen = new Set();

        const addUrl = (val) => {
            if (!val || typeof val !== 'string') return;
            val.split(',').forEach(part => {
                const abs = toAbsoluteSchemaUrl(part);
                if (abs && /^https?:\/\//i.test(abs) && !seen.has(abs)) {
                    seen.add(abs);
                    urls.push(abs);
                }
            });
        };

        if (Array.isArray(product?.images)) {
            product.images.forEach(addUrl);
        } else if (typeof product?.images === 'string' && product.images.trim()) {
            try {
                const parsed = JSON.parse(product.images);
                if (Array.isArray(parsed)) parsed.forEach(addUrl);
                else addUrl(product.images);
            } catch (_) {
                addUrl(product.images);
            }
        }

        if (typeof product?.image === 'string') {
            addUrl(product.image);
        }

        if (Array.isArray(product?.product_variants)) {
            product.product_variants.forEach(v => {
                normalizeVariantImages(v).forEach(addUrl);
            });
        }

        if (urls.length === 0) {
            addUrl(SITE_ORIGIN + '/logo.png');
        }

        return urls;
    }

    function applyColorGallery(colorVariants, shouldResetIndex = true) {
        const colorImgs = getColorGalleryImages(colorVariants);
        const fallbackImgs = buildProductDetailImages(currentProduct, currentVariants);
        const finalGallery = colorImgs.length > 0 ? colorImgs : (fallbackImgs.length > 0 ? fallbackImgs : [...(productImages || [])]);
        if (!finalGallery.length) return;

        currentImages = finalGallery;
        if (shouldResetIndex || selectedImageIndex >= currentImages.length) {
            selectedImageIndex = 0;
        }

        if (isMobile) {
            renderMobileGallery();
            const track = document.getElementById('mobile-gallery-track');
            if (track) {
                track.style.transition = 'none';
                track.style.transform = `translateX(-${selectedImageIndex * 100}%)`;
                requestAnimationFrame(() => {
                    track.style.transition = '';
                });
            }
            updateMobileCounter();
        } else {
            renderDesktopGallery();
            if (typeof renderLightboxThumbnails === 'function') {
                renderLightboxThumbnails();
            }
        }
    }

    function renderColorSwatches(variants, initialVariant = null) {
        const container = document.getElementById('color-selector');
        const swatchesContainer = document.getElementById('color-swatches');
        if (!container || !swatchesContainer) return;

        const colorMap = new Map();
        variants.forEach(v => {
            if (!v.color) return;
            const vImgs = normalizeVariantImages(v);
            if (!colorMap.has(v.color)) {
                colorMap.set(v.color, {
                    color: v.color,
                    hex: v.color_hex || getColorStyle(v.color),
                    image: vImgs[0] || ''
                });
            } else {
                const entry = colorMap.get(v.color);
                if (!entry.image && vImgs[0]) {
                    entry.image = vImgs[0];
                }
            }
        });

        const colors = Array.from(colorMap.values());
        if (colors.length === 0) {
            container.style.display = 'none';
            return;
        }

        const defaultColor = (initialVariant && initialVariant.color) ? initialVariant.color : colors[0].color;
        const activeIndex = Math.max(0, colors.findIndex(c => c.color === defaultColor));

        const colorNameEl = document.getElementById('selected-color-name');
        if (colorNameEl) colorNameEl.textContent = colors[activeIndex].color;

        swatchesContainer.innerHTML = colors.map((c, i) => `
            <button type="button"
                    class="color-swatch-btn ${i === activeIndex ? 'active' : ''}"
                    data-color="${escapeHtml(c.color)}"
                    data-hex="${escapeHtml(c.hex)}"
                    data-image="${escapeHtml(c.image)}"
                    title="${escapeHtml(c.color)}">
                <div class="color-swatch-inner" data-bg="${escapeHtml(c.hex)}"></div>
            </button>
        `).join('');

        container.classList.add('active');

        swatchesContainer.querySelectorAll('.color-swatch-btn').forEach(btn => {
            const inner = btn.querySelector('.color-swatch-inner');
            if (inner) {
                if (btn.dataset.image) {
                    inner.style.backgroundImage = `url("${btn.dataset.image}")`;
                    inner.style.backgroundSize = 'cover';
                    inner.style.backgroundPosition = 'center';
                } else {
                    inner.style.background = btn.dataset.hex;
                }
            }

            btn.addEventListener('click', () => {
                swatchesContainer.querySelectorAll('.color-swatch-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const color = btn.dataset.color;
                if (colorNameEl) colorNameEl.textContent = color;

                const preview = document.getElementById('dropdown-color-preview');
                if (preview) {
                    preview.style.background = btn.dataset.hex;
                    preview.classList.add('visible');
                }

                const preferredSize = selectedVariant ? selectedVariant.size : null;
                filterVariantsByColor(color, true, preferredSize, true);
            });
        });

        selectedColor = colors[activeIndex].color;
        const preferredSize = initialVariant ? initialVariant.size : null;
        filterVariantsByColor(selectedColor, true, preferredSize, false);
    }

    function filterVariantsByColor(color, changeImage = false, preferredSize = null, updateUrl = false) {
        selectedColor = color;
        if (!currentVariants) return;

        const colorVariants = currentVariants.filter(v => v.color === color);
        currentFilteredVariants = colorVariants;
        renderVariantDrawerFiltered(colorVariants);

        if (colorVariants.length > 0) {
            let targetIdx = 0;
            if (preferredSize) {
                const preferredSlug = toSlug(preferredSize);
                const matchedIdx = colorVariants.findIndex(
                    v => v.size === preferredSize || toSlug(v.size) === preferredSlug
                );
                if (matchedIdx !== -1) targetIdx = matchedIdx;
            }
            selectVariantFromFiltered(targetIdx, false, false);
            if (changeImage) {
                applyColorGallery(colorVariants, true);
            }
            if (updateUrl && currentProduct?.slug) {
                const activeSize = currentFilteredVariants[targetIdx]?.size || null;
                syncVariantUrl(currentProduct.slug, selectedColor, activeSize);
            }
        } else {
            selectedVariant = null;
            updateAccordionDisplay();
            const stockInfo = document.getElementById('stock-info');
            if (stockInfo) stockInfo.classList.remove('active');
            if (updateUrl && currentProduct?.slug) {
                syncVariantUrl(currentProduct.slug, selectedColor, null);
            }
        }
    }

    async function redirectFromIdToSlug(productId) {
        try {
            const products = await supabaseGet('products', {
                id: 'eq.' + productId,
                select: 'slug'
            });
            if (products.length > 0 && products[0].slug) {
                window.location.replace('/urun/' + products[0].slug);
            } else {
                renderProductNotFound();
            }
        } catch (e) {
            renderProductNotFound();
        }
    }

    function renderProductNotFound() {
        hideAllSkeletons();
        document.title = `Ürün Bulunamadı | ${SITE_NAME}`;
        let robotsMeta = document.querySelector('meta[name="robots"]');
        if (!robotsMeta) {
            robotsMeta = document.createElement('meta');
            robotsMeta.setAttribute('name', 'robots');
            document.head.appendChild(robotsMeta);
        }
        robotsMeta.setAttribute('content', 'noindex, nofollow');

        const pageEl = document.querySelector('.product-page');
        if (pageEl) {
            pageEl.innerHTML = '<p style="text-align:center;padding:60px;">Ürün bulunamadı. <a href="/">Ana sayfaya dön</a></p>';
        }
    }

    function formatBreadcrumbLabel(slugOrName) {
        if (!slugOrName) return '';
        const cleaned = String(slugOrName).replace(/[-_]+/g, ' ').trim();
        if (!cleaned) return '';
        return cleaned.charAt(0).toLocaleUpperCase('tr-TR') + cleaned.slice(1);
    }

    function renderProductBreadcrumb(product) {
        const nav = document.getElementById('breadcrumb-nav');
        if (!nav || !product) return;

        const parsedCats = extractCategorySlugs(product).filter(c => c !== 'tum-urunler' && c !== 'alla-produkter');
        const primaryCatSlug = parsedCats[0] || '';
        const catLabel = primaryCatSlug ? formatBreadcrumbLabel(primaryCatSlug) : '';

        const rawSubCat = String(product.sub_category || '').trim();
        const subCatSlug = toSlug(rawSubCat);
        const subCatLabel = rawSubCat ? formatBreadcrumbLabel(rawSubCat) : '';

        const items = [
            `<a href="/">Ana Sayfa</a>`,
            `<a href="/tum-urunler/">Ürünler</a>`
        ];

        if (primaryCatSlug && catLabel) {
            items.push(`<a href="/${encodeURIComponent(primaryCatSlug)}/">${escapeHtml(catLabel)}</a>`);
        }

        if (subCatSlug && subCatLabel) {
            const subHref = primaryCatSlug
                ? `/${encodeURIComponent(primaryCatSlug)}/?kategori=${encodeURIComponent(subCatSlug)}`
                : `/tum-urunler/?kategori=${encodeURIComponent(subCatSlug)}`;
            items.push(`<a href="${subHref}">${escapeHtml(subCatLabel)}</a>`);
        } else if (product.name) {
            items.push(`<span class="breadcrumb-current" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</span>`);
        }

        nav.classList.add('dekorist-breadcrumb');
        nav.innerHTML = `
            <button type="button" class="breadcrumb-back-btn" id="breadcrumb-back-btn" aria-label="Geri">
                <span aria-hidden="true">←</span>
                <span>Geri</span>
            </button>
            ${items.join(' <span class="sep" aria-hidden="true">›</span> ')}
        `;

        const backBtn = document.getElementById('breadcrumb-back-btn');
        if (backBtn) {
            backBtn.addEventListener('click', (e) => {
                e.preventDefault();
                if (window.history.length > 1 && document.referrer) {
                    window.history.back();
                } else if (primaryCatSlug) {
                    window.location.href = `/${encodeURIComponent(primaryCatSlug)}/`;
                } else {
                    window.location.href = '/tum-urunler/';
                }
            });
        }
    }

    function parseNumberOrNull(val) {
        if (val === null || val === undefined || String(val).trim() === '') return null;
        const num = Number(val);
        return Number.isNaN(num) ? null : num;
    }

    function hasValidPositiveDiscount(discountPrice, basePrice) {
        const disc = parseNumberOrNull(discountPrice);
        if (disc === null || disc <= 0) return false;
        const base = parseNumberOrNull(basePrice);
        if (base !== null && base > 0) {
            return disc < base;
        }
        return true;
    }

    function getDisplayPrice(product, variant) {
        if (variant) {
            const varPrice = parseNumberOrNull(variant.price);
            if (hasValidPositiveDiscount(variant.discount_price, varPrice)) {
                return Number(variant.discount_price);
            }
            if (varPrice !== null) {
                return varPrice;
            }
        }

        const prodBase = parseNumberOrNull(product?.base_price) ?? 0;
        if (hasValidPositiveDiscount(product?.discount_price, prodBase)) {
            return Number(product.discount_price);
        }
        return prodBase;
    }

    function getOriginalPrice(product, variant) {
        if (variant) {
            const varPrice = parseNumberOrNull(variant.price);
            if (varPrice !== null) return varPrice;
        }
        return parseNumberOrNull(product?.base_price) ?? 0;
    }

    function hideAllSkeletons() {
        document.querySelectorAll('.skeleton, .skeleton-gallery-grid, .skeleton-slide, .skeleton-card-wrapper, .skeleton-swatches-row').forEach(el => {
            el.style.display = 'none';
        });
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function renderListLines(listLines) {
        const items = listLines.map(line => {
            const clean = line.replace(/^([-•*✓])\s+/, '');
            const colonIdx = clean.indexOf(':');
            if (colonIdx > 0 && colonIdx < 42) {
                const label = clean.slice(0, colonIdx).trim();
                const val = clean.slice(colonIdx + 1).trim();
                return `<li><span class="acc-key">${escapeHtml(label)}:</span> <span class="acc-val">${escapeHtml(val)}</span></li>`;
            }
            return `<li>${escapeHtml(clean)}</li>`;
        }).join('');
        return `<ul class="acc-list">${items}</ul>`;
    }

    function renderKeyValueLines(kvLines, mode = 'default') {
        const parsed = kvLines.map(l => {
            const idx = l.indexOf(':');
            return {
                key: l.slice(0, idx).trim(),
                val: l.slice(idx + 1).trim()
            };
        });

        const hasLongValues = parsed.some(item => item.val.length > 55);
        if (mode === 'delivery' || hasLongValues) {
            const cards = parsed.map(item => `
                <div class="acc-info-card">
                    <span class="acc-info-card-title">${escapeHtml(item.key)}</span>
                    <p class="acc-info-card-body">${escapeHtml(item.val)}</p>
                </div>
            `).join('');
            return `<div class="acc-info-cards">${cards}</div>`;
        }

        const rows = parsed.map(item => `
            <div class="acc-kv-row">
                <span class="acc-kv-key">${escapeHtml(item.key)}</span>
                <span class="acc-kv-val">${escapeHtml(item.val)}</span>
            </div>
        `).join('');
        return `<div class="acc-kv-list">${rows}</div>`;
    }

    function sanitizeAdminHtmlToText(raw) {
        if (!raw) return '';
        let s = String(raw);

        if (!/<[a-zA-Z][^>]*>/.test(s)) {
            return s.replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ').trim();
        }

        const container = document.createElement('div');
        container.innerHTML = s;

        container.querySelectorAll('source-footnote, sources-carousel-inline, source-inline-chip, sup.superscript').forEach(el => el.remove());

        container.querySelectorAll('a').forEach(a => {
            const label = (a.textContent || '').replace(/\s+/g, ' ').trim();
            const textNode = document.createTextNode(label);
            a.replaceWith(textNode);
        });

        container.querySelectorAll('br').forEach(br => {
            br.replaceWith(document.createTextNode('\n'));
        });

        container.querySelectorAll('li').forEach(li => {
            const txt = (li.textContent || '').replace(/\s+/g, ' ').trim();
            li.replaceWith(document.createTextNode('\n- ' + txt + '\n'));
        });

        container.querySelectorAll('p, div, h1, h2, h3, h4, h5, h6, ul, ol, section, article').forEach(block => {
            block.insertAdjacentText('beforebegin', '\n\n');
            block.insertAdjacentText('afterend', '\n\n');
        });

        const rawExtracted = container.textContent || '';
        return rawExtracted
            .replace(/\u00a0/g, ' ')
            .replace(/\r\n/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/ ?\n ?/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function formatAccordionText(text, mode = 'default') {
        if (!text) return '<p class="acc-paragraph">Açıklama bulunmuyor.</p>';

        const normalized = sanitizeAdminHtmlToText(text);
        if (!normalized) return '<p class="acc-paragraph">Açıklama bulunmuyor.</p>';

        const rawBlocks = normalized.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
        const output = [];

        rawBlocks.forEach(block => {
            const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
            let i = 0;

            while (i < lines.length) {
                const line = lines[i];

                if (/^([-•*✓])\s+/.test(line)) {
                    const listGroup = [];
                    while (i < lines.length && /^([-•*✓])\s+/.test(lines[i])) {
                        listGroup.push(lines[i]);
                        i++;
                    }
                    output.push(renderListLines(listGroup));
                    continue;
                }

                const kvMatch = line.match(/^([A-Za-zÇçĞğİıÖöŞşÜüÅÄÖåäö0-9\s&/()-]{2,34}):\s+(.+)$/);
                if (kvMatch && !line.startsWith('http')) {
                    const kvGroup = [];
                    while (i < lines.length) {
                        const m = lines[i].match(/^([A-Za-zÇçĞğİıÖöŞşÜüÅÄÖåäö0-9\s&/()-]{2,34}):\s+(.+)$/);
                        if (m && !lines[i].startsWith('http')) {
                            kvGroup.push(lines[i]);
                            i++;
                        } else {
                            break;
                        }
                    }
                    output.push(renderKeyValueLines(kvGroup, mode));
                    continue;
                }

                if (lines.length === 1 && line.length <= 36 && !/[.!?]$/.test(line)) {
                    output.push(`<h4 class="acc-subheading">${escapeHtml(line)}</h4>`);
                    i++;
                    continue;
                }

                const proseGroup = [];
                while (
                    i < lines.length &&
                    !/^([-•*✓])\s+/.test(lines[i]) &&
                    !(lines[i].match(/^([A-Za-zÇçĞğİıÖöŞşÜüÅÄÖåäö0-9\s&/()-]{2,34}):\s+(.+)$/) && !lines[i].startsWith('http'))
                ) {
                    proseGroup.push(lines[i]);
                    i++;
                }

                proseGroup.forEach(pLine => {
                    output.push(`<p class="acc-paragraph">${escapeHtml(pLine)}</p>`);
                });
            }
        });

        return output.join('');
    }

    function resolveInitialVariant(variants, requestedColorSlug, requestedSizeSlug) {
        if (!Array.isArray(variants) || variants.length === 0) return null;

        const matchingColorVariants = requestedColorSlug
            ? variants.filter(v => v.color && toSlug(v.color) === requestedColorSlug)
            : [];

        const pool = matchingColorVariants.length > 0 ? matchingColorVariants : variants;

        if (requestedSizeSlug) {
            const matchedBySize = pool.find(v => v.size && toSlug(v.size) === requestedSizeSlug);
            if (matchedBySize) return matchedBySize;
        }

        return pool[0] || variants[0];
    }

    async function initProductPage() {
        let slug = null;
        let requestedColorSlug = null;
        const path = window.location.pathname;
        const parts = path.split('/').filter(p => p);
        const urlParams = new URLSearchParams(window.location.search);

        if (parts.length >= 2 && (parts[0] === 'urun' || parts[0] === 'produkt')) {
            slug = decodeURIComponent(parts[1]);
            if (slug === 'index.html') slug = null;
            if (parts.length >= 3 && parts[2] && parts[2] !== 'index.html') {
                requestedColorSlug = toSlug(decodeURIComponent(parts[2]));
            }
        }

        if (!requestedColorSlug && (urlParams.get('renk') || urlParams.get('farg') || urlParams.get('color'))) {
            requestedColorSlug = toSlug(urlParams.get('renk') || urlParams.get('farg') || urlParams.get('color'));
        }

        const requestedSizeSlug = toSlug(urlParams.get('olcu') || urlParams.get('storlek') || urlParams.get('variant') || '');

        if (!slug) {
            const slugParam = urlParams.get('slug');
            if (slugParam) slug = slugParam;
        }

        if (!slug) {
            const idParam = urlParams.get('id');
            if (idParam) {
                await redirectFromIdToSlug(idParam);
                return;
            }
        }

        if (!slug) {
            renderProductNotFound();
            return;
        }

        try {
            const products = await supabaseGet('products', {
                slug: 'eq.' + slug,
                active: 'eq.true',
                select: '*'
            });

            if (products.length === 0) {
                renderProductNotFound();
                return;
            }

            const variants = await supabaseGet('product_variants', {
                product_id: 'eq.' + products[0].id,
                select: '*'
            });

            const data = [{
                ...products[0],
                product_variants: variants
            }];

            currentProduct = data[0];
            const p = currentProduct;
            const f = {
                Name: p.name,
                Price: p.base_price,
                Description: p.description,
                Product_info: p.product_info || '',
                Delivery_return: p.delivery_return || '',
                Size_tooltip: p.size_tooltip || '',
                Delivery_time: p.delivery_time || '3-5 iş günü',
                Variants: p.product_variants || []
            };

            setText('page-title-product-name', f.Name);
            setText('breadcrumb-product-name', f.Name);
            setText('product-main-name-desktop', f.Name);
            setText('product-main-name-mobile', f.Name);
            renderProductBreadcrumb(p);

            const sizeDisplayEl = document.getElementById('selected-size-display-desktop');
            const sizeValueEl = document.getElementById('selected-size-value');
            if (sizeDisplayEl) sizeDisplayEl.style.display = 'none';
            if (sizeValueEl) sizeValueEl.textContent = '---';

            setHTML('product-description', formatAccordionText(f.Description, 'description'));
            setText('delivery-time-display', f.Delivery_time);
            setText('delivery-time-text', 'Teslimat Süresi: ' + f.Delivery_time);

            setHTML('product-specs', f.Product_info ? formatAccordionText(f.Product_info, 'specs') : '<div class="specs-content-placeholder"><p>Kumaş bilgisi, yıkama/bakım talimatları ve diğer ürün detayları burada yer alır.</p></div>');

            setHTML('product-delivery', f.Delivery_return ? formatAccordionText(f.Delivery_return, 'delivery') : '<div class="delivery-content-placeholder"><p>Teslimat süresi: ' + escapeHtml(f.Delivery_time) + '. 14 gün kolay iade.</p></div>');

            if (typeof setupSizeDrawer === 'function') setupSizeDrawer(f.Size_tooltip, f.Variants);

            currentVariants = f.Variants;
            if (currentVariants.length > 0) {
                currentVariants.sort(function(a, b) {
                    var priceA = getDisplayPrice(p, a);
                    var priceB = getDisplayPrice(p, b);
                    return priceA - priceB;
                });
            }

            productImages = buildProductDetailImages(p, currentVariants);
            currentImages = [...productImages];
            if (currentImages.length > 0) {
                if (isMobile) renderMobileGallery();
                else renderDesktopGallery();
            }

            if (currentVariants.length > 0) {
                isHydratingFromUrl = true;
                const initialVariant = resolveInitialVariant(currentVariants, requestedColorSlug, requestedSizeSlug);
                renderColorSwatches(currentVariants, initialVariant);
                isHydratingFromUrl = false;

                setupVariantAccordion();
            } else {
                const colorEl = document.getElementById('color-selector');
                if (colorEl) colorEl.style.display = 'none';
                const accordionEl = document.getElementById('variant-accordion-wrapper');
                if (accordionEl) accordionEl.style.display = 'none';
            }

            if (!isMobile && typeof setupLightbox === 'function') setupLightbox();

            const isM2Product = currentProduct.product_type === 'm2_calculator' || currentProduct.m2_calculator_active === true;
            const isGardinProduct = currentProduct.gardin_calculator_active === true;

            if (currentVariants.length === 0) {
                const priceEl = document.getElementById('product-price');
                const hasDiscount = hasValidPositiveDiscount(p.discount_price, p.base_price);
                const displayPrice = getDisplayPrice(p, null);
                const basePrice = getOriginalPrice(p, null);

                if (priceEl) {
                    if (hasDiscount) {
                        priceEl.innerHTML =
                            '<span class="discount-price">' + formatTryPrice(displayPrice) + '</span>' +
                            '<span class="original-price">' + formatTryPrice(basePrice) + '</span>';
                    } else {
                        priceEl.innerHTML = '<span class="normal-price">' + formatTryPrice(displayPrice) + '</span>';
                    }
                }

                const subtitleEl = document.getElementById('dynamic-product-subtitle');
                if (subtitleEl) {
                    const sizeDisplay = subtitleEl.querySelector('.selected-size-display');
                    if (sizeDisplay) {
                        if (isM2Product && p.m2_available_widths && p.m2_available_widths.length > 0) {
                            sizeDisplay.className = 'selected-size-display size-m2';
                            const minWidth = Math.min(...p.m2_available_widths.map(w => parseFloat(w) || 999));
                            sizeDisplay.textContent = 'En: ' + minWidth + ' cm';
                        } else if (isGardinProduct && p.gardin_min_width) {
                            sizeDisplay.className = 'selected-size-display gardin-size';
                            sizeDisplay.textContent = ' Min. en: ' + p.gardin_min_width + ' cm';
                        } else {
                            sizeDisplay.className = 'selected-size-display normal-size';
                            sizeDisplay.textContent = displayPrice > 0 ? formatTryPrice(displayPrice) : '';
                        }
                    }
                }

                const addBtn = document.getElementById('add-to-cart-btn');
                if (addBtn && (isM2Product || isGardinProduct)) {
                    addBtn.dataset.calcLocked = 'true';
                } else if (addBtn) {
                    delete addBtn.dataset.calcLocked;
                }
                renderStockBadge(currentProduct, null);
            }

            if (isM2Product || isGardinProduct) {
                const variantAccordion = document.getElementById('variant-accordion-wrapper');
                const colorSelector = document.getElementById('color-selector');

                if (variantAccordion) {
                    variantAccordion.style.display = 'none';
                    variantAccordion.classList.add('hidden-by-calculator');
                }
                if (colorSelector) {
                    colorSelector.style.display = 'none';
                    colorSelector.classList.add('hidden-by-calculator');
                }

                const calcContainer = document.getElementById('calculator-insertion-point');
                if (calcContainer && typeof ProductCalculator !== 'undefined') {
                    calcContainer.style.display = 'block';
                    const calcProduct = {
                        ...currentProduct,
                        images: currentImages,
                        delivery_time: f.Delivery_time
                    };
                    ProductCalculator.init(calcProduct);
                }
            } else {
                const calcContainer = document.getElementById('calculator-insertion-point');
                if (calcContainer) calcContainer.style.display = 'none';
            }

            if (typeof setupAccordions === 'function') setupAccordions();
            if (typeof setupAddToCart === 'function') setupAddToCart(f);
            setupWishlistButton(f);

            hideAllSkeletons();

            setTimeout(() => {
                loadRelatedSlider();
            }, 500);

            if (typeof updateProductMetaTags === 'function' && currentProduct) {
                updateProductMetaTags(currentProduct);
            }

        } catch (e) {
            isHydratingFromUrl = false;
            console.error("Hata:", e);
            hideAllSkeletons();
            const pageEl = document.querySelector('.product-page');
            if (pageEl) {
                pageEl.innerHTML = '<p style="text-align:center;padding:60px;">Ürün yüklenirken bir hata oluştu. <a href="/">Ana sayfaya dön</a></p>';
            }
        }
    }

    function setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.innerText = text || '---';
    }

    function setHTML(id, html) {
        const el = document.getElementById(id);
        if (el) { el.innerHTML = ''; el.innerHTML = html || ''; }
    }

    function extractCategorySlugs(product) {
        const cats = product?.categories;
        if (!cats) return [];
        if (Array.isArray(cats)) return cats.map(c => String(c).trim()).filter(Boolean);
        if (typeof cats === 'string') {
            const trimmed = cats.trim();
            if (!trimmed) return [];
            if (trimmed.startsWith('[')) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) return parsed.map(c => String(c).trim()).filter(Boolean);
                } catch (_) {}
            }
            return trimmed.replace(/^\{|\}$/g, '').split(',').map(c => c.replace(/^"+|"+$/g, '').trim()).filter(Boolean);
        }
        return [];
    }

    async function loadRelatedSlider() {
        if (!currentProduct || !currentProduct.id) {
            setTimeout(loadRelatedSlider, 1000);
            return;
        }

        const section = document.getElementById('related-products-section');
        if (section) {
            section.style.display = '';
            section.classList.add('active');
        }

        try {
            const targetCount = 8;
            const collected = [];
            const seenIds = new Set([String(currentProduct.id)]);

            const addUniqueProducts = (items) => {
                (items || []).forEach(item => {
                    if (!item || item.id == null) return;
                    const key = String(item.id);
                    if (seenIds.has(key) || collected.length >= targetCount) return;
                    seenIds.add(key);
                    collected.push(item);
                });
            };

            const subCat = String(currentProduct.sub_category || '').trim();
            if (subCat) {
                const subMatches = await supabaseGet('products', {
                    sub_category: 'eq.' + subCat,
                    id: 'neq.' + currentProduct.id,
                    active: 'eq.true',
                    select: '*'
                }, { limit: targetCount });
                addUniqueProducts(subMatches);
            }

            if (collected.length < targetCount) {
                const catSlugs = extractCategorySlugs(currentProduct);
                const firstCategory = catSlugs[0] || 'perde';
                const catMatches = await supabaseGet('products', {
                    categories: 'cs.{"' + firstCategory + '"}',
                    id: 'neq.' + currentProduct.id,
                    active: 'eq.true',
                    select: '*'
                }, { limit: targetCount });
                addUniqueProducts(catMatches);
            }

            if (collected.length < targetCount) {
                const fallbackMatches = await supabaseGet('products', {
                    id: 'neq.' + currentProduct.id,
                    active: 'eq.true',
                    select: '*'
                }, { limit: targetCount });
                addUniqueProducts(fallbackMatches);
            }

            if (collected.length === 0) {
                if (section) section.style.display = 'none';
                return;
            }

            const productIds = collected.map(p => p.id);
            let relatedVariants = [];

            if (productIds.length > 0) {
                try {
                    const idList = productIds.join(',');
                    relatedVariants = await supabaseGet('product_variants', {
                        product_id: 'in.(' + idList + ')',
                        select: '*'
                    });
                } catch (e) {
                    console.error('[Related] Variants cekme hatasi:', e);
                }
            }

            const enrichedProducts = collected.map(product => {
                const productVariants = relatedVariants.filter(v => String(v.product_id) === String(product.id));
                return { ...product, product_variants: productVariants };
            });

            renderRelatedProducts(enrichedProducts);

        } catch (e) {
            console.error('[Related] HATA:', e);
            if (section) section.style.display = 'none';
            const track = document.getElementById('related-slider-track');
            if (track) track.innerHTML = '';
        }
    }

    function renderRelatedProducts(products) {
        const track = document.getElementById('related-slider-track');
        const section = document.getElementById('related-products-section');

        if (!track || !section) return;

        track.innerHTML = products.map(product => {
            const cardImage = getProductCardImage(product);
            const cardProduct = {
                id: product.id,
                name: product.name,
                base_price: product.base_price || 0,
                discount_price: product.discount_price || null,
                image: cardImage,
                slug: product.slug || '',
                colors: product.colors || [],
                variants: (product.product_variants || []).map(v => ({
                    size: v.size || '',
                    color: v.color || null,
                    price: v.price || 0,
                    discount_price: v.discount_price || null,
                    stock: v.stock || 0,
                    variant_images: v.variant_images || null,
                    variant_image: v.variant_image || null
                })),
                measurements: product.measurements || [],
                m2_available_widths: product.m2_available_widths || [],
                m2_calculator_active: product.m2_calculator_active || false,
                gardin_measurements: product.gardin_measurements || [],
                gardin_calculator_active: product.gardin_calculator_active || false,
                card_badge: product.card_badge || '',
                card_badge_secondary: product.card_badge_secondary || ''
            };

            const isWishlisted = isInWishlist(product.id);
            return createProductCard(cardProduct, isWishlisted);
        }).join('');

        initLazyImages();
        attachWishlistEvents();

        section.style.display = '';
        section.classList.add('active');

        setupSliderNavigation();
    }

    let sliderNavInitialized = false;

    function setupSliderNavigation() {
        const track = document.getElementById('related-slider-track');
        const prevBtn = document.getElementById('related-prev');
        const nextBtn = document.getElementById('related-next');

        if (!track || !prevBtn || !nextBtn) return;

        if (sliderNavInitialized) {
            updateSliderButtons();
            return;
        }

        sliderNavInitialized = true;

        const getScrollAmount = () => {
            const card = track.querySelector('.product-card');
            if (!card) return 280;
            return card.offsetWidth + 20;
        };

        const updateButtons = () => {
            requestAnimationFrame(() => {
                const scrollLeft = Math.round(track.scrollLeft);
                const maxScroll = Math.round(track.scrollWidth - track.clientWidth);

                prevBtn.disabled = scrollLeft <= 2;
                nextBtn.disabled = scrollLeft >= maxScroll - 2;

                prevBtn.style.opacity = prevBtn.disabled ? '0.35' : '1';
                nextBtn.style.opacity = nextBtn.disabled ? '0.35' : '1';
            });
        };

        prevBtn.onclick = () => {
            track.scrollBy({ left: -getScrollAmount(), behavior: 'smooth' });
        };

        nextBtn.onclick = () => {
            track.scrollBy({ left: getScrollAmount(), behavior: 'smooth' });
        };

        track.removeEventListener('scroll', updateButtons);
        track.addEventListener('scroll', updateButtons, { passive: true });

        window.removeEventListener('resize', updateButtons);
        window.addEventListener('resize', updateButtons);

        setTimeout(updateButtons, 100);
        setTimeout(updateButtons, 500);
    }

    function updateSliderButtons() {
        const track = document.getElementById('related-slider-track');
        const prevBtn = document.getElementById('related-prev');
        const nextBtn = document.getElementById('related-next');

        if (!track || !prevBtn || !nextBtn) return;

        const scrollLeft = Math.round(track.scrollLeft);
        const maxScroll = Math.round(track.scrollWidth - track.clientWidth);

        prevBtn.disabled = scrollLeft <= 2;
        nextBtn.disabled = scrollLeft >= maxScroll - 2;

        prevBtn.style.opacity = prevBtn.disabled ? '0.35' : '1';
        nextBtn.style.opacity = nextBtn.disabled ? '0.35' : '1';
    }

    function setupWishlistButton(fields) {
        const btn = document.querySelector('.ana-urun-favori-buton');
        if (!btn) return;

        const productId = currentProduct.id;
        updateWishlistButtonState(btn, productId);

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            let wishlist = JSON.parse(localStorage.getItem('wishlistItems')) || [];
            const index = wishlist.findIndex(item =>
                (typeof item === 'string' ? item : String(item.id)) === String(productId)
            );

            const isAdding = index === -1;

            if (index > -1) {
                wishlist.splice(index, 1);
            } else {
                const activeImgs = getActiveCartImages();
                wishlist.push({
                    id: currentProduct.id,
                    name: fields.Name,
                    price: getDisplayPrice(currentProduct, selectedVariant),
                    image: activeImgs.length > 0 ? activeImgs[0] : ''
                });
            }

            localStorage.setItem('wishlistItems', JSON.stringify(wishlist));
            updateWishlistButtonState(btn, productId);
            if (typeof updateWishlistBadge === 'function') updateWishlistBadge();

            if (isAdding) {
                btn.classList.remove('animating');
                void btn.offsetWidth;
                btn.classList.add('animating');

                setTimeout(() => {
                    btn.classList.remove('animating');
                }, 400);
            }
        });
    }

    function updateWishlistButtonState(btn, productId) {
        const wishlist = JSON.parse(localStorage.getItem('wishlistItems')) || [];
        const isWishlisted = wishlist.some(item => (typeof item === 'string' ? item : String(item.id)) === String(productId));

        const svg = btn.querySelector('svg');
        if (svg) {
            svg.innerHTML = '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>';
            svg.setAttribute('fill', isWishlisted ? 'currentColor' : 'none');
        }

        if (isWishlisted) {
            btn.classList.add('active');
            btn.style.color = '#D30000';
        } else {
            btn.classList.remove('active');
            btn.style.color = '';
        }
    }

    function setupSizeDrawer(sizeTooltipHtml, variants) {
        const drawerBody = document.getElementById('drawer-body');
        const toggle = document.getElementById('drawer-toggle');
        const overlay = document.getElementById('drawer-overlay');
        const panel = document.getElementById('drawer-panel');
        const closeBtn = document.getElementById('drawer-close');
        const doneBtn = document.getElementById('drawer-done');

        if (!drawerBody || !toggle || !overlay || !panel) return;

        if (sizeTooltipHtml && sizeTooltipHtml.trim()) {
            drawerBody.innerHTML = sizeTooltipHtml;
        } else if (variants && variants.length > 0) {
            let html = '<table class="size-table">';
            html += '<thead><tr><th>Ölçü</th><th>Fiyat</th></tr></thead><tbody>';
            variants.forEach(v => {
                const price = getDisplayPrice(currentProduct, v);
                const hasDiscount = hasValidPositiveDiscount(v.discount_price, v.price);
                const originalVal = getOriginalPrice(currentProduct, v);
                const original = hasDiscount ? `<s style="color:#999;font-size:12px;margin-right:6px;">${formatTryPrice(originalVal)}</s>` : '';
                html += `<tr><td class="size-cell">${v.size || '-'}</td><td class="price-cell">${original}${formatTryPrice(price)}</td></tr>`;
            });
            html += '</tbody></table>';
            drawerBody.innerHTML = html;
        } else {
            drawerBody.innerHTML = '<p>Ölçü rehberi bilgisi bulunmuyor.</p>';
        }

        function openDrawer() {
            overlay.classList.add('active');
            panel.classList.add('active');
            document.body.classList.add('drawer-open');
        }

        function closeDrawer() {
            overlay.classList.remove('active');
            panel.classList.remove('active');

            setTimeout(() => {
                if (!panel.classList.contains('active')) {
                    document.body.classList.remove('drawer-open');
                }
            }, 500);
        }

        toggle.addEventListener('click', openDrawer);
        toggle.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openDrawer();
            }
        });

        overlay.addEventListener('click', closeDrawer);
        closeBtn.addEventListener('click', closeDrawer);
        doneBtn.addEventListener('click', closeDrawer);

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && panel.classList.contains('active')) {
                closeDrawer();
            }
        });

        let startY = 0;
        panel.addEventListener('touchstart', (e) => {
            startY = e.touches[0].clientY;
        }, { passive: true });

        panel.addEventListener('touchend', (e) => {
            const endY = e.changedTouches[0].clientY;
            if (endY - startY > 80 && window.innerWidth <= 768) {
                closeDrawer();
            }
        }, { passive: true });
    }

    function setupAccordions() {
        document.querySelectorAll('.product-accordion-header').forEach(header => {
            header.addEventListener('click', () => {
                const item = header.parentElement;
                const content = item.querySelector('.product-accordion-content');
                const icon = header.querySelector('.fa-chevron-down');

                const isOpen = item.classList.contains('active');

                if (isOpen) {
                    item.classList.remove('active');
                    if (content) content.style.display = 'none';
                    if (icon) icon.style.transform = 'rotate(0deg)';
                } else {
                    item.classList.add('active');
                    if (content) content.style.display = 'block';
                    if (icon) icon.style.transform = 'rotate(180deg)';
                }
            });
        });

        document.querySelectorAll('.product-accordion-content').forEach(content => {
            content.style.display = 'none';
        });
    }

    function updateProductSubtitle(variant) {
        const subtitleEl = document.getElementById('dynamic-product-subtitle');
        if (!subtitleEl || !variant) return;

        const sizeDisplay = subtitleEl.querySelector('.selected-size-display');
        if (sizeDisplay) {
            sizeDisplay.textContent = variant.size || 'Ölçü seçin';
            sizeDisplay.classList.toggle('has-size', !!(variant && variant.size));
        }
    }

    function getDesktopGalleryLayoutHtml(startIndex = 0) {
        const uniqueImages = [...new Set((currentImages || []).filter(Boolean))];
        if (!uniqueImages.length) return '';

        const activeIdx = Math.max(0, Math.min(startIndex, uniqueImages.length - 1));
        const cornerBadgeHTML = currentProduct?.card_badge
            ? `<span class="card-corner-badge">${escapeHtml(currentProduct.card_badge)}</span>`
            : '';
        const secondaryBadgeHTML = currentProduct?.card_badge_secondary
            ? `<span class="card-corner-badge-secondary">${escapeHtml(currentProduct.card_badge_secondary)}</span>`
            : '';

        const mainLeft = uniqueImages[0] || '';
        const mainRight = uniqueImages[1] || '';

        const leftSubs = uniqueImages.slice(2, 4).map((src, idx) => ({ src, index: idx + 2 }));
        const rightSubs = uniqueImages.slice(4, 6).map((src, idx) => ({ src, index: idx + 4 }));

        const extraItems = uniqueImages.slice(6).map((src, idx) => ({ src, index: idx + 6 }));
        const extraLeft = extraItems.filter((_, idx) => idx % 2 === 0);
        const extraRight = extraItems.filter((_, idx) => idx % 2 === 1);

        function renderSubSlot(item) {
            return `
                <div class="gallery-sub-item ${item.index === activeIdx ? 'selected' : ''}"
                     data-index="${item.index}"
                     onclick="handleDesktopGalleryClick(${item.index}, true)">
                    <img src="${item.src}"
                         alt="${escapeHtml(currentProduct?.name || 'Ürün')} - ${item.index + 1}"
                         loading="lazy">
                </div>
            `;
        }

        const leftSubHtml = leftSubs.length
            ? `<div class="gallery-sub-grid">${leftSubs.map(renderSubSlot).join('')}</div>`
            : '';

        const rightSubHtml = rightSubs.length
            ? `<div class="gallery-sub-grid">${rightSubs.map(renderSubSlot).join('')}</div>`
            : '';

        const leftExtraHtml = extraLeft.length
            ? `<div class="gallery-extra-grid">${extraLeft.map(renderSubSlot).join('')}</div>`
            : '';

        const rightExtraHtml = extraRight.length
            ? `<div class="gallery-extra-grid">${extraRight.map(renderSubSlot).join('')}</div>`
            : '';

        return `
            <div class="desktop-gallery-columns">
                <div class="gallery-col-pair">
                    <div class="main-image-column ${activeIdx === 0 ? 'selected' : ''}" data-index="0">
                          ${cornerBadgeHTML}
                          ${secondaryBadgeHTML}
                          <img src="${mainLeft}"
                          alt="${escapeHtml(currentProduct?.name || 'Ürün')} - 1"
                          class="main-image"
                          data-lightbox-index="0"
                          onclick="handleDesktopGalleryClick(0, false)">
                    </div>
                    ${leftSubHtml}
                    ${leftExtraHtml}
                </div>

                <div class="gallery-col-pair">
                    ${mainRight ? `
                    <div class="main-image-column ${activeIdx === 1 ? 'selected' : ''}" data-index="1">
                        <img src="${mainRight}"
                             alt="${escapeHtml(currentProduct?.name || 'Ürün')} - 2"
                             class="main-image"
                             data-lightbox-index="1"
                             onclick="handleDesktopGalleryClick(1, false)">
                    </div>` : ''}
                    ${rightSubHtml}
                    ${rightExtraHtml}
                </div>
            </div>
        `;
    }

    function renderDesktopGallery() {
        const container = document.getElementById('desktop-gallery');
        const thumbContainer = document.getElementById('gallery-thumbnail-list');
        const mobileGallery = document.getElementById('mobile-gallery');

        if (container) container.style.display = 'block';
        if (thumbContainer) thumbContainer.style.display = 'none';
        if (mobileGallery) mobileGallery.style.display = 'none';

        if (!container) return;
        container.innerHTML = getDesktopGalleryLayoutHtml(selectedImageIndex);
    }

    function syncDesktopGalleryIndexes(startIndex = 0) {
        const container = document.getElementById('desktop-gallery');
        if (!container || !currentImages.length) return;
        container.innerHTML = getDesktopGalleryLayoutHtml(startIndex);
    }

    function handleDesktopGalleryClick(index, isSubThumb = false) {
        const uniqueImages = [...new Set((currentImages || []).filter(Boolean))];
        if (!uniqueImages.length) return;
        const safeIdx = Math.max(0, Math.min(index, uniqueImages.length - 1));

        if (!isSubThumb) {
            openLightbox(safeIdx);
            return;
        }

        if (selectedImageIndex === safeIdx) {
            openLightbox(safeIdx);
            return;
        }

        window.selectMainImage(safeIdx);
    }

    window.selectMainImage = function(index) {
        if (!currentImages || !currentImages.length) return;
        selectedImageIndex = Math.max(0, Math.min(index, currentImages.length - 1));
        syncDesktopGalleryIndexes(selectedImageIndex);
    };

    function renderMobileGallery() {
        const container = document.getElementById('desktop-gallery');
        const thumbContainer = document.getElementById('gallery-thumbnail-list');
        const mobileGallery = document.getElementById('mobile-gallery');
        const track = document.getElementById('mobile-gallery-track');

        if (container) container.style.display = 'none';
        if (thumbContainer) thumbContainer.style.display = 'none';
        if (mobileGallery) mobileGallery.style.display = 'block';

        if (!track) return;

        const cornerBadgeHTML = currentProduct.card_badge
            ? `<span class="card-corner-badge">${escapeHtml(currentProduct.card_badge)}</span>`
            : '';
        const secondaryBadgeHTML = currentProduct.card_badge_secondary
            ? `<span class="card-corner-badge-secondary">${escapeHtml(currentProduct.card_badge_secondary)}</span>`
            : '';

        let html = '';
        currentImages.forEach((img, i) => {
            html += `
                <div class="mobile-gallery-slide" data-index="${i}">
                    ${i === 0 ? cornerBadgeHTML : ''}${i === 1 ? secondaryBadgeHTML : ''}
                    <img src="${img}" alt="${escapeHtml(currentProduct.name)} - ${i + 1}">
                </div>
            `;
        });
        track.innerHTML = html;

        updateMobileCounter();
        setupMobileSwipe();
    }

    function updateMobileCounter() {
        const counter = document.getElementById('mobile-gallery-counter');
        const thumb = document.getElementById('mobile-scrollbar-thumb');
        const total = currentImages.length;

        if (counter) counter.innerText = `${selectedImageIndex + 1} / ${total}`;

        if (thumb && total > 1) {
            const widthPercent = (1 / total) * 100;
            const leftPercent = (selectedImageIndex / total) * 100;
            thumb.style.width = widthPercent + '%';
            thumb.style.left = leftPercent + '%';
        }
    }

    function setupMobileSwipe() {
        const track = document.getElementById('mobile-gallery-track');
        if (!track) return;

        track.removeEventListener('touchstart', handleTouchStart);
        track.removeEventListener('touchmove', handleTouchMove);
        track.removeEventListener('touchend', handleTouchEnd);

        track.addEventListener('touchstart', handleTouchStart, { passive: true });
        track.addEventListener('touchmove', handleTouchMove, { passive: true });
        track.addEventListener('touchend', handleTouchEnd);
    }

    function handleTouchStart(e) {
        touchStartX = e.touches[0].clientX;
        touchCurrentX = touchStartX;
        isDragging = true;
    }

    function handleTouchMove(e) {
        if (!isDragging) return;
        touchCurrentX = e.touches[0].clientX;
        const diff = touchCurrentX - touchStartX;
        const track = document.getElementById('mobile-gallery-track');
        if (track) {
            const offset = -selectedImageIndex * 100 + (diff / window.innerWidth) * 100;
            track.style.transform = `translateX(${offset}%)`;
        }
    }

    function handleTouchEnd() {
        if (!isDragging) return;
        isDragging = false;
        const diff = touchCurrentX - touchStartX;
        const threshold = 50;

        const track = document.getElementById('mobile-gallery-track');

        if (diff < -threshold && selectedImageIndex < currentImages.length - 1) {
            selectedImageIndex++;
        } else if (diff > threshold && selectedImageIndex > 0) {
            selectedImageIndex--;
        }

        if (track) {
            track.style.transition = 'transform 0.3s ease-out';
            track.style.transform = `translateX(-${selectedImageIndex * 100}%)`;
            setTimeout(() => { track.style.transition = ''; }, 300);
        }
        updateMobileCounter();
    }

    let isPanning = false;
    let panStartX = 0;
    let panStartY = 0;
    let panTranslateX = 0;
    let panTranslateY = 0;

    function setupLightbox() {
        const closeBtn = document.getElementById('lightbox-close');
        const prevBtn = document.getElementById('lightbox-prev');
        const nextBtn = document.getElementById('lightbox-next');
        const imgContainer = document.getElementById('lightbox-img-container');

        if (closeBtn) closeBtn.onclick = closeLightbox;
        if (prevBtn) prevBtn.onclick = () => navigateLightbox(-1);
        if (nextBtn) nextBtn.onclick = () => navigateLightbox(1);

        if (imgContainer) {
            imgContainer.addEventListener('dblclick', toggleZoom);
        }

        setupPanEvents();

        document.addEventListener('keydown', (e) => {
            const overlay = document.getElementById('custom-lightbox');
            if (!overlay?.classList.contains('active')) return;
            if (e.key === 'Escape') closeLightbox();
            if (e.key === 'ArrowLeft') navigateLightbox(-1);
            if (e.key === 'ArrowRight') navigateLightbox(1);
        });

        renderLightboxThumbnails();
    }

    window.openLightbox = function(index) {
        if (isMobile) return;
        selectedImageIndex = index;
        updateLightboxImage();
        const overlay = document.getElementById('custom-lightbox');
        if (overlay) {
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    };

    function closeLightbox() {
        const overlay = document.getElementById('custom-lightbox');
        if (overlay) {
            overlay.classList.remove('active');
            document.body.style.overflow = '';
        }
        isZoomed = false;
        resetPan();
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (wrapper) {
            wrapper.classList.remove('zoomed');
            wrapper.style.transform = '';
        }
    }

    function navigateLightbox(direction) {
        const newIndex = selectedImageIndex + direction;
        if (newIndex >= 0 && newIndex < currentImages.length) {
            selectedImageIndex = newIndex;
            updateLightboxImage();
        }
    }

    function updateLightboxImage() {
        const img = document.getElementById('lightbox-main-img');
        const counter = document.getElementById('lightbox-counter');
        const prevBtn = document.getElementById('lightbox-prev');
        const nextBtn = document.getElementById('lightbox-next');

        if (img) img.src = currentImages[selectedImageIndex];
        if (counter) counter.innerText = `${selectedImageIndex + 1} / ${currentImages.length}`;
        if (prevBtn) prevBtn.disabled = selectedImageIndex === 0;
        if (nextBtn) nextBtn.disabled = selectedImageIndex === currentImages.length - 1;

        isZoomed = false;
        resetPan();
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (wrapper) {
            wrapper.classList.remove('zoomed');
            wrapper.style.transform = '';
        }

        document.querySelectorAll('.lightbox-thumb-item-container').forEach((thumb, i) => {
            thumb.classList.toggle('selected', i === selectedImageIndex);
        });
    }

    function toggleZoom() {
        if (isMobile) return;
        isZoomed = !isZoomed;
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (!wrapper) return;

        wrapper.classList.toggle('zoomed', isZoomed);

        if (isZoomed) {
            wrapper.style.transform = 'scale(2)';
            wrapper.style.cursor = 'grab';
        } else {
            resetPan();
            wrapper.style.transform = '';
            wrapper.style.cursor = 'zoom-in';
        }
    }

    function resetPan() {
        panTranslateX = 0;
        panTranslateY = 0;
    }

    function setupPanEvents() {
        const container = document.getElementById('lightbox-img-container');
        if (!container) return;

        container.addEventListener('mousedown', startPan);
        window.addEventListener('mousemove', movePan);
        window.addEventListener('mouseup', endPan);

        container.addEventListener('touchstart', handleTouchStartPan, { passive: false });
        window.addEventListener('touchmove', handleTouchMovePan, { passive: false });
        window.addEventListener('touchend', endPan);
    }

    function startPan(e) {
        if (!isZoomed) return;
        isPanning = true;
        panStartX = e.clientX - panTranslateX;
        panStartY = e.clientY - panTranslateY;
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (wrapper) wrapper.style.cursor = 'grabbing';
        e.preventDefault();
    }

    function movePan(e) {
        if (!isPanning || !isZoomed) return;
        panTranslateX = e.clientX - panStartX;
        panTranslateY = e.clientY - panStartY;
        limitPanBounds();
        updatePanTransform();
        e.preventDefault();
    }

    function endPan() {
        isPanning = false;
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (wrapper) wrapper.style.cursor = isZoomed ? 'grab' : 'zoom-in';
    }

    function handleTouchStartPan(e) {
        if (!isZoomed) return;
        const touch = e.touches[0];
        startPan({ clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => e.preventDefault() });
    }

    function handleTouchMovePan(e) {
        if (!isZoomed) return;
        const touch = e.touches[0];
        movePan({ clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => e.preventDefault() });
    }

    function limitPanBounds() {
        const container = document.getElementById('lightbox-img-container');
        const img = document.getElementById('lightbox-main-img');
        if (!container || !img) return;

        const containerRect = container.getBoundingClientRect();
        const imgRect = img.getBoundingClientRect();

        const overflowX = Math.max(0, (imgRect.width - containerRect.width) / 2);
        const overflowY = Math.max(0, (imgRect.height - containerRect.height) / 2);

        panTranslateX = Math.max(-overflowX, Math.min(overflowX, panTranslateX));
        panTranslateY = Math.max(-overflowY, Math.min(overflowY, panTranslateY));
    }

    function updatePanTransform() {
        const wrapper = document.getElementById('lightbox-img-wrapper');
        if (wrapper && isZoomed) {
            wrapper.style.transform = `translate(${panTranslateX}px, ${panTranslateY}px) scale(2)`;
        }
    }

    function renderLightboxThumbnails() {
        const list = document.getElementById('lightbox-thumb-list');
        if (!list) return;

        let html = '';
        currentImages.forEach((img, i) => {
            html += `
                <div class="lightbox-thumb-item-container ${i === 0 ? 'selected' : ''}"
                     data-thumb-index="${i}">
                    <img src="${img}" alt="thumb-${i + 1}" class="lightbox-thumbnail-item">
                </div>
            `;
        });
        list.innerHTML = html;

        list.querySelectorAll('.lightbox-thumb-item-container').forEach((thumb, i) => {
            thumb.addEventListener('click', () => lightboxSelectThumb(i));
        });
    }

    window.lightboxSelectThumb = function(index) {
        selectedImageIndex = index;
        updateLightboxImage();
    };

    function setupVariantAccordion() {
        const btn = document.getElementById('variant-accordion-btn');
        if (!btn) return;

        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);

        newBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (!currentFilteredVariants || currentFilteredVariants.length === 0) {
                if (currentVariants && currentVariants.length > 0) {
                    currentFilteredVariants = currentVariants;
                    renderVariantDrawerFiltered(currentVariants);
                } else {
                    alert('Seçilebilir ölçü bulunmuyor.');
                    return;
                }
            }

            renderVariantDrawerFiltered(currentFilteredVariants);
            openVariantDrawer();
        });
    }

    function openVariantDrawer() {
        const overlay = document.getElementById('variant-drawer-overlay');
        const drawer = document.getElementById('variant-drawer');

        if (!overlay || !drawer) return;

        overlay.style.display = 'block';
        overlay.style.opacity = '0';
        drawer.style.display = 'block';
        drawer.style.transform = 'translateX(100%)';

        void overlay.offsetWidth;
        void drawer.offsetWidth;

        requestAnimationFrame(() => {
            overlay.classList.add('open', 'active');
            overlay.style.opacity = '1';
            drawer.classList.add('open', 'active');
            drawer.style.transform = 'translateX(0)';
        });

        document.body.classList.add('drawer-open');
        document.body.style.overflow = 'hidden';
    }

    window.closeVariantDrawer = function() {
        const overlay = document.getElementById('variant-drawer-overlay');
        const drawer = document.getElementById('variant-drawer');

        if (!overlay || !drawer) return;

        overlay.style.opacity = '0';
        drawer.style.transform = 'translateX(100%)';

        overlay.classList.remove('open', 'active');
        drawer.classList.remove('open', 'active');

        setTimeout(() => {
            if (!drawer.classList.contains('active')) {
                overlay.style.display = '';
                drawer.style.display = '';
                document.body.classList.remove('drawer-open');
                document.body.style.overflow = '';
            }
        }, 500);
    };

    function renderVariantDrawerFiltered(variants) {
        const body = document.getElementById('variant-drawer-body');
        if (!body) return;

        if (!variants || variants.length === 0) {
            body.innerHTML = '<div class="variant-drawer-empty">Seçilebilir ölçü bulunmuyor.</div>';
            return;
        }

        const productName = currentProduct?.name || 'Ürün';
        const colorDefaultImgs = getColorGalleryImages(variants);

        let html = '';
        variants.forEach((variant, index) => {
            const isSelected = selectedVariant && selectedVariant.id === variant.id;
            const displayPrice = getDisplayPrice(currentProduct, variant);
            const originalPrice = getOriginalPrice(currentProduct, variant);
            const hasDiscount = hasValidPositiveDiscount(variant.discount_price, variant.price);
            const vImgs = normalizeVariantImages(variant);
            const thumbImg = vImgs[0] || colorDefaultImgs[0] || (currentImages[0] || '');

            const isOrderVariant = isBestallningsvaraProduct(currentProduct, variant);
            const drawerStockClass = isOrderVariant
                ? 'low'
                : (variant.stock > 0 ? (variant.stock <= 3 ? 'low' : 'in-stock') : 'out');
            const drawerStockText = isOrderVariant
                ? 'Özel Sipariş'
                : (variant.stock > 0
                    ? (variant.stock <= 3 ? 'Son ' + variant.stock + ' adet' : 'Stokta (' + variant.stock + ' adet)')
                    : 'Tükendi');

            html += `
                <div class="variant-drawer-item ${isSelected ? 'selected' : ''} ${(!isOrderVariant && variant.stock <= 0) ? 'out-of-stock' : ''}"
                     data-index="${index}"
                     onclick="selectVariantFromFiltered(${index})">
                    <div class="variant-drawer-image">
                        <img src="${thumbImg}"
                             alt="${escapeHtml(productName)} ${escapeHtml(variant.size || '')}"
                             onerror="this.style.display='none'">
                    </div>
                    <div class="variant-drawer-info">
                        <span class="variant-size">${escapeHtml(variant.size || '-')}</span>
                        <span class="variant-price">
                            ${hasDiscount
                                ? '<span class="current-price price-discount">' + formatTryPrice(displayPrice) + '</span> <span class="original-price">' + formatTryPrice(originalPrice) + '</span>'
                                : '<span class="current-price">' + formatTryPrice(displayPrice) + '</span>'}
                        </span>
                        <span class="variant-stock ${drawerStockClass}">
                            ${escapeHtml(drawerStockText)}
                        </span>
                    </div>
                    <div class="variant-check">
                        ${isSelected
                            ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>'
                            : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/></svg>'}
                    </div>
                </div>
            `;
        });
        body.innerHTML = html;

        const closeBtn = document.getElementById('close-variant-drawer');
        if (closeBtn) {
            closeBtn.onclick = closeVariantDrawer;
        }

        const overlay = document.getElementById('variant-drawer-overlay');
        if (overlay) {
            overlay.onclick = (e) => {
                if (e.target === overlay) closeVariantDrawer();
            };
        }
    }

    function updateAccordionDisplay() {
        const accordionSubtitle = document.getElementById('selected-variant-display');
        const accordionStatus = document.getElementById('variant-status');

        if (!accordionSubtitle) return;

        const cleanColor = selectedColor ? String(selectedColor).trim() : '';
        const cleanSize = selectedVariant && selectedVariant.size ? String(selectedVariant.size).trim() : '';

        if (cleanColor && cleanSize) {
            if (cleanColor.toLowerCase() === cleanSize.toLowerCase()) {
                accordionSubtitle.textContent = cleanColor;
            } else {
                accordionSubtitle.textContent = cleanColor + ' / ' + cleanSize;
            }
            accordionSubtitle.style.color = '#333';
            accordionSubtitle.style.fontWeight = '500';
        } else if (cleanSize) {
            accordionSubtitle.textContent = cleanSize;
            accordionSubtitle.style.color = '#333';
            accordionSubtitle.style.fontWeight = '500';
        } else if (cleanColor) {
            accordionSubtitle.textContent = cleanColor + ' - Ölçü seçin';
            accordionSubtitle.style.color = '#666';
        } else {
            accordionSubtitle.textContent = 'Ölçü seçin';
            accordionSubtitle.style.color = '#999';
        }

        if (accordionStatus) {
            if (selectedVariant) {
                accordionStatus.style.display = 'inline';
                accordionStatus.textContent = 'Seçildi';
            } else {
                accordionStatus.style.display = 'none';
            }
        }
    }

    function isBestallningsvaraProduct(product, variant) {
        const deliveryText = String(
            (variant && variant.delivery_time) ||
            (product && product.delivery_time) ||
            ''
        )
            .toLowerCase()
            .replace(/[–—]/g, '-');

        return (
            deliveryText.includes('4-8') ||
            deliveryText.includes('beställningsvara') ||
            deliveryText.includes('bestallningsvara') ||
            deliveryText.includes('özel sipariş') ||
            deliveryText.includes('ozel siparis')
        );
    }

    function renderStockBadge(product, variant) {
        const stockInfo = document.getElementById('stock-info');
        const stockText = stockInfo?.querySelector('.stock-text');
        const stockDot = stockInfo?.querySelector('.stock-dot');
        const addBtn = document.getElementById('add-to-cart-btn');

        if (!stockInfo || !stockText || !stockDot) return;

        stockInfo.classList.add('active');

        if (isBestallningsvaraProduct(product, variant)) {
            stockText.textContent = 'Özel Sipariş';
            stockText.className = 'stock-text low';
            stockDot.className = 'stock-dot low';
            if (addBtn && !addBtn.dataset.calcLocked) {
                addBtn.disabled = false;
                addBtn.textContent = 'Sepete Ekle';
                addBtn.style.opacity = '1';
                addBtn.style.pointerEvents = 'auto';
            }
            return;
        }

        const stockCount = variant ? (Number(variant.stock) || 0) : (Number(product?.stock) || 1);

        if (stockCount <= 0) {
            stockText.textContent = 'Tükendi';
            stockText.className = 'stock-text out';
            stockDot.className = 'stock-dot out';
            if (addBtn) {
                addBtn.disabled = true;
                addBtn.textContent = 'Tükendi';
                addBtn.style.opacity = '1';
                addBtn.style.pointerEvents = 'auto';
            }
        } else if (stockCount <= 3) {
            stockText.textContent = 'Son ' + stockCount + ' adet - Hızlı kargoya hazır';
            stockText.className = 'stock-text low';
            stockDot.className = 'stock-dot low';
            if (addBtn) {
                addBtn.disabled = false;
                addBtn.textContent = 'Sepete Ekle';
                addBtn.style.opacity = '1';
                addBtn.style.pointerEvents = 'auto';
            }
        } else {
            stockText.textContent = 'Stokta';
            stockText.className = 'stock-text in-stock';
            stockDot.className = 'stock-dot in-stock';
            if (addBtn) {
                addBtn.disabled = false;
                addBtn.textContent = 'Sepete Ekle';
                addBtn.style.opacity = '1';
                addBtn.style.pointerEvents = 'auto';
            }
        }
    }

    window.selectVariantFromFiltered = function(index, closeDrawer = true, updateUrl = true) {
        selectedVariant = currentFilteredVariants[index];
        if (!selectedVariant) return;

        document.querySelectorAll('.variant-drawer-item').forEach((item, i) => {
            item.classList.toggle('selected', i === index);
            const iconWrap = item.querySelector('.variant-check');
            if (iconWrap) {
                iconWrap.innerHTML = i === index
                    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>'
                    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/></svg>';
            }
        });

        updateAccordionDisplay();
        updateProductSubtitle(selectedVariant);

        const priceEl = document.getElementById('product-price');
        if (priceEl) {
            const displayPrice = getDisplayPrice(currentProduct, selectedVariant);
            const originalPrice = getOriginalPrice(currentProduct, selectedVariant);
            const hasDiscount = hasValidPositiveDiscount(selectedVariant.discount_price, selectedVariant.price);
            if (hasDiscount) {
                priceEl.innerHTML =
                    '<span class="discount-price">' + formatTryPrice(displayPrice) + '</span>' +
                    '<span class="original-price">' + formatTryPrice(originalPrice) + '</span>';
            } else {
                priceEl.innerHTML = '<span class="normal-price">' + formatTryPrice(displayPrice) + '</span>';
            }
        }

        renderStockBadge(currentProduct, selectedVariant);

        const sizeDisplayText = document.getElementById('selected-size-display-text');
        if (sizeDisplayText && selectedVariant) {
            sizeDisplayText.textContent = selectedVariant.size;
        }

        if (updateUrl && currentProduct?.slug) {
            const activeColor = selectedVariant.color || selectedColor || null;
            syncVariantUrl(currentProduct.slug, activeColor, selectedVariant.size || null);
        }

        if (closeDrawer) {
            window.closeVariantDrawer();
        }
    };

    window.selectVariant = function(index) {
        selectedVariant = currentVariants[index];
        if (!selectedVariant) return;
        selectedColor = selectedVariant.color || selectedColor;
        updateAccordionDisplay();
        updateProductSubtitle(selectedVariant);
        if (currentProduct?.slug) {
            syncVariantUrl(currentProduct.slug, selectedColor, selectedVariant.size || null);
        }
        window.closeVariantDrawer();
    };

    function getActiveCartImages() {
        if (selectedVariant) {
            const vImgs = normalizeVariantImages(selectedVariant);
            if (vImgs.length > 0) return vImgs;
        }
        if (currentImages && currentImages.length > 0) return currentImages;
        return productImages || [];
    }

    function setupAddToCart(fields) {
        const btn = document.getElementById('add-to-cart-btn');
        if (!btn) return;

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            if (typeof ProductCalculator !== 'undefined' && ProductCalculator.isReady && ProductCalculator.isReady()) {
                const calcItem = ProductCalculator.getCartItem();
                if (calcItem) {
                    let cart = JSON.parse(localStorage.getItem('siteCartItems')) || [];

                    const existing = cart.find(item => item.cartItemId === calcItem.cartItemId);
                    if (existing) {
                        existing.quantity = (existing.quantity || 1) + calcItem.quantity;
                    } else {
                        cart.push(calcItem);
                    }

                    localStorage.setItem('siteCartItems', JSON.stringify(cart));

                    if (typeof updateCartBadge === 'function') updateCartBadge();
                    if (typeof openMiniCart === 'function') openMiniCart();

                    ProductCalculator.reset();

                    if (typeof window.showToast === 'function') {
                        window.showToast('Ürün sepete eklendi!', 'success');
                    }
                    return;
                }
            }

            const hasVariants = Array.isArray(currentVariants) && currentVariants.length > 0;
            if (hasVariants && !selectedVariant) {
                alert('Lütfen önce ölçü seçin.');
                return;
            }

            const displayPrice = getDisplayPrice(currentProduct, selectedVariant);
            const originalPrice = getOriginalPrice(currentProduct, selectedVariant);
            const variantLabel = selectedVariant?.size || 'Standart';
            const colorName = selectedVariant?.color || selectedColor || 'Standart';
            const activeImgs = getActiveCartImages();

            const cartItemId = String(currentProduct.id) + '_' + variantLabel + '_' + colorName;

            const cartItem = {
                id: currentProduct.id,
                cartItemId: cartItemId,
                name: fields.Name,
                price: displayPrice,
                original_price: originalPrice,
                image: activeImgs.length > 0 ? activeImgs[0] : '',
                variants: variantLabel,
                color: colorName,
                delivery: selectedVariant?.delivery_time || fields.Delivery_time || '3-5 iş günü',
                shipping_class: currentProduct.shipping_class || 'standard_99',
                weight: currentProduct.weight ?? currentProduct.weight_kg ?? null,
                pkg_length: currentProduct.pkg_length ?? currentProduct.package_length_cm ?? null,
                pkg_width: currentProduct.pkg_width ?? currentProduct.package_width_cm ?? null,
                pkg_height: currentProduct.pkg_height ?? currentProduct.package_height_cm ?? null,
                quantity: 1
            };

            let cart = JSON.parse(localStorage.getItem('siteCartItems')) || [];
            const existing = cart.find(item => item.cartItemId === cartItemId);

            if (existing) {
                existing.quantity = (existing.quantity || 1) + 1;
            } else {
                cart.push(cartItem);
            }

            localStorage.setItem('siteCartItems', JSON.stringify(cart));

            if (typeof updateCartBadge === 'function') updateCartBadge();
            if (typeof openMiniCart === 'function') openMiniCart();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initProductPage);
    } else {
        initProductPage();
    }

    function updateProductMetaTags(product) {
        if (!product) return;

        const cleanDesc = product.seo_description || product.description?.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().substring(0, 160) || '';
        const pageTitle = product.seo_title || `${product.name} | ${SITE_NAME}`;
        document.title = pageTitle;

        let metaDesc = document.querySelector('meta[name="description"]');
        if (!metaDesc) {
            metaDesc = document.createElement('meta');
            metaDesc.setAttribute('name', 'description');
            document.head.appendChild(metaDesc);
        }
        if (cleanDesc) {
            metaDesc.setAttribute('content', cleanDesc);
        }

        const canonicalUrl = getCanonicalProductUrl(product);
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.setAttribute('rel', 'canonical');
            document.head.appendChild(canonical);
        }
        canonical.setAttribute('href', canonicalUrl);

        let robotsMeta = document.querySelector('meta[name="robots"]');
        if (!robotsMeta) {
            robotsMeta = document.createElement('meta');
            robotsMeta.setAttribute('name', 'robots');
            document.head.appendChild(robotsMeta);
        }
        robotsMeta.setAttribute('content', product.noindex ? 'noindex, nofollow' : 'index, follow');

        const schemaImages = getSchemaProductImages(product);
        const ogImage = product.og_image ? toAbsoluteSchemaUrl(product.og_image) : (schemaImages[0] || '');
        const ogTitle = pageTitle;

        const setMetaProp = (prop, val) => {
            if (!val) return;
            let tag = document.querySelector(`meta[property="${prop}"]`);
            if (!tag) {
                tag = document.createElement('meta');
                tag.setAttribute('property', prop);
                document.head.appendChild(tag);
            }
            tag.setAttribute('content', val);
        };

        const setMetaName = (name, val) => {
            if (!val) return;
            let tag = document.querySelector(`meta[name="${name}"]`);
            if (!tag) {
                tag = document.createElement('meta');
                tag.setAttribute('name', name);
                document.head.appendChild(tag);
            }
            tag.setAttribute('content', val);
        };

        setMetaProp('og:type', 'product');
        setMetaProp('og:title', ogTitle);
        setMetaProp('og:description', cleanDesc);
        setMetaProp('og:url', canonicalUrl);
        if (ogImage) {
            setMetaProp('og:image', ogImage);
            setMetaProp('og:image:width', '1200');
            setMetaProp('og:image:height', '630');
        }

        setMetaName('twitter:card', 'summary_large_image');
        setMetaName('twitter:title', ogTitle);
        setMetaName('twitter:description', cleanDesc);
        if (ogImage) setMetaName('twitter:image', ogImage);

        if (document.querySelector('script[data-worker-seo="true"]')) {
            return;
        }

        const displayPrice = product.discount_price || product.base_price || 0;
        const hasDiscount = product.discount_price && product.discount_price < product.base_price;

        let availability = 'https://schema.org/InStock';
        if (product.product_variants && product.product_variants.length > 0) {
            const totalStock = product.product_variants.reduce((sum, v) => sum + (v.stock || 0), 0);
            if (totalStock <= 0) availability = 'https://schema.org/OutOfStock';
        } else if (product.m2_calculator_active) {
            const stocks = product.m2_stock_per_width || {};
            const totalM2Stock = Object.values(stocks).reduce((sum, s) => sum + (parseFloat(s) || 0), 0);
            if (totalM2Stock <= 0) availability = 'https://schema.org/OutOfStock';
        }

        const schemaData = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            'name': product.name,
            'image': schemaImages,
            'description': cleanDesc,
            'sku': String(product.sku || product.id),
            'brand': {
                '@type': 'Brand',
                'name': SITE_NAME
            },
            'offers': {
                '@type': 'Offer',
                'url': canonicalUrl,
                'priceCurrency': 'TRY',
                'price': String(displayPrice),
                'priceValidUntil': new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
                'availability': availability,
                'seller': {
                    '@type': 'Organization',
                    'name': SITE_NAME
                }
            }
        };

        if (hasDiscount) {
            schemaData.offers.price = String(product.discount_price);
            schemaData.offers.priceSpecification = {
                '@type': 'PriceSpecification',
                'price': String(product.discount_price),
                'priceCurrency': 'TRY'
            };
        }

        let existingSchema = document.querySelector('script[data-product-schema="true"]');
        if (existingSchema) existingSchema.remove();

        const schemaScript = document.createElement('script');
        schemaScript.setAttribute('type', 'application/ld+json');
        schemaScript.setAttribute('data-product-schema', 'true');
        schemaScript.textContent = JSON.stringify(schemaData, null, 2);
        document.head.appendChild(schemaScript);
    }
}