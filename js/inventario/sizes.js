/** Helpers to format, sort and classify shoe sizes (pure functions). */
import { VISIBLE_SIZE_MIN, VISIBLE_SIZE_MAX } from './constants.js';

/** Canonical string "36.5" → display label "36½". */
export function formatSizeLabel(size) {
    if (String(size).endsWith('.5')) {
        return `${parseInt(size)}½`;
    }
    return String(size);
}

/** Sorts sizes numerically. */
export function sortSizes(sizes) {
    return [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b));
}

/**
 * True if any selected size is outside the visible range (VISIBLE_SIZE_MIN–VISIBLE_SIZE_MAX).
 * In that case the rows must be shown expanded so no selected size stays hidden.
 * @param {Set<string>} selectedSizes
 */
export function hasSizesOutsideVisibleRange(selectedSizes) {
    for (const size of selectedSizes) {
        const wholePart = Math.floor(parseFloat(size));
        if (wholePart < VISIBLE_SIZE_MIN || wholePart > VISIBLE_SIZE_MAX) return true;
    }
    return false;
}
