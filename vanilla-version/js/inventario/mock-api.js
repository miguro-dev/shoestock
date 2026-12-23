// ═══════════════════════════════════════════════════════════════════════════════
// MOCK DEL BACKEND — REEMPLAZAR CUANDO EXISTA LA API
// ═══════════════════════════════════════════════════════════════════════════════
// Todo lo que está debajo SIMULA al servidor y debe ser sustituido por llamadas
// reales (fetch/axios) cuando el backend esté disponible. El resto del código
// (formulario, modos, validaciones, payloads, tabla), que vive en main.js, NO debe cambiar, salvo que
// el contrato de la API cambie. Ver README.md, sección "7. Integración Frontend ↔ Backend".
//
// Cómo migrar, función por función:
//   mockFetchProducts  → GET    /api/products        (devolver solo is_active = true)
//   mockCreateProduct  → POST   /api/products        (body = payload de buildPayload)
//   mockUpdateProduct  → PUT    /api/products/{id}    (body = payload de buildPayload)
//   mockDeleteProduct  → DELETE /api/products/{id}    (borrado lógico: is_active = FALSE)
//
// Al conectar el backend real:
//   · Tras crear/editar/eliminar el front ya vuelve a consultar la lista (refreshProducts)
//     y re-renderiza la tabla, así que esa parte no cambia.
//   · Los ids de variantes/ítems los asigna el servidor; la respuesta del PUT/POST
//     reemplaza los ids locales (newId) que genera el mock.
//   · Los errores del servidor (409/422) se muestran con showBackendError / showErrors.
// ═══════════════════════════════════════════════════════════════════════════════

// "Base de datos" en memoria: se carga una vez del JSON y la modifican crear/editar/eliminar,
// así cada GET devuelve lo que dejaron las escrituras anteriores (como haría un servidor real).
let serverProducts = null;

const newId = () => crypto.randomUUID(); // id local hasta que el backend asigne los reales

/** Simula GET /api/products: devuelve una copia de la "base de datos". */
export async function mockFetchProducts() {
    serverProducts ??= await fetch('../data/inventario.json').then(response => response.json());
    return structuredClone(serverProducts);
}

/** Simula POST /api/products: guarda el producto nuevo y lo devuelve con sus ids. */
export async function mockCreateProduct(payload) {
    console.log('[ShoeStock] Payload a enviar a POST /api/products:', JSON.stringify(payload, null, 2));
    await mockFetchProducts(); // asegura que la "base de datos" esté cargada
    const product = {
        ...payload,
        id: newId(),
        is_active: true,
        variants: payload.variants.map(variant => ({
            ...variant,
            id: newId(),
            items: variant.items.map(item => ({ ...item, id: newId() })),
        })),
    };
    serverProducts.push(product);
    return structuredClone(product);
}

/** Simula PUT /api/products/{id}: aplica el payload y devuelve el producto tal como quedó. */
export async function mockUpdateProduct(payload) {
    console.log('[ShoeStock] Payload a enviar a PUT /api/products/' + payload.id + ':', JSON.stringify(payload, null, 2));
    await mockFetchProducts();
    const stored = serverProducts.find(product => product.id === payload.id);

    const variants = payload.variants.map(variant => {
        const storedVariant = stored.variants.find(v => v.id === variant.id);
        return {
            id: variant.id ?? newId(),
            color: variant.color,
            image_url: variant.image_url,
            items: variant.items.map(item => {
                const storedItem = storedVariant?.items.find(i => i.id === item.id);
                return {
                    id: item.id ?? newId(),
                    size: item.size,
                    barcode: item.barcode,
                    purchase_price: item.purchase_price,
                    sale_price: item.sale_price,
                    stock: item.stock ?? storedItem.stock, // the payload only carries `stock` when it changed
                };
            }),
        };
    });

    Object.assign(stored, { name: payload.name, category_id: payload.category_id, variants });
    return structuredClone(stored);
}

/** Simula DELETE /api/products/{id}: borrado lógico. */
export async function mockDeleteProduct(product) {
    console.log('[ShoeStock] DELETE /api/products/' + product.id);
    await mockFetchProducts();
    serverProducts.find(p => p.id === product.id).is_active = false;
}
