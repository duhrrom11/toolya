const libraryUrl = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const libraryIntegrity = 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk';
let pendingLibrary;

// The built-in PDF fonts only know Western European characters. Everything else used to come out as
// unrelated symbols: "Łódź" became "Aódz". Keep the base letter, and show "?" where there is none.
const westernExtras = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const baseLetters = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', ı: 'i', İ: 'I', Ħ: 'H', ħ: 'h', ẞ: 'SS', ſ: 's', '−': '-', '‐': '-', '‑': '-', '′': "'", '″': '"' };
const printable = character => /[\t\n\r\x20-\x7e\xa0-\xff]/.test(character) || westernExtras.includes(character);
export function pdfText(value) {
  return [...value.normalize('NFC')].map(character => {
    if (printable(character)) return character;
    if (baseLetters[character]) return baseLetters[character];
    if (/[\p{M}\p{Cf}\ufe0e\ufe0f]/u.test(character)) return '';
    if (/\p{Zs}/u.test(character)) return ' ';
    const base = [...character.normalize('NFKD')].filter(part => !/\p{M}/u.test(part));
    return base.length && base.every(printable) ? base.join('') : '?';
  }).join('');
}
function withReadableText(doc) {
  const clean = value => typeof value === 'string' ? pdfText(value) : Array.isArray(value) ? value.map(clean) : value;
  for (const method of ['text', 'splitTextToSize', 'getTextWidth']) {
    const original = doc[method];
    if (typeof original === 'function') doc[method] = (value, ...rest) => original.call(doc, clean(value), ...rest);
  }
  return doc;
}

export async function createExportPdf(requestLanguage = window.__toolyaUILocale === 'en' ? 'en' : 'de') {
  if (!window.jspdf?.jsPDF) {
    pendingLibrary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.integrity = libraryIntegrity;
      script.crossOrigin = 'anonymous';
      script.src = libraryUrl;
      script.onload = () => {
        if (window.jspdf?.jsPDF) resolve();
        else reject(new Error('PDF library unavailable'));
      };
      script.onerror = () => reject(new Error('PDF library failed to load'));
      document.head.append(script);
    }).catch(error => {
      pendingLibrary = undefined;
      throw error;
    });
  }
  try {
    await pendingLibrary;
    return withReadableText(new window.jspdf.jsPDF());
  } catch {
    window.alert(requestLanguage === 'en' ? 'Could not create the PDF. Please try again.' : 'Das PDF konnte nicht erstellt werden. Bitte versuche es erneut.');
    return null;
  }
}
