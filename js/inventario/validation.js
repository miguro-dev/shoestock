import { formatSizeLabel } from './sizes.js';

/**
 * Returns the list of error messages of the form (empty = valid). Pure function:
 * it only reads what it receives, so it needs no DOM and no shared variables.
 * @param {{ variants: Array }} formState  the color/size state of the form
 * @param {{ modelName: string, categoryId: string }} fields  values of the model-level inputs
 */
export function validateForm(formState, { modelName, categoryId }) {
    const errors = [];

    if (!modelName) errors.push('El nombre del modelo es obligatorio.');
    if (!categoryId) errors.push('La categoría es obligatoria.');

    if (formState.variants.length === 0) {
        errors.push('Debe agregar al menos un color.');
    }

    // Unique color names (case-insensitive)
    const colorNames = formState.variants.map(variant =>
        variant.color.trim().toLowerCase()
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
        const colorName = variant.color.trim() || '(sin nombre)';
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
