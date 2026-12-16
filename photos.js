/* photos.js — مساعد الصور (مبسّط): تختار/تصوّر صورة وتدزها لروري يحللها، + مولّد أوامر الصور.
   تعديل الألوان يصير من كاميرا الجهاز وتطبيق الصور نفسه. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const img = $('#phImg'), emptyEl = $('#phEmpty'), actions = $('#phActions');
  const gallery = $('#phGallery'), camera = $('#phCamera');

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
  const ASKS = {
    analyze:  'حلّل هذه الصورة بإيجاز وبشكل واضح: شنو بيها، الإضاءة، التكوين، وأي تفاصيل مهمة.',
    describe: 'اكتب وصفاً دقيقاً لهذه الصورة، ثم حوّله إلى أمر (prompt) احترافي بالإنجليزية لتوليد صورة مشابهة، وضعه بنهاية ردك بشكل واضح.',
    tips:     'اقترح تحسينات عملية لهذه الصورة: زاوية التصوير، الإضاءة، والألوان، وكيف أعدّلها من تطبيق الصور بجهازي.'
  };

  let file = null, url = '', mode = 'gym_natural', lang = 'en';

  // ---------- اختيار الصورة ----------
  function setFile(f) {
    if (url) URL.revokeObjectURL(url);
    file = f || null;
    url = f ? URL.createObjectURL(f) : '';
    img.src = url; img.hidden = !f; emptyEl.hidden = !!f; actions.hidden = !f;
  }
  $('#phPickGallery').addEventListener('click', () => gallery.click());
  $('#phPickCamera').addEventListener('click', () => camera.click());
  gallery.addEventListener('change', () => { setFile(gallery.files[0]); gallery.value = ''; });
  camera.addEventListener('change', () => { setFile(camera.files[0]); camera.value = ''; });
  $('#phRemove').addEventListener('click', () => setFile(null));

  function toChat(text) {
    if (!R.ai.hasKey()) { R.toast('هذا يحتاج مفتاح الذكاء — ضيفه من 🔑', true); R.modal.open('apiModal'); return; }
    R.nav.go('chat');
    R.chat.sendWithImage(file, text);
  }
  actions.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ph]'); if (!b || !file) return;
    toChat(ASKS[b.dataset.ph]);
  });

  // ---------- مولّد الأوامر ----------
  $('#phModes').innerHTML = Object.entries(PROMPTS).map(([k, p]) => `<button type="button" class="chip${k === mode ? ' active' : ''}" data-pmode="${k}">${p.label}</button>`).join('');
  const promptEl = $('#phPrompt'), idea = $('#phIdea');
  function buildPrompt() {
    const extra = idea.value.trim(), base = PROMPTS[mode][lang];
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
  $('#phImprove').addEventListener('click', () => {
    toChat(`طوّر هذا الأمر لتوليد الصور ليصير أدق وأقوى، واكتب النسخة النهائية بالإنجليزية بنهاية ردك:\n\n${buildPrompt()}`);
  });

  buildPrompt();
})();
