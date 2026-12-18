/* settings.js — حسابي: الهوية، مفتاح API، مسح الدردشات، التثبيت. (القفل بملف lock.js) */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const nameEl = $('#meName'), modeEl = $('#meMode'), personaEl = $('#mePersona'), avatar = $('#meAvatar');
  const keyEl = $('#apiKeyInput'), dot = $('#apiDot');

  function refresh() {
    nameEl.value = R.settings.name;
    modeEl.value = R.settings.mode;
    personaEl.value = R.settings.persona;
    avatar.textContent = (R.settings.name.trim()[0] || 'ي').toUpperCase();
    dot.classList.toggle('on', R.ai.hasKey());
  }

  $('#meSave').addEventListener('click', () => {
    const n = nameEl.value.trim();
    if (n) R.settings.name = n;
    R.chat.setMode(modeEl.value);
    R.settings.persona = personaEl.value;
    refresh(); R.emit('profile'); R.toast('انحفظت الإعدادات');
  });
  R.on('mode', (m) => { modeEl.value = m; });

  // المظهر
  const setGlass = $('#setGlass'), setSplash = $('#setSplash');
  setGlass.checked = R.settings.glass; setSplash.checked = R.settings.splash;
  setGlass.addEventListener('change', () => { R.settings.glass = setGlass.checked; R.toast(setGlass.checked ? 'التأثير الزجاجي شغّال' : 'انوقف التأثير الزجاجي'); });
  setSplash.addEventListener('change', () => { R.settings.splash = setSplash.checked; });

  // مفتاح API
  const openApi = () => { keyEl.value = R.store.get(R.KEYS.apiKey, '') || ''; R.modal.open('apiModal'); };
  $('#apiBtn').addEventListener('click', openApi);
  $('#meApi').addEventListener('click', openApi);
  $('#apiSave').addEventListener('click', () => {
    const k = keyEl.value.trim();
    if (k.length < 10) { R.toast('المفتاح قصير أو غير صحيح', true); return; }
    R.store.set(R.KEYS.apiKey, k);
    R.store.remove(R.KEYS.noThink);
    R.modal.close('apiModal'); refresh(); R.toast('تم ربط المفتاح');
  });
  $('#apiClear').addEventListener('click', () => {
    R.store.remove(R.KEYS.apiKey); keyEl.value = '';
    R.modal.close('apiModal'); refresh(); R.toast('انمسح المفتاح');
  });

  // مسح الدردشات فقط (الملاحظات والإعدادات والمفتاح ما تنلمس)
  R.armed($('#meClearChat'), () => R.chat.newChat(false), 'اضغط مرة ثانية للتأكيد');

  // التثبيت
  let deferred = null;
  const installBtn = $('#installBtn');
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; installBtn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; R.toast('تم تثبيت روري'); });
  $('#installHelp').addEventListener('click', () => R.modal.open('installModal'));

  refresh();
})();
