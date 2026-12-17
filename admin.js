/* admin.js — وضع المطوّر المخفي: 7 ضغطات متتالية على رقم الإصدار (حسابي) + رمز سري للأدمن.
   الرمز يُحفظ مُجزّأ على هالجهاز فقط (أول مرة تحدده انت). اللوحة تعرض تشخيص محلي ولا تعرض أي مفتاح. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const ver = $('#appVersion');
  ver.textContent = 'الإصدار ' + R.VERSION;

  let taps = 0, last = 0;
  document.addEventListener('click', (e) => { if (e.target !== ver) taps = 0; }, true);   // أي ضغطة ثانية تقطع التتابع
  ver.addEventListener('click', () => {
    const now = Date.now();
    taps = now - last < 2000 ? taps + 1 : 1; last = now;
    if (taps >= 7) { taps = 0; openGate(); }
  });

  // ---------- البوابة ----------
  const gateMsg = $('#adminGateMsg'), code = $('#adminCode'), code2 = $('#adminCode2'), go = $('#adminGo');
  const hex = (b) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
  const hash = async (c, salt) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('admin::' + salt + '::' + c)));
  const cfg = () => R.store.getJSON(R.KEYS.admin, null);
  let tries = 0, until = 0;

  function openGate() {
    code.value = ''; code2.value = '';
    const first = !cfg();
    code2.hidden = !first;
    gateMsg.textContent = first ? 'أول مرة: اختر رمز سري للأدمن (6 أحرف أو أكثر). ينحفظ مُجزّأ على هذا الجهاز فقط.' : 'أدخل رمز الأدمن السري.';
    R.modal.open('adminGate');
    setTimeout(() => code.focus(), 50);
  }
  go.addEventListener('click', async () => {
    if (!(window.crypto && crypto.subtle)) { R.toast('يحتاج اتصال آمن (https)', true); return; }
    const c = cfg();
    if (!c) {
      if (code.value.length < 6) { R.toast('الرمز لازم 6 أحرف أو أكثر', true); return; }
      if (code.value !== code2.value) { R.toast('الرمزين غير متطابقين', true); return; }
      const salt = hex(crypto.getRandomValues(new Uint8Array(12)));
      R.store.setJSON(R.KEYS.admin, { salt, hash: await hash(code.value, salt) });
      R.modal.close('adminGate'); openPanel(); return;
    }
    if (Date.now() < until) { R.toast(`انتظر ${Math.ceil((until - Date.now()) / 1000)} ثانية`, true); return; }
    if ((await hash(code.value, c.salt)) === c.hash) { tries = 0; R.modal.close('adminGate'); openPanel(); return; }
    tries++; code.value = '';
    if (tries >= 5) { until = Date.now() + 60000; tries = 0; R.toast('محاولات كثيرة. انتظر دقيقة', true); }
    else R.toast(`الرمز غلط (${tries}/5)`, true);
  });
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
  code2.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });

  // ---------- التشخيص ----------
  const body = $('#adminBody');
  let report = '';

  async function collect() {
    const S = []; const add = (title, rows) => S.push({ title, rows });   // row: [label, value, status?]
    const ok = 'ok', warn = 'warn', bad = 'bad';

    // التطبيق
    const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    add('التطبيق', [
      ['الإصدار', R.VERSION], ['وضع التشغيل', standalone ? 'تطبيق مثبّت' : 'متصفح'], ['الاتصال', navigator.onLine ? 'متصل' : 'بدون نت'],
      ['الشاشة', `${innerWidth}×${innerHeight} @${window.devicePixelRatio}`], ['المتصفح', (navigator.userAgent.match(/(Chrome|Firefox|Safari|Edg)\/[\d.]+/) || [navigator.userAgent.slice(0, 40)])[0]],
      ['الوقت', new Date().toLocaleString('en-GB')]
    ]);

    // الكاش والأوفلاين
    const rows = [];
    let reg = null;
    if ('serviceWorker' in navigator) { try { reg = await navigator.serviceWorker.getRegistration(); } catch (_) {} }
    rows.push(['Service Worker', reg ? (reg.active ? 'فعّال' : reg.installing ? 'يتثبّت' : reg.waiting ? 'بالانتظار' : '؟') : 'غير مسجّل', reg ? ok : bad]);
    rows.push(['يتحكم بالصفحة', navigator.serviceWorker && navigator.serviceWorker.controller ? 'نعم' : 'لا (يتفعّل بعد تحديث الصفحة)', navigator.serviceWorker && navigator.serviceWorker.controller ? ok : warn]);
    let missing = [], cacheNames = [];
    if (window.caches) {
      cacheNames = await caches.keys();
      for (const n of cacheNames) { const c = await caches.open(n); rows.push([`كاش ${n}`, (await c.keys()).length + ' ملف']); }
      const files = (self.RORY_FILES || []).filter((f) => f !== './');
      for (const f of files) { if (!(await caches.match(f, { ignoreSearch: true }))) missing.push(f.replace('./', '')); }
      rows.push(['ملفات التطبيق بالكاش', missing.length ? `ناقص ${missing.length}: ${missing.join(', ')}` : 'كاملة ✓', missing.length ? bad : ok]);
    } else rows.push(['Cache API', 'غير مدعومة', bad]);
    add('الكاش والأوفلاين', rows);

    // التخزين
    const srows = [];
    let est = null; try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (_) {}
    if (est) srows.push(['المساحة المستخدمة', `${R.fmtBytes(est.usage || 0)} من ${R.fmtBytes(est.quota || 0)}`, (est.usage / est.quota) > 0.8 ? warn : ok]);
    let persisted = null; try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (_) {}
    srows.push(['تخزين دائم', persisted === null ? 'غير مدعوم' : persisted ? 'نعم' : 'لا (ممكن المتصفح يمسح عند امتلاء المساحة)', persisted ? ok : warn]);
    const groups = { 'الدردشات': 0, 'الملاحظات': 0, 'حزم اللغات والمراجعة': 0, 'سجل الأخطاء': 0, 'إعدادات وألعاب': 0, 'أخرى': 0 };
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i), sz = (k.length + (localStorage.getItem(k) || '').length) * 2; total += sz;
      const g = k === R.KEYS.chat ? 'الدردشات' : /notes/.test(k) ? 'الملاحظات' : /^rory_(pack|srs)_/.test(k) ? 'حزم اللغات والمراجعة' : k === R.KEYS.errlog ? 'سجل الأخطاء' : k.startsWith('rory_') ? 'إعدادات وألعاب' : 'أخرى';
      groups[g] += sz;
    }
    srows.push(['localStorage (الإجمالي)', `${R.fmtBytes(total)} من ~5 MB`, total > 4e6 ? bad : total > 3e6 ? warn : ok]);
    Object.entries(groups).filter(([, v]) => v).forEach(([k, v]) => srows.push(['  ' + k, R.fmtBytes(v)]));
    add('التخزين', srows);

    // فحوصات ونواقص
    const chk = [];
    chk.push(['اتصال آمن (HTTPS)', window.isSecureContext ? 'نعم' : 'لا — القفل والبصمة والمايك تحتاجه', window.isSecureContext ? ok : bad]);
    const man = document.querySelector('link[rel="manifest"]');
    let manOk = false; if (man) { try { manOk = (await fetch(man.href, { cache: 'no-store' })).ok; } catch (_) { manOk = null; } }
    chk.push(['Manifest', man ? (manOk ? 'يشتغل' : manOk === null ? 'تعذر الفحص (أوفلاين؟)' : 'ما ينفتح') : 'غير مرتبط', man && manOk ? ok : warn]);
    for (const ic of ['launchericon-192x192.png', 'launchericon-512x512.png']) {
      let st = warn, txt;
      try { const r = await fetch(ic, { cache: 'no-store' }); st = r.ok ? ok : bad; txt = r.ok ? 'موجودة' : 'غير موجودة (' + r.status + ')'; } catch (_) { txt = (await (window.caches && caches.match(ic))) ? 'موجودة بالكاش' : 'تعذر الفحص'; }
      chk.push(['أيقونة ' + ic.match(/\d+/)[0], txt, st]);
    }
    chk.push(['مفتاح الذكاء', R.ai.hasKey() ? 'موجود' : 'غير موجود — الردود محلية فقط', R.ai.hasKey() ? ok : warn]);
    if (R.store.get(R.KEYS.noThink) === '1') chk.push(['إعداد التفكير السريع', 'رفضه الموديل (يرسل بدونه)', warn]);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    chk.push(['الإدخال الصوتي', SR ? 'مدعوم' : 'غير مدعوم', SR ? ok : warn]);
    const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    const arV = voices.filter((v) => /^ar/i.test(v.lang)).length;
    chk.push(['أصوات الاستماع', window.speechSynthesis ? `${voices.length} صوت (${arV} عربي)` : 'غير مدعوم', arV ? ok : warn]);
    chk.push(['الحافظة (نسخ)', navigator.clipboard && window.isSecureContext ? 'مدعومة' : 'بديل قديم', navigator.clipboard ? ok : warn]);
    let bioOk = false; try { bioOk = window.PublicKeyCredential ? await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable() : false; } catch (_) {}
    chk.push(['البصمة (WebAuthn)', bioOk ? 'متاحة' : 'غير متاحة بهالجهاز/المتصفح', bioOk ? ok : warn]);
    chk.push(['قفل PIN', R.store.getJSON(R.KEYS.pin, null) ? 'مفعّل' : 'غير مفعّل', R.store.getJSON(R.KEYS.pin, null) ? ok : warn]);
    const packs = (R.lang ? R.lang.packs : []).filter(([c]) => R.lang.getPack(c)).length;
    chk.push(['حزم اللغات المحمّلة', `${packs} من 6`, packs ? ok : warn]);
    chk.push(['ذاكرة الصفحة (JS heap)', (performance.memory ? R.fmtBytes(performance.memory.usedJSHeapSize) : 'غير متاح'), ok]);
    add('الفحوصات والنواقص', chk);

    // الأخطاء
    const errs = R.errlog.get();
    add(`سجل الأخطاء (${errs.length})`, [['__errors__', errs]]);
    return S;
  }

  const cls = (s) => (s ? ` class="${s}"` : '');
  async function build() {
    body.innerHTML = '<p class="muted">جاري الفحص...</p>';
    const S = await collect();
    let html = '', text = `تقرير تشخيص روري ${R.VERSION}\n`;
    for (const sec of S) {
      html += `<h4>${R.esc(sec.title)}</h4>`; text += `\n== ${sec.title} ==\n`;
      for (const r of sec.rows) {
        if (r[0] === '__errors__') {
          const errs = r[1];
          if (!errs.length) { html += '<div class="r"><span class="ok">لا توجد أخطاء مسجّلة</span></div>'; text += 'لا توجد أخطاء\n'; continue; }
          errs.slice().reverse().slice(0, 30).forEach((e) => {
            const t = new Date(e.t).toLocaleString('en-GB');
            html += `<div class="r"><span class="bad">${R.esc(e.k)} — ${R.esc(e.m)}</span><span>${R.esc(t)}</span></div>` + (e.x ? `<pre>${R.esc(e.x)}</pre>` : '');
            text += `[${t}] ${e.k}: ${e.m}${e.x ? '\n   ' + e.x.replace(/\n/g, '\n   ') : ''}\n`;
          });
          continue;
        }
        html += `<div class="r"><span${cls(r[2])}>${R.esc(r[0])}</span><span>${R.esc(r[1])}</span></div>`;
        text += `${r[2] === 'bad' ? '❌' : r[2] === 'warn' ? '⚠️' : r[2] === 'ok' ? '✅' : '•'} ${r[0].trim()}: ${r[1]}\n`;
      }
    }
    body.innerHTML = html; report = text;
  }
  function openPanel() { R.modal.open('adminPanel'); build(); }

  $('#adminRefresh').addEventListener('click', build);
  $('#adminCopy').addEventListener('click', () => R.copy(report || 'لا يوجد تقرير'));
  $('#adminClearErr').addEventListener('click', () => { R.errlog.clear(); build(); R.toast('انمسح سجل الأخطاء'); });
  $('#adminPersist').addEventListener('click', async () => {
    try { const r = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; R.toast(r ? 'تم تفعيل التخزين الدائم' : 'المتصفح رفض الطلب', !r); } catch (_) { R.toast('غير مدعوم', true); }
    build();
  });
  R.armed($('#adminResetCache'), async () => {
    try {
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
      if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    } catch (_) {}
    location.reload();
  }, 'اضغط مرة ثانية للتأكيد');

  R.admin = { build, openGate };
})();
