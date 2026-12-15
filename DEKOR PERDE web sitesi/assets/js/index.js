// ==========================================
// INDEX.JS v3.1 TR - DEKOR PERDE Anasayfa
// Supabase'den ürün çekme, kartlar ve karuseller
// ==========================================

if (window.__indexPageInitialized) {
    console.log("[Index] Zaten başlatılmış, atlanıyor.");
} else {
    window.__indexPageInitialized = true;

    const SUPABASE_URL = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.URL : '';
    const SUPABASE_KEY = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.ANON_KEY : '';

    let allProducts = [];
    let saleProducts = [];
    let newProducts = [];
    let bestSellers = [];

    async function supabaseGet(endpoint, params) {
        const url = new URL(SUPABASE_URL + '/rest/v1/' + endpoint);
        if (params) {
            Object.keys(params).forEach(key => url.searchParams.append(key, params[key]));
        }
        const res = await fetch(url, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': 'Bearer ' + SUPABASE_KEY,
                'Content-Type': 'application/json'
            }
        });
        if (!res.ok) {
            const errText = await res.text();
            console.error('[Index] Supabase hata:', errText);
            throw new Error('Supabase GET hatasi: ' + res.status);
        }
        return res.json();
    }

    function getDisplayPrice(product) {
        if (!product) return 0;
        if (product.discount_price && product.discount_price < product.base_price) {
            return product.discount_price;
        }
        return product.base_price || 0;
    }

    async function fetchAllProducts() {
        try {
            const [products, variants] = await Promise.all([
                supabaseGet('products', {
                    select: '*',
                    active: 'eq.true',
                    order: 'created_at.desc'
                }),
                supabaseGet('product_variants', {
                    select: '*'
                })
            ]);

            if (!products || !Array.isArray(products)) return;

            allProducts = products.map(p => {
                const productVariants = variants.filter(v => v.product_id === p.id);

                let finalVariants = productVariants;
                if (productVariants.length === 0 && p.simple_size) {
                    finalVariants = [{
                        size: p.simple_size,
                        color: null,
                        price: p.base_price || 0,
                        discount_price: p.discount_price || null,
                        stock: 999
                    }];
                }

                const firstVariantImg = (() => {
                    for (const v of finalVariants) {
                        if (Array.isArray(v.variant_images) && v.variant_images.length > 0 && v.variant_images[0]) {
                            return v.variant_images[0];
                        }
                        if (typeof v.variant_images === 'string' && v.variant_images.trim()) {
                            const first = v.variant_images.split(',').map(s => s.trim()).filter(Boolean)[0];
                            if (first) return first;
                        }
                        if (typeof v.variant_image === 'string' && v.variant_image.trim()) {
                            const first = v.variant_image.split(',').map(s => s.trim()).filter(Boolean)[0];
                            if (first) return first;
                        }
                    }
                    return '';
                })();

                const mainImg = (Array.isArray(p.images) && p.images[0]) ? p.images[0] : firstVariantImg;

                return {
                    id: p.id,
                    name: p.name || 'Ürün',
                    price: getDisplayPrice(p),
                    base_price: p.base_price || 0,
                    discount_price: p.discount_price || null,
                    image: mainImg,
                    slug: p.slug || '',
                    description: p.description || '',
                    variants: finalVariants.map(v => ({
                        size: v.size || '',
                        color: v.color || null,
                        price: v.price || 0,
                        discount_price: v.discount_price || null,
                        stock: v.stock || 0,
                        variant_image: v.variant_image || null,
                        variant_images: v.variant_images || []
                    })),
                    colors: p.colors || [],
                    sizes: finalVariants.map(v => v.size),
                    measurements: p.measurements || [],
                    m2_available_widths: p.m2_available_widths || [],
                    m2_calculator_active: p.m2_calculator_active || false,
                    gardin_measurements: p.gardin_measurements || [],
                    gardin_calculator_active: p.gardin_calculator_active || false,
                    stock: finalVariants.length > 0
                        ? (finalVariants.some(v => v.stock > 0) ? 'In Stock' : 'Out of Stock')
                        : 'In Stock',
                    delivery_time: p.delivery_time || '3-5 iş günü',
                    is_bestseller: p.is_bestseller || false,
                    featured: p.featured || false,
                    card_badge: p.card_badge || '',
                    card_badge_secondary: p.card_badge_secondary || ''
                };
            });

            saleProducts = allProducts.filter(p => p.discount_price && p.discount_price < p.base_price).slice(0, 10);
            newProducts = allProducts.slice(0, 10);
            bestSellers = allProducts.filter(p => p.is_bestseller || p.featured).slice(0, 8);

            if (bestSellers.length === 0) {
                bestSellers = allProducts.slice(0, 8);
            }

            renderAllSections();
        } catch (e) {
            console.error('[Index] Ürün çekme hatasi:', e);
            showFallbackContent();
        }
    }

    async function fetchHomeSeoContent() {
        if (!SUPABASE_URL || !SUPABASE_KEY) return;

        try {
            const seoRows = await supabaseGet('seo_content', {
                page_slug: 'eq.home',
                active: 'eq.true',
                select: '*',
                order: 'sort_order.asc'
            });

            if (!Array.isArray(seoRows) || seoRows.length === 0) return;

            const section = document.querySelector('.seo-section');
            if (!section) return;

            const primaryItem = seoRows[0];
            const headingEl = section.querySelector('h2');
            const bodyEl = section.querySelector('.seo-body');

            if (primaryItem.title && headingEl) {
                headingEl.textContent = primaryItem.title;
            }

            const combinedHtml = seoRows
                .map(row => row.content_html || row.content || '')
                .filter(Boolean)
                .join('\n');

            if (combinedHtml && bodyEl) {
                bodyEl.innerHTML = combinedHtml;
            }

            if (typeof initHomeSeoToggle === 'function') {
                initHomeSeoToggle();
            }
        } catch (err) {
            console.error('[Index] SEO icerigi cekme hatasi:', err);
        }
    }

    function renderAllSections() {
        renderBestSellersGrid();
        renderSaleCarousel();
        renderNewArrivalsCarousel();
        if (typeof initLazyImages === 'function') initLazyImages();
        if (typeof attachWishlistEvents === 'function') attachWishlistEvents();
    }

    function renderBestSellersGrid() {
        const grid = document.getElementById('featured-products');
        if (!grid) return;

        if (bestSellers.length === 0) {
            grid.innerHTML = '<div style="padding:40px;text-align:center;color:#888;grid-column:1/-1;">Gösterilecek ürün bulunamadı.</div>';
            return;
        }

        const checkWishlist = typeof isInWishlist === 'function' ? isInWishlist : () => false;
        grid.innerHTML = bestSellers.map(p => createProductCard(p, checkWishlist(p.id))).join('');

        document.querySelectorAll('.fade-in').forEach(el => {
            if (!el.classList.contains('visible')) observer.observe(el);
        });
    }

    function renderSaleCarousel() {
        const track = document.getElementById('sale-carousel-track');
        if (!track) return;

        if (saleProducts.length === 0) {
            track.innerHTML = '<div style="padding:40px;text-align:center;color:#888;width:100%;">Şu an indirimli ürün bulunmuyor.</div>';
            return;
        }

        const checkWishlist = typeof isInWishlist === 'function' ? isInWishlist : () => false;
        track.innerHTML = saleProducts.map(p => `
            <div class="carousel-slide">${createProductCard(p, checkWishlist(p.id))}</div>
        `).join('');

        setupCarousel('sale');
    }

    function renderNewArrivalsCarousel() {
        const track = document.getElementById('new-carousel-track');
        if (!track) return;

        if (newProducts.length === 0) {
            track.innerHTML = '<div style="padding:40px;text-align:center;color:#888;width:100%;">Şu an yeni ürün bulunmuyor.</div>';
            return;
        }

        const checkWishlist = typeof isInWishlist === 'function' ? isInWishlist : () => false;
        track.innerHTML = newProducts.map(p => `
            <div class="carousel-slide">${createProductCard(p, checkWishlist(p.id))}</div>
        `).join('');

        setupCarousel('new');
    }

    function setupCarousel(type) {
        const track = document.getElementById(`${type}-carousel-track`);
        const prevBtn = document.getElementById(`${type}-carousel-prev`);
        const nextBtn = document.getElementById(`${type}-carousel-next`);
        const dotsContainer = document.getElementById(`${type}-carousel-dots`);

        if (!track) return;
        const slides = track.querySelectorAll('.carousel-slide');
        if (slides.length === 0) return;

        let currentIndex = 0;
        let slideWidth = 0;
        let maxIndex = 0;

        function calculateDimensions() {
            if (slides.length === 0) return;
            slideWidth = slides[0].offsetWidth + 20;
            const visibleSlides = Math.max(1, Math.floor(track.parentElement.offsetWidth / slideWidth));
            maxIndex = Math.max(0, slides.length - visibleSlides);
        }

        calculateDimensions();
        window.addEventListener('resize', calculateDimensions);

        if (dotsContainer && slides.length > 1) {
            const dotCount = Math.min(slides.length, 6);
            dotsContainer.innerHTML = Array.from({ length: dotCount }, (_, i) =>
                `<button type="button" class="carousel-dot ${i === 0 ? 'active' : ''}" data-index="${i}" aria-label="${i + 1}. slayta git"></button>`
            ).join('');

            dotsContainer.querySelectorAll('.carousel-dot').forEach(dot => {
                dot.addEventListener('click', () => {
                    const index = parseInt(dot.dataset.index, 10);
                    track.scrollTo({ left: index * slideWidth, behavior: 'smooth' });
                    updateDots(dotsContainer, index);
                    currentIndex = index;
                    updateButtons();
                });
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                currentIndex = Math.max(0, currentIndex - 1);
                track.scrollTo({ left: currentIndex * slideWidth, behavior: 'smooth' });
                updateDots(dotsContainer, currentIndex);
                updateButtons();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                currentIndex = Math.min(maxIndex, currentIndex + 1);
                track.scrollTo({ left: currentIndex * slideWidth, behavior: 'smooth' });
                updateDots(dotsContainer, currentIndex);
                updateButtons();
            });
        }

        let autoPlayInterval;
        function startAutoPlay() {
            stopAutoPlay();
            autoPlayInterval = setInterval(() => {
                currentIndex = currentIndex >= maxIndex ? 0 : currentIndex + 1;
                track.scrollTo({ left: currentIndex * slideWidth, behavior: 'smooth' });
                updateDots(dotsContainer, currentIndex);
                updateButtons();
            }, 6000);
        }

        function stopAutoPlay() {
            if (autoPlayInterval) clearInterval(autoPlayInterval);
        }

        track.parentElement.addEventListener('mouseenter', stopAutoPlay);
        track.parentElement.addEventListener('mouseleave', startAutoPlay);
        track.parentElement.addEventListener('touchstart', stopAutoPlay, { passive: true });
        startAutoPlay();

        function updateButtons() {
            if (prevBtn) prevBtn.disabled = currentIndex === 0;
            if (nextBtn) nextBtn.disabled = currentIndex >= maxIndex;
        }

        track.addEventListener('scroll', () => {
            if (!slideWidth) return;
            currentIndex = Math.round(track.scrollLeft / slideWidth);
            updateDots(dotsContainer, currentIndex);
            updateButtons();
        }, { passive: true });

        updateButtons();
    }

    function updateDots(container, activeIndex) {
        if (!container) return;
        container.querySelectorAll('.carousel-dot').forEach((dot, i) => {
            dot.classList.toggle('active', i === activeIndex);
        });
    }

    window.handleNewsletterSubmit = async function(form) {
        const input = form.querySelector('input[type="email"]');
        const btn = form.querySelector('button[type="submit"]');
        const email = (input?.value || '').trim().toLowerCase();

        if (!email || !btn) return false;

        const newsletterUrl =
            (typeof CONFIG !== 'undefined' && CONFIG.API && CONFIG.API.NEWSLETTER_SUBSCRIBE)
                ? CONFIG.API.NEWSLETTER_SUBSCRIBE
                : 'https://payment-api-722b.hakkiislek333.workers.dev/subscribe-newsletter';

        const originalText = btn.textContent;
        const originalBg = btn.style.background;

        btn.textContent = 'Gönderiliyor...';
        btn.disabled = true;

        try {
            const res = await fetch(newsletterUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email,
                    source: 'home_footer'
                })
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                throw new Error(data.error || `HTTP ${res.status}`);
            }

            if (data.alreadySubscribed) {
                btn.textContent = 'Zaten kayıtlı';
                btn.style.background = '#7a603e';
            } else {
                btn.textContent = '✓ Teşekkürler!';
                btn.style.background = '#2e8b57';
                if (input) input.value = '';
            }
        } catch (err) {
            console.error('[Newsletter] Kayıt hatası:', err);
            btn.textContent = 'Tekrar dene';
            btn.style.background = '#b42318';
        } finally {
            setTimeout(() => {
                btn.textContent = originalText;
                btn.disabled = false;
                btn.style.background = originalBg;
            }, 3000);
        }

        return false;
    };

    function showSkeletons() {
        const sections = ['sale-carousel-track', 'new-carousel-track', 'featured-products'];
        sections.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.innerHTML = Array.from({ length: 4 }, () => `
                    <div class="carousel-slide">
                        <div class="product-card">
                            <div class="image-box skeleton" style="aspect-ratio:3/4;"></div>
                            <div style="padding:16px;">
                                <div class="skeleton" style="height:16px;width:80%;margin-bottom:10px;"></div>
                                <div class="skeleton" style="height:12px;width:40%;margin-bottom:10px;"></div>
                                <div class="skeleton" style="height:14px;width:30%;"></div>
                            </div>
                        </div>
                    </div>
                `).join('');
            }
        });
    }

    function showFallbackContent() {
        const sections = ['sale-carousel-track', 'new-carousel-track', 'featured-products'];
        sections.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.innerHTML = '<div style="padding:40px;text-align:center;color:#888;width:100%;">Ürünler yüklenemedi. Lütfen daha sonra tekrar deneyin.</div>';
            }
        });
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    function initHomeSeoToggle() {
        document.querySelectorAll('[data-seo-collapsible]').forEach((section) => {
            const btn = section.querySelector('.seo-toggle-btn');
            if (!btn || btn.dataset.bound === 'true') return;
            btn.dataset.bound = 'true';

            btn.addEventListener('click', () => {
                const expanded = section.classList.toggle('is-expanded');
                btn.setAttribute('aria-expanded', String(expanded));
                btn.textContent = expanded ? 'Daha az göster' : 'Daha fazla oku';
            });
        });
    }

    function initNewsletterForm() {
        const form = document.getElementById('footer-newsletter-form') || document.querySelector('.m-newsletter-form');
        if (!form || form.dataset.bound === 'true') return;
        form.dataset.bound = 'true';

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await window.handleNewsletterSubmit(form);
        });
    }

    function initIndexPage() {
        showSkeletons();
        fetchAllProducts();
        fetchHomeSeoContent();
        initHomeSeoToggle();
        initNewsletterForm();
        if (typeof updateWishlistBadge === 'function') updateWishlistBadge();
        document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initIndexPage);
    } else {
        initIndexPage();
    }
}