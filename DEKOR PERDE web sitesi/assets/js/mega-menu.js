function initDekorPerdeMegaMenu() {
    if (window.__dekorPerdeMegaMenuInitialized) return;
    window.__dekorPerdeMegaMenuInitialized = true;

    const HIDDEN_HEADER_SLUGS = new Set(['tum-urunler']);
    const SUB_CATEGORY_CHUNK_SIZE = 6;

    const DEFAULT_MENU_CONFIG = [
        { label: 'Perde', href: '/perde/', hasMega: true },
        { label: 'Halı', href: '/hali/', hasMega: true },
        { label: 'Kampanyalar', href: '/kampanyalar/', hasMega: true, sale: true }
    ];

    const DEFAULT_MEGA_PANELS = {
        '/perde/': {
            categorySlug: 'perde',
            columns: [
                {
                    title: 'Perde Modelleri',
                    links: [
                        { label: 'Tül Perde', href: '/perde/?kategori=tul-perde', categorySlug: 'perde', subCategorySlug: 'tul-perde' },
                        { label: 'Fon Perde', href: '/perde/?kategori=fon-perde', categorySlug: 'perde', subCategorySlug: 'fon-perde' },
                        { label: 'Keten Perde', href: '/perde/?kategori=keten-perde', categorySlug: 'perde', subCategorySlug: 'keten-perde' },
                        { label: 'Karartma (Blackout) Perde', href: '/perde/?kategori=karartma-perde', categorySlug: 'perde', subCategorySlug: 'karartma-perde' },
                        { label: 'Stor Perde', href: '/perde/?kategori=stor-perde', categorySlug: 'perde', subCategorySlug: 'stor-perde' },
                        { label: 'Zebra Perde', href: '/perde/?kategori=zebra-perde', categorySlug: 'perde', subCategorySlug: 'zebra-perde' }
                    ]
                }
            ],
            featured: {
                title: 'Şık Perde Koleksiyonu',
                cta: 'İncele →',
                image: '/assets/images/cat-gardiner.webp',
                href: '/perde/'
            }
        },
        '/hali/': {
            categorySlug: 'hali',
            columns: [
                {
                    title: 'Halı Modelleri',
                    links: [
                        { label: 'Salon Halısı', href: '/hali/?kategori=salon-halisi', categorySlug: 'hali', subCategorySlug: 'salon-halisi' },
                        { label: 'Yolluk', href: '/hali/?kategori=yolluk', categorySlug: 'hali', subCategorySlug: 'yolluk' },
                        { label: 'Banyo Halısı', href: '/hali/?kategori=banyo-halisi', categorySlug: 'hali', subCategorySlug: 'banyo-halisi' },
                        { label: 'Metrekare (m²) Halı', href: '/hali/?kategori=metrekare-hali', categorySlug: 'hali', subCategorySlug: 'metrekare-hali' }
                    ]
                }
            ],
            featured: {
                title: 'Halı Modellerini Keşfet',
                cta: 'İncele →',
                image: '/assets/images/cat-orientaliska.webp',
                href: '/hali/'
            }
        },
        '/kampanyalar/': {
            categorySlug: 'kampanyalar',
            columns: [
                {
                    title: 'Kampanyalar',
                    links: [
                        { label: 'Perde Kampanyaları', href: '/perde/', categorySlug: 'perde' },
                        { label: 'Halı Kampanyaları', href: '/hali/', categorySlug: 'hali' }
                    ]
                }
            ],
            featured: {
                title: 'Özel Fırsatlar',
                cta: 'Kampanyaları Gör →',
                image: '/assets/images/cat-rea.webp',
                href: '/kampanyalar/'
            }
        }
    };

    let MENU_CONFIG = DEFAULT_MENU_CONFIG.map(item => ({ ...item }));
    let MEGA_PANELS = JSON.parse(JSON.stringify(DEFAULT_MEGA_PANELS));

    const desktopList = document.getElementById('desktop-nav-list');
    const mobileList = document.querySelector('.mobile-nav-list');
    const panel = document.getElementById('mega-menu-panel');
    const header = document.getElementById('main-header');

    let activeHref = null;
    let openTimer = null;
    let closeTimer = null;
    const OPEN_DELAY_MS = 140;
    const CLOSE_DELAY_MS = 180;

    function escapeHtml(text) {
        if (text == null) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function chunkLinks(links, chunkSize = SUB_CATEGORY_CHUNK_SIZE) {
        const list = Array.isArray(links) ? links : [];
        if (list.length <= chunkSize) return [list];
        const chunks = [];
        for (let i = 0; i < list.length; i += chunkSize) {
            chunks.push(list.slice(i, i + chunkSize));
        }
        return chunks;
    }

    function runWhenIdle(fn, timeout = 1500) {
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(() => fn(), { timeout });
        } else {
            setTimeout(fn, 80);
        }
    }

    function getSupabaseConfig() {
        if (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE && CONFIG.SUPABASE.URL && CONFIG.SUPABASE.ANON_KEY) {
            return { url: CONFIG.SUPABASE.URL, key: CONFIG.SUPABASE.ANON_KEY };
        }
        return null;
    }

    async function fetchDynamicCategoriesAndSubs() {
        const supa = getSupabaseConfig();
        if (!supa || !supa.url || supa.url.includes('YENI_SUPABASE')) {
            return { categories: [], subCategories: [] };
        }

        try {
            const catUrl = new URL(`${supa.url}/rest/v1/categories`);
            catUrl.searchParams.append('select', '*');
            catUrl.searchParams.append('active', 'eq.true');
            catUrl.searchParams.append('order', 'sort_order.asc');

            const subUrl = new URL(`${supa.url}/rest/v1/sub_categories`);
            subUrl.searchParams.append('select', '*');
            subUrl.searchParams.append('active', 'eq.true');
            subUrl.searchParams.append('order', 'sort_order.asc');

            const [catRes, subRes] = await Promise.all([
                fetch(catUrl, {
                    headers: {
                        apikey: supa.key,
                        Authorization: `Bearer ${supa.key}`,
                        'Content-Type': 'application/json'
                    }
                }),
                fetch(subUrl, {
                    headers: {
                        apikey: supa.key,
                        Authorization: `Bearer ${supa.key}`,
                        'Content-Type': 'application/json'
                    }
                })
            ]);

            const categories = catRes.ok ? await catRes.json() : [];
            const subCategories = subRes.ok ? await subRes.json() : [];

            return {
                categories: Array.isArray(categories) ? categories : [],
                subCategories: Array.isArray(subCategories) ? subCategories : []
            };
        } catch (err) {
            console.warn('[MegaMenu] Dinamik kategoriler çekilemedi, varsayılan menü kullanılıyor:', err);
            return { categories: [], subCategories: [] };
        }
    }

    function buildMenuFromSupabase(categories, subCategories) {
        const nextPanels = JSON.parse(JSON.stringify(DEFAULT_MEGA_PANELS));
        const nextMenu = [];
        const seenHrefs = new Set();

        const sortedCats = [...categories].sort(
            (a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999)
        );

        sortedCats.forEach(cat => {
            if (!cat || !cat.slug || !cat.name) return;
            const slug = String(cat.slug).trim();
            if (HIDDEN_HEADER_SLUGS.has(slug)) return;

            const href = `/${slug}/`;
            seenHrefs.add(href);

            const catSubs = subCategories
                .filter(sub => sub && String(sub.category_id) === String(cat.id) && sub.slug && sub.name)
                .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));

            const uniqueLinksMap = new Map();
            const addUniqueLink = (linkObj) => {
                if (!linkObj || !linkObj.href || !linkObj.label) return;
                const normalizedHref = linkObj.href.replace(/\/+$/, '/') || '/';
                const key = linkObj.href.includes('?') ? linkObj.href : normalizedHref;
                if (!uniqueLinksMap.has(key)) {
                    uniqueLinksMap.set(key, { ...linkObj, href: key });
                }
            };

            catSubs.forEach(sub => {
                const cleanSubSlug = String(sub.slug).trim();
                const subHref = `/${slug}/?kategori=${encodeURIComponent(cleanSubSlug)}`;
                addUniqueLink({
                    label: sub.name,
                    href: subHref,
                    categorySlug: slug,
                    subCategorySlug: cleanSubSlug
                });
            });

            const fallbackLinks = (DEFAULT_MEGA_PANELS[href]?.columns || []).flatMap(col => col.links || []);
            const finalLinks = uniqueLinksMap.size > 0 ? Array.from(uniqueLinksMap.values()) : fallbackLinks;

            const linkChunks = chunkLinks(finalLinks, SUB_CATEGORY_CHUNK_SIZE);
            const columns = linkChunks.map((chunk, idx) => ({
                title: cat.name,
                isContinuation: idx > 0,
                links: chunk
            }));

            const featured = nextPanels[href]?.featured || {
                title: cat.name,
                cta: 'İncele →',
                image: '/assets/images/cat-orientaliska.webp',
                href
            };

            nextPanels[href] = {
                categorySlug: slug,
                columns,
                featured
            };

            nextMenu.push({
                label: cat.name,
                href,
                hasMega: true,
                sale: slug === 'kampanyalar' || slug === 'indirimler'
            });
        });

        DEFAULT_MENU_CONFIG.forEach(defItem => {
            if (!seenHrefs.has(defItem.href)) {
                nextMenu.push({ ...defItem });
            }
        });

        if (nextMenu.length > 0) {
            MENU_CONFIG = nextMenu;
            MEGA_PANELS = nextPanels;
        }
    }

    function syncActiveMenuLink(targetHref) {
        if (!desktopList) return;
        desktopList.querySelectorAll('a[data-mega-href]').forEach(a => {
            const isCurrent = Boolean(targetHref) && a.getAttribute('data-mega-href') === targetHref;
            a.classList.toggle('mega-open', isCurrent);
            a.setAttribute('aria-expanded', isCurrent ? 'true' : 'false');
        });
    }

    function closePanel() {
        if (!panel) return;
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
        activeHref = null;
        syncActiveMenuLink(null);
    }

    function openPanel(href) {
        if (!panel) return;
        const data = MEGA_PANELS[href];
        if (!data) {
            closePanel();
            return;
        }
        clearTimeout(closeTimer);

        if (activeHref === href && panel.classList.contains('open')) {
            return;
        }

        const colsHtml = (data.columns || []).map(col => {
            const headingAttr = col.isContinuation ? ' class="mega-col-title-hidden" aria-hidden="true"' : '';
            return `
                <div class="mega-menu-col">
                    <h4${headingAttr}>${escapeHtml(col.title)}</h4>
                    <ul>
                        ${(col.links || []).map(l => `
                            <li>
                                <a href="${escapeHtml(l.href)}" class="mega-sub-link">${escapeHtml(l.label)}</a>
                            </li>
                        `).join('')}
                    </ul>
                </div>
            `;
        }).join('');

        const featHtml = data.featured ? `
            <a class="mega-menu-featured" href="${escapeHtml(data.featured.href)}">
                <img src="${escapeHtml(data.featured.image)}" alt="${escapeHtml(data.featured.title)}" width="290" height="218" loading="eager" decoding="async">
                <div class="mega-menu-featured-caption">
                    <span>${escapeHtml(data.featured.title)}</span>
                    <span class="mega-menu-featured-cta">${escapeHtml(data.featured.cta || 'İncele →')}</span>
                </div>
            </a>
        ` : '';

        panel.innerHTML = `<div class="mega-menu-inner">${colsHtml}${featHtml}</div>`;
        panel.classList.add('open');
        panel.setAttribute('aria-hidden', 'false');
        activeHref = href;
        syncActiveMenuLink(href);
    }

    function scheduleOpenPanel(href) {
        clearTimeout(closeTimer);
        clearTimeout(openTimer);
        openTimer = setTimeout(() => {
            if (window.innerWidth > 1024) {
                openPanel(href);
            }
        }, OPEN_DELAY_MS);
    }

    function scheduleClosePanel() {
        clearTimeout(openTimer);
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => {
            closePanel();
        }, CLOSE_DELAY_MS);
    }

    let desktopEventsBound = false;
    let mobileEventsBound = false;
    let resetMobileDrillFn = null;

    function bindDesktopDelegation() {
        if (!desktopList || desktopEventsBound) return;
        desktopEventsBound = true;

        desktopList.addEventListener('mouseover', (e) => {
            if (window.innerWidth <= 1024) return;
            const link = e.target.closest('a');
            if (!link || !desktopList.contains(link)) return;

            const megaHref = link.getAttribute('data-mega-href');
            if (megaHref) {
                scheduleOpenPanel(megaHref);
            } else {
                clearTimeout(openTimer);
                clearTimeout(closeTimer);
                closePanel();
            }
        });

        desktopList.addEventListener('mouseout', (e) => {
            if (window.innerWidth <= 1024) return;
            const link = e.target.closest('a[data-mega-href]');
            if (link) {
                clearTimeout(openTimer);
            }
        });

        desktopList.addEventListener('keydown', (e) => {
            if (window.innerWidth <= 1024) return;
            const link = e.target.closest('a[data-mega-href]');
            if (!link || !desktopList.contains(link)) return;

            if (e.altKey && (e.key === 'ArrowDown' || e.key === 'Enter')) {
                e.preventDefault();
                const href = link.getAttribute('data-mega-href');
                if (activeHref === href && panel?.classList.contains('open')) {
                    closePanel();
                } else {
                    openPanel(href);
                }
            }
        });
    }

    function bindMobileDelegation(drillStage, resetDrillStage, openSubLevel) {
        if (!mobileList || mobileEventsBound) return;
        mobileEventsBound = true;

        mobileList.addEventListener('click', (e) => {
            const nextBtn = e.target.closest('.mobile-drill-next');
            if (!nextBtn || !mobileList.contains(nextBtn)) return;

            e.preventDefault();
            e.stopPropagation();
            const idx = parseInt(nextBtn.getAttribute('data-main-idx') || '-1', 10);
            const mainItem = MENU_CONFIG[idx];
            if (mainItem) openSubLevel(mainItem);
        });

        const closeBtn = document.getElementById('close-mobile-menu');
        const overlay = document.getElementById('mobile-menu-overlay');
        closeBtn?.addEventListener('click', () => resetMobileDrillFn && resetMobileDrillFn());
        overlay?.addEventListener('click', () => resetMobileDrillFn && resetMobileDrillFn());

        if (drillStage) {
            drillStage.addEventListener('click', (e) => {
                if (e.target.closest('[data-action="back-to-main"]')) {
                    resetDrillStage();
                }
            });
        }
    }

    function renderNavigation() {
        if (desktopList) {
            desktopList.innerHTML = MENU_CONFIG.map(item => `
                <li>
                    <a href="${escapeHtml(item.href)}"
                       class="${item.sale ? 'nav-sale' : ''} ${item.hasMega ? 'has-mega-menu' : ''}"
                       ${item.hasMega ? `data-mega-href="${escapeHtml(item.href)}" aria-expanded="false"` : ''}>
                        ${escapeHtml(item.label)}
                    </a>
                </li>
            `).join('');
            bindDesktopDelegation();
        }

        if (mobileList) {
            const mobileBody = mobileList.closest('.mobile-menu-body') || mobileList.parentElement;
            if (mobileBody && getComputedStyle(mobileBody).position === 'static') {
                mobileBody.style.position = 'relative';
            }

            let drillStage = mobileBody ? mobileBody.querySelector('.mobile-drill-stage') : null;

            if (mobileBody && !drillStage) {
                drillStage = document.createElement('div');
                drillStage.className = 'mobile-drill-stage';
                mobileBody.appendChild(drillStage);
            }

            function resetDrillStage() {
                mobileList.classList.remove('is-shifted');
                if (drillStage) {
                    drillStage.classList.remove('is-open');
                    setTimeout(() => {
                        if (!drillStage.classList.contains('is-open')) {
                            drillStage.innerHTML = '';
                        }
                    }, 280);
                }
            }

            resetMobileDrillFn = resetDrillStage;

            function presentDrillStage() {
                if (!drillStage) return;
                mobileList.classList.add('is-shifted');
                drillStage.classList.remove('is-open');
                void drillStage.offsetWidth;
                drillStage.classList.add('is-open');
            }

            function openSubLevel(mainItem) {
                if (!drillStage || !mainItem) return;
                const panelData = MEGA_PANELS[mainItem.href];
                if (!panelData) return;

                const subLinks = (panelData.columns || []).flatMap(col => col.links || []);

                drillStage.innerHTML = `
                    <div class="mobile-drill-header">
                        <button type="button" class="mobile-drill-back" data-action="back-to-main">
                            ← Geri
                        </button>
                    </div>
                    <div class="mobile-drill-title">${escapeHtml(mainItem.label)}</div>
                    <a href="${escapeHtml(mainItem.href)}" class="mobile-drill-all-link">
                        ${escapeHtml(mainItem.label)} kategorisindeki tümünü gör →
                    </a>
                    <ul class="mobile-drill-list">
                        ${subLinks.map(l => `
                            <li class="mobile-drill-row">
                                <a href="${escapeHtml(l.href)}" class="mobile-drill-link">${escapeHtml(l.label)}</a>
                            </li>
                        `).join('')}
                    </ul>
                `;

                presentDrillStage();
            }

            mobileList.innerHTML = MENU_CONFIG.map((item, idx) => {
                const panelData = MEGA_PANELS[item.href];
                const hasSubItems = Boolean(item.hasMega && panelData && Array.isArray(panelData.columns) && panelData.columns.length > 0);

                if (!hasSubItems) {
                    return `
                        <li class="mobile-drill-row">
                            <a href="${escapeHtml(item.href)}" class="mobile-drill-link ${item.sale ? 'mobile-sale' : ''}">${escapeHtml(item.label)}</a>
                        </li>
                    `;
                }

                return `
                    <li class="mobile-drill-row">
                        <a href="${escapeHtml(item.href)}" class="mobile-drill-link ${item.sale ? 'mobile-sale' : ''}">${escapeHtml(item.label)}</a>
                        <button type="button"
                                class="mobile-drill-next"
                                data-main-idx="${idx}"
                                aria-label="${escapeHtml(item.label)} alt kategorilerini aç">
                            ›
                        </button>
                    </li>
                `;
            }).join('');

            bindMobileDelegation(drillStage, resetDrillStage, openSubLevel);
        }
    }

    renderNavigation();

    runWhenIdle(() => {
        fetchDynamicCategoriesAndSubs().then(({ categories, subCategories }) => {
            if (categories.length > 0 || subCategories.length > 0) {
                buildMenuFromSupabase(categories, subCategories);
                renderNavigation();
            }
        });
    }, 1200);

    if (header) {
        header.addEventListener('mouseleave', () => {
            scheduleClosePanel();
        });
        header.addEventListener('mouseenter', () => {
            clearTimeout(closeTimer);
        });
    }

    window.addEventListener('scroll', () => {
        if (openTimer) {
            clearTimeout(openTimer);
            openTimer = null;
        }
        if (panel?.classList.contains('open')) closePanel();
    }, { passive: true });

    document.addEventListener('click', (e) => {
        if (openTimer) {
            clearTimeout(openTimer);
            openTimer = null;
        }
        if (!e.target.closest('#main-header')) closePanel();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (openTimer) {
                clearTimeout(openTimer);
                openTimer = null;
            }
            closePanel();
        }
    });
}

initDekorPerdeMegaMenu();