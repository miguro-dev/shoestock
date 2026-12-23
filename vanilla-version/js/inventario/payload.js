import { sortSizes } from './sizes.js';

/**
 * Builds the object that will be sent to the API (see README, section 7). Pure function:
 * the caller passes everything it needs instead of this function reading shared variables.
 * @param {{ variants: Array }} formState  the color/size state of the form
 * @param {{ modelName: string, categoryId: string, mode: 'create'|'edit', productId?: string }} context
 */
export function buildPayload(formState, { modelName, categoryId, mode, productId }) {
    const category_id = parseInt(categoryId);

    if (mode === 'edit') {
        const variants = formState.variants.map(variant => {
            const colorName = variant.color.trim();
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
            id: productId,
            name: modelName,
            category_id,
            variants,
        };
    }

    const variants = formState.variants.map(variant => {
        const colorName = variant.color.trim();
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
        category_id,
        variants,
    };
}
