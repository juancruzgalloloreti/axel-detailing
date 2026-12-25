const DATA_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQZSUwEqvuh7OFlG5jC2bu3t3MMi8TE70Pj_c9KKOzFI1kME_DiexaG967IaTEXcBvVDgWcKIeQrUyR/pub?output=csv';
const WHATSAPP_NUMBER = '5491161992883';
const CART_KEY = 'axel-detailing-cart-v2';
const PAGE_SIZE = 24;

const fallback = [{
  id: 'catalogo-error',
  categoria: '',
  titulo: 'No se pudo cargar el catálogo',
  marca: 'AXEL',
  precio: '',
  precio_alternativo: '',
  detalle_alternativo: '',
  activo: 'si',
  descripcion: 'Probá recargar la página o abrirla desde un servidor local.'
}];

const money = n => {
  const value = parseAmount(n);
  return value === null
    ? ''
    : new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: 'ARS',
        maximumFractionDigits: 0
      }).format(value);
};

function parseAmount(input) {
  let s = String(input ?? '').trim().replace(/[^0-9,.-]/g, '');
  if (!s) return null;
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (comma >= 0) {
    s = /,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (dot >= 0 && /\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const value = Number(s);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function normalizeSearch(value) {
  return String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && text[i + 1] === '"' && quoted) {
      cell += '"';
      i++;
    } else if (c === '"') {
      quoted = !quoted;
    } else if ((c === ',' || c === ';') && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const aliases = {
    'id': 'id',
    'categoria': 'categoria',
    'producto': 'titulo',
    'titulo': 'titulo',
    'marca': 'marca',
    'precio ars': 'precio',
    'precio': 'precio',
    'precio anterior ars': 'precio_anterior',
    'precio anterior': 'precio_anterior',
    'descuento': 'descuento',
    'descuento %': 'descuento',
    'descripcion': 'descripcion',
    'imagen url': 'imagen',
    'imagen': 'imagen',
    'visible': 'activo',
    'activo': 'activo',
    'origen': 'origen',
    'presentacion': 'formato',
    'formato': 'formato',
    'precio por unidad ars': 'precio_alternativo',
    'precio alternativo': 'precio_alternativo',
    'detalle precio alternativo': 'detalle_alternativo',
    'detalle alternativo': 'detalle_alternativo'
  };

  const headers = (rows.shift() || []).map(value =>
    value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[()]/g, '').replace(/\s+/g, ' ')
  );

  return rows.map(values =>
    Object.fromEntries(
      headers
        .map((key, index) => [aliases[key] || key, (values[index] || '').trim()])
        .map(([key, value]) => [key, key === 'activo' ? (value.toLowerCase() === 'no' ? 'no' : 'si') : value])
    )
  );
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && item.key && item.title) : [];
  } catch {
    return [];
  }
}

let cart = readCart();
let visibleProductsRef = [];
let activeBrand = 'Todas';
let displayLimit = PAGE_SIZE;

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {}
  renderCart();
}

function optionLabel(product, alternate = false) {
  if (alternate) {
    const detail = product.detalle_alternativo || '';
    return /unidad/i.test(detail) ? 'Unidad' : (detail || 'Unidad');
  }
  if (product.formato && product.formato !== '-') return product.formato;
  if (/kit/i.test(product.titulo)) return 'Kit';
  if (/set/i.test(product.titulo)) return 'Set';
  if (/pack/i.test(product.titulo)) return 'Pack';
  return 'Producto';
}

/* Botones claros sin repetir nunca "Agregar producto" dos veces */
function purchaseButton(product, option, hasAlternate) {
  const isAlt = option === 'alternate';
  const rawPrice = isAlt ? product.precio_alternativo : product.precio;
  const priceText = money(rawPrice);

  let label = 'Agregar';
  if (hasAlternate) {
    if (isAlt) {
      label = priceText ? `Unidad · ${priceText}` : 'Agregar unidad';
    } else {
      const packName = /kit/i.test(product.titulo)
        ? 'Kit'
        : /set/i.test(product.titulo)
          ? 'Set'
          : 'Pack';
      label = priceText ? `${packName} · ${priceText}` : `Agregar ${packName.toLowerCase()}`;
    }
  }

  const cls = isAlt ? 'add-button add-button-alt' : 'add-button';
  return `<button type="button" class="${cls}" data-add-id="${escapeHtml(product.id)}" data-option="${option}" data-default-label="${escapeHtml(label)}"><span>${escapeHtml(label)}</span><b aria-hidden="true">+</b></button>`;
}

function brandDisplayName(raw) {
  const map = {
    'Vonix': 'Vonixx',
    'FULLCAR': 'Full Car',
    'MAQUINAS Y FOAMS': 'Máquinas y foams'
  };
  return map[raw] || raw;
}

function render(products) {
  visibleProductsRef = products.filter(product => product.activo.toLowerCase() !== 'no');

  const productsById = new Map(products.map(product => [String(product.id), product]));
  let cartImagesUpdated = false;
  cart = cart.map(item => {
    const image = item.image || productsById.get(String(item.id))?.imagen || '';
    if (image && !item.image) cartImagesUpdated = true;
    return image === item.image ? item : { ...item, image };
  });
  if (cartImagesUpdated) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }

  const heroCount = document.querySelector('#hero-count');
  if (heroCount && visibleProductsRef.length > 1) {
    heroCount.textContent = String(visibleProductsRef.length);
  }

  const categorySelect = document.querySelector('#category-filter');
  const categories = [...new Set(visibleProductsRef.map(p => p.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  categorySelect.innerHTML = '<option value="Todos">Todas las categorías</option>' +
    categories.map(cat => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');

  const brandChips = document.querySelector('#brand-chips');
  const brands = ['Todas', ...new Set(visibleProductsRef.map(p => p.marca).filter(Boolean))];
  brandChips.innerHTML = brands
    .map(b => `<button type="button" class="brand-chip${b === activeBrand ? ' active' : ''}" data-brand="${escapeHtml(b)}">${escapeHtml(brandDisplayName(b))}</button>`)
    .join('');

  const host = document.querySelector('#products');
  const search = document.querySelector('#product-search');
  const clearSearch = document.querySelector('#clear-search');
  const resultsCount = document.querySelector('#results-count');
  const moreWrap = document.querySelector('#catalog-more');
  const loadMoreBtn = document.querySelector('#load-more-btn');
  const loadAllBtn = document.querySelector('#load-all-btn');

  const getFiltered = () => {
    const category = categorySelect.value;
    const query = normalizeSearch(search.value);
    return visibleProductsRef.filter(product => {
      const brandMatch = activeBrand === 'Todas' || product.marca === activeBrand;
      const categoryMatch = category === 'Todos' || product.categoria === category;
      const searchable = normalizeSearch([product.titulo, product.marca, product.categoria, product.descripcion, product.formato].join(' '));
      return brandMatch && categoryMatch && (!query || searchable.includes(query));
    });
  };

  const draw = () => {
    const filtered = getFiltered();
    const shown = filtered.slice(0, displayLimit);

    resultsCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'producto' : 'productos'}`;

    host.innerHTML = shown.map(product => {
      const mainPrice = parseAmount(product.precio);
      const altPrice = parseAmount(product.precio_alternativo);
      const hasAlt = altPrice !== null;
      const title = escapeHtml(product.titulo);
      const metaBrand = escapeHtml(brandDisplayName(product.marca || product.categoria || 'AXEL'));
      const desc = escapeHtml(product.descripcion || product.formato || '');

      return `
        <article class="card">
          <div class="card-image">
            ${product.imagen
              ? `<img src="${escapeHtml(product.imagen)}" alt="${title}" loading="lazy">`
              : `<div class="image-placeholder">Sin foto</div>`}
            ${product.descuento ? `<span class="tag">-${escapeHtml(product.descuento)}%</span>` : ''}
          </div>
          <div class="card-body">
            <div class="card-meta"><span>${metaBrand}</span></div>
            <h3>${title}</h3>
            ${desc ? `<p class="card-desc">${desc}</p>` : ''}
            <div class="card-price-block">
              <div class="price">
                ${product.precio_anterior ? `<span class="old-price">${money(product.precio_anterior)}</span>` : ''}
                ${mainPrice === null ? 'Consultar' : money(mainPrice)}
              </div>
              ${hasAlt ? `<div class="alt-price">${escapeHtml(product.detalle_alternativo || 'Por unidad')}: ${money(altPrice)}</div>` : ''}
              <div class="card-actions">
                ${purchaseButton(product, 'main', hasAlt)}
                ${hasAlt ? purchaseButton(product, 'alternate', hasAlt) : ''}
              </div>
            </div>
          </div>
        </article>`;
    }).join('') || '<div class="empty">No encontramos productos con ese filtro. Probá limpiando la búsqueda.</div>';

    const remaining = filtered.length - shown.length;
    moreWrap.hidden = remaining <= 0;
    if (remaining > 0) {
      const nextBatch = Math.min(PAGE_SIZE, remaining);
      loadMoreBtn.textContent = `Ver ${nextBatch} más (${remaining} restantes)`;
    }
  };

  const setBrand = brand => {
    activeBrand = brand;
    displayLimit = PAGE_SIZE;
    categorySelect.value = 'Todos';
    brandChips.querySelectorAll('.brand-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.brand === activeBrand);
    });
    draw();
  };

  draw();

  categorySelect.addEventListener('change', () => {
    displayLimit = PAGE_SIZE;
    draw();
  });

  search.addEventListener('input', () => {
    clearSearch.hidden = !search.value;
    displayLimit = PAGE_SIZE;
    draw();
  });

  clearSearch.addEventListener('click', () => {
    search.value = '';
    clearSearch.hidden = true;
    displayLimit = PAGE_SIZE;
    search.focus();
    draw();
  });

  brandChips.addEventListener('click', event => {
    const btn = event.target.closest('[data-brand]');
    if (!btn) return;
    setBrand(btn.dataset.brand);
  });

  document.querySelector('#brand-shortcuts')?.addEventListener('click', event => {
    const btn = event.target.closest('[data-quick-filter]');
    if (!btn) return;
    const targetBrand = btn.dataset.quickFilter;
    if (brands.includes(targetBrand)) {
      setBrand(targetBrand);
    } else {
      search.value = targetBrand;
      clearSearch.hidden = false;
      displayLimit = PAGE_SIZE;
      draw();
    }
    document.querySelector('#tienda').scrollIntoView({ behavior: 'smooth' });
  });

  loadMoreBtn.addEventListener('click', () => {
    displayLimit += PAGE_SIZE;
    draw();
  });

  loadAllBtn.addEventListener('click', () => {
    displayLimit = Infinity;
    draw();
  });

  host.addEventListener('click', event => {
    const button = event.target.closest('[data-add-id]');
    if (!button) return;
    const product = visibleProductsRef.find(item => String(item.id) === button.dataset.addId);
    if (!product) return;

    const alternate = button.dataset.option === 'alternate';
    const price = parseAmount(alternate ? product.precio_alternativo : product.precio);
    const option = optionLabel(product, alternate);
    const key = `${product.id}:${button.dataset.option}`;
    const existing = cart.find(item => item.key === key);
    if (existing) {
      existing.quantity += 1;
      existing.image ||= product.imagen || '';
    } else {
      cart.push({ key, id: product.id, title: product.titulo, brand: brandDisplayName(product.marca || ''), option, price, image: product.imagen || '', quantity: 1 });
    }
    saveCart();

    const defaultLabel = button.dataset.defaultLabel || 'Agregar';
    button.classList.add('added');
    button.innerHTML = '<span>Agregado</span><b aria-hidden="true">✓</b>';
    window.setTimeout(() => {
      if (button.isConnected) {
        button.classList.remove('added');
        button.innerHTML = `<span>${escapeHtml(defaultLabel)}</span><b aria-hidden="true">+</b>`;
      }
    }, 900);
  });

  const sourceNote = document.querySelector('#source-note');
  if (sourceNote) {
    sourceNote.textContent = `${visibleProductsRef.length} productos disponibles en el catálogo.`;
  }

  renderCart();
}

function cartTotal() {
  return cart.every(item => item.price !== null)
    ? cart.reduce((total, item) => total + item.price * item.quantity, 0)
    : null;
}

function renderCart() {
  const host = document.querySelector('#cart-items');
  const empty = document.querySelector('#cart-empty');
  const summary = document.querySelector('#cart-summary');
  const form = document.querySelector('#checkout-form');
  const count = cart.reduce((total, item) => total + item.quantity, 0);

  const headerCount = document.querySelector('#cart-count');
  const floatingBtn = document.querySelector('#open-cart-floating');
  const floatingCount = document.querySelector('#cart-floating-count');

  headerCount.textContent = String(count);
  headerCount.hidden = count === 0;
  floatingCount.textContent = String(count);
  floatingBtn.hidden = count === 0;

  const total = cartTotal();
  host.innerHTML = cart.map(item => `
    <article class="cart-row">
      <div class="cart-product-image">
        ${item.image
          ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy">`
          : `<span aria-hidden="true">AXE</span>`}
      </div>
      <div class="cart-row-main">
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.brand)}${item.option ? ` · ${escapeHtml(item.option)}` : ''}</span>
        <b>${item.price === null ? 'Precio a confirmar' : money(item.price * item.quantity)}</b>
      </div>
      <div class="quantity-control">
        <button type="button" data-quantity="minus" data-key="${escapeHtml(item.key)}" aria-label="Quitar una unidad">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-quantity="plus" data-key="${escapeHtml(item.key)}" aria-label="Agregar una unidad">+</button>
        <button type="button" class="remove-item" data-quantity="remove" data-key="${escapeHtml(item.key)}" aria-label="Eliminar ${escapeHtml(item.title)}" title="Eliminar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v5m4-5v5"/></svg>
        </button>
      </div>
    </article>`).join('');

  empty.hidden = cart.length > 0;
  summary.hidden = cart.length === 0;
  form.hidden = cart.length === 0;
  document.querySelector('#cart-total').textContent = total === null ? 'A confirmar' : money(total);
}

function openCart() {
  document.querySelector('#cart-overlay').hidden = false;
  document.body.classList.add('cart-open');
  document.querySelector('#close-cart').focus();
}

function closeCart() {
  document.querySelector('#cart-overlay').hidden = true;
  document.body.classList.remove('cart-open');
  document.querySelector('#open-cart').focus();
}

document.querySelector('#open-cart').addEventListener('click', openCart);
document.querySelector('#open-cart-floating').addEventListener('click', openCart);
document.querySelector('#close-cart').addEventListener('click', closeCart);
document.querySelector('#cart-overlay').addEventListener('click', event => {
  if (event.target.id === 'cart-overlay') closeCart();
});

document.querySelector('#cart-items').addEventListener('click', event => {
  const button = event.target.closest('[data-quantity]');
  if (!button) return;
  const item = cart.find(entry => entry.key === button.dataset.key);
  if (!item) return;
  if (button.dataset.quantity === 'remove' || (button.dataset.quantity === 'minus' && item.quantity <= 1)) {
    cart = cart.filter(entry => entry.key !== item.key);
  } else if (button.dataset.quantity === 'minus') {
    item.quantity -= 1;
  } else {
    item.quantity += 1;
  }
  saveCart();
});

document.querySelector('#checkout-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!cart.length) return;
  const details = new FormData(event.currentTarget);
  const name = String(details.get('nombre') || '').trim();
  if (!name) {
    event.currentTarget.elements.nombre.focus();
    return;
  }
  const lines = [
    'Hola AXEL, quiero hacer este pedido:',
    '',
    ...cart.map(item => `• ${item.title}${item.option ? ` (${item.option})` : ''} × ${item.quantity} — ${item.price === null ? 'precio a confirmar' : money(item.price * item.quantity)}`),
    '',
    `Total: ${cartTotal() === null ? 'a confirmar' : money(cartTotal())}`,
    '',
    `Nombre: ${name}`,
    `Forma de pago: ${details.get('pago') || 'A coordinar'}`
  ];
  const note = String(details.get('nota') || '').trim();
  if (note) lines.push(`Nota: ${note}`);
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
  // With the `noopener` window feature browsers return `null` even when the
  // new tab opened successfully. Open first, then sever the opener reference;
  // only navigate this tab if the browser actually blocked the popup.
  const popup = window.open(url, '_blank');
  if (popup) popup.opener = null;
  else window.location.href = url;
});

/* Menú móvil */
const menuToggle = document.querySelector('#menu-toggle');
const mobileNav = document.querySelector('#mobile-nav');
if (menuToggle && mobileNav) {
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    mobileNav.hidden = open;
  });
  mobileNav.addEventListener('click', event => {
    if (event.target.tagName === 'A') {
      menuToggle.setAttribute('aria-expanded', 'false');
      mobileNav.hidden = true;
    }
  });
}

/* Lightbox para fotos del local */
const lightbox = document.querySelector('#lightbox');
const lightboxImg = document.querySelector('#lightbox-img');
const lightboxCaption = document.querySelector('#lightbox-caption');
const closeLightbox = () => {
  if (!lightbox) return;
  lightbox.hidden = true;
  lightboxImg.src = '';
  document.body.classList.remove('cart-open');
};

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-lightbox]');
  if (!trigger || !lightbox) return;
  lightboxImg.src = trigger.dataset.lightbox;
  lightboxImg.alt = trigger.dataset.caption || 'AXEL Detailing';
  lightboxCaption.textContent = trigger.dataset.caption || '';
  lightbox.hidden = false;
  document.body.classList.add('cart-open');
});

document.querySelector('#lightbox-close')?.addEventListener('click', closeLightbox);
lightbox?.addEventListener('click', event => {
  if (event.target === lightbox) closeLightbox();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (lightbox && !lightbox.hidden) closeLightbox();
  else if (!document.querySelector('#cart-overlay').hidden) closeCart();
});

async function init() {
  try {
    const response = await fetch(DATA_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('No se pudo leer el catálogo');
    const products = parseCSV(await response.text());
    render(products);
  } catch {
    render(fallback);
    const note = document.querySelector('#source-note');
    if (note) note.textContent = 'No se pudo leer el catálogo en este momento. Probá recargar la página.';
  }
}

init();
