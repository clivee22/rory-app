/* voice.js — صوت «استماع»: اختيار صوت الجهاز العربي + السرعة + درجة الصوت. يستخدم أصوات الجهاز (مجاني وبدون نت). */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const KEY = 'rory_voice_v1';
  const ss = window.speechSynthesis;
  const sel = $('#voiceSel'), rate = $('#voiceRate'), pitch = $('#voicePitch'), hint = $('#voiceHint');
  let current = '';

  const cfg = () => Object.assign({ name: '', rate: 1, pitch: 1 }, R.store.getJSON(KEY, {}));
  const arabicVoices = () => (ss ? ss.getVoices() : []).filter((v) => /^ar/i.test(v.lang));

  function stop() { if (ss) ss.cancel(); current = ''; }

  function speak(text) {
    if (!ss || !window.SpeechSynthesisUtterance) { R.toast('القراءة الصوتية غير مدعومة بهالمتصفح', true); return; }
    if (ss.speaking) { ss.cancel(); if (current === text) { current = ''; return; } }   // الضغطة الثانية توقف
    current = text;
    const c = cfg();
    const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/[*`#_>•]/g, ' ').replace(/\s+/g, ' ').trim();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ar-SA'; u.rate = c.rate; u.pitch = c.pitch;
    const vs = arabicVoices();
    const v = vs.find((x) => x.name === c.name) || vs[0];
    if (v) { try { u.voice = v; u.lang = v.lang; } catch (_) {} }
    else if (ss.getVoices().length) R.toast('ما لقيت صوت عربي بجهازك — شوف إعدادات الصوت بحسابي', true);
    u.onend = u.onerror = () => { current = ''; };
    ss.speak(u);
  }

  // نطق بلغة ثانية (للتعلّم): نبحث عن صوت جهازك لهذي اللغة
  function speakIn(text, lang) {
    if (!ss || !window.SpeechSynthesisUtterance) { R.toast('القراءة الصوتية غير مدعومة بهالمتصفح', true); return false; }
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = 0.9;
    const base = lang.split('-')[0].toLowerCase();
    const vs = ss.getVoices().filter((x) => x.lang.toLowerCase().startsWith(base));
    const v = vs.find((x) => x.lang.toLowerCase() === lang.toLowerCase()) || vs[0];
    if (v) { try { u.voice = v; u.lang = v.lang; } catch (_) {} }
    else if (ss.getVoices().length) { R.toast('جهازك ما بي صوت لهذه اللغة — نزّله من إعدادات تحويل النص إلى كلام', true); return false; }
    ss.speak(u);
    return true;
  }

  function fill() {
    const vs = arabicVoices(), c = cfg();
    sel.innerHTML = '<option value="">تلقائي (أول صوت عربي)</option>' +
      vs.map((v) => `<option value="${R.esc(v.name)}">${R.esc(v.name)} — ${R.esc(v.lang)}</option>`).join('');
    sel.value = vs.some((v) => v.name === c.name) ? c.name : '';
    hint.textContent = vs.length
      ? `لقيت ${vs.length} صوت عربي بجهازك. الأصوات المتوفرة فصحى أو لهجات عامة؛ ما اكو صوت عراقي جاهز بالمتصفح.`
      : 'ما لقيت صوت عربي بجهازك. نزّله من إعدادات الجهاز ← تحويل النص إلى كلام ← بيانات الصوت العربية.';
    rate.value = c.rate; pitch.value = c.pitch;
    $('#voiceRateV').textContent = Number(c.rate).toFixed(2).replace(/0$/, '');
    $('#voicePitchV').textContent = Number(c.pitch).toFixed(2).replace(/0$/, '');
  }
  const saveCfg = () => R.store.setJSON(KEY, { name: sel.value, rate: Number(rate.value), pitch: Number(pitch.value) });

  sel.addEventListener('change', saveCfg);
  rate.addEventListener('input', () => { $('#voiceRateV').textContent = rate.value; saveCfg(); });
  pitch.addEventListener('input', () => { $('#voicePitchV').textContent = pitch.value; saveCfg(); });
  $('#voiceTest').addEventListener('click', () => {
    if (ss) ss.cancel();
    current = '';
    speak('هلا بيك، آني روري مساعدك الشخصي، جاهز أساعدك بأي شي تحتاجه.');
  });

  if (ss) { if (ss.addEventListener) ss.addEventListener('voiceschanged', fill); }
  fill();

  R.voice = { speak, speakIn, stop };
})();
