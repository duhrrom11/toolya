const libraryUrl = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const libraryIntegrity = 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk';
let pendingLibrary;

// The built-in PDF fonts only know Western European characters. Everything else used to come out as
// unrelated symbols: "Łódź" became "Aódz". Text with other European letters is therefore set in Noto Sans.
// Without that font, keep the base letter. Show "?" where there is neither, for example for emoji.
const westernExtras = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const baseLetters = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', ı: 'i', İ: 'I', Ħ: 'H', ħ: 'h', ẞ: 'SS', ſ: 's', '−': '-', '‐': '-', '‑': '-', '′': "'", '″': '"' };
const printable = character => /[\t\n\r\x20-\x7e\xa0-\xff]/.test(character) || westernExtras.includes(character);
const embedded = character => !printable(character) && /[\u0100-\u024f\u0370-\u03e1\u03f0-\u03ff\u0400-\u04ff\u1e00-\u1eff\u2010-\u2012\u2032\u2033\u20a0-\u20bf\u2116\u2212]/.test(character);
const fontUrl = style => new URL(`../../assets/vendor/noto-sans-2.015/noto-sans-${style}.ttf`, import.meta.url);
let pendingFonts;
export function pdfText(value, withFont = false) {
  return [...value.normalize('NFC')].map(character => {
    if (printable(character) || withFont && embedded(character)) return character;
    if (baseLetters[character]) return baseLetters[character];
    if (/[\p{M}\p{Cf}\ufe0e\ufe0f]/u.test(character)) return '';
    if (/\p{Zs}/u.test(character)) return ' ';
    const base = [...character.normalize('NFKD')].filter(part => !/\p{M}/u.test(part));
    return base.length && base.every(printable) ? base.join('') : '?';
  }).join('');
}
function loadFonts() {
  pendingFonts ??= Promise.all(['regular', 'bold'].map(async style => {
    const response = await fetch(fontUrl(style), { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('PDF font unavailable');
    let binary = '';
    for (const byte of new Uint8Array(await response.arrayBuffer())) binary += String.fromCharCode(byte);
    return binary;
  })).catch(() => {
    pendingFonts = undefined;
    return null;
  });
  return pendingFonts;
}
function withReadableText(doc, fonts) {
  const useFont = !!fonts && ['addFileToVFS', 'addFont', 'getFont'].every(method => typeof doc[method] === 'function');
  // Added on first use, so that all other PDFs stay exactly as they were.
  let added = false;
  const addFonts = () => {
    if (added) return;
    ['normal', 'bold'].forEach((style, index) => {
      doc.addFileToVFS(`noto-sans-${style}.ttf`, fonts[index]);
      doc.addFont(`noto-sans-${style}.ttf`, 'noto-sans', style);
    });
    added = true;
  };
  const clean = value => typeof value === 'string' ? pdfText(value, useFont) : Array.isArray(value) ? value.map(clean) : value;
  const needsFont = value => typeof value === 'string' ? [...value].some(embedded) : Array.isArray(value) && value.some(needsFont);
  for (const method of ['text', 'splitTextToSize', 'getTextWidth']) {
    const original = doc[method];
    if (typeof original !== 'function') continue;
    doc[method] = (value, ...rest) => {
      const text = clean(value);
      if (!useFont || !needsFont(text)) return original.call(doc, text, ...rest);
      addFonts();
      const { fontName, fontStyle } = doc.getFont();
      doc.setFont('noto-sans', /bold/.test(fontStyle) ? 'bold' : 'normal');
      try { return original.call(doc, text, ...rest); }
      finally { doc.setFont(fontName, fontStyle); }
    };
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
    const [, fonts] = await Promise.all([pendingLibrary, loadFonts()]);
    return withReadableText(new window.jspdf.jsPDF(), fonts);
  } catch {
    window.alert(requestLanguage === 'en' ? 'Could not create the PDF. Please try again.' : 'Das PDF konnte nicht erstellt werden. Bitte versuche es erneut.');
    return null;
  }
}
