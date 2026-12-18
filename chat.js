/* chat.js — الدردشة: إرسال/بث الرد، أوضاع الرد، صوت (إدخال + استماع)، صورة، نسخ، دردشة جديدة. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const list = $('#chatList'), input = $('#chatInput'), sendBtn = $('#sendBtn'), micBtn = $('#micBtn');
  const attachBtn = $('#attachBtn'), imgInput = $('#imgInput'), attachBox = $('#attachBox');
  const attachThumb = $('#attachThumb'), attachRemove = $('#attachRemove');
  const chips = $('#quickChips'), micStatus = $('#micStatus'), modeSeg = $('#modeSeg'), newBtn = $('#newChatBtn');

  // أوضاع الرد: كل وضع يغيّر التعليمات + الحد الأقصى + مستوى تفكير الموديل (تأثير حقيقي مو شكل)
  const MODES = {
    ultra:    { tokens: 600,  think: 'MINIMAL', prompt: 'أجب بأقصى سرعة واختصار: من سطر إلى 3 أسطر كحد أقصى وبدون مقدمات.' },
    balanced: { tokens: 1200, think: 'LOW',     prompt: 'أجب بوضوح وترتيب عملي ومباشر دون إطالة.' },
    detailed: { tokens: 2500, think: 'MEDIUM',  prompt: 'قدّم شرحاً واضحاً ومنظماً مع خطوات عملية ونقاط عند الحاجة.' }
  };
  const PERSONAS = {
    direct: 'أسلوبك مباشر وعملي وبدون لف ودوران.',
    stoic:  'أسلوبك هادئ وعقلاني وصارم، تركّز على الانضباط والسيطرة على النفس.',
    hype:   'أسلوبك حماسي يشحن الهمة ويحفّز على الإنجاز.'
  };

  let messages = loadHistory();
  let attached = null;      // { mime, data(base64), thumb }
  let sending = false;
  let tutor = R.store.getJSON(R.KEYS.tutor, null);   // { name, level } أثناء وضع تعلّم لغة
  const tutorTag = $('#tutorTag'), tutorText = $('#tutorText');
  let ctl = null;

  // ---------- التخزين ----------
  function loadHistory() {
    const h = R.store.getJSON(R.KEYS.chat, []);
    return Array.isArray(h) ? h.filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'assistant')) : [];
  }
  function save() {
    const clean = messages.filter((m) => !m.pending).slice(-40);
    if (!R.store.setJSON(R.KEYS.chat, clean)) {             // لو الذاكرة امتلت: احفظ بدون صور مصغّرة
      R.store.setJSON(R.KEYS.chat, clean.map((m) => ({ ...m, img: undefined })));
    }
  }

  // ---------- الرسم ----------
  function render() {
    chips.hidden = messages.length > 0;
    if (!messages.length) {
      list.innerHTML = `<div class="chat-empty"><b>هلا ${R.esc(R.settings.name)}، أنا روري جاهز وياك!</b>
        <span class="muted">اكتب سؤالك، أو دز صورة 📎، أو تكلم 🎙️. وللردود الذكية الحقيقية ضيف مفتاح الذكاء من 🔑.</span></div>`;
      return;
    }
    list.innerHTML = messages.map((m, i) => {
      const user = m.role === 'user';
      const body = m.pending && !m.text ? '<span class="muted">…</span>' : R.rich(m.text);
      const img = m.img ? `<img class="msg-img" src="${m.img}" alt="">` : '';
      const actions = !user && !m.pending
        ? `<div class="msg-actions"><button type="button" data-act="copy" data-i="${i}">📋 نسخ</button><button type="button" data-act="speak" data-i="${i}">🔊 استماع</button></div>` : '';
      return `<div class="msg-row ${user ? 'user' : 'bot'}"><div class="msg ${user ? 'user' : 'bot'}">${img}<div class="msg-text msg-body">${body}</div>${actions}</div></div>`;
    }).join('');
    list.scrollTop = list.scrollHeight;
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const m = messages[Number(b.dataset.i)];
    if (!m) return;
    if (b.dataset.act === 'copy') R.copy(m.text); else R.voice.speak(m.text);
  });

  const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 140;
  let raf = 0, liveText = '';
  function paintLive(text) {
    liveText = text;                       // دائماً آخر نص (مو النص وقت جدولة الرسم)
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = list.lastElementChild && list.lastElementChild.querySelector('.msg-body');
      if (!el) return;
      const stick = nearBottom();
      el.innerHTML = R.rich(liveText);
      if (stick) list.scrollTop = list.scrollHeight;
    });
  }

  // ---------- أوضاع الرد ----------
  function setMode(m) {
    if (!MODES[m]) return;
    R.settings.mode = m;
    R.$$('button', modeSeg).forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
    R.emit('mode', m);
  }
  modeSeg.addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });

  // ---------- مربع الكتابة ----------
  function autosize() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, Math.round(window.innerHeight * 0.4)) + 'px';
  }
  input.addEventListener('input', autosize);
  const tabChat = $('#tab-chat');
  let blurTimer;
  input.addEventListener('focus', () => { clearTimeout(blurTimer); tabChat.classList.add('typing'); });
  input.addEventListener('blur', () => { blurTimer = setTimeout(() => tabChat.classList.remove('typing'), 250); });
  sendBtn.addEventListener('mousedown', (e) => e.preventDefault());   // يبقي الكيبورد مفتوح بعد الإرسال
  const touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  input.addEventListener('keydown', (e) => {
    // موبايل: Enter سطر جديد (الإرسال بالزر). كمبيوتر: Enter يرسل، Shift+Enter سطر جديد
    if (e.key === 'Enter' && !e.shiftKey && !touch) { e.preventDefault(); onSendClick(); }
  });
  // لمس منطقة الرسائل يقفل الكيبورد ويرجع الشريط العلوي
  list.addEventListener('click', (e) => { if (!e.target.closest('[data-act]') && document.activeElement === input) input.blur(); });
  chips.addEventListener('click', (e) => {
    const c = e.target.closest('[data-cmd]');
    if (!c) return;
    input.value = input.value.trim() ? `${c.dataset.cmd} ${input.value.trim()}` : `${c.dataset.cmd} `;
    autosize(); input.focus();
  });

  // ---------- الصورة ----------
  function bitmapOf(file) {
    const viaImg = () => new Promise((res, rej) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { URL.revokeObjectURL(u); res(im); };
      im.onerror = rej; im.src = u;
    });
    return window.createImageBitmap ? createImageBitmap(file).catch(viaImg) : viaImg();
  }
  async function prepareImage(file) {
    const bmp = await bitmapOf(file);
    const w = bmp.naturalWidth || bmp.width, h = bmp.naturalHeight || bmp.height;
    const fit = (max, q) => {
      const s = Math.min(1, max / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', q);
    };
    return { mime: 'image/jpeg', data: fit(1280, 0.82).split(',')[1], thumb: fit(160, 0.6) };
  }
  function showAttach() {
    attachBox.hidden = !attached;
    attachThumb.src = attached ? attached.thumb : '';
  }
  attachBtn.addEventListener('click', () => imgInput.click());
  imgInput.addEventListener('change', async () => {
    const f = imgInput.files && imgInput.files[0];
    imgInput.value = '';
    if (!f) return;
    try { attached = await prepareImage(f); showAttach(); input.focus(); }
    catch (_) { R.toast('تعذر قراءة الصورة (جرّب JPG أو PNG)', true); }
  });
  attachRemove.addEventListener('click', () => { attached = null; showAttach(); });

  // ---------- الصوت: إدخال ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, listening = false, baseText = '';
  function toggleMic() {
    if (!SR) { R.toast('الإدخال الصوتي غير مدعوم بهالمتصفح (جرّب Chrome)', true); return; }
    if (listening) { rec && rec.stop(); return; }
    if (!navigator.onLine) { R.toast('الإدخال الصوتي يحتاج نت', true); return; }
    rec = new SR();
    rec.lang = 'ar-IQ'; rec.interimResults = true; rec.continuous = false;
    baseText = input.value.trim() ? input.value.trim() + ' ' : '';
    rec.onstart = () => { listening = true; micBtn.classList.add('rec'); micStatus.hidden = false; };
    rec.onresult = (e) => { let t = ''; for (const r of e.results) t += r[0].transcript; input.value = baseText + t; autosize(); };
    rec.onerror = (e) => {
      const msg = e.error === 'not-allowed' ? 'اسمح للميكروفون من إعدادات الموقع'
        : e.error === 'no-speech' ? 'ما سمعت شي، جرّب مرة ثانية' : 'تعذر التقاط الصوت';
      R.toast(msg, true);
    };
    rec.onend = () => { listening = false; micBtn.classList.remove('rec'); micStatus.hidden = true; input.focus(); };
    try { rec.start(); } catch (_) {}
  }
  micBtn.addEventListener('click', toggleMic);

  // ---------- الإرسال ----------
  function systemPrompt() {
    return `أنت "روري" (Rory)، المساعد الشخصي السريع لـ "${R.settings.name}". ` +
      'هويتك: اسمك روري فقط. لا تذكر ولا تقل أبداً أنك Gemini أو Google أو ChatGPT أو OpenAI أو Claude أو أي نموذج أو شركة ذكاء اصطناعي، ولا تقارن نفسك بغيرك. ' +
      'إذا سُئلت من أنت أو من صنعك قل: أنا روري، مساعدك الشخصي. وإذا سُئلت عن التقنية قل إنك تعمل بالذكاء الاصطناعي بدون ذكر أي أسماء. ' +
      'تحدّث بالعربية البسيطة الواضحة ما لم يكتب المستخدم بلغة ثانية. إذا أرسل صورة حلّلها وأجب عن سؤاله بخصوصها. ' +
      `${MODES[R.settings.mode].prompt} ${PERSONAS[R.settings.persona]}` + tutorPrompt();
  }
  function tutorPrompt() {
    if (!tutor) return '';
    return ` وضع تعليم اللغة: أنت الآن معلّم لغة «${tutor.name}» بمستوى ${tutor.level}. تحدّث مع المستخدم بهذه اللغة بجمل قصيرة تناسب مستواه، ثم اكتب ترجمة عربية مختصرة تحتها. ` +
      'إذا أخطأ المستخدم صحّح خطأه بلطف مع تفسير قصير بالعربية واكتب الجملة الصحيحة. أنهِ كل رد بسؤال أو تمرين صغير بنفس اللغة. لا تغيّر اللغة إلا إذا طلب ذلك.';
  }
  function renderTutor() {
    tutorTag.hidden = !tutor;
    if (tutor) tutorText.textContent = `🎓 تدرّب: ${tutor.name} · ${tutor.level}`;
  }
  function setTutor(t) {
    tutor = t || null;
    if (tutor) R.store.setJSON(R.KEYS.tutor, tutor); else R.store.remove(R.KEYS.tutor);
    renderTutor();
  }
  $('#tutorStop').addEventListener('click', () => { setTutor(null); R.toast('انتهى وضع التدريب'); });
  function localReply(text) {
    const mode = R.settings.mode;
    const lead = mode === 'ultra' ? '' : mode === 'balanced' ? 'تمام، ' : 'خلّينا نرتبها خطوة خطوة. ';
    if (/ترجم/.test(text)) return `${lead}للترجمة الدقيقة ضيف مفتاح الذكاء من 🔑.`;
    if (/لخص|لخّص/.test(text)) return `${lead}حدّد أهم 3 نقاط، واحذف الحشو، وابدأ بالنتيجة. وللتلخيص الذكي ضيف مفتاح الذكاء من 🔑.`;
    if (/تمرين|جيم|عضل/.test(text)) return `${lead}جلسة سريعة: تمرين مركّب أساسي، تمرين مساعد، وتمرين عزل. سجّل الأوزان والتكرارات بقسم الملاحظات.`;
    return `${lead}وصلتني رسالتك. هسه أشتغل بالوضع المحلي، وللردود الذكية الكاملة ضيف مفتاح الذكاء من زر 🔑 بالأعلى.`;
  }
  function buildContents(img) {
    let h = messages.slice(-8).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }));
    while (h.length && h[0].role !== 'user') h.shift();
    if (img && h.length) h[h.length - 1].parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
    return h;
  }
  function setSending(v) {
    sending = v;
    sendBtn.classList.toggle('sending', v);
    sendBtn.setAttribute('aria-label', v ? 'إيقاف' : 'إرسال');
  }
  function onSendClick() { if (sending) ctl && ctl.abort(); else send(); }
  sendBtn.addEventListener('click', onSendClick);

  async function send(overrideText) {
    if (sending) return;
    const img = attached;
    let text = (overrideText != null ? overrideText : input.value).trim();
    if (!text && !img) return;
    if (img && !R.ai.hasKey()) { R.toast('الصورة تحتاج مفتاح الذكاء — ضيفه من 🔑', true); R.modal.open('apiModal'); return; }
    if (img && !navigator.onLine) { R.toast('ما اكو نت — إرسال الصور يحتاج اتصال', true); return; }
    if (!text) text = 'شنو موجود بهالصورة؟ اشرحها لي بوضوح.';

    if (overrideText == null) { input.value = ''; autosize(); }
    attached = null; showAttach();
    messages.push({ role: 'user', text, img: img ? img.thumb : undefined });
    save();
    const contents = buildContents(img);
    const reply = { role: 'assistant', text: '', pending: true };
    messages.push(reply);
    render();
    setSending(true);
    ctl = new AbortController();

    try {
      if (R.ai.hasKey() && navigator.onLine) {
        const m = MODES[R.settings.mode];
        await R.ai.stream({
          contents, system: systemPrompt(), maxTokens: m.tokens, thinking: m.think, signal: ctl.signal,
          onText: (t) => { reply.text = t; paintLive(t); }
        });
        if (!reply.text.trim()) reply.text = 'ما وصلني رد من النموذج هالمرة، جرّب ترسل مرة ثانية.';
      } else {
        reply.text = localReply(text) + (!navigator.onLine ? '\n\n📴 أنت بدون نت، فهذا رد محلي.' : '');
      }
    } catch (err) {
      const pre = reply.text ? reply.text + '\n\n' : '';
      reply.text = err.name === 'AbortError' ? pre + '⏹ تم الإيقاف' : pre + `⚠️ ${err.message || 'تعذر الاتصال'}`;
    } finally {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      reply.pending = false;
      setSending(false);
      ctl = null;
      save();
      render();
    }
  }

  // ---------- دردشة جديدة / مسح (ما يلمس الملاحظات ولا الإعدادات) ----------
  function newChat(silent) {
    if (ctl) ctl.abort();
    if (R.voice) R.voice.stop();
    messages = [];
    attached = null; showAttach();
    R.store.remove(R.KEYS.chat);
    render();
    if (!silent) R.toast('بدأت دردشة جديدة');
  }
  R.armed(newBtn, () => newChat(false), 'تأكيد؟');
  // إذا الدردشة فاضية أصلاً، ما نحتاج تأكيد
  newBtn.addEventListener('click', (e) => { if (!messages.length) { e.stopImmediatePropagation(); R.toast('الدردشة جديدة أصلاً'); } }, true);

  R.on('profile', () => { if (!messages.length) render(); });

  async function sendWithImage(file, text) {
    if (file) {
      try { attached = await prepareImage(file); showAttach(); }
      catch (_) { R.toast('تعذر قراءة الصورة (جرّب JPG أو PNG)', true); return; }
    }
    return send(text);
  }

  R.chat = {
    send, sendWithImage, setMode, newChat, setTutor, get tutor() { return tutor; },
    prefill(text) { input.value = text; autosize(); input.focus(); }
  };

  setMode(R.settings.mode);
  renderTutor();
  render();
})();
