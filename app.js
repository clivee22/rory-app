/* app.js — التشغيل: تنبيه الأوفلاين + تسجيل الـ service worker. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const banner = $('#offlineBanner');
  const sync = () => { banner.hidden = navigator.onLine; document.documentElement.classList.toggle('is-offline', !navigator.onLine); };
  window.addEventListener('online', () => { sync(); R.toast('رجع النت'); });
  window.addEventListener('offline', sync);
  sync();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
})();
