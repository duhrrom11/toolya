// Load only the verified same-origin OCR release, on demand.
// Tesseract.js 5.1.1, core 5.1.1, default LSTM language models 1.0.0.
const OCR_ASSET_BASE = '/assets/vendor/ocr-5.1.1-models-1.0.0/';
const OCR_LANGUAGES = new Set(['deu', 'eng', 'deu+eng']);
let ocrLibraryPromise;

function localOcrApi(library) {
    const base = new URL(OCR_ASSET_BASE, window.location.origin);
    const createWorker = async language => {
        if (!OCR_LANGUAGES.has(language)) throw new Error('Unsupported OCR language');
        const options = {
            workerPath: new URL('worker.min.js', base).href,
            corePath: new URL('core/', base).href,
            langPath: new URL('lang/', base).href,
            workerBlobURL: false,
            cacheMethod: 'none',
            gzip: true,
            legacyCore: false,
            legacyLang: false
        };
        // v5.1.1 does not reject its readiness promise on every language/init
        // error. Report those failures and do not leave the UI waiting forever.
        let timer, pending, finished = false, rejectInit;
        const guard = new Promise((_, reject) => {
            rejectInit = reject;
            timer = setTimeout(() => reject(new Error('OCR initialization timed out')), 120000);
        });
        try {
            pending = Promise.resolve(library.createWorker(language, 1, {
                ...options,
                errorHandler: () => { if (!finished) rejectInit(new Error('OCR initialization failed')); }
            }));
            return await Promise.race([pending, guard]);
        } catch (error) {
            // If readiness arrives after a failed/expired initialization, stop
            // that worker rather than letting it process a stale image.
            pending?.then(worker => worker.terminate()).catch(() => {});
            throw error;
        } finally {
            finished = true;
            clearTimeout(timer);
        }
    };
    return Object.freeze({
        createWorker,
        async recognize(image, language) {
            const worker = await createWorker(language);
            try { return await worker.recognize(image); }
            finally {
                try { await worker.terminate(); } catch { console.warn('OCR worker cleanup failed'); }
            }
        }
    });
}

export function loadOcrLibrary() {
    if (!ocrLibraryPromise) {
        ocrLibraryPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            const previous = window.Tesseract;
            script.src = new URL('tesseract.min.js', new URL(OCR_ASSET_BASE, window.location.origin)).href;
            const fail = message => {
                script.remove();
                reject(new Error(message));
            };
            script.onload = () => {
                const library = window.Tesseract;
                if (library !== previous && typeof library?.createWorker === 'function') resolve(localOcrApi(library));
                else fail('OCR library unavailable');
            };
            script.onerror = () => fail('OCR library failed to load');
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
