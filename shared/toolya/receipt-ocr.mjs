let ocrLibraryPromise;
export function loadOcrLibrary() {
    if (window.Tesseract?.createWorker) return Promise.resolve(window.Tesseract);
    if (!ocrLibraryPromise) {
        ocrLibraryPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
            script.onload = () => {
                if (window.Tesseract?.createWorker) resolve(window.Tesseract);
                else reject(new Error('OCR library unavailable'));
            };
            script.onerror = () => reject(new Error('OCR library failed to load'));
            document.head.append(script);
        }).catch(error => {
            ocrLibraryPromise = undefined;
            throw error;
        });
    }
    return ocrLibraryPromise;
}

/** Accept only explicit, unambiguous payable totals, never an item price. */
export function extractHouseholdReceiptTotal(text) {
    if (typeof text !== 'string') return null;
    const label = /^(?:gesamt(?:betrag|summe|preis)?|summe|total(?: amount)?|grand total|zu zahlen|zahlbetrag|endbetrag|rechnungsbetrag|amount due)\s*:?\s*(.*)$/i;
    const amount = /^(?:€|EUR)?\s*(\d{1,6}[.,]\d{2}|\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2})\s*(?:€|EUR)?$/i;
    const lines = text.split(/\r?\n/).map(line => line.trim());
    const totals = new Set();
    for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(label);
        if (!match) continue;
        const raw = (match[1].trim() || lines[i + 1] || '').match(amount)?.[1];
        if (!raw) continue;
        const separator = Math.max(raw.lastIndexOf(','), raw.lastIndexOf('.'));
        const value = Number(raw.slice(0, separator).replace(/[.,]/g, '') + '.' + raw.slice(separator + 1));
        if (Number.isFinite(value) && value > 0 && value <= 999999.99) totals.add(value.toFixed(2));
    }
    return totals.size === 1 ? [...totals][0] : null;
}
