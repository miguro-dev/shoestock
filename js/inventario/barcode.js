/** Simulated EAN-13 barcodes (pure functions). */

/** Valid EAN-13: 12 random digits + check digit. */
function generateEan13() {
    const digits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10));
    const weightedSum = digits.reduce((sum, digit, index) => sum + (index % 2 === 0 ? digit : digit * 3), 0);
    const checkDigit = (10 - (weightedSum % 10)) % 10;
    return [...digits, checkDigit].join('');
}

/** Returns an EAN-13 that is not in `usedBarcodes` (the caller adds it to the set when looping). */
export function generateBarcodeAvoiding(usedBarcodes) {
    let barcode;
    do { barcode = generateEan13(); } while (usedBarcodes.has(barcode));
    return barcode;
}
