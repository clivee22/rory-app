/* lang.js — قسم تعلّم اللغات: حزم أوفلاين قابلة للتنزيل (جمل، مفردات، قواعد، اختبار) + تدرّب مع روري بأكثر من 60 لغة. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;

  // ---------- لغات المحادثة (روري يتدرّب معك فيها) ----------
  const LANGS = ('en:الإنجليزية|tr:التركية|fr:الفرنسية|es:الإسبانية|de:الألمانية|ja:اليابانية|it:الإيطالية|pt:البرتغالية|ru:الروسية|zh:الصينية|ko:الكورية|hi:الهندية|ur:الأردية|fa:الفارسية|ku:الكردية|he:العبرية|el:اليونانية|nl:الهولندية|sv:السويدية|no:النرويجية|da:الدنماركية|fi:الفنلندية|pl:البولندية|cs:التشيكية|sk:السلوفاكية|hu:المجرية|ro:الرومانية|bg:البلغارية|sr:الصربية|hr:الكرواتية|sl:السلوفينية|uk:الأوكرانية|be:البيلاروسية|lt:الليتوانية|lv:اللاتفية|et:الإستونية|sq:الألبانية|mk:المقدونية|bs:البوسنية|hy:الأرمنية|ka:الجورجية|az:الأذرية|kk:الكازاخية|uz:الأوزبكية|tk:التركمانية|ky:القيرغيزية|tg:الطاجيكية|mn:المنغولية|ps:البشتو|bn:البنغالية|ta:التاميلية|te:التيلوغوية|mr:الماراثية|gu:الغوجاراتية|pa:البنجابية|ne:النيبالية|si:السنهالية|th:التايلندية|vi:الفيتنامية|id:الإندونيسية|ms:الماليزية|fil:الفلبينية|my:البورمية|km:الخميرية|lo:اللاوية|sw:السواحيلية|am:الأمهرية|ha:الهوسا|yo:اليوروبا|zu:الزولو|af:الأفريكانية|so:الصومالية|mt:المالطية|is:الأيسلندية|ga:الأيرلندية|cy:الويلزية|ca:الكتالونية|eu:الباسكية|gl:الجاليكية|la:اللاتينية|eo:الإسبرانتو')
    .split('|').map((s) => { const i = s.indexOf(':'); return { code: s.slice(0, i), name: s.slice(i + 1) }; });
  R.langs = LANGS;

  // ---------- الحزم الأوفلاين ----------
  const PACKS = [['en', 'الإنجليزية', 'English'], ['tr', 'التركية', 'Türkçe'], ['fr', 'الفرنسية', 'Français'], ['es', 'الإسبانية', 'Español'], ['de', 'الألمانية', 'Deutsch'], ['ja', 'اليابانية', '日本語']];
  const pkey = (c) => R.KEYS.packPrefix + c;
  const getPack = (c) => R.store.getJSON(pkey(c), null);
  const packSize = (c) => { const s = R.store.get(pkey(c)); return s ? new Blob([s]).size : 0; };

  async function download(code) {
    const res = await fetch(`pack-${code}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error('تعذر تنزيل الحزمة');
    const data = await res.json();
    if (!data || !Array.isArray(data.phrases)) throw new Error('ملف الحزمة غير صالح');
    if (!R.store.setJSON(pkey(code), data)) throw new Error('الذاكرة ممتلئة، احذف حزمة أو ملاحظات قديمة');
  }

  const packList = $('#packList');
  function renderPacks() {
    packList.innerHTML = PACKS.map(([c, ar, nat]) => {
      const has = !!getPack(c);
      return `<div class="pack" data-c="${c}"><div><b>${ar} <span class="muted" dir="ltr">${nat}</span></b><span class="muted">${has ? '✓ محمّلة · ' + R.fmtBytes(packSize(c)) + ' · 26 جملة · 36 كلمة · 5 قواعد' : '26 جملة · 36 كلمة · 5 قواعد'}</span></div>
        <div class="btns">${has ? `<button class="btn btn-sm btn-primary" data-act="open">فتح</button><button class="btn btn-sm btn-danger" data-act="del" aria-label="حذف">🗑</button>` : `<button class="btn btn-sm btn-primary" data-act="get">⬇ تنزيل</button>`}</div></div>`;
    }).join('');
  }
  packList.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const code = b.closest('.pack').dataset.c;
    if (b.dataset.act === 'open') openPack(code);
    else if (b.dataset.act === 'del') { R.store.remove(pkey(code)); R.store.remove(R.KEYS.srsPrefix + code); renderPacks(); R.toast('انحذفت الحزمة'); }
    else {
      if (!navigator.onLine) { R.toast('التنزيل يحتاج نت', true); return; }
      b.disabled = true; b.textContent = '...';
      try { await download(code); R.toast('تم التنزيل — تشتغل بدون نت'); }
      catch (err) { R.toast(err.message || 'تعذر التنزيل', true); }
      renderPacks();
    }
  });

  // ---------- عارض الحزمة ----------
  const home = $('#langHome'), view = $('#langPack'), body = $('#packBody'), tabs = $('#packTabs');
  let exs = [];
  let P = null, curView = 'phrases', vocabCat = -1, vocabMode = 'list';
  const say = (t) => R.voice.speakIn(t, P.tts);
  const row = (x, i, attr) => `<div class="ph-row"><div class="txt"><div class="tgt">${R.esc(x.t)}</div>${x.p ? `<div class="rom">${R.esc(x.p)}</div>` : ''}<div class="mean">${R.esc(x.a)}</div></div><button class="btn-icon" type="button" data-say="${attr}${i}" aria-label="نطق">🔊</button></div>`;

  function openPack(code) {
    P = getPack(code);
    if (!P) { R.toast('الحزمة غير محمّلة', true); return; }
    $('#packTitle').textContent = `${P.name} — ${P.native}`;
    home.hidden = true; view.hidden = false; curView = 'phrases'; vocabCat = -1; vocabMode = 'list';
    R.$$('#packTabs button').forEach((b) => b.classList.toggle('active', b.dataset.v === 'phrases'));
    paint();
  }
  $('#packBack').addEventListener('click', () => { P = null; view.hidden = true; home.hidden = false; renderPacks(); });
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; curView = b.dataset.v; R.$$('#packTabs button').forEach((x) => x.classList.toggle('active', x === b)); paint(); });

  function paint() {
    ({ phrases: paintPhrases, vocab: paintVocab, grammar: paintGrammar, quiz: paintQuiz })[curView]();
  }

  function paintPhrases() {
    body.innerHTML = `<input id="packSearch" class="field" type="search" placeholder="🔍 ابحث بالجمل..." style="margin-bottom:6px"><div id="phList"></div>`;
    const draw = () => {
      const q = $('#packSearch').value.trim().toLowerCase();
      $('#phList').innerHTML = P.phrases.map((x, i) => ({ x, i })).filter(({ x }) => !q || (x.t + ' ' + x.a + ' ' + (x.p || '')).toLowerCase().includes(q)).map(({ x, i }) => row(x, i, 'p')).join('') || '<p class="muted">ما اكو نتائج.</p>';
    };
    $('#packSearch').addEventListener('input', draw); draw();
  }
  body.addEventListener('click', (e) => {
    const s = e.target.closest('[data-say]');
    if (s) {
      const [kind, idx] = [s.dataset.say[0], Number(s.dataset.say.slice(1))];
      const x = kind === 'p' ? P.phrases[idx] : kind === 'v' ? P.vocab[idx] : kind === 'e' ? exs[idx] : null;
      if (x) say(x.t);
    }
  });

  // ----- المفردات: قائمة + بطاقات مع تكرار متباعد (Leitner) -----
  const srsKey = () => R.KEYS.srsPrefix + P.code;
  const srs = () => R.store.getJSON(srsKey(), {});
  function paintVocab() {
    const cats = ['الكل'].concat(P.cats);
    const known = Object.values(srs()).filter((b) => b >= 3).length;
    body.innerHTML = `<div class="chips" id="vcCats" style="margin-bottom:8px">${cats.map((c, i) => `<button type="button" class="chip${i - 1 === vocabCat ? ' active' : ''}" data-cat="${i - 1}">${c}</button>`).join('')}</div>
      <div class="seg" id="vcMode" style="margin-bottom:8px"><button type="button" data-m="list" class="${vocabMode === 'list' ? 'active' : ''}">قائمة</button><button type="button" data-m="cards" class="${vocabMode === 'cards' ? 'active' : ''}">بطاقات تدريب</button></div>
      <p class="muted" style="margin-bottom:6px">أتقنت ${known} من ${P.vocab.length} كلمة</p><div id="vcBody"></div>`;
    $('#vcCats').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { vocabCat = Number(b.dataset.cat); paintVocab(); } });
    $('#vcMode').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { vocabMode = b.dataset.m; paintVocab(); } });
    const items = P.vocab.map((x, i) => ({ x, i })).filter(({ x }) => vocabCat < 0 || x.c === vocabCat);
    if (vocabMode === 'list') { $('#vcBody').innerHTML = items.map(({ x, i }) => row(x, i, 'v')).join(''); return; }
    flash(items);
  }
  let lastCard = -1;
  function flash(items) {
    const box = srs();
    const min = Math.min(...items.map(({ i }) => box[i] || 0));
    const pool = items.filter(({ i }) => (box[i] || 0) === min && (items.length < 2 || i !== lastCard));
    const { x, i } = pool[Math.floor(Math.random() * pool.length)] || items[0];
    lastCard = i;
    $('#vcBody').innerHTML = `<div class="flash" id="fc"><div class="tgt">${R.esc(x.t)}</div>${x.p ? `<div class="rom">${R.esc(x.p)}</div>` : ''}<div class="mean" id="fcA" hidden style="font-size:20px">${R.esc(x.a)}</div></div>
      <div class="grid2" style="margin-top:8px"><button id="fcSay" class="btn" type="button">🔊 نطق</button><button id="fcShow" class="btn btn-primary" type="button">أظهر المعنى</button></div>
      <div class="grid2" id="fcRate" hidden style="margin-top:8px"><button class="btn btn-success" data-r="1" type="button">✓ عرفتها</button><button class="btn btn-danger" data-r="0" type="button">✗ ما عرفتها</button></div>`;
    $('#fcSay').addEventListener('click', () => say(x.t));
    $('#fcShow').addEventListener('click', () => { $('#fcA').hidden = false; $('#fcRate').hidden = false; $('#fcShow').hidden = true; });
    $('#fcRate').addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      const s = srs(); s[i] = b.dataset.r === '1' ? Math.min((s[i] || 0) + 1, 4) : 0; R.store.setJSON(srsKey(), s);
      paintVocab();
    });
  }

  // ----- القواعد -----
  function paintGrammar() {
    exs = [];
    body.innerHTML = P.grammar.map((g) => `<div class="acc"><h4>${R.esc(g.title)}</h4><p class="mean">${R.esc(g.body)}</p>` +
      g.ex.map((x) => { exs.push(x); const i = exs.length - 1; return `<div class="ex"><div class="txt" style="flex:1;min-width:0"><div class="tgt" style="font-size:16px">${R.esc(x.t)}</div>${x.p ? `<div class="rom">${R.esc(x.p)}</div>` : ''}<div class="mean">${R.esc(x.a)}</div></div><button class="btn-icon" type="button" data-say="e${i}" aria-label="نطق" style="width:38px;height:38px;flex-basis:38px;font-size:16px">🔊</button></div>`; }).join('') + '</div>').join('');
  }

  // ----- الاختبار -----
  function paintQuiz() {
    const best = R.stats.get('quiz_' + P.code, { best: 0 }).best;
    body.innerHTML = `<h3>اختبار سريع (10 أسئلة)</h3><p class="muted" style="margin-bottom:10px">اختر المعنى الصحيح. ${best ? 'أفضل نتيجة لك: ' + best + '/10' : ''}</p><button id="qzStart" class="btn btn-primary btn-block" type="button">ابدأ الاختبار</button>`;
    $('#qzStart').addEventListener('click', () => runQuiz());
  }
  function runQuiz() {
    const order = P.vocab.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 10);
    let n = 0, score = 0;
    const ask = () => {
      if (n >= 10) {
        const k = 'quiz_' + P.code, b = R.stats.get(k, { best: 0 }); if (score > b.best) R.stats.set(k, { best: score });
        body.innerHTML = `<h3>انتهى الاختبار</h3><p class="game-status">${score} / 10 ${score >= 8 ? '🏆' : score >= 5 ? '👍' : '💪'}</p><button id="qzAgain" class="btn btn-primary btn-block" type="button">اختبار جديد</button>`;
        $('#qzAgain').addEventListener('click', runQuiz); return;
      }
      const qi = order[n], x = P.vocab[qi], toAr = n % 2 === 0;
      const wrong = P.vocab.map((_, i) => i).filter((i) => i !== qi && P.vocab[i].c === x.c).sort(() => Math.random() - 0.5).slice(0, 3);
      const opts = [qi, ...wrong].sort(() => Math.random() - 0.5);
      body.innerHTML = `<p class="muted">السؤال ${n + 1} / 10</p><div class="flash" style="min-height:110px"><div class="tgt">${R.esc(toAr ? x.t : x.a)}</div>${toAr && x.p ? `<div class="rom">${R.esc(x.p)}</div>` : ''}</div>` +
        opts.map((i) => `<button type="button" class="opt" data-i="${i}" dir="${toAr ? 'rtl' : 'ltr'}">${R.esc(toAr ? P.vocab[i].a : P.vocab[i].t)}</button>`).join('');
      R.$$('.opt', body).forEach((b) => b.addEventListener('click', async () => {
        R.$$('.opt', body).forEach((o) => { o.disabled = true; if (Number(o.dataset.i) === qi) o.classList.add('good'); });
        if (Number(b.dataset.i) === qi) score++; else b.classList.add('bad');
        n++; await R.wait(800); ask();
      }));
    };
    ask();
  }

  // ---------- تدرّب مع روري (60+ لغة) ----------
  const sel = $('#tutorLang'), filter = $('#langFilter');
  function fillLangs() {
    const q = filter.value.trim().toLowerCase();
    const list = LANGS.filter((l) => !q || l.name.includes(q) || l.code.includes(q));
    sel.innerHTML = list.map((l) => `<option value="${l.code}">${l.name} (${l.code})</option>`).join('');
  }
  filter.addEventListener('input', fillLangs);
  $('#langCount').textContent = LANGS.length;
  fillLangs();
  $('#tutorStart').addEventListener('click', () => {
    const l = LANGS.find((x) => x.code === sel.value);
    if (!l) { R.toast('اختر لغة', true); return; }
    if (!R.ai.hasKey()) { R.toast('التدريب بالمحادثة يحتاج مفتاح الذكاء — ضيفه من 🔑', true); R.modal.open('apiModal'); return; }
    if (!navigator.onLine) { R.toast('المحادثة تحتاج نت. استخدم الحزم الأوفلاين', true); return; }
    R.chat.newChat(true);
    R.chat.setTutor({ name: l.name, level: $('#tutorLevel').value });
    R.nav.go('chat');
    R.chat.send(`ابدأ الدرس: رحّب بي بـ${l.name} واسألني سؤالاً بسيطاً يناسب مستواي.`);
  });

  R.on('tab:lang', renderPacks);
  renderPacks();
  R.lang = { openPack, getPack, download, packs: PACKS };
})();
