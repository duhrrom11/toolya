function createQrLoader(name, src, integrity) {
  let pendingLibrary;

  return async function loadLibrary() {
    if (window[name]) return window[name];

    pendingLibrary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      if (integrity) {
        script.integrity = integrity;
        script.crossOrigin = 'anonymous';
      }
      script.src = src;
      script.onload = () => {
        if (window[name]) resolve(window[name]);
        else reject(new Error('QR library unavailable'));
      };
      script.onerror = () => reject(new Error('QR library failed to load'));
      document.head.append(script);
    }).catch(() => {
      pendingLibrary = undefined;
      return null;
    });
    return pendingLibrary;
  };
}

export const loadQrGenerator = createQrLoader(
  'QRCode', 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  'sha384-3zSEDfvllQohrq0PHL1fOXJuC/jSOO34H46t6UQfobFOmxE5BpjjaIJY5F2/bMnU'
);

export const loadLocalQrGenerator = createQrLoader(
  'EstateQR', new URL('../../assets/vendor/estate-qrcode-1.5.4.js', import.meta.url).href
);
