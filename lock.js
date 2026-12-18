/* lock.js — قفل الخصوصية: رمز PIN (مُجزّأ SHA-256 + salt) + فتح بالبصمة/الوجه عبر WebAuthn كخيار إضافي.
   البصمة تُستخدم كبوابة محلية: نطلب تحققاً من الجهاز (UV) ونتحقق من توقيع الاستجابة بالمفتاح العام المحفوظ. الـ PIN يبقى دائماً الاحتياطي. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const root = document.documentElement;
  const AWAY_MS = 15000;
  const MAX_TRIES = 5, COOLDOWN = 30000;

  const unlockInput = $('#unlockInput'), unlockBtn = $('#unlockBtn'), unlockMsg = $('#unlockMsg');
  const pinOld = $('#pinOld'), pinNew = $('#pinNew'), pinAuto = $('#pinAuto'), pinSave = $('#pinSave');
  const pinLockNow = $('#pinLockNow'), pinRemove = $('#pinRemove'), pinState = $('#pinState'), lockNowBtn = $('#lockNowBtn');
  const bioBox = $('#bioBox'), bioHelp = $('#bioHelp'), bioEnable = $('#bioEnable'), bioDisable = $('#bioDisable'), bioUnlockBtn = $('#bioUnlockBtn');

  let tries = 0, hiddenAt = 0, bioReady = false;

  const getPin = () => R.store.getJSON(R.KEYS.pin, null);
  const getBio = () => R.store.getJSON(R.KEYS.bio, null);
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  async function hash(pin, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('القفل يحتاج اتصال آمن (https)');
    return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '::' + pin)));
  }
  const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(12)));

  // ---------- أدوات base64url ----------
  const b64u = {
    enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); }
  };

  // ---------- القفل / الفتح ----------
  function lock() {
    if (!getPin()) return;
    R.store.set(R.KEYS.locked, '1');
    root.classList.add('is-locked');
    unlockInput.value = ''; unlockMsg.textContent = '';
    setTimeout(() => { if (getBio() && bioReady && document.hasFocus()) bioUnlock(true); else unlockInput.focus(); }, 350);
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

  // ---------- البصمة / الوجه (WebAuthn) ----------
  const bioSupported = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  async function bioAvailable() {
    if (!bioSupported()) return false;
    try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (_) { return false; }
  }

  async function bioRegister() {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Rory', id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'rory-user', displayName: 'Rory' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60000, attestation: 'none'
      }
    });
    const r = cred.response;
    R.store.setJSON(R.KEYS.bio, {
      id: b64u.enc(cred.rawId),
      pk: r.getPublicKey && r.getPublicKey() ? b64u.enc(r.getPublicKey()) : '',
      alg: r.getPublicKeyAlgorithm ? r.getPublicKeyAlgorithm() : -7
    });
  }

  function derToRaw(der) {                       // توقيع ECDSA من DER إلى r||s
    let o = 2; if (der[1] & 0x80) o += der[1] & 0x7f;
    const rl = der[o + 1]; const r = der.slice(o + 2, o + 2 + rl); o = o + 2 + rl;
    const sl = der[o + 1]; const s = der.slice(o + 2, o + 2 + sl);
    const fix = (x) => { while (x.length > 32 && x[0] === 0) x = x.slice(1); const out = new Uint8Array(32); out.set(x, 32 - x.length); return out; };
    const raw = new Uint8Array(64); raw.set(fix(r), 0); raw.set(fix(s), 32);
    return raw;
  }
  async function verifyAssertion(a, challenge, bio) {
    const cd = JSON.parse(new TextDecoder().decode(a.response.clientDataJSON));
    if (cd.type !== 'webauthn.get' || cd.challenge !== b64u.enc(challenge)) return false;
    const authData = new Uint8Array(a.response.authenticatorData);
    if (!(authData[32] & 0x04)) return false;    // لازم يكون المستخدم تحقق فعلاً (UV)
    if (!bio.pk) return true;
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', a.response.clientDataJSON));
    const signed = new Uint8Array(authData.length + 32); signed.set(authData); signed.set(hash, authData.length);
    const spki = b64u.dec(bio.pk), sig = new Uint8Array(a.response.signature);
    if (bio.alg === -7) {
      const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(sig), signed);
    }
    if (bio.alg === -257) {
      const key = await crypto.subtle.importKey('spki', spki, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, signed);
    }
    return true;
  }
  async function bioUnlock(silent) {
    const bio = getBio();
    if (!bio) return false;
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const a = await navigator.credentials.get({
        publicKey: { challenge, rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: b64u.dec(bio.id) }], userVerification: 'required', timeout: 60000 }
      });
      if (await verifyAssertion(a, challenge, bio)) { unlock(); return true; }
      unlockMsg.textContent = 'فشل التحقق بالبصمة. استخدم رمز PIN.';
    } catch (e) {
      if (e.name !== 'NotAllowedError') R.errlog.log('bio', e.message || e.name);
      if (!silent) unlockMsg.textContent = 'تعذر التحقق بالبصمة. استخدم رمز PIN.';
      else unlockInput.focus();
    }
    return false;
  }

  // ---------- الواجهة ----------
  async function refreshBio() {
    bioReady = await bioAvailable();
    const p = getPin(), b = getBio();
    bioBox.hidden = !p || !bioReady;
    bioDisable.hidden = !b;
    bioEnable.textContent = b ? '👆 إعادة تسجيل البصمة' : '👆 تفعيل البصمة / الوجه';
    bioHelp.textContent = b ? 'البصمة مفعّلة. رمز PIN يبقى الاحتياطي دائماً.' : 'يتطلب كتابة رمز PIN الحالي أعلاه، ثم يطلب منك الجهاز التحقق.';
    bioUnlockBtn.hidden = !(b && bioReady && p);
  }
  function refreshUI() {
    const p = getPin();
    pinOld.hidden = !p; pinLockNow.hidden = !p; pinRemove.hidden = !p; pinState.hidden = !p; lockNowBtn.hidden = !p;
    pinAuto.checked = p ? p.auto !== false : true;
    pinSave.textContent = p ? 'تحديث الرمز' : 'تفعيل الرمز';
    refreshBio();
  }
  async function verifyOld() {
    const p = getPin();
    if (!p) return true;
    try { return (await hash(pinOld.value, p.salt)) === p.hash; } catch (_) { return false; }
  }

  pinSave.addEventListener('click', async () => {
    const existing = getPin();
    const val = pinNew.value.trim();
    if (existing && !val) {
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
    R.store.remove(R.KEYS.pin); R.store.remove(R.KEYS.locked); R.store.remove(R.KEYS.bio);
    pinOld.value = ''; refreshUI(); R.toast('انشال القفل');
  });

  bioEnable.addEventListener('click', async () => {
    if (!(await verifyOld()) || !pinOld.value) { R.toast('اكتب رمز PIN الحالي أولاً', true); return; }
    try { await bioRegister(); pinOld.value = ''; refreshUI(); R.toast('تم تفعيل البصمة'); }
    catch (e) { R.toast(e.name === 'NotAllowedError' ? 'انلغى التحقق' : 'تعذر تفعيل البصمة على هالجهاز', true); if (e.name !== 'NotAllowedError') R.errlog.log('bio', e.message || e.name); }
  });
  bioDisable.addEventListener('click', () => { R.store.remove(R.KEYS.bio); refreshUI(); R.toast('انوقفت البصمة'); });
  bioUnlockBtn.addEventListener('click', () => bioUnlock(false));

  pinLockNow.addEventListener('click', lock);
  lockNowBtn.addEventListener('click', lock);
  unlockBtn.addEventListener('click', tryUnlock);
  unlockInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    const p = getPin();
    if (p && p.auto !== false && hiddenAt && Date.now() - hiddenAt > AWAY_MS) lock();
  });

  R.store.remove('rory_pin_enc_v1'); R.store.remove('rory_lock_state_v1');
  R.lock = { lock, unlock, refreshUI };
  refreshUI();

  // فتح تلقائي بالبصمة إذا الصفحة انفتحت مقفولة
  if (root.classList.contains('is-locked')) {
    if (!getPin()) unlock();
    else setTimeout(async () => { await refreshBio(); if (getBio() && bioReady && document.hasFocus()) bioUnlock(true); else unlockInput.focus(); }, 300);
  }
})();
