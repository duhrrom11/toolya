function createQrLoader(name, src) {
  let pendingLibrary;

  return async function loadLibrary() {
    if (window[name]) return window[name];

    pendingLibrary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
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
  'QRCode', 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
);

export const loadLocalQrGenerator = createQrLoader(
  'EstateQR', new URL('../../assets/vendor/estate-qrcode-1.5.4.js', import.meta.url).href
);
