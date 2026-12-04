/**
 * logica-registro-calzado.js  (version: event delegation ONLY)
 * Modal form to register footwear (3 levels: product → variant (color) → item (size)).
 *
 * Identifiers, HTML ids, CSS class names and data-attributes are all in English
 * (the contract with inventario.html and styles.css). Only user-facing texts are in Spanish.
 *
 * Key design decisions:
 * - Prices always live per size (purchase_price / sale_price on each item).
 * - "Mismo precio para todas" (#samePriceRow) is a model-level shortcut that writes
 *   the same value into every size row of every color without re-rendering the cards.
 * - One listener per event type on #colorList (delegated); #btnApplySamePrice uses
 *   a normal listener since it is outside #colorList.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

/** Default visible size range (chips shown without expanding). */
const VISIBLE_SIZE_MIN = 35;
const VISIBLE_SIZE_MAX = 44;

/**
 * Full size range (visible when expanding with "Ver más tallas").
 * The half size of the maximum (FULL_SIZE_MAX + 0.5) is not offered.
 */
const FULL_SIZE_MIN = 20;
const FULL_SIZE_MAX = 45;

/** Every whole size of the full range. */
const WHOLE_SIZES = Array.from({ length: FULL_SIZE_MAX - FULL_SIZE_MIN + 1 }, (_, index) => index + FULL_SIZE_MIN);

/** Fields of a size item that are edited from the table. */
const TABLE_FIELDS = ['stock', 'buy', 'sell', 'barcode'];

const CATEGORIES = [
    { id: 1, name: 'Deportivo' },
    { id: 2, name: 'Casual' },
    { id: 3, name: 'Formal' },
    { id: 4, name: 'Sandalia' },
    { id: 5, name: 'Bota' },
    { id: 6, name: 'Infantil' },
];

// ─── Category filter and pagination ───────────────────────────────────────────

const PAGE_SIZE = 5;
let currentPage = 1;

const categoryFilter = document.getElementById('categoryFilter');
const prevPageButton = document.getElementById('btnPrevPage');
const nextPageButton = document.getElementById('btnNextPage');

categoryFilter.append(...CATEGORIES.map(category => new Option(category.name)));
categoryFilter.addEventListener('change', () => goToPage(1));
prevPageButton.addEventListener('click', () => goToPage(currentPage - 1));
nextPageButton.addEventListener('click', () => goToPage(currentPage + 1));

function goToPage(page) {
    currentPage = page;
    renderTablePage();
}

/** Shows only the rows of the current page among those matching the selected category. */
function renderTablePage() {
    const rows = [...document.querySelectorAll('.table-section tbody tr')];
    const matches = rows.filter(row => !categoryFilter.value || row.cells[1].textContent.trim() === categoryFilter.value);
    const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    currentPage = Math.min(currentPage, totalPages);
    const visible = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    rows.forEach(row => row.hidden = !visible.includes(row));
    document.getElementById('pageInfo').textContent = `Página ${currentPage} de ${totalPages}`;
    prevPageButton.disabled = currentPage === 1;
    nextPageButton.disabled = currentPage === totalPages;
}

// ─── Form state ───────────────────────────────────────────────────────────────

/**
 * @typedef {{
 *   id: string,
 *   color: string,
 *   imageFile: File|null,
 *   imagePreview: string|null,
 *   sizes: Record<string, { stock: string, buy: string, sell: string, barcode: string }>,
 *   isExpanded: boolean
 * }} Variant
 *
 * @typedef {{
 *   name: string,
 *   categoryId: number|null,
 *   variants: Variant[]
 * }} FormState
 */

/** @type {FormState} */
let formState = createInitialState();

let currentMode = 'create';    // 'create' | 'view' | 'edit'
let currentProduct = null;     // product object from the JSON / products array, or null
let initialSnapshot = '';      // JSON snapshot of the form state at open/save time
let confirmAction = closeModal; // function to call when the user confirms discard

function createInitialState() {
    return {
        name: '',
        categoryId: null,
        variants: [createVariant()],
    };
}

function createVariant() {
    return {
        id: crypto.randomUUID(),
        color: '',
        imageFile: null,
        imagePreview: null,
        sizes: {},
        isExpanded: false,
    };
}

function findVariant(variantId) {
    return formState.variants.find(variant => variant.id === variantId);
}

// ─── Barcode generation (simulated EAN-13) ────────────────────────────────────

/** Valid EAN-13: 12 random digits + check digit. */
function generateEan13() {
    const digits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10));
    const weightedSum = digits.reduce((sum, digit, index) => sum + (index % 2 === 0 ? digit : digit * 3), 0);
    const checkDigit = (10 - (weightedSum % 10)) % 10;
    return [...digits, checkDigit].join('');
}

/** Returns an EAN-13 that is not already used in the form. */
function generateUniqueBarcode() {
    return generateBarcodeAvoiding(collectUsedBarcodes());
}

/** Returns an EAN-13 that is not in `usedBarcodes` (the caller adds it to the set when looping). */
function generateBarcodeAvoiding(usedBarcodes) {
    let barcode;
    do { barcode = generateEan13(); } while (usedBarcodes.has(barcode));
    return barcode;
}

/** Collects every barcode currently in the form state. */
function collectUsedBarcodes() {
    const barcodes = new Set();
    for (const variant of formState.variants) {
        for (const item of Object.values(variant.sizes)) {
            if (item.barcode) barcodes.add(item.barcode);
        }
    }
    return barcodes;
}

// ─── Size formatting ──────────────────────────────────────────────────────────

/** Canonical string "36.5" → display label "36½". */
function formatSizeLabel(size) {
    if (String(size).endsWith('.5')) {
        return `${parseInt(size)}½`;
    }
    return String(size);
}

/** Sorts sizes numerically. */
function sortSizes(sizes) {
    return [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b));
}

// ─── DOM references ───────────────────────────────────────────────────────────

const modalOverlay = document.getElementById('footwearModalOverlay');
const closeModalButton = document.getElementById('footwearModalClose');
const openModalButton = document.getElementById('btnAddProduct');
const colorList = document.getElementById('colorList');
const addColorButton = document.getElementById('btnAddColor');
const summaryElement = document.getElementById('formSummary');
const errorListElement = document.getElementById('errorList');
const errorItemsElement = document.getElementById('errorListItems');
const saveButton = document.getElementById('btnSaveFootwear');
const toastContainer = document.getElementById('toastContainer');

// "Mismo precio para todas" — model-level shortcut
const samePriceRow = document.getElementById('samePriceRow');
const samePurchasePriceInput = document.getElementById('samePurchasePrice');
const sameSalePriceInput = document.getElementById('sameSalePrice');
const applysamePriceButton = document.getElementById('btnApplySamePrice');

// Discard-confirmation mini-modal
const confirmOverlay = document.getElementById('confirmOverlay');
const confirmKeepEditingButton = document.getElementById('confirmKeepEditing');
const confirmDiscardButton = document.getElementById('confirmDiscard');

// ─── Open / close modal ───────────────────────────────────────────────────────

let elementFocusedBeforeOpen = null; // button that opened the modal, to give the focus back

function openModal() {
    currentMode = 'create';
    currentProduct = null;
    document.querySelector('.footwear-modal').dataset.mode = 'create';
    elementFocusedBeforeOpen = document.activeElement;
    formState = createInitialState();

    // Clear the same-price inputs every time the modal opens
    if (samePurchasePriceInput) samePurchasePriceInput.value = '';
    if (sameSalePriceInput) sameSalePriceInput.value = '';

    renderEntireForm();
    modalOverlay.classList.add('active');
    // Initial focus on the model name
    requestAnimationFrame(() => {
        document.getElementById('modelName')?.focus();
    });
    document.addEventListener('keydown', trapFocus);
    applyModeToModal();
}

function mapProductToFormState(product) {
    const variants = product.variants.map(serverVariant => {
        const variant = createVariant();
        variant.color = serverVariant.color;
        variant.serverId = serverVariant.id;
        variant.imagePreview = serverVariant.image_url;
        variant.originalImageUrl = serverVariant.image_url;
        for (const item of serverVariant.items) {
            variant.sizes[item.size] = {
                stock: String(item.stock),
                buy: String(item.purchase_price),
                sell: String(item.sale_price),
                barcode: item.barcode,
                serverId: item.id,
                originalStock: item.stock,
            };
        }
        return variant;
    });
    return { name: product.name, categoryId: product.category_id, variants };
}

function openModalWithProduct(product, mode, trigger) {
    elementFocusedBeforeOpen = trigger;
    currentMode = mode;
    currentProduct = product;
    document.querySelector('.footwear-modal').dataset.mode = mode;
    formState = mapProductToFormState(product);

    // Clear the same-price inputs every time the modal opens
    if (samePurchasePriceInput) samePurchasePriceInput.value = '';
    if (sameSalePriceInput) sameSalePriceInput.value = '';

    renderEntireForm();
    modalOverlay.classList.add('active');
    requestAnimationFrame(() => {
        const focusTarget = currentMode === 'view' ? 'btnSwitchToEdit' : 'modelName';
        document.getElementById(focusTarget)?.focus();
    });
    document.addEventListener('keydown', trapFocus);
    applyModeToModal();
    initialSnapshot = getFormSnapshot();
}

function getFormSnapshot() {
    return JSON.stringify({
        name: document.getElementById('modelName')?.value ?? '',
        categoryId: document.getElementById('modelCategory')?.value ?? '',
        variants: formState.variants.map(variant => ({
            color: variant.color,
            imagePreview: variant.imagePreview,
            sizes: Object.fromEntries(
                Object.entries(variant.sizes).map(([size, item]) => [
                    size,
                    { stock: item.stock, buy: item.buy, sell: item.sell, barcode: item.barcode },
                ])
            ),
        })),
    });
}

function openConfirm({ title, text, keepLabel, okLabel, onOk }) {
    document.querySelector('#confirmOverlay h4').textContent = title;
    document.querySelector('#confirmOverlay p').textContent = text;
    confirmKeepEditingButton.textContent = keepLabel;
    confirmDiscardButton.textContent = okLabel;
    confirmAction = onOk;
    confirmOverlay.classList.add('active');
    confirmDiscardButton.focus();
}

function requestCloseModal() {
    if (currentMode === 'view') { closeModal(); return; }
    if (formHasData()) {
        const isEdit = currentMode === 'edit';
        openConfirm({
            title: isEdit ? '¿Descartar los cambios?' : '¿Descartar el registro?',
            text: isEdit ? 'Perderás los cambios que no has guardado.' : 'Perderás todos los datos ingresados. Esta acción no se puede deshacer.',
            keepLabel: 'Seguir editando',
            okLabel: 'Sí, descartar',
            onOk: closeModal,
        });
    } else {
        closeModal();
    }
}

function closeModal() {
    modalOverlay.classList.remove('active');
    confirmOverlay.classList.remove('active');
    document.removeEventListener('keydown', trapFocus);
    elementFocusedBeforeOpen?.focus();
}

function formHasData() {
    if (currentMode === 'edit') return getFormSnapshot() !== initialSnapshot;
    const modelName = document.getElementById('modelName')?.value.trim();
    if (modelName) return true;
    for (const variant of formState.variants) {
        if (variant.color || Object.keys(variant.sizes).length > 0) return true;
    }
    return false;
}

// ─── Focus trap (accessibility) ───────────────────────────────────────────────

function trapFocus(event) {
    if (event.key === 'Escape') {
        requestCloseModal();
        return;
    }
    if (event.key !== 'Tab') return;

    // Pick the outermost visible dialog
    const activeDialog = confirmOverlay.classList.contains('active') ? confirmOverlay : modalOverlay;
    const focusableElements = [...activeDialog.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
    )];

    if (focusableElements.length === 0) return;
    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    if (event.shiftKey) {
        if (document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
    } else {
        if (document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
}

// ─── "Mismo precio para todas" visibility ─────────────────────────────────────

/**
 * Shows or hides #samePriceRow depending on whether the model has at least one size
 * across all its colors. Called wherever the total size count may change.
 */
function updateSamePriceRowVisibility() {
    if (!samePriceRow) return;
    const hasSizes = formState.variants.some(variant => Object.keys(variant.sizes).length > 0);
    samePriceRow.style.display = hasSizes ? 'flex' : 'none';
}

// ─── Footer summary ───────────────────────────────────────────────────────────

function updateSummary() {
    let sizeCount = 0;
    let pairCount = 0;
    const colorCount = formState.variants.length;
    for (const variant of formState.variants) {
        const items = Object.values(variant.sizes);
        sizeCount += items.length;
        pairCount += items.reduce((sum, item) => sum + (parseInt(item.stock) || 0), 0);
    }
    summaryElement.innerHTML =
        `<strong>${colorCount}</strong> color${colorCount !== 1 ? 'es' : ''} · ` +
        `<strong>${sizeCount}</strong> talla${sizeCount !== 1 ? 's' : ''} · ` +
        `<strong>${pairCount}</strong> par${pairCount !== 1 ? 'es' : ''}`;
    updateSamePriceRowVisibility();
}

// ─── Full render ──────────────────────────────────────────────────────────────

function renderEntireForm() {
    // Sync model fields
    const nameInput = document.getElementById('modelName');
    const categorySelect = document.getElementById('modelCategory');

    if (nameInput) nameInput.value = formState.name;
    if (categorySelect) categorySelect.value = formState.categoryId ?? '';

    renderAllColorCards();
    hideErrors();
    updateSummary();
}

function renderAllColorCards() {
    colorList.innerHTML = '';
    for (const variant of formState.variants) {
        colorList.appendChild(createColorCard(variant));
    }
}

// ─── Color card (markup only: events are handled by the delegated listeners) ──

function createColorCard(variant) {
    const card = document.createElement('div');
    card.className = 'color-card';
    card.dataset.variantId = variant.id;

    card.innerHTML = `
        <div class="color-card-header">
            <!-- Photo -->
            <button type="button" class="color-photo-btn" aria-label="Subir foto del color"
                data-action="pick-photo" data-variant-id="${variant.id}">
                ${variant.imagePreview
                    ? `<img src="${variant.imagePreview}" alt="Vista previa">`
                    : `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                            stroke-linejoin="round">
                            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3L14.5 4z"/>
                            <circle cx="12" cy="13" r="3"/>
                        </svg>`}
            </button>
            <input type="file" accept="image/*" class="color-photo-input"
                id="photo-${variant.id}" data-field="photo" data-variant-id="${variant.id}">

            <!-- Color name -->
            <input type="text" class="color-name-input" placeholder="Nombre del color (ej: Negro / Rojo)"
                value="${variant.color}" aria-label="Nombre del color"
                data-field="color" data-variant-id="${variant.id}">

            <!-- Actions -->
            <div class="color-actions">
                <button type="button" class="btn-icon-sm" title="Duplicar color"
                    aria-label="Duplicar color" data-action="duplicate-color" data-variant-id="${variant.id}">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                        stroke-linejoin="round">
                        <rect x="8" y="8" width="13" height="13" rx="2" ry="2"/>
                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
                    </svg>
                </button>
                <button type="button" class="btn-icon-sm danger" title="Quitar color"
                    aria-label="Quitar color" data-action="remove-color" data-variant-id="${variant.id}"
                    ${variant.serverId ? 'hidden' : ''}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                        stroke-linejoin="round">
                        <path d="M18 6L6 18"/><path d="M6 6l12 12"/>
                    </svg>
                </button>
            </div>
        </div>

        <div class="color-card-body">
            ${renderSizeSelector(variant)}
            ${renderSizeTable(variant)}
        </div>
    `;

    return card;
}

// ─── Size selector ────────────────────────────────────────────────────────────

/**
 * True if any selected size is outside the visible range (VISIBLE_SIZE_MIN–VISIBLE_SIZE_MAX).
 * In that case the rows must be shown expanded so no selected size stays hidden.
 * @param {Set<string>} selectedSizes
 */
function hasSizesOutsideVisibleRange(selectedSizes) {
    for (const size of selectedSizes) {
        const wholePart = Math.floor(parseFloat(size));
        if (wholePart < VISIBLE_SIZE_MIN || wholePart > VISIBLE_SIZE_MAX) return true;
    }
    return false;
}

function renderSizeSelector(variant) {
    const selectedSizes = new Set(Object.keys(variant.sizes));

    // Auto-expand when there are sizes outside the visible range; also honors the manual toggle.
    const isExpanded = variant.isExpanded || hasSizesOutsideVisibleRange(selectedSizes);

    const wholeSizesToShow = WHOLE_SIZES.filter(size =>
        isExpanded ? true : (size >= VISIBLE_SIZE_MIN && size <= VISIBLE_SIZE_MAX)
    );
    // The half size of the full maximum (FULL_SIZE_MAX + 0.5) is not offered
    const halfSizeBasesToShow = WHOLE_SIZES.filter(size =>
        isExpanded ? size < FULL_SIZE_MAX : (size >= VISIBLE_SIZE_MIN && size <= VISIBLE_SIZE_MAX)
    );

    // Row 1: whole-size chips (independent)
    const wholeChips = wholeSizesToShow.map(size => {
        const key = String(size);
        const isActive = selectedSizes.has(key);
        const isLocked = isActive && !!variant.sizes[key]?.serverId;
        return `<button type="button" class="size-chip"
            aria-pressed="${isActive}" data-action="${isLocked ? '' : 'toggle-size'}" data-variant-id="${variant.id}" data-size="${key}"
            ${isLocked ? 'disabled aria-disabled="true"' : ''}
            aria-label="Talla ${key}">${key}</button>`;
    }).join('');

    // Row 2: half-size chips (fully independent from the whole sizes)
    const halfChips = halfSizeBasesToShow.map(size => {
        const key = `${size}.5`;
        const isActive = selectedSizes.has(key);
        const isLocked = isActive && !!variant.sizes[key]?.serverId;
        return `<button type="button" class="size-chip"
            aria-pressed="${isActive}" data-action="${isLocked ? '' : 'toggle-size'}" data-variant-id="${variant.id}" data-size="${key}"
            ${isLocked ? 'disabled aria-disabled="true"' : ''}
            aria-label="Talla ${size} y medio">${formatSizeLabel(key)}</button>`;
    }).join('');

    // Expand / collapse button
    const expandButton = `<button type="button" class="btn-show-more-sizes"
        data-action="toggle-expanded" data-variant-id="${variant.id}" aria-expanded="${isExpanded}">
        ${isExpanded ? 'Ver menos tallas' : 'Ver más tallas'}
    </button>`;

    // Range controls: selects with the full range
    const fromOptions = WHOLE_SIZES.map(size =>
        `<option value="${size}" ${size === VISIBLE_SIZE_MIN ? 'selected' : ''}>${size}</option>`
    ).join('');
    const toOptions = WHOLE_SIZES.map(size =>
        `<option value="${size}" ${size === VISIBLE_SIZE_MAX ? 'selected' : ''}>${size}</option>`
    ).join('');

    return `
        <div class="sizes-selector">
            <div class="sizes-row-group" role="group" aria-label="Tallas enteras">
                <span class="sizes-row-label">Tallas enteras</span>
                <div class="sizes-grid">${wholeChips}</div>
            </div>
            <div class="sizes-row-group" role="group" aria-label="Medias tallas">
                <span class="sizes-row-label">Medias tallas</span>
                <div class="sizes-grid sizes-grid">${halfChips}</div>
            </div>
            ${expandButton}
            <div class="size-range">
                <label for="range-from-${variant.id}">Desde</label>
                <select id="range-from-${variant.id}" data-range-from>${fromOptions}</select>
                <label for="range-to-${variant.id}">hasta</label>
                <select id="range-to-${variant.id}" data-range-to>${toOptions}</select>
                <label class="half-sizes-check">
                    <input type="checkbox" data-range-include-halves> con medias tallas
                </label>
                <button type="button" class="btn-apply-range" data-action="apply-range"
                    data-variant-id="${variant.id}">
                    Aplicar rango
                </button>
            </div>
        </div>`;
}

// ─── Size table ───────────────────────────────────────────────────────────────

/**
 * Renders the size table for a color card.
 * Always shows columns: Talla, Stock, Compra, Venta, Código de barras.
 */
function renderSizeTable(variant) {
    const sortedSizes = sortSizes(Object.keys(variant.sizes));
    if (sortedSizes.length === 0) return '';

    const headers = `<th>Talla</th><th>Stock</th><th>Compra</th><th>Venta</th><th>Código de barras</th>`;

    const rows = sortedSizes.map(size => {
        const item = variant.sizes[size];
        return `<tr>
            <td><span class="size-tag">${formatSizeLabel(size)}</span></td>
            <td><input type="number" class="table-input" value="${item.stock}"
                    placeholder="0" min="0" step="1"
                    aria-label="Stock talla ${formatSizeLabel(size)}"
                    data-field="stock" data-variant-id="${variant.id}" data-size="${size}"></td>
            <td><input type="number" class="table-input" value="${item.buy}"
                    placeholder="0" min="0" step="1"
                    aria-label="Precio compra talla ${formatSizeLabel(size)}"
                    data-field="buy" data-variant-id="${variant.id}" data-size="${size}"></td>
            <td><input type="number" class="table-input" value="${item.sell}"
                    placeholder="0" min="0" step="1"
                    aria-label="Precio venta talla ${formatSizeLabel(size)}"
                    data-field="sell" data-variant-id="${variant.id}" data-size="${size}"></td>
            <td><input type="text" class="table-input" value="${item.barcode}"
                    placeholder="Código de barras"
                    aria-label="Código de barras talla ${formatSizeLabel(size)}"
                    data-field="barcode" data-variant-id="${variant.id}" data-size="${size}"
                    maxlength="50" ${item.serverId ? 'readonly' : ''}></td>
        </tr>`;
    }).join('');

    // "Same stock for all" control (per color)
    const sameStockRow = `
        <div class="same-stock-row">
            <span>Mismo stock para todas:</span>
            <input type="number" placeholder="0" min="0" step="1"
                id="same-stock-value-${variant.id}" aria-label="Valor de stock para todas las tallas">
            <button type="button" data-action="apply-same-stock" data-variant-id="${variant.id}">Aplicar</button>
        </div>`;

    return `
        ${sameStockRow}
        <div class="sizes-table-wrapper">
            <table class="sizes-table" aria-label="Tallas y stock de este color">
                <thead><tr>${headers}</tr></thead>
                <tbody>${rows}</tbody>
            </table>
        </div>`;
}

// ─── Re-render one card ───────────────────────────────────────────────────────

function rerenderCard(variantId) {
    const variant = findVariant(variantId);
    if (!variant) return;
    const existingCard = getCardElement(variantId);
    if (!existingCard) return;
    // No listeners to re-attach: the delegated ones on #colorList keep working.
    colorList.replaceChild(createColorCard(variant), existingCard);
    applyModeToModal();
    updateSummary();
}

function getCardElement(variantId) {
    return colorList.querySelector(`.color-card[data-variant-id="${variantId}"]`);
}

function getColorNameInput(variantId) {
    return colorList.querySelector(`[data-field="color"][data-variant-id="${variantId}"]`);
}

// ─── Event delegation: one listener per event type for the whole color list ───

/** Buttons: dispatches by `data-action`. */
function handleColorListClick(event) {
    const actionElement = event.target.closest('[data-action]');
    if (!actionElement || !colorList.contains(actionElement)) return;

    const { action, variantId, size } = actionElement.dataset;
    const variant = findVariant(variantId);
    if (!variant) return;

    switch (action) {
        case 'pick-photo':
            document.getElementById(`photo-${variantId}`).click();
            break;
        case 'duplicate-color':
            duplicateVariant(variantId);
            break;
        case 'remove-color':
            removeVariant(variantId);
            break;
        case 'toggle-size':
            toggleSize(variantId, size);
            break;
        case 'toggle-expanded':
            variant.isExpanded = !variant.isExpanded;
            rerenderCard(variantId);
            break;
        case 'apply-range':
            applySizeRange(variantId, getCardElement(variantId));
            break;
        case 'apply-same-stock':
            applySameStock(variantId);
            break;
    }
}

/** Color name: updates the state while typing. */
function handleColorListInput(event) {
    const { field, variantId } = event.target.dataset;
    if (field !== 'color') return;
    const variant = findVariant(variantId);
    if (variant) variant.color = event.target.value;
}

/** Table inputs and photo input: dispatches by `data-field`. */
function handleColorListChange(event) {
    const input = event.target;
    const { field, variantId, size } = input.dataset;
    const variant = findVariant(variantId);
    if (!field || !variant) return;

    if (field === 'photo') {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = loadEvent => {
            variant.imageFile = file;
            variant.imagePreview = loadEvent.target.result;
            rerenderCard(variant.id);
        };
        reader.readAsDataURL(file);
        return;
    }

    if (TABLE_FIELDS.includes(field) && variant.sizes[size]) {
        variant.sizes[size][field] = input.value;
        updateSummary();
    }
}

// ─── Size operations ──────────────────────────────────────────────────────────

function toggleSize(variantId, size) {
    const variant = findVariant(variantId);
    if (!variant) return;

    if (variant.sizes[size]) {
        // Remove size
        if (variant.sizes[size].serverId) return; // existing items cannot be removed in edit mode
        delete variant.sizes[size];
    } else {
        // Add size with an auto-generated barcode; prices start empty
        variant.sizes[size] = { stock: '0', buy: '', sell: '', barcode: generateUniqueBarcode() };
    }
    rerenderCard(variantId);
}

function applySizeRange(variantId, card) {
    const from = parseInt(card.querySelector('[data-range-from]').value);
    const to = parseInt(card.querySelector('[data-range-to]').value);
    const includeHalves = card.querySelector('[data-range-include-halves]').checked;

    if (from > to) return;

    const variant = findVariant(variantId);
    if (!variant) return;

    const usedBarcodes = collectUsedBarcodes();

    for (let size = from; size <= to; size++) {
        const key = String(size);
        if (!variant.sizes[key]) {
            const barcode = generateBarcodeAvoiding(usedBarcodes);
            usedBarcodes.add(barcode);
            variant.sizes[key] = { stock: '0', buy: '', sell: '', barcode };
        }
        // No half size after the last whole size ("36 to 38 with halves" → no 38½)
        if (includeHalves && size < to) {
            const halfKey = `${size}.5`;
            if (!variant.sizes[halfKey]) {
                const barcode = generateBarcodeAvoiding(usedBarcodes);
                usedBarcodes.add(barcode);
                variant.sizes[halfKey] = { stock: '0', buy: '', sell: '', barcode };
            }
        }
    }
    rerenderCard(variantId);
}

function applySameStock(variantId) {
    const variant = findVariant(variantId);
    if (!variant) return;
    const stockValue = document.getElementById(`same-stock-value-${variantId}`)?.value || '0';
    for (const size of Object.keys(variant.sizes)) {
        variant.sizes[size].stock = stockValue;
    }
    rerenderCard(variantId);
}

// ─── "Mismo precio para todas" — model-level shortcut ────────────────────────

/**
 * Applies the values written in #samePurchasePrice and/or #sameSalePrice to every size
 * of every color. Only replaces the field that has a valid value (> 0); skips the other.
 * Updates the DOM inputs in place without re-rendering the cards, so focus and other
 * field values are preserved.
 * If both fields are empty / invalid, does nothing and focuses the first one.
 */
function applySamePrice() {
    const rawBuy = parseFloat(samePurchasePriceInput?.value);
    const rawSell = parseFloat(sameSalePriceInput?.value);
    const applyBuy = !isNaN(rawBuy) && rawBuy > 0;
    const applySell = !isNaN(rawSell) && rawSell > 0;

    if (!applyBuy && !applySell) {
        samePurchasePriceInput?.focus();
        return;
    }

    for (const variant of formState.variants) {
        for (const size of Object.keys(variant.sizes)) {
            if (applyBuy) {
                variant.sizes[size].buy = String(rawBuy);
                // Update the DOM input directly to avoid losing focus / other edits
                const buyInput = colorList.querySelector(
                    `[data-field="buy"][data-variant-id="${variant.id}"][data-size="${size}"]`
                );
                if (buyInput) buyInput.value = rawBuy;
            }
            if (applySell) {
                variant.sizes[size].sell = String(rawSell);
                const sellInput = colorList.querySelector(
                    `[data-field="sell"][data-variant-id="${variant.id}"][data-size="${size}"]`
                );
                if (sellInput) sellInput.value = rawSell;
            }
        }
    }
}

// ─── Variant (color) operations ───────────────────────────────────────────────

function duplicateVariant(variantId) {
    const original = findVariant(variantId);
    if (!original) return;

    const usedBarcodes = collectUsedBarcodes();
    const copiedSizes = {};
    for (const [size, item] of Object.entries(original.sizes)) {
        const barcode = generateBarcodeAvoiding(usedBarcodes);
        usedBarcodes.add(barcode);
        // Keep prices; reset stock to 0 and generate new barcodes; treat copy as new (no serverId)
        const { serverId: _sid, originalStock: _os, ...rest } = item;
        copiedSizes[size] = { ...rest, stock: '0', barcode };
    }

    const copy = {
        id: crypto.randomUUID(),
        color: '', // empty name (spec: "Duplicar color deja el nombre vacío")
        imageFile: null,
        imagePreview: null,
        sizes: copiedSizes,
        isExpanded: false,
    };

    const index = formState.variants.findIndex(variant => variant.id === variantId);
    formState.variants.splice(index + 1, 0, copy);

    renderAllColorCards();

    // Focus the name input of the new variant
    requestAnimationFrame(() => {
        getColorNameInput(copy.id)?.focus();
    });
    updateSummary();
}

function removeVariant(variantId) {
    if (findVariant(variantId)?.serverId) return; // existing variants cannot be removed in edit mode
    if (formState.variants.length === 1) return; // there must always be at least one
    formState.variants = formState.variants.filter(variant => variant.id !== variantId);
    getCardElement(variantId)?.remove();
    updateSummary();
}

// ─── Validation ───────────────────────────────────────────────────────────────

function validateForm() {
    const errors = [];
    const modelName = document.getElementById('modelName')?.value.trim();
    const categoryId = document.getElementById('modelCategory')?.value;

    if (!modelName) errors.push('El nombre del modelo es obligatorio.');
    if (!categoryId) errors.push('La categoría es obligatoria.');

    if (formState.variants.length === 0) {
        errors.push('Debe agregar al menos un color.');
    }

    // Unique color names (case-insensitive)
    const colorNames = formState.variants.map(variant =>
        getColorNameInput(variant.id)?.value.trim().toLowerCase() || ''
    );

    const seenColorNames = new Set();
    colorNames.forEach((name, index) => {
        if (!name) {
            errors.push(`Color #${index + 1}: el nombre del color es obligatorio.`);
        } else if (seenColorNames.has(name)) {
            errors.push(`Color "${formState.variants[index].color || name}": nombre duplicado dentro del modelo.`);
        } else {
            seenColorNames.add(name);
        }
    });

    // Sizes, prices and barcodes per color
    const seenBarcodes = new Set();
    for (const variant of formState.variants) {
        const colorName = getColorNameInput(variant.id)?.value.trim() || `(sin nombre)`;
        const sizes = Object.keys(variant.sizes);

        if (sizes.length === 0) {
            errors.push(`Color "${colorName}": debe tener al menos una talla.`);
            continue;
        }

        for (const size of sizes) {
            const item = variant.sizes[size];
            const label = `Color "${colorName}", talla ${formatSizeLabel(size)}`;

            const stock = parseInt(item.stock);
            if (isNaN(stock) || stock < 0) {
                errors.push(`${label}: el stock debe ser un número entero ≥ 0.`);
            }

            // Prices are always required per size
            const buy = parseFloat(item.buy);
            const sell = parseFloat(item.sell);
            if (!buy || buy <= 0) errors.push(`${label}: falta precio de compra.`);
            if (!sell || sell <= 0) errors.push(`${label}: falta precio de venta.`);

            if (!item.barcode) {
                errors.push(`${label}: falta código de barras.`);
            } else if (seenBarcodes.has(item.barcode)) {
                errors.push(`Código de barras "${item.barcode}" está duplicado.`);
            } else {
                seenBarcodes.add(item.barcode);
            }
        }
    }

    return errors;
}

function showErrors(errors) {
    errorListElement.classList.add('visible');
    errorItemsElement.innerHTML = errors.map(message => `<li>${message}</li>`).join('');
    // Scroll to the top of the modal body
    document.querySelector('.footwear-modal-body')?.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideErrors() {
    errorListElement.classList.remove('visible');
    errorItemsElement.innerHTML = '';
}

// ─── Payload ──────────────────────────────────────────────────────────────────

function buildPayload() {
    const modelName = document.getElementById('modelName')?.value.trim();
    const categoryId = parseInt(document.getElementById('modelCategory')?.value);

    if (currentMode === 'edit') {
        const variants = formState.variants.map(variant => {
            const colorName = getColorNameInput(variant.id)?.value.trim() || '';
            const items = sortSizes(Object.keys(variant.sizes)).map(size => {
                const item = variant.sizes[size];
                const base = {
                    size,
                    barcode: item.barcode,
                    purchase_price: parseFloat(item.buy),
                    sale_price: parseFloat(item.sell),
                };
                if (item.serverId) {
                    base.id = item.serverId;
                    const currentStock = parseInt(item.stock) || 0;
                    if (currentStock !== item.originalStock) {
                        base.stock = currentStock;
                        base.expected_stock = item.originalStock;
                    }
                } else {
                    base.stock = parseInt(item.stock) || 0;
                }
                return base;
            });
            const variantPayload = {
                color: colorName,
                image_url: variant.imageFile ? null : variant.originalImageUrl ?? null,
                items,
            };
            if (variant.serverId) variantPayload.id = variant.serverId;
            return variantPayload;
        });
        return {
            id: currentProduct.id,
            name: modelName,
            category_id: categoryId,
            variants,
        };
    }

    const variants = formState.variants.map(variant => {
        const colorName = getColorNameInput(variant.id)?.value.trim() || '';
        const items = sortSizes(Object.keys(variant.sizes)).map(size => {
            const item = variant.sizes[size];
            return {
                size,
                barcode: item.barcode,
                purchase_price: parseFloat(item.buy),
                sale_price: parseFloat(item.sell),
                stock: parseInt(item.stock) || 0,
            };
        });
        return {
            color: colorName,
            image_url: null, // no upload backend yet, the URL stays null
            items,
        };
    });

    return {
        name: modelName,
        category_id: categoryId,
        variants,
    };
}

// ─── Toast ────────────────────────────────────────────────────────────────────

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}

// ─── Save ─────────────────────────────────────────────────────────────────────

function saveFootwear() {
    // Sync color names from the inputs to the state before validating
    for (const variant of formState.variants) {
        const colorInput = getColorNameInput(variant.id);
        if (colorInput) variant.color = colorInput.value.trim();
    }

    const errors = validateForm();
    if (errors.length > 0) {
        showErrors(errors);
        return;
    }

    hideErrors();
    const payload = buildPayload();

    if (currentMode === 'edit') {
        mockUpdateProduct(payload); // ← backend: PUT /api/products/{id}
        initialSnapshot = getFormSnapshot();
        currentMode = 'view';
        applyModeToModal();
        showToast('Cambios guardados exitosamente');
        return;
    }

    mockCreateProduct(payload); // ← backend: POST /api/products
    closeModal();
    showToast('Calzado registrado exitosamente');
}

// ─── Inventory table ──────────────────────────────────────────────────────────

// SVG: ojo (ver)
const SVG_VER = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
</svg>`;

// SVG: lápiz (editar)
const SVG_EDITAR = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
</svg>`;

// SVG: papelera (eliminar)
const SVG_ELIMINAR = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
    <path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/>
    <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/>
    <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/>
</svg>`;

let products = [];

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

mockFetchProducts() // ← backend: GET /api/products
    .then(productosJson => {
        products = productosJson;
        const tbody = document.querySelector('.table-section table tbody');
        tbody.innerHTML = '';

        products.forEach(producto => {
            if (producto.is_active === false) return;

            const categoriaNombre = escapeHtml(
                CATEGORIES.find(c => c.id === producto.category_id)?.name ?? `Categoría ${producto.category_id}`
            );
            const nombreEscapado = escapeHtml(producto.name);

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${nombreEscapado}</td>
                <td>${categoriaNombre}</td>
                <td class="actions-cell">
                    <button class="btn-icon-sm" title="Ver detalle" aria-label="Ver detalle de ${nombreEscapado}"
                        data-action="view" data-product-id="${producto.id}">
                        ${SVG_VER}
                    </button>
                    <button class="btn-icon-sm" title="Editar" aria-label="Editar ${nombreEscapado}"
                        data-action="edit" data-product-id="${producto.id}">
                        ${SVG_EDITAR}
                    </button>
                    <button class="btn-icon-sm danger" title="Eliminar" aria-label="Eliminar ${nombreEscapado}"
                        data-action="delete" data-product-id="${producto.id}">
                        ${SVG_ELIMINAR}
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
        renderTablePage();

        tbody.addEventListener('click', event => {
            const button = event.target.closest('[data-action][data-product-id]');
            if (!button) return;

            const { action, productId } = button.dataset;

            const producto = products.find(p => String(p.id) === productId);
            if (!producto) return;

            if (action === 'delete') {
                requestDeleteProduct(producto, button);
                return;
            }

            openModalWithProduct(structuredClone(producto), action === 'view' ? 'view' : 'edit', button);
        });
    });

// ─── Delete product ───────────────────────────────────────────────────────────

let deleteTrigger = null; // button that triggered the delete confirm, to restore focus

function trapDeleteConfirmFocus(event) {
    if (event.key === 'Escape') {
        cancelDeleteConfirm();
        return;
    }
    if (event.key !== 'Tab') return;
    const focusableElements = [...confirmOverlay.querySelectorAll('button:not([disabled])')];
    if (focusableElements.length === 0) return;
    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];
    if (event.shiftKey) {
        if (document.activeElement === first) { event.preventDefault(); last.focus(); }
    } else {
        if (document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
}

function cancelDeleteConfirm() {
    confirmOverlay.classList.remove('active');
    document.removeEventListener('keydown', trapDeleteConfirmFocus);
    const fallback = document.getElementById('btnAddProduct');
    (deleteTrigger?.isConnected ? deleteTrigger : fallback)?.focus();
    deleteTrigger = null;
}

function requestDeleteProduct(product, trigger) {
    deleteTrigger = trigger;
    openConfirm({
        title: '¿Eliminar este calzado?',
        text: `«${product.name}» dejará de aparecer en el inventario y en las ventas. El historial de ventas no se ve afectado.`,
        keepLabel: 'Cancelar',
        okLabel: 'Sí, eliminar',
        onOk: () => deactivateProduct(product),
    });
    document.addEventListener('keydown', trapDeleteConfirmFocus);
}

function deactivateProduct(product) {
    confirmOverlay.classList.remove('active');
    document.removeEventListener('keydown', trapDeleteConfirmFocus);
    mockDeleteProduct(product); // ← backend: DELETE /api/products/{id} (soft delete)
    const fallback = document.getElementById('btnAddProduct');
    (deleteTrigger?.isConnected ? deleteTrigger : fallback)?.focus();
    deleteTrigger = null;
    showToast('Calzado eliminado');
}

// ─── Mode management ─────────────────────────────────────────────────────────

function applyModeToModal() {
    const modal = document.querySelector('.footwear-modal');
    modal.dataset.mode = currentMode;

    const titles = { create: 'Registrar calzado', view: 'Detalle del calzado', edit: 'Editar calzado' };
    const titleEl = document.getElementById('footwearModalTitle');
    if (titleEl) titleEl.textContent = titles[currentMode] ?? titles.create;

    const saveBtn = document.getElementById('btnSaveFootwear');
    const switchBtn = document.getElementById('btnSwitchToEdit');
    const cancelBtn = document.getElementById('btnCancelEdit');
    if (currentMode === 'view') {
        saveBtn?.setAttribute('hidden', '');
        switchBtn?.removeAttribute('hidden');
        cancelBtn?.setAttribute('hidden', '');
    } else if (currentMode === 'edit') {
        saveBtn?.removeAttribute('hidden');
        switchBtn?.setAttribute('hidden', '');
        cancelBtn?.removeAttribute('hidden');
    } else {
        saveBtn?.removeAttribute('hidden');
        switchBtn?.setAttribute('hidden', '');
        cancelBtn?.setAttribute('hidden', '');
    }

    const body = document.querySelector('.footwear-modal-body');
    if (!body) return;
    const focusables = body.querySelectorAll('input, select, button, textarea');
    if (currentMode === 'view') {
        focusables.forEach(el => {
            el.disabled = true;
        });
    } else {
        focusables.forEach(el => { el.disabled = false; });
    }
}

function switchToEditMode() {
    currentMode = 'edit';
    applyModeToModal();
    document.getElementById('modelName')?.focus();
}

function loadProductIntoView() {
    formState = mapProductToFormState(currentProduct);
    currentMode = 'view';
    renderEntireForm();
    applyModeToModal();
    initialSnapshot = getFormSnapshot();
}

// ─── Global event listeners ───────────────────────────────────────────────────

// Open modal
openModalButton?.addEventListener('click', openModal);

// Close with the X button
closeModalButton?.addEventListener('click', requestCloseModal);

// Close by clicking the backdrop
modalOverlay?.addEventListener('click', event => {
    if (event.target === modalOverlay) requestCloseModal();
});

// Add color
addColorButton?.addEventListener('click', () => {
    const variant = createVariant();
    formState.variants.push(variant);
    const card = createColorCard(variant);
    colorList.appendChild(card);
    updateSummary();
    getColorNameInput(variant.id)?.focus();
});

// "Mismo precio para todas" — normal listener (outside #colorList)
applysamePriceButton?.addEventListener('click', applySamePrice);

// Color list: the three delegated listeners (this replaces every per-card listener)
colorList.addEventListener('click', handleColorListClick);
colorList.addEventListener('input', handleColorListInput);
colorList.addEventListener('change', handleColorListChange);

// Save
saveButton?.addEventListener('click', saveFootwear);

// Discard-confirmation mini-modal
confirmKeepEditingButton?.addEventListener('click', () => {
    if (deleteTrigger !== null) { cancelDeleteConfirm(); return; }
    confirmOverlay.classList.remove('active');
    document.getElementById('modelName')?.focus();
});
confirmDiscardButton?.addEventListener('click', () => confirmAction());

document.getElementById('btnSwitchToEdit')?.addEventListener('click', switchToEditMode);

document.getElementById('btnCancelEdit')?.addEventListener('click', () => {
    if (getFormSnapshot() === initialSnapshot) {
        loadProductIntoView();
    } else {
        openConfirm({
            title: '¿Descartar los cambios?',
            text: 'Perderás los cambios que no has guardado.',
            keepLabel: 'Seguir editando',
            okLabel: 'Sí, descartar',
            onOk: loadProductIntoView,
        });
    }
});

// ═══════════════════════════════════════════════════════════════════════════════
// MOCK DEL BACKEND — REEMPLAZAR CUANDO EXISTA LA API
// ═══════════════════════════════════════════════════════════════════════════════
// Todo lo que está debajo SIMULA al servidor y debe ser sustituido por llamadas
// reales (fetch/axios) cuando el backend esté disponible. El resto del archivo
// (formulario, modos, validaciones, payloads, tabla) NO debe cambiar, salvo que
// el contrato de la API cambie. Ver README.md, sección "7. Integración Frontend ↔ Backend".
//
// Cómo migrar, función por función:
//   mockFetchProducts  → GET    /api/products        (devolver solo is_active = true)
//   mockCreateProduct  → POST   /api/products        (body = payload de buildPayload)
//   mockUpdateProduct  → PUT    /api/products/{id}    (body = payload de buildPayload)
//   mockDeleteProduct  → DELETE /api/products/{id}    (borrado lógico: is_active = FALSE)
//
// Al conectar el backend real:
//   · Tras crear/editar/eliminar, vuelve a consultar la lista (GET) y re-renderiza
//     la tabla en lugar de manipular el DOM y `products` a mano
//     (eso es lo que hacen appendRowsToInventoryTable y syncSavedProduct).
//   · Los ids de variantes/ítems los asigna el servidor; la respuesta del PUT/POST
//     reemplaza el sellado local con crypto.randomUUID() de mockUpdateProduct.
//   · Los errores del servidor (409/422) se muestran con showBackendError / showErrors.
// ═══════════════════════════════════════════════════════════════════════════════

/** Simula GET /api/products: lee el JSON local. */
function mockFetchProducts() {
    return fetch('../data/inventario.json').then(response => response.json());
}

/** Simula POST /api/products: registra el payload y agrega la fila a la tabla. */
function mockCreateProduct(payload) {
    console.log('[ShoeStock] Payload a enviar a POST /api/products:', JSON.stringify(payload, null, 2));
    appendRowsToInventoryTable(payload);
}

/** Simula PUT /api/products/{id}: registra el payload y "persiste" los cambios en memoria. */
function mockUpdateProduct(payload) {
    console.log('[ShoeStock] Payload a enviar a PUT /api/products/' + currentProduct.id + ':', JSON.stringify(payload, null, 2));
    // Simulate success: stamp serverIds on new variants/items and update originalStock/originalImageUrl
    for (const variant of formState.variants) {
        if (!variant.serverId) {
            variant.serverId = crypto.randomUUID(); // local stand-in until real backend assigns one
        }
        for (const item of Object.values(variant.sizes)) {
            if (!item.serverId) {
                item.serverId = crypto.randomUUID();
            }
            item.originalStock = parseInt(item.stock) || 0;
        }
        variant.originalImageUrl = variant.imagePreview;
    }
    syncSavedProduct();
}

/** Simula DELETE /api/products/{id}: borrado lógico en memoria y quita la fila. */
function mockDeleteProduct(product) {
    console.log('[ShoeStock] DELETE /api/products/' + product.id);
    const inArray = products.find(p => p.id === product.id);
    if (inArray) inArray.is_active = false;
    document.querySelector(`[data-product-id="${product.id}"]`)?.closest('tr')?.remove();
    renderTablePage();
}

// ─── Sync saved product (simula la re-consulta tras guardar) ──────────────────

function syncSavedProduct() {
    const nameInput = document.getElementById('modelName');
    const categorySelect = document.getElementById('modelCategory');
    const name = nameInput?.value.trim() ?? currentProduct.name;
    const category_id = parseInt(categorySelect?.value) || currentProduct.category_id;

    const variants = formState.variants.map(variant => ({
        id: variant.serverId,
        color: variant.color,
        image_url: variant.originalImageUrl ?? null,
        items: Object.entries(variant.sizes).map(([size, item]) => ({
            id: item.serverId,
            size,
            barcode: item.barcode,
            purchase_price: Number(item.buy),
            sale_price: Number(item.sell),
            stock: parseInt(item.stock) || 0,
        })),
    }));

    const updated = { ...currentProduct, name, category_id, variants };
    currentProduct = updated;
    const idx = products.findIndex(p => p.id === updated.id);
    if (idx !== -1) products[idx] = updated;

    // Update the table row text (name + category)
    const row = document.querySelector(`[data-product-id="${updated.id}"]`)?.closest('tr');
    if (row) {
        const categoryName = CATEGORIES.find(c => c.id === category_id)?.name ?? `Categoría ${category_id}`;
        row.cells[0].textContent = name;
        row.cells[1].textContent = categoryName;
        renderTablePage();
    }
}

// TODO: invocar cuando exista el backend (409 STOCK_CHANGED)
function showBackendError(error) {
    if (error.code === 'STOCK_CHANGED') {
        showErrors(['El stock cambió mientras editabas. Cierra y vuelve a abrir el producto para ver los datos actuales.']);
    }
}

/** Agrega una fila al inventario visible luego de guardar un producto. */
function appendRowsToInventoryTable(payload) {
    const tableBody = document.querySelector('.table-section table tbody');
    if (!tableBody) return;

    const categoryNames = Object.fromEntries(CATEGORIES.map(category => [category.id, category.name]));
    const categoryName = categoryNames[payload.category_id] ?? `Categoría ${payload.category_id}`;

    const SVG_VER = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
        <circle cx="12" cy="12" r="3"/>
    </svg>`;

    const SVG_EDITAR = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>`;

    const SVG_ELIMINAR = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
        <path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/>
        <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1 -12"/>
        <path d="M9 7v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>
    </svg>`;

    const row = document.createElement('tr');
    row.innerHTML = `
        <td>${payload.name}</td>
        <td>${categoryName}</td>
        <td class="actions-cell">
            <button class="btn-icon-sm" title="Ver detalle" aria-label="Ver detalle de ${payload.name}">
                ${SVG_VER}
            </button>
            <button class="btn-icon-sm" title="Editar" aria-label="Editar ${payload.name}">
                ${SVG_EDITAR}
            </button>
            <button class="btn-icon-sm danger" title="Eliminar" aria-label="Eliminar ${payload.name}">
                ${SVG_ELIMINAR}
            </button>
        </td>`;
    tableBody.appendChild(row);
    renderTablePage();
}