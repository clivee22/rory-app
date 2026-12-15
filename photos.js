/* photos.js — مختبر الصور: فلاتر محلية + مولّد أوامر + تحليل Gemini. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const canvas = $('#phCanvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const emptyEl = $('#phEmpty'), cmpBtn = $('#phCompare'), resetBtn = $('#phReset');
  const gallery = $('#phGallery'), camera = $('#phCamera');
  const PREVIEW_MAX = 1000, EXPORT_MAX = 2048;

  const SLIDERS = [
    { key: 'brightness', label: 'الإضاءة', min: 60, max: 150, def: 100, unit: '%' },
    { key: 'contrast', label: 'التباين', min: 70, max: 160, def: 100, unit: '%' },
    { key: 'saturation', label: 'التشبع اللوني', min: 50, max: 160, def: 100, unit: '%' },
    { key: 'warmth', label: 'الدفء', min: -30, max: 40, def: 0, unit: '' },
    { key: 'sharpness', label: 'الوضوح والحدة', min: 0, max: 100, def: 0, unit: '%' },
    { key: 'vignette', label: 'تأثير الحواف', min: 0, max: 80, def: 0, unit: '%' }
  ];
  const PRESETS = {
    details: { label: '🔍 إبراز التفاصيل', v: { brightness: 104, contrast: 118, saturation: 108, warmth: 0, sharpness: 45, vignette: 0 } },
    cinema:  { label: '🎬 سينمائي',        v: { brightness: 96,  contrast: 128, saturation: 92,  warmth: 12, sharpness: 20, vignette: 38 } },
    clear:   { label: '✨ واضح',           v: { brightness: 108, contrast: 110, saturation: 112, warmth: 4,  sharpness: 55, vignette: 0 } },
    gym:     { label: '💪 جيم وملابس',     v: { brightness: 102, contrast: 124, saturation: 106, warmth: 8,  sharpness: 60, vignette: 22 } }
  };
  const PROMPTS = {
    gym_natural: { label: '🏋️ جيم وملابس طبيعي',
      en: "Enhance lighting, subtle muscle definition, and clothing fabric texture while strictly preserving the person's exact facial features, natural skin texture, body proportions, and original background environment. Clean natural gym photography, balanced shadows and highlights, realistic DSLR look, no artificial smoothing.",
      ar: 'حسّن الإضاءة وإبراز تفاصيل العضلات وملمس الملابس بشكل طبيعي ومتوازن، مع الحفاظ التام على ملامح الوجه الحقيقية ولون البشرة الطبيعي وتفاصيل الخلفية الأصلية بدون أي تغيير مصطنع.' },
    streetwear: { label: '🧥 ستريت وير سينمائي',
      en: 'Transform the photo into a high-end cinematic streetwear editorial shot. Crisp directional lighting, rich fabric details, sharp focus on the subject, natural film grain, realistic moody color grading, keeping the exact identity and facial structure intact.',
      ar: 'حوّل الصورة إلى لقطة ستريت وير سينمائية احترافية بإضاءة جانبية واضحة، مع إبراز تفاصيل الملابس بدقة عالية وتدرج لوني فخم مع الحفاظ الكامل على هوية وملامح الشخص.' },
    bg_replace: { label: '🌃 تغيير الخلفية',
      en: 'Keep the subject, pose, lighting on the body, and facial features 100% unchanged, and seamlessly replace the background with a modern minimalist luxury dark studio / urban night bokeh setting with matching rim lighting and natural shadows.',
      ar: 'حافظ على الشخص ووضعيته وملامح وجهه وإضاءة جسمه بنسبة 100% كما هي، واستبدل الخلفية إلى استوديو عصري داكن وفخم مع إضاءة متناسقة وظلال واقعية.' },
    new_scene: { label: '🎨 مشهد جديد',
      en: 'Create a photorealistic cinematic portrait inspired by the subject in the reference image, maintaining exact facial identity and build, shot on 35mm lens, natural dramatic lighting, ultra-detailed textures, realistic atmosphere.',
      ar: 'أنشئ مشهد بورتريه سينمائي واقعي مستوحى من الشخص في الصورة المرجعية مع الحفاظ الدقيق على ملامح الوجه والبنية الجسدية، بعدسة 35mm وإضاءة واقعية.' }
  };

  let source = null, showOriginal = false, mode = 'gym_natural', lang = 'en', scheduled = false;
  const state = {};
  SLIDERS.forEach((s) => { state[s.key] = s.def; });

  // ---------- بناء الواجهة من التعريفات (بدل تكرار HTML) ----------
  $('#phSliders').innerHTML = SLIDERS.map((s) => `
    <div class="slider"><div class="slider-top"><span>${s.label}</span><b id="phv-${s.key}">${s.def}${s.unit}</b></div>
    <input type="range" data-k="${s.key}" min="${s.min}" max="${s.max}" value="${s.def}" aria-label="${s.label}"></div>`).join('');
  $('#phPresets').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="chip" data-preset="${k}">${p.label}</button>`).join('');
  $('#phModes').innerHTML = Object.entries(PROMPTS).map(([k, p]) => `<button type="button" class="chip${k === mode ? ' active' : ''}" data-pmode="${k}">${p.label}</button>`).join('');

  // ---------- الرسم ----------
  function draw(cv, c, maxDim, applyFx) {
    const s = Math.min(1, maxDim / Math.max(source.width, source.height));
    cv.width = Math.max(1, Math.round(source.width * s));
    cv.height = Math.max(1, Math.round(source.height * s));
    c.filter = applyFx ? `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturation}%)` : 'none';
    c.drawImage(source, 0, 0, cv.width, cv.height);
    c.filter = 'none';
    if (!applyFx) return;
    if (state.warmth !== 0) {
      c.globalCompositeOperation = 'overlay';
      c.fillStyle = state.warmth > 0 ? `rgba(255,140,40,${state.warmth / 100})` : `rgba(40,120,255,${Math.abs(state.warmth) / 100})`;
      c.fillRect(0, 0, cv.width, cv.height);
      c.globalCompositeOperation = 'source-over';
    }
    if (state.sharpness > 0) sharpen(c, cv.width, cv.height, state.sharpness / 100);
    if (state.vignette > 0) {
      const g = c.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.3, cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${state.vignette / 100})`);
      c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    }
  }
  function sharpen(c, w, h, amount) {
    const img = c.getImageData(0, 0, w, h), d = img.data, o = new Uint8ClampedArray(d);
    const k = amount * 0.9;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const v = o[i + ch] * (1 + 4 * k) - k * (o[i - 4 + ch] + o[i + 4 + ch] + o[i - w * 4 + ch] + o[i + w * 4 + ch]);
        d[i + ch] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
    c.putImageData(img, 0, 0);
  }
  function render() {
    scheduled = false;
    if (!source) return;
    draw(canvas, ctx, PREVIEW_MAX, !showOriginal);
  }
  function schedule() { if (!scheduled) { scheduled = true; requestAnimationFrame(render); } }

  function syncSliders() {
    SLIDERS.forEach((s) => {
      $(`[data-k="${s.key}"]`).value = state[s.key];
      $('#phv-' + s.key).textContent = state[s.key] + s.unit;
    });
  }
  function resetFilters() { SLIDERS.forEach((s) => { state[s.key] = s.def; }); syncSliders(); schedule(); }

  $('#phSliders').addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    state[k] = Number(e.target.value);
    $('#phv-' + k).textContent = e.target.value + SLIDERS.find((s) => s.key === k).unit;
    schedule();
  });
  $('#phPresets').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b) return;
    if (!source) { R.toast('اختر صورة أول', true); return; }
    Object.assign(state, PRESETS[b.dataset.preset].v); syncSliders(); schedule();
  });
  resetBtn.addEventListener('click', resetFilters);
  cmpBtn.addEventListener('click', () => {
    showOriginal = !showOriginal;
    cmpBtn.textContent = showOriginal ? 'المعدّلة' : 'الأصلية';
    schedule();
  });

  // ---------- تحميل الصورة ----------
  function loadFile(file) {
    if (!file) return;
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      source = im; showOriginal = false; cmpBtn.textContent = 'الأصلية';
      emptyEl.hidden = true; canvas.hidden = false; cmpBtn.hidden = false; resetBtn.hidden = false;
      resetFilters();
    };
    im.onerror = () => R.toast('تعذر فتح الصورة', true);
    im.src = url;
  }
  $('#phPickGallery').addEventListener('click', () => gallery.click());
  $('#phPickCamera').addEventListener('click', () => camera.click());
  gallery.addEventListener('change', () => { loadFile(gallery.files[0]); gallery.value = ''; });
  camera.addEventListener('change', () => { loadFile(camera.files[0]); camera.value = ''; });

  $('#phDownload').addEventListener('click', () => {
    if (!source) { R.toast('اختر صورة أول', true); return; }
    const cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true });
    draw(cv, c, EXPORT_MAX, true);
    cv.toBlob((blob) => {
      if (!blob) { R.toast('تعذر حفظ الصورة', true); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `rory-${Date.now()}.jpg`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      R.toast('تم حفظ الصورة');
    }, 'image/jpeg', 0.92);
  });

  // ---------- مولّد الأوامر ----------
  const promptEl = $('#phPrompt'), idea = $('#phIdea');
  function buildPrompt() {
    const extra = idea.value.trim();
    const base = PROMPTS[mode][lang];
    const text = extra ? `${base} ${lang === 'ar' ? 'إضافة:' : 'Additional direction:'} ${extra}` : base;
    promptEl.textContent = text;
    promptEl.classList.toggle('rtl', lang === 'ar');
    return text;
  }
  $('#phModes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pmode]'); if (!b) return;
    mode = b.dataset.pmode;
    R.$$('#phModes .chip').forEach((x) => x.classList.toggle('active', x === b));
    buildPrompt();
  });
  $('#phLang').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]'); if (!b) return;
    lang = b.dataset.lang;
    R.$$('#phLang button').forEach((x) => x.classList.toggle('active', x === b));
    buildPrompt();
  });
  idea.addEventListener('input', buildPrompt);
  $('#phCopy').addEventListener('click', () => R.copy(buildPrompt()));

  // ---------- تحليل بـ Gemini ----------
  const aiWrap = $('#phAiWrap'), aiOut = $('#phAiOut'), aiBtn = $('#phAnalyze');
  aiBtn.addEventListener('click', async () => {
    if (!source) { R.toast('ارفع صورة أول', true); return; }
    if (!R.ai.hasKey()) { R.toast('ضيف مفتاح Gemini من 🔑', true); R.modal.open('apiModal'); return; }
    if (!navigator.onLine) { R.toast('التحليل يحتاج نت', true); return; }
    aiBtn.disabled = true; aiBtn.textContent = 'جاري التحليل...';
    aiWrap.hidden = false; aiOut.textContent = '…';
    try {
      const cv = document.createElement('canvas');
      draw(cv, cv.getContext('2d'), 1024, false);
      const data = cv.toDataURL('image/jpeg', 0.85).split(',')[1];
      const ask = `حلّل هذه الصورة بإيجاز: الإضاءة، التكوين، تفاصيل الملابس والخلفية. ثم طوّر هذا الوصف ليصير أمر توليد صور احترافي بالإنجليزية:\n"${buildPrompt()}"\nاكتب الأمر المطوّر بنهاية ردك.`;
      const out = await R.ai.generate({
        contents: [{ role: 'user', parts: [{ text: ask }, { inlineData: { mimeType: 'image/jpeg', data } }] }],
        maxTokens: 1500, thinking: 'LOW'
      });
      aiOut.textContent = out.trim() || 'ما وصلني رد، جرّب مرة ثانية.';
    } catch (err) {
      aiOut.textContent = '⚠️ ' + (err.message || 'تعذر التحليل');
    } finally {
      aiBtn.disabled = false; aiBtn.textContent = 'تحليل الصورة وتطوير الوصف عبر Gemini';
    }
  });
  $('#phAiCopy').addEventListener('click', () => R.copy(aiOut.textContent));

  buildPrompt();
})();
