/** Business constants of the inventory page. */

/** Default visible size range (chips shown without expanding). */
export const VISIBLE_SIZE_MIN = 35;
export const VISIBLE_SIZE_MAX = 44;

/**
 * Full size range (visible when expanding with "Ver más tallas").
 * The half size of the maximum (FULL_SIZE_MAX + 0.5) is not offered.
 */
export const FULL_SIZE_MIN = 20;
export const FULL_SIZE_MAX = 45;

/** Every whole size of the full range. */
export const WHOLE_SIZES = Array.from({ length: FULL_SIZE_MAX - FULL_SIZE_MIN + 1 }, (_, index) => index + FULL_SIZE_MIN);

/** Fields of a size item that are edited from the table. */
export const TABLE_FIELDS = ['stock', 'buy', 'sell', 'barcode'];

export const CATEGORIES = [
    { id: 1, name: 'Deportivo' },
    { id: 2, name: 'Casual' },
    { id: 3, name: 'Formal' },
    { id: 4, name: 'Sandalia' },
    { id: 5, name: 'Bota' },
    { id: 6, name: 'Infantil' },
];

/** Rows per page of the inventory table. */
export const PAGE_SIZE = 5;
