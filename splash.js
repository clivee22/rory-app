/* splash.js — شاشة الترحيب (2.5 ثانية) مرة وحدة بكل جلسة. زر «دخول» يشغّل صوت ترحيب محلي (welcome.wav) ثم ينطق Welcome to Rory. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const el = $('#splash'), btn = $('#splashEnter');
  let shown = false;
  try { shown = sessionStorage.getItem('rory_splash_shown') === '1'; } catch (_) {}
  if (!R.settings.splash || shown) { el.remove(); return; }
  try { sessionStorage.setItem('rory_splash_shown', '1'); } catch (_) {}
  el.hidden = false;

  let done = false;
  const close = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 450); };
  const timer = setTimeout(close, 2500);

  function welcome() {
    const speak = () => R.voice && R.voice.speakIn('Welcome to Rory', 'en-US');
    try {
      const a = new Audio('welcome.wav');
      R.splashAudio = a;                                  // نمسك المرجع حتى ما ينحذف قبل ما يخلص
      a.addEventListener('ended', speak);
      const p = a.play();
      if (p && p.catch) p.catch(speak);
    } catch (_) { speak(); }
  }
  btn.addEventListener('click', () => { clearTimeout(timer); welcome(); close(); });
})();
