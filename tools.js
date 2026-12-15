/* tools.js — قوالب الأوامر السريعة + ورشة النص. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const TEMPLATES = [
    { t: '🌐 ترجمة احترافية وسريعة', p: 'ترجم النص التالي بدقة وسلاسة مع الحفاظ على المعنى الأصلي والنبرة الطبيعية:' },
    { t: '📝 تلخيص فوري في نقاط', p: 'لخّص النص التالي في 4 نقاط مركزة وواضحة بدون حشو أو مقدمات:' },
    { t: '🏋️ ملاحظات تمرين ونتائج', p: 'رتّب جلسة التمرين التالية (التمارين، المجاميع، التكرارات، وملاحظة الأداء):' },
    { t: '⚡ أمر ماكرو سريع لروري', p: 'أنت روري مساعدي السريع؛ نفّذ المطلوب بدقة واختصار فوري:' }
  ];
  const text = $('#toolText');
  $('#toolList').innerHTML = TEMPLATES.map((x, i) => `<button type="button" class="tpl" data-i="${i}"><b>${x.t}</b><span>${x.p}</span></button>`).join('');
  $('#toolList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    text.value = TEMPLATES[Number(b.dataset.i)].p + '\n';
    text.focus();
  });
  $('#toolCopy').addEventListener('click', () => { if (text.value.trim()) R.copy(text.value); else R.toast('الورشة فاضية', true); });
  $('#toolSend').addEventListener('click', () => {
    const v = text.value.trim();
    if (!v) { R.toast('اكتب نص أول', true); return; }
    R.nav.go('chat');
    R.chat.send(v);
    text.value = '';
  });
})();
