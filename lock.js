/* lock.js — قفل الخصوصية برمز PIN. الرمز ينحفظ مُجزّأ (SHA-256 + salt) مو نص صريح. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const root = document.documentElement;
  const AWAY_MS = 15000;     // إذا غبت أكثر من 15 ثانية وانفتح التطبيق يقفل (مع القفل التلقائي)
  const MAX_TRIES = 5, COOLDOWN = 30000;

  const unlockInput = $('#unlockInput'), unlockBtn = $('#unlockBtn'), unlockMsg = $('#unlockMsg');
  const pinOld = $('#pinOld'), pinNew = $('#pinNew'), pinAuto = $('#pinAuto'), pinSave = $('#pinSave');
  const pinLockNow = $('#pinLockNow'), pinRemove = $('#pinRemove'), pinState = $('#pinState'), lockNowBtn = $('#lockNowBtn');

  let tries = 0, hiddenAt = 0;

  const getPin = () => R.store.getJSON(R.KEYS.pin, null);
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  async function hash(pin, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('القفل يحتاج اتصال آمن (https)');
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '::' + pin)));
  }
  const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(12)));

  function lock() {
    if (!getPin()) return;
    R.store.set(R.KEYS.locked, '1');
    root.classList.add('is-locked');
    unlockInput.value = ''; unlockMsg.textContent = '';
    setTimeout(() => unlockInput.focus(), 50);
  }
  function unlock() {
    R.store.remove(R.KEYS.locked);
    root.classList.remove('is-locked');
    tries = 0;
  }

  async function tryUnlock() {
    const p = getPin();
    if (!p) { unlock(); return; }
    const until = Number(R.store.get(R.KEYS.lockUntil, 0));
    if (Date.now() < until) { unlockMsg.textContent = `محاولات كثيرة. انتظر ${Math.ceil((until - Date.now()) / 1000)} ثانية.`; return; }
    try {
      if ((await hash(unlockInput.value, p.salt)) === p.hash) { unlock(); return; }
    } catch (e) { unlockMsg.textContent = e.message; return; }
    tries++;
    unlockInput.value = '';
    if (tries >= MAX_TRIES) {
      R.store.set(R.KEYS.lockUntil, String(Date.now() + COOLDOWN));
      tries = 0;
      unlockMsg.textContent = 'محاولات كثيرة. انتظر 30 ثانية.';
    } else {
      unlockMsg.textContent = `الرمز غلط (${tries}/${MAX_TRIES})`;
    }
  }

  function refreshUI() {
    const p = getPin();
    pinOld.hidden = !p;
    pinLockNow.hidden = !p;
    pinRemove.hidden = !p;
    pinState.hidden = !p;
    lockNowBtn.hidden = !p;
    pinAuto.checked = p ? p.auto !== false : true;
    pinSave.textContent = p ? 'تحديث الرمز' : 'تفعيل الرمز';
  }

  async function verifyOld() {
    const p = getPin();
    if (!p) return true;
    try { return (await hash(pinOld.value, p.salt)) === p.hash; } catch (_) { return false; }
  }

  pinSave.addEventListener('click', async () => {
    const existing = getPin();
    const val = pinNew.value.trim();
    if (existing && !val) {   // تعديل خيار القفل التلقائي فقط
      if (!(await verifyOld())) { R.toast('الرمز الحالي غلط', true); return; }
      R.store.setJSON(R.KEYS.pin, { ...existing, auto: pinAuto.checked });
      pinOld.value = ''; refreshUI(); R.toast('انحفظت الإعدادات');
      return;
    }
    if (!/^\d{4,12}$/.test(val)) { R.toast('الرمز لازم يكون أرقام فقط (4 إلى 12)', true); return; }
    if (!(await verifyOld())) { R.toast('الرمز الحالي غلط', true); return; }
    try {
      const salt = newSalt();
      R.store.setJSON(R.KEYS.pin, { salt, hash: await hash(val, salt), auto: pinAuto.checked });
    } catch (e) { R.toast(e.message, true); return; }
    pinNew.value = ''; pinOld.value = '';
    refreshUI(); R.toast('تم تفعيل القفل');
  });

  pinRemove.addEventListener('click', async () => {
    if (!(await verifyOld())) { R.toast('اكتب الرمز الحالي أولاً', true); return; }
    R.store.remove(R.KEYS.pin); R.store.remove(R.KEYS.locked);
    pinOld.value = ''; refreshUI(); R.toast('انشال القفل');
  });

  pinLockNow.addEventListener('click', lock);
  lockNowBtn.addEventListener('click', lock);
  unlockBtn.addEventListener('click', tryUnlock);
  unlockInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });

  // قفل تلقائي عند الرجوع للتطبيق بعد غياب
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    const p = getPin();
    if (p && p.auto !== false && hiddenAt && Date.now() - hiddenAt > AWAY_MS) lock();
  });

  // لو الصفحة انقفلت من السكربت اللي ببداية الصفحة بس ما في رمز (انحذف) → افتح
  if (root.classList.contains('is-locked')) {
    if (!getPin()) unlock(); else setTimeout(() => unlockInput.focus(), 100);
  }
  // رمز قديم بنسخة سابقة (base64) ما نعتمد عليه
  R.store.remove('rory_pin_enc_v1'); R.store.remove('rory_lock_state_v1');

  R.lock = { lock, refreshUI };
  refreshUI();
})();
