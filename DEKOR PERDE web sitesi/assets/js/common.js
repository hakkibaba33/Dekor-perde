// ==========================================
// COMMON.JS - TEMEL FONKSIYONLAR (v9.2 - TR & Unified)
// ==========================================

window.__commonListenersInitialized = false;

if (typeof CONFIG === 'undefined') {
    console.error('HATA: config.js yuklenmemis!');
}

const SUPABASE_URL = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.URL : '';
const SUPABASE_KEY = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE) ? CONFIG.SUPABASE.ANON_KEY : '';

function formatTryAmount(amount) {
    const num = Number(amount) || 0;
    const formatted = Number.isInteger(num)
        ? num.toLocaleString('tr-TR', { maximumFractionDigits: 0 })
        : num.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${formatted} ₺`;
}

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
        console.error('Supabase hata detayi:', errText);
        throw new Error('Supabase GET hatasi: ' + res.status);
    }
    return res.json();
}

async function supabaseGetOne(endpoint, filter) {
    const data = await supabaseGet(endpoint, filter);
    return data[0] || null;
}

async function supabasePost(endpoint, data) {
    const res = await fetch(SUPABASE_URL + '/rest/v1/' + endpoint, {
        method: 'POST',
        headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': 'Bearer ' + SUPABASE_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const errText = await res.text();
        console.error('Supabase POST hata:', errText);
        throw new Error('Supabase POST hatasi: ' + res.status);
    }
    return res.json();
}

function idsMatch(id1, id2) {
    return String(id1) === String(id2);
}

// ==========================================
// SEPET FONKSIYONLARI - VARYASYON FIX v8.9
// ==========================================

function getCart() {
    try {
        let cart = JSON.parse(localStorage.getItem('siteCartItems')) || [];
        let needsSave = false;
        cart = cart.map(item => {
            if (!item.cartItemId) {
                item.cartItemId = generateCartItemId(item.id, item.variants);
                needsSave = true;
            }
            return item;
        });
        if (needsSave) {
            localStorage.setItem('siteCartItems', JSON.stringify(cart));
        }
        return cart;
    } catch (e) {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem('siteCartItems', JSON.stringify(cart));
    window.updateCartBadge();
}

function generateCartItemId(productId, variantLabel) {
    return String(productId) + '_' + (variantLabel || 'default')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_]/g, '');
}

function findCartItem(cart, cartItemId, productId, variantLabel) {
    let item = cart.find(i => i.cartItemId === cartItemId);
    if (item) return item;

    if (productId !== undefined) {
        item = cart.find(i => idsMatch(i.id, productId) && i.variants === variantLabel);
        if (item) return item;

        item = cart.find(i => idsMatch(i.id, productId));
        if (item) return item;
    }

    return null;
}

function filterCartItem(cart, cartItemId, productId, variantLabel) {
    let filtered = cart.filter(i => i.cartItemId !== cartItemId);
    if (filtered.length < cart.length) return filtered;

    if (productId !== undefined) {
        filtered = cart.filter(i => !(idsMatch(i.id, productId) && i.variants === variantLabel));
        if (filtered.length < cart.length) return filtered;
    }

    return filtered;
}

window.updateCartBadge = function() {
    const cart = getCart();
    const badges = document.querySelectorAll('.cart-count-badge');
    if (badges.length === 0) return false;
    const count = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    badges.forEach(badge => {
        badge.textContent = count;
        badge.classList.toggle('visible', count > 0);
    });
    return true;
};

window.updateWishlistBadge = function() {
    try {
        const wishlist = JSON.parse(localStorage.getItem('wishlistItems')) || [];
        const badges = document.querySelectorAll('.wishlist-count-badge');
        if (badges.length === 0) return false;
        badges.forEach(badge => {
            badge.textContent = wishlist.length;
            badge.classList.toggle('visible', wishlist.length > 0);
        });
        return true;
    } catch (e) {
        console.error('[Badge] Wishlist badge hatasi:', e);
        return true;
    }
};

window.__dkBadgeInitDone = false;
window.__dkBadgeInitInProgress = false;

function initBadgesWithRetry(maxRetries = 20, interval = 100) {
    const cartBadges = document.querySelectorAll('.cart-count-badge');
    const wishBadges = document.querySelectorAll('.wishlist-count-badge');
    if (cartBadges.length === 0 && wishBadges.length === 0) return;
    if (window.__dkBadgeInitDone || window.__dkBadgeInitInProgress) return;

    window.__dkBadgeInitInProgress = true;
    let attempts = 0;

    function tryInit() {
        attempts++;
        const cartOk = window.updateCartBadge();
        const wishOk = window.updateWishlistBadge();
        if (cartOk && wishOk) {
            window.__dkBadgeInitDone = true;
            window.__dkBadgeInitInProgress = false;
            return;
        }
        if (attempts >= maxRetries) {
            window.__dkBadgeInitInProgress = false;
            return;
        }
        setTimeout(tryInit, interval);
    }
    tryInit();
}

function observeBadgeElements() {
    if (!document.body) return;
    const observer = new MutationObserver((mutations) => {
        const hasNewBadges = mutations.some(mutation => {
            return Array.from(mutation.addedNodes).some(node => {
                if (node.nodeType !== 1) return false;
                return node.querySelector && (
                    node.querySelector('.cart-count-badge') ||
                    node.querySelector('.wishlist-count-badge') ||
                    node.classList?.contains('cart-count-badge') ||
                    node.classList?.contains('wishlist-count-badge')
                );
            });
        });
        if (hasNewBadges && !window.__dkBadgeInitDone && !window.__dkBadgeInitInProgress) {
            initBadgesWithRetry();
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return observer;
}

// ==========================================
// STOK KONTROL FONKSIYONLARI
// ==========================================

async function fetchProductStock(productId, variantLabel, itemData) {
    try {
        const product = await supabaseGetOne('products', { id: 'eq.' + productId });
        if (!product) return { stock: 999 };

        if (itemData && itemData.isM2 && product.m2_stock_per_width) {
            let stockData;
            try {
                stockData = typeof product.m2_stock_per_width === 'string'
                    ? JSON.parse(product.m2_stock_per_width)
                    : product.m2_stock_per_width;
            } catch (e) {
                console.error('[Stock] m2_stock_per_width parse hatasi:', e);
                stockData = {};
            }

            const widthCm = String(Math.round(parseFloat(itemData.en) || 0));
            const availableMeters = stockData[widthCm];

            if (availableMeters !== undefined && availableMeters !== null) {
                const widthMeters = parseFloat(widthCm) / 100;
                const totalM2 = Math.floor(availableMeters * widthMeters);
                return { stock: totalM2, type: 'm2', rawStock: availableMeters, unit: 'm' };
            }

            return { stock: 0, type: 'm2', rawStock: 0, unit: 'm' };
        }

        if (variantLabel && variantLabel !== 'Standard' && variantLabel !== 'Standart') {
            const variants = await supabaseGet('product_variants', {
                product_id: 'eq.' + productId,
                select: '*'
            });
            if (variants && variants.length > 0) {
                const variant = variants.find(v => {
                    const vSize = (v.size || '').trim();
                    const vLabel = (variantLabel || '').trim();
                    return vSize === vLabel;
                });
                if (variant && variant.stock !== undefined && variant.stock !== null) {
                    return { stock: parseInt(variant.stock) || 0 };
                }
            }
        }

        const stock = product.stock !== undefined && product.stock !== null
            ? parseInt(product.stock) : 999;
        return { stock };

    } catch (err) {
        console.error('[Stock] fetchProductStock hatasi:', err);
        return { stock: 999 };
    }
}

function showStockWarning(message) {
    let toast = document.getElementById('stock-warning-toast');

    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'stock-warning-toast';
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #e54d42;
            color: #fff;
            padding: 14px 20px;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            z-index: 99999;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            transform: translateX(120%);
            transition: transform 0.3s ease;
            max-width: 320px;
            line-height: 1.4;
        `;
        document.body.appendChild(toast);
    }

    toast.textContent = message;

    requestAnimationFrame(() => {
        toast.style.transform = 'translateX(0)';
    });

    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.style.transform = 'translateX(120%)';
    }, 4000);
}

// ==========================================
// MINI SEPET FONKSIYONLARI
// ==========================================

function openMiniCart() {
    const overlay = document.getElementById('mini-cart-overlay');
    const drawer = document.getElementById('mini-cart-drawer');
    if (!overlay || !drawer) return;
    overlay.classList.add('active');
    drawer.classList.add('active');
    document.body.classList.add('cart-open');
    document.body.style.overflow = 'hidden';
    updateMiniCartUI();
}

function closeMiniCart() {
    const overlay = document.getElementById('mini-cart-overlay');
    const drawer = document.getElementById('mini-cart-drawer');
    if (!overlay || !drawer) return;
    overlay.classList.remove('active');
    drawer.classList.remove('active');
    document.body.classList.remove('cart-open');
    document.body.style.overflow = '';
}

function updateMiniCartUI() {
    const cart = getCart();
    const emptyState = document.getElementById('cart-empty-state');
    const filledState = document.getElementById('cart-filled-state');
    const footer = document.getElementById('mini-cart-footer');
    if (!emptyState || !filledState || !footer) return;

    if (cart.length === 0) {
        emptyState.style.display = 'block';
        filledState.style.display = 'none';
        footer.style.display = 'none';
    } else {
        emptyState.style.display = 'none';
        filledState.style.display = 'block';
        footer.style.display = 'flex';

        let grandTotal = 0;
        let totalDiscount = 0;

        const html = cart.map(item => {
            const qty = item.quantity || 1;
            const currentPrice = Number(item.price) || 0;

            let originalPrice = Number(item.original_price) || Number(item.base_price) || Number(item.old_price) || currentPrice;
            if (!originalPrice || originalPrice <= 0) {
                originalPrice = currentPrice;
            }

            const itemCurrentTotal = currentPrice * qty;
            const itemOriginalTotal = originalPrice * qty;
            const itemDiscount = itemOriginalTotal - itemCurrentTotal;

            grandTotal += itemCurrentTotal;
            if (itemDiscount > 0) totalDiscount += itemDiscount;

            const itemId = item.cartItemId || generateCartItemId(item.id, item.variants);

            const isCalculatorItem = item.isM2 || item.isGardin;
            let variantDisplay = '';

            if (isCalculatorItem && item.size) {
                variantDisplay = item.size;
                if (item.isGardin && item.note && item.note.trim() !== '') {
                    variantDisplay += ' <span style="color:#888;font-size:12px;">📝 ' + escapeHtml(item.note) + '</span>';
                }
            } else {
                const colorDisplay = item.color ? ` / ${escapeHtml(item.color)}` : '';
                variantDisplay = escapeHtml(item.variants || 'Standart') + colorDisplay;
            }

            const deliveryText = String(item.delivery || '').toLowerCase().replace(/[–—]/g, '-');
            const isCustomOrder =
                Boolean(item.is_bestallningsvara) ||
                Boolean(item.is_custom_order) ||
                deliveryText.includes('4-8') ||
                deliveryText.includes('beställningsvara') ||
                deliveryText.includes('bestallningsvara') ||
                deliveryText.includes('özel sipariş') ||
                deliveryText.includes('ozel siparis');

            const miniCartStatusLabel = isCustomOrder ? 'Özel Sipariş' : 'Stokta';

            let priceHtml = '';
            if (itemDiscount > 0 && originalPrice > currentPrice) {
                priceHtml = `
                    <div class="price-stack">
                        <span class="original-price">${formatTryAmount(itemOriginalTotal)}</span>
                        <span class="discounted-price">${formatTryAmount(itemCurrentTotal)}</span>
                    </div>
                `;
            } else {
                priceHtml = `<span class="item-price">${formatTryAmount(itemCurrentTotal)}</span>`;
            }

            return `<div class="mini-cart-item" data-cart-item-id="${escapeHtml(itemId)}">
                <a href="${escapeHtml(item.url || '#')}" class="item-image-link">
                    <img src="${escapeHtml(item.image || '')}" alt="${escapeHtml(item.name || '')}" class="item-image" onerror="this.style.display='none'">
                </a>
                <div class="item-details-left">
                    <span class="item-name">${escapeHtml(item.name || 'Ürün')}</span>
                    <span class="item-variant">${variantDisplay}</span>
                    <span class="item-stock-status" style="font-size:12px;color:${isCustomOrder ? '#b45309' : '#15803d'};">${escapeHtml(miniCartStatusLabel)}</span>
                    <div class="quantity-control">
                        <button type="button" class="quantity-btn minus" data-cart-item-id="${escapeHtml(itemId)}" data-action="decrease">-</button>
                        <input type="text" class="quantity-input" value="${qty}" readonly>
                        <button type="button" class="quantity-btn plus" data-cart-item-id="${escapeHtml(itemId)}" data-action="increase">+</button>
                    </div>
                </div>
                <div class="item-price-right">
                    ${priceHtml}
                    <button type="button" class="remove-item-btn" data-cart-item-id="${escapeHtml(itemId)}">Kaldır</button>
                </div>
            </div>`;
        }).join('');

        filledState.innerHTML = html;

        const discountWrapper = document.getElementById('discount-wrapper');
        const discountAmount = document.getElementById('cart-total-discount');
        if (discountWrapper && discountAmount) {
            if (totalDiscount > 0) {
                discountWrapper.style.display = 'flex';
                discountAmount.textContent = '-' + formatTryAmount(totalDiscount);
            } else {
                discountWrapper.style.display = 'none';
            }
        }

        const grandTotalEl = document.getElementById('cart-grand-total');
        if (grandTotalEl) grandTotalEl.textContent = formatTryAmount(grandTotal);
    }
}

async function updateQuantity(cartItemId, change) {
    let cart = getCart();
    const parts = cartItemId.split('_');
    const productId = parts[0];
    const variantLabel = parts.slice(1).join('_').replace(/_/g, ' ');

    const item = findCartItem(cart, cartItemId, productId, variantLabel);
    if (!item) return;

    const currentQty = item.quantity || 1;
    const newQty = currentQty + change;

    if (change < 0) {
        if (newQty <= 0) {
            cart = filterCartItem(cart, cartItemId, productId, variantLabel);
            saveCart(cart);
            updateMiniCartUI();
            return;
        }
        item.quantity = newQty;
        saveCart(cart);
        updateMiniCartUI();
        return;
    }

    const btn = document.querySelector(`.quantity-btn.plus[data-cart-item-id="${cartItemId}"]`);
    if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
    }

    try {
        const stockVariantLabel = (item.isM2 || item.isGardin) && item.size
            ? item.size
            : (item.variants || variantLabel || 'Standart');

        const stockInfo = await fetchProductStock(productId, stockVariantLabel, item);
        const maxStock = stockInfo.stock;
        item.maxStock = maxStock;

        const totalNeeded = (item.isM2 && item.m2) ? newQty * parseFloat(item.m2) : newQty;

        if (totalNeeded > maxStock) {
            const maxAllowed = (item.isM2 && item.m2)
                ? Math.floor(maxStock / parseFloat(item.m2))
                : maxStock;
            const unitLabel = item.isM2 ? 'm²' : 'adet';
            showStockWarning(`"${item.name}" için stokta yalnızca ${maxStock} ${unitLabel} bulunuyor (en fazla ${maxAllowed} adet).`);
            return;
        }

        item.quantity = newQty;
        saveCart(cart);
        updateMiniCartUI();
    } catch (err) {
        console.error('[Stock] Stok kontrol hatasi:', err);
        showStockWarning('Stok durumu kontrol edilemedi. Lütfen tekrar deneyin.');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.style.opacity = '1';
        }
    }
}

function removeFromCart(cartItemId) {
    const parts = cartItemId.split('_');
    const productId = parts[0];
    const variantLabel = parts.slice(1).join('_').replace(/_/g, ' ');

    let cart = getCart();
    cart = filterCartItem(cart, cartItemId, productId, variantLabel);
    saveCart(cart);
    updateMiniCartUI();
}

function addProductToCart(productData) {
    let cart = getCart();
    const variantLabel = productData.variants || 'Standart';
    const cartItemId = generateCartItemId(productData.id, variantLabel);

    if (!productData.original_price) {
        productData.original_price = productData.price;
    }

    const existing = cart.find(i => i.cartItemId === cartItemId);
    if (existing) {
        existing.quantity = (existing.quantity || 1) + 1;
    } else {
        cart.push({
            ...productData,
            cartItemId,
            quantity: 1
        });
    }
    saveCart(cart);
    updateMiniCartUI();
    openMiniCart();
}

async function addSupabaseProductToCart(productId, variantSize) {
    try {
        const product = await supabaseGetOne('products', { id: 'eq.' + productId });
        if (!product) throw new Error('Urun bulunamadi');
        const variants = await supabaseGet('product_variants', { product_id: 'eq.' + productId });
        let displayPrice = product.discount_price || product.base_price || 0;
        let originalPrice = product.base_price || product.price || displayPrice;

        if (variantSize && variants.length > 0) {
            const variant = variants.find(v => v.size === variantSize);
            if (variant) {
                displayPrice = variant.discount_price || variant.price || displayPrice;
                originalPrice = variant.price || product.base_price || displayPrice;
            }
        }

        const variantLabel = variantSize || 'Standart';
        const cartItemId = generateCartItemId(product.id, variantLabel);

        const cartItem = {
            id: product.id,
            cartItemId,
            name: product.name,
            price: displayPrice,
            original_price: originalPrice,
            image: product.images && product.images[0] ? product.images[0] : '',
            variants: variantLabel,
            delivery: product.delivery_time || '3-7 iş günü',
            quantity: 1
        };

        let cart = getCart();
        const existing = cart.find(i => i.cartItemId === cartItemId);
        if (existing) {
            existing.quantity = (existing.quantity || 1) + 1;
        } else {
            cart.push(cartItem);
        }
        saveCart(cart);
        updateMiniCartUI();
        openMiniCart();
    } catch (error) {
        console.error('Urun ekleme hatasi:', error);
        alert('Ürün sepete eklenirken bir hata oluştu.');
    }
}

// ==========================================
// ARAMA FONKSIYONLARI
// ==========================================

let searchDebounceTimer = null;
let allProductsCache = [];
let isFetchingProducts = false;

function initSearch() {
    const input = document.getElementById('live-search-input');
    const results = document.getElementById('search-results-display');
    if (!input || input._searchInitialized) return;
    input._searchInitialized = true;

    input.addEventListener('input', (e) => {
        const query = e.target.value.trim();
        clearTimeout(searchDebounceTimer);
        if (query.length < 2) {
            if (results) results.style.display = 'none';
            return;
        }
        if (allProductsCache.length === 0 && !isFetchingProducts) {
            if (results) {
                results.innerHTML = '<div class="no-results-found">Ürünler yükleniyor...</div>';
                results.style.display = 'block';
            }
            fetchAllProductsForSearch().then(() => performSearch(query));
            return;
        }
        if (isFetchingProducts) {
            if (results) {
                results.innerHTML = '<div class="no-results-found">Ürünler yükleniyor...</div>';
                results.style.display = 'block';
            }
            return;
        }
        searchDebounceTimer = setTimeout(() => performSearch(query), 300);
    });

    input.addEventListener('focus', () => {
        if (allProductsCache.length === 0 && !isFetchingProducts) {
            fetchAllProductsForSearch();
        }
    });
}

function openSearchPopup() {
    const popup = document.getElementById('search-popup-overlay');
    const input = document.getElementById('live-search-input');
    const resultsDisplay = document.getElementById('search-results-display');
    if (!popup) return;

    document.body.classList.add('search-active');
    popup.classList.add('active');
    if (resultsDisplay) resultsDisplay.style.display = 'none';
    setTimeout(() => {
        if (input) {
            input.focus();
            if (allProductsCache.length === 0 && !isFetchingProducts) {
                fetchAllProductsForSearch();
            }
        }
    }, 150);
}

function closeSearchPopup() {
    const popup = document.getElementById('search-popup-overlay');
    const resultsDisplay = document.getElementById('search-results-display');
    if (!popup) return;
    popup.classList.remove('active');
    document.body.classList.remove('search-active');
    if (resultsDisplay) {
        resultsDisplay.style.display = 'none';
        resultsDisplay.innerHTML = '';
    }
    const input = document.getElementById('live-search-input');
    if (input) input.value = '';
}

async function fetchAllProductsForSearch() {
    if (!SUPABASE_URL || !SUPABASE_KEY || isFetchingProducts) return;
    isFetchingProducts = true;
    try {
        const data = await supabaseGet('products', { select: '*', active: 'eq.true' });
        if (!Array.isArray(data)) {
            allProductsCache = [];
            return;
        }
        allProductsCache = data.map(product => ({
            id: product.id,
            name: product.name || '',
            price: product.discount_price || product.base_price || 0,
            image: product.images && product.images[0] ? product.images[0] : '',
            category: product.category || '',
            url: '/urun/' + encodeURIComponent(product.slug || product.id)
        }));
    } catch (error) {
        console.error('[Search] Urun cache hatasi:', error);
        allProductsCache = [];
    } finally {
        isFetchingProducts = false;
    }
}

function performSearch(query) {
    const resultsDisplay = document.getElementById('search-results-display');
    if (!resultsDisplay) return;

    if (allProductsCache.length === 0) {
        resultsDisplay.innerHTML = '<div class="no-results-found">Şu an listelenecek ürün bulunamadı. Lütfen daha sonra tekrar deneyin.</div>';
        resultsDisplay.style.display = 'block';
        if (!isFetchingProducts) fetchAllProductsForSearch();
        return;
    }

    const lowerQuery = query.toLowerCase().trim();
    if (!lowerQuery) {
        resultsDisplay.style.display = 'none';
        return;
    }

    const filtered = allProductsCache.filter(product => {
        const nameMatch = product.name.toLowerCase().includes(lowerQuery);
        const catMatch = product.category.toLowerCase().includes(lowerQuery);
        return nameMatch || catMatch;
    });

    if (filtered.length === 0) {
        resultsDisplay.innerHTML = '<div class="no-results-found">"' + escapeHtml(query) + '" araması için ürün bulunamadı.</div>';
    } else {
        resultsDisplay.innerHTML = filtered.slice(0, 8).map(product => {
            let highlightedName = escapeHtml(product.name);
            const idx = product.name.toLowerCase().indexOf(lowerQuery);
            if (idx !== -1) {
                highlightedName = escapeHtml(product.name.substring(0, idx)) +
                    '<mark style="background:#ffeb3b;color:#000;padding:0 2px;">' +
                    escapeHtml(product.name.substring(idx, idx + query.length)) +
                    '</mark>' +
                    escapeHtml(product.name.substring(idx + query.length));
            }
            return `<a href="${escapeHtml(product.url)}" class="search-item-row">
                <div class="search-item-image">
                    <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" onerror="this.style.display='none'">
                </div>
                <div class="search-item-info">
                    <h4 class="search-item-title">${highlightedName}</h4>
                    <span class="search-item-price">${formatTryAmount(product.price)}</span>
                </div>
            </a>`;
        }).join('');
    }
    resultsDisplay.style.display = 'block';
}

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ==========================================
// MOBIL MENU FONKSIYONLARI
// ==========================================

function openMobileMenu() {
    const overlay = document.getElementById('mobile-menu-overlay');
    const drawer = document.getElementById('mobile-menu-drawer');
    if (overlay) overlay.classList.add('active');
    if (drawer) drawer.classList.add('active');
    document.body.classList.add('no-scroll');
    document.body.style.overflow = 'hidden';
}

function closeMobileMenu() {
    const overlay = document.getElementById('mobile-menu-overlay');
    const drawer = document.getElementById('mobile-menu-drawer');
    if (overlay) overlay.classList.remove('active');
    if (drawer) drawer.classList.remove('active');
    document.body.classList.remove('no-scroll');
    document.body.style.overflow = '';
}

// ==========================================
// HEADER SCROLL EFEKTI
// ==========================================

function initHeaderScroll() {
    const header = document.getElementById('main-header');
    if (!header) return;
    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    }, { passive: true });
}

// ==========================================
// EVENT LISTENERS - UNIFIED DELEGATION
// ==========================================

function initEventListeners() {
    if (window.__commonListenersInitialized) return;
    window.__commonListenersInitialized = true;

    initHeaderScroll();

    document.addEventListener('click', (e) => {
        if (e.target.closest('#open-mini-cart-btn, .cart-icon-wrapper, .fa-shopping-bag, .cart-trigger, [data-action="open-cart"], .header-cart-icon')) {
            e.preventDefault();
            openMiniCart();
            return;
        }
        if (e.target.closest('#close-mini-cart, .mini-cart-close')) {
            closeMiniCart();
            return;
        }
        if (e.target.closest('#open-mobile-menu-btn, .menu-toggle-btn, .mobile-menu-trigger, [data-action="open-menu"], .hamburger-btn')) {
            e.preventDefault();
            openMobileMenu();
            return;
        }
        if (e.target.closest('#close-mobile-menu, .mobile-close-btn')) {
            closeMobileMenu();
            return;
        }
        if (e.target.closest('#search-open-btn, .search-trigger, [data-action="open-search"], .header-search-icon, .fa-magnifying-glass, .fa-search')) {
            e.preventDefault();
            openSearchPopup();
            return;
        }
        if (e.target.closest('#close-search-popup')) {
            e.preventDefault();
            e.stopPropagation();
            closeSearchPopup();
            return;
        }
        if (e.target.id === 'mini-cart-overlay') {
            closeMiniCart();
            return;
        }
        if (e.target.id === 'mobile-menu-overlay') {
            closeMobileMenu();
            return;
        }
        if (e.target.id === 'search-popup-overlay') {
            closeSearchPopup();
            return;
        }

        const filledState = document.getElementById('cart-filled-state');
        if (filledState && filledState.contains(e.target)) {
            const removeBtn = e.target.closest('.remove-item-btn');
            const qtyBtn = e.target.closest('.quantity-btn');

            if (removeBtn) {
                const cartItemId = removeBtn.getAttribute('data-cart-item-id') || removeBtn.getAttribute('data-id');
                if (cartItemId) {
                    e.preventDefault();
                    e.stopPropagation();
                    removeFromCart(cartItemId);
                }
            } else if (qtyBtn) {
                const cartItemId = qtyBtn.getAttribute('data-cart-item-id') || qtyBtn.getAttribute('data-id');
                const action = qtyBtn.getAttribute('data-action');
                if (cartItemId && action) {
                    e.preventDefault();
                    e.stopPropagation();
                    updateQuantity(cartItemId, action === 'increase' ? 1 : -1);
                }
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeMiniCart();
            closeMobileMenu();
            closeSearchPopup();
        }
    });

    initSearch();
}

// ==========================================
// BREADCRUMB
// ==========================================

const COMMON_CATEGORY_TITLE_MAP = {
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

async function resolveCategoryBreadcrumbName(path) {
    const titleEl = document.getElementById('category-main-title');
    if (titleEl && titleEl.textContent.trim() && titleEl.textContent.trim() !== '---') {
        return titleEl.textContent.trim();
    }

    const cleanParts = path.split('/').filter(Boolean);
    const slug = cleanParts.length > 0 ? cleanParts[0].toLowerCase() : '';

    if (slug && COMMON_CATEGORY_TITLE_MAP[slug]) {
        return COMMON_CATEGORY_TITLE_MAP[slug];
    }

    if (slug && typeof CONFIG !== 'undefined' && CONFIG.SUPABASE && CONFIG.SUPABASE.URL && CONFIG.SUPABASE.ANON_KEY) {
        try {
            const url = new URL(`${CONFIG.SUPABASE.URL}/rest/v1/categories`);
            url.searchParams.append('select', 'name,slug');
            url.searchParams.append('slug', `eq.${slug}`);
            url.searchParams.append('active', 'eq.true');

            const res = await fetch(url, {
                headers: {
                    apikey: CONFIG.SUPABASE.ANON_KEY,
                    Authorization: `Bearer ${CONFIG.SUPABASE.ANON_KEY}`,
                    'Content-Type': 'application/json'
                }
            });

            if (res.ok) {
                const rows = await res.json();
                if (Array.isArray(rows) && rows.length > 0 && rows[0].name) {
                    return rows[0].name;
                }
            }
        } catch (err) {
            console.warn('[Breadcrumb] Kategori adı çekilemedi:', err);
        }
    }

    if (!slug) return 'Ürünler';
    return slug
        .replace(/-/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
}

function formatCommonSubCategoryLabel(subSlug) {
    if (!subSlug) return '';
    const cleaned = String(subSlug).replace(/[-_]+/g, ' ').trim();
    return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
}

async function initBreadcrumb() {
    if (window.innerWidth <= 768) return;

    const nav = document.getElementById('breadcrumb-nav');
    if (!nav) return;

    if (nav.innerHTML.trim() !== '' && nav.querySelector('ol') && !window.location.pathname.startsWith('/urun/')) {
        const activeItem = nav.querySelector('ol li.active');
        if (activeItem && activeItem.textContent.trim() && activeItem.textContent.trim() !== 'Ürünler') {
            return;
        }
    }

    const path = window.location.pathname;
    const crumbs = [{ name: 'Ana Sayfa', url: '/' }];
    const urlParams = new URLSearchParams(window.location.search);
    const subCategory = urlParams.get('kategori');

    const isCategoryPage = document.getElementById('category-main-title') !== null ||
        path.includes('kategori') ||
        (!path.startsWith('/urun/') &&
            !path.includes('wishlist') &&
            !path.includes('favoriler') &&
            path !== '/' &&
            path !== '/index.html');

    if (isCategoryPage) {
        const cleanParts = path.split('/').filter(Boolean);
        const catSlug = cleanParts.length > 0 ? cleanParts[0] : '';
        const catName = await resolveCategoryBreadcrumbName(path);
        const subLabel = formatCommonSubCategoryLabel(subCategory);

        if (subLabel) {
            crumbs.push({ name: catName, url: catSlug ? `/${encodeURIComponent(catSlug)}/` : '#' });
            crumbs.push({ name: subLabel, url: null });
        } else {
            crumbs.push({ name: catName, url: null });
        }
    } else if (path.startsWith('/urun/')) {
        return;
    } else if (path.includes('wishlist') || path.includes('favoriler')) {
        crumbs.push({ name: 'Favorilerim', url: null });
    }

    nav.classList.add('dekorist-breadcrumb');
    const partsHtml = crumbs.map((crumb, i) => {
        const isLast = i === crumbs.length - 1;
        if (isLast || !crumb.url) {
            return `<span class="breadcrumb-current" id="breadcrumb-current">${escapeHtml(crumb.name)}</span>`;
        }
        return `<a href="${escapeHtml(crumb.url)}">${escapeHtml(crumb.name)}</a>`;
    });

    nav.innerHTML = partsHtml.join(' <span class="sep" aria-hidden="true">›</span> ');
}

// ==========================================
// OTOMATIK BASLATMA
// ==========================================

window.__dkInitAllDone = false;

function initAll() {
    if (window.__dkInitAllDone) return;
    window.__dkInitAllDone = true;

    initEventListeners();
    initBadgesWithRetry();
    observeBadgeElements();
    initBreadcrumb();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
} else {
    initAll();
}

window.addEventListener('load', () => {
    const input = document.getElementById('live-search-input');
    if (input && !input._searchInitialized) {
        initSearch();
    }
    const nav = document.getElementById('breadcrumb-nav');
    if (nav) {
        initBreadcrumb();
    }
});

// ===== FOOTER MOBİL AKORDEON =====
document.addEventListener('DOMContentLoaded', function() {
    const accCol = document.querySelector('.acc-col');
    const accTrigger = document.querySelector('.acc-trigger');

    if (!accCol || !accTrigger) return;
    accCol.classList.remove('active');

    accTrigger.addEventListener('click', function() {
        if (window.innerWidth <= 768) {
            accCol.classList.toggle('active');
        }
    });
});

// ==========================================
// HEADER HIDE/SHOW ON SCROLL
// ==========================================

(function() {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const header = document.querySelector('.main-header');
    const topBar = document.querySelector('.top-bar');
    if (!header) return;

    let cachedTopBarHeight = topBar ? topBar.offsetHeight : 0;

    function refreshTopBarHeight() {
        cachedTopBarHeight = topBar ? topBar.offsetHeight : 0;
    }

    window.addEventListener('resize', refreshTopBarHeight, { passive: true });
    window.addEventListener('load', refreshTopBarHeight, { passive: true });

    function updateHeader() {
        const currentScrollY = window.scrollY;
        const topBarHeight = cachedTopBarHeight;

        if (currentScrollY > topBarHeight + 10) {
            if (currentScrollY > lastScrollY && currentScrollY > 50) {
                header.classList.add('hidden');
                header.classList.remove('visible');
            } else {
                header.classList.remove('hidden');
                header.classList.add('visible');
            }
        } else {
            header.classList.remove('hidden');
            header.classList.add('visible');
        }

        lastScrollY = currentScrollY;
        ticking = false;
    }

    window.addEventListener('scroll', function() {
        if (!ticking) {
            window.requestAnimationFrame(updateHeader);
            ticking = true;
        }
    }, { passive: true });
})();

// ============================================
// COOKIE CONSENT - KVKK / GDPR / ePrivacy (DEFERRED)
// ============================================

(function() {
    let ccInitialized = false;

    function loadCookieConsentOnce() {
        if (ccInitialized) return;
        ccInitialized = true;

        const ccCss = document.createElement('link');
        ccCss.rel = 'stylesheet';
        ccCss.href = 'https://cdn.jsdelivr.net/gh/orestbida/cookieconsent@3.0.1/dist/cookieconsent.css';
        document.head.appendChild(ccCss);

        const customCss = document.createElement('style');
        customCss.textContent = `
            #cc-main {
                --cc-font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
                --cc-bg: #ffffff;
                --cc-primary-color: #1a1a1a;
                --cc-secondary-color: #666666;
                --cc-btn-primary-bg: #1a1a1a;
                --cc-btn-primary-color: #ffffff;
                --cc-btn-primary-border-color: #1a1a1a;
                --cc-btn-primary-hover-bg: #333333;
                --cc-btn-secondary-bg: transparent;
                --cc-btn-secondary-color: #1a1a1a;
                --cc-btn-secondary-border-color: #c9a96e;
                --cc-btn-secondary-hover-bg: #fdf8f0;
                --cc-toggle-bg-on: #c9a96e;
                --cc-toggle-bg-off: #e5e5e5;
                --cc-toggle-knob-bg: #ffffff;
                --cc-modal-border-radius: 8px;
                --cc-btn-border-radius: 6px;
                --cc-overlay-bg: rgba(0, 0, 0, 0.4);
            }

            #cc-main .cm-wrapper {
                position: fixed !important;
                bottom: 0 !important;
                top: auto !important;
                left: 0 !important;
                right: 0 !important;
            }

            @media (max-width: 640px) {
                #cc-main .cm-wrapper {
                    padding: 10px !important;
                }
            }
        `;
        document.head.appendChild(customCss);

        const ccScript = document.createElement('script');
        ccScript.src = 'https://cdn.jsdelivr.net/gh/orestbida/cookieconsent@3.0.1/dist/cookieconsent.umd.js';
        ccScript.onload = initCookieConsent;
        document.head.appendChild(ccScript);
    }

    function initCookieConsent() {
        if (typeof CookieConsent === 'undefined') return;

        CookieConsent.run({
            categories: {
                necessary: { enabled: true, readOnly: true },
                analytics: { autoClear: { cookies: [{ name: /^_ga/ }, { name: '_gid' }] } },
                marketing: { autoClear: { cookies: [{ name: /^_fb/ }] } }
            },
            onFirstConsent: ({ cookie }) => {
                handleTrackingConsent(cookie.categories);
            },
            onChange: ({ cookie }) => {
                handleTrackingConsent(cookie.categories);
            },
            language: {
                default: 'tr',
                translations: {
                    tr: {
                        consentModal: {
                            title: 'Çerez Kullanımı',
                            description: 'Deneyiminizi iyileştirmek, site trafiğini analiz etmek ve size özel içerik/reklam sunmak için çerezler kullanıyoruz. <br><br><a href="/gizlilik-politikasi/" style="color:#555; text-decoration:underline; font-weight:400; font-size:13px; display:block; text-align:center; margin-bottom:4px;">Detaylı Bilgi</a>',
                            acceptAllBtn: 'Tümünü Kabul Et',
                            acceptNecessaryBtn: 'Yalnızca Zorunlu',
                            showPreferencesBtn: 'Ayarlar'
                        },
                        preferencesModal: {
                            title: 'Çerez Tercihleri',
                            acceptAllBtn: 'Tümünü Kabul Et',
                            acceptNecessaryBtn: 'Yalnızca Zorunlu',
                            savePreferencesBtn: 'Tercihleri Kaydet',
                            closeIconLabel: 'Kapat',
                            sections: [
                                {
                                    title: 'Gizliliğiniz Bizim İçin Önemli',
                                    description: 'Çerez tercihlerinizi aşağıdan yönetebilirsiniz. Zorunlu çerezler sitenin çalışması için gereklidir.'
                                },
                                {
                                    title: 'Zorunlu Çerezler',
                                    description: 'Web sitesinin temel işlevlerinin (sepet, oturum vb.) çalışması için gereklidir.',
                                    linkedCategory: 'necessary'
                                },
                                {
                                    title: 'Analitik ve İstatistik',
                                    description: 'Ziyaretçilerin siteyi nasıl kullandığını anlamamıza yardımcı olur.',
                                    linkedCategory: 'analytics'
                                },
                                {
                                    title: 'Pazarlama Çerezleri',
                                    description: 'İlgi alanlarınıza uygun kampanya ve reklamlar sunmak için kullanılır.',
                                    linkedCategory: 'marketing'
                                }
                            ]
                        }
                    }
                }
            }
        });
    }

    function handleTrackingConsent(categories) {
        if (!categories) return;
        if (categories.includes('analytics') && typeof loadGoogleAnalytics === 'function') {
            loadGoogleAnalytics();
        }
        if (categories.includes('marketing') && typeof loadFacebookPixel === 'function') {
            loadFacebookPixel();
        }
    }

    function scheduleCookieConsent() {
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(loadCookieConsentOnce, { timeout: 2000 });
        } else {
            setTimeout(loadCookieConsentOnce, 500);
        }
    }

    if (document.readyState === 'complete') {
        scheduleCookieConsent();
    } else {
        window.addEventListener('load', scheduleCookieConsent, { once: true });
    }
})();

// ============================================
// TRACKING - GA4 + Facebook Pixel (Koşullu)
// ============================================

function loadGoogleAnalytics() {
    if (window.gtagLoaded) return;
    window.gtagLoaded = true;

    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-GC40MGMLE1');

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-GC40MGMLE1';
    document.head.appendChild(script);
}

function loadFacebookPixel() {
    if (window.fbqLoaded) return;
    window.fbqLoaded = true;

    !function(f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function() {
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = !0;
        n.version = '2.0';
        n.queue = [];
        t = b.createElement(e);
        t.async = !0;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

    fbq('init', '1846119059653426');
    fbq('track', 'PageView');
}

// Yukarı çık butonu
(function() {
    const scrollBtn = document.createElement('button');
    scrollBtn.id = 'scrollTopBtn';
    scrollBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="18 15 12 9 6 15"></polyline>
      </svg>
    `;
    scrollBtn.title = 'Yukarı çık';
    scrollBtn.setAttribute('aria-label', 'Sayfanın en üstüne çık');

    document.body.appendChild(scrollBtn);

    scrollBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            scrollBtn.classList.add('visible');
        } else {
            scrollBtn.classList.remove('visible');
        }
    }, { passive: true });
})();