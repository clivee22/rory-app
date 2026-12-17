/* games-more.js — ألعاب إضافية ضد روري (بدون نت): الرقم السري، الذاكرة، تحدي الحساب. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  R.games = R.games || {};
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ====================== تخمين الرقم السري ======================
  const numInput = $('#numInput'), numLog = $('#numLog'), numHelp = $('#numHelp'), numLeft = $('#numLeft');
  let nm = { mode: 'range', secret: 0, left: 0, over: false, hints: 0, log: [] };
  const nstat = () => R.stats.get('num', { played: 0, won: 0, bestRange: 0, bestCode: 0 });

  function numNew(mode, secretOverride) {
    nm = { mode: mode || nm.mode, over: false, hints: 0, log: [], hintInfo: [] };
    if (nm.mode === 'range') { nm.secret = secretOverride || rnd(1, 100); nm.left = 7; numHelp.textContent = 'روري اختار رقم من 1 إلى 100. عندك 7 محاولات، والتلميح يخصم محاولة.'; numInput.placeholder = 'رقم من 1 إلى 100'; numInput.maxLength = 3; }
    else {
      nm.secret = secretOverride || shuffle([0,1,2,3,4,5,6,7,8,9]).slice(0, 4).join('');
      nm.left = 10; numHelp.textContent = 'روري اختار رمز من 4 أرقام مختلفة. بعد كل تخمين: 🟢 رقم صحيح بمكانه، 🟡 رقم صحيح بمكان غلط. عندك 10 محاولات.'; numInput.placeholder = '4 أرقام مختلفة'; numInput.maxLength = 4;
    }
    numInput.value = ''; numInput.disabled = false; $('#numGo').disabled = false;
    R.$$('#numMode button').forEach((b) => b.classList.toggle('active', b.dataset.m === nm.mode));
    paintNum();
  }
  function paintNum() {
    numLeft.textContent = nm.over ? '' : `المحاولات: ${nm.left}`;
    numLog.innerHTML = nm.log.map((l) => `<div><span class="num">${R.esc(l.g)}</span><span>${R.esc(l.f)}</span></div>`).join('');
    numLog.scrollTop = numLog.scrollHeight;
    const s = nstat();
    $('#numStat').textContent = s.played ? `لعبت ${s.played} · فزت ${s.won}` + (s.bestRange ? ` · أفضل رقم سريع: ${s.bestRange} محاولات` : '') + (s.bestCode ? ` · أفضل رمز: ${s.bestCode}` : '') : '';
  }
  function numEnd(won, used) {
    nm.over = true; numInput.disabled = true; $('#numGo').disabled = true;
    const s = nstat(); s.played++;
    if (won) { s.won++; const k = nm.mode === 'range' ? 'bestRange' : 'bestCode'; if (!s[k] || used < s[k]) s[k] = used; }
    R.stats.set('num', s);
    nm.log.push({ g: won ? '🏆' : '💔', f: won ? `فزت! الرمز ${nm.secret}` : `خسرت. كان الرقم ${nm.secret}` });
    paintNum();
  }
  function numGuess() {
    if (nm.over) return;
    const raw = numInput.value.trim();
    const total = nm.mode === 'range' ? 7 : 10;
    if (nm.mode === 'range') {
      const g = Number(raw);
      if (!/^\d{1,3}$/.test(raw) || g < 1 || g > 100) { R.toast('اكتب رقم من 1 إلى 100', true); return; }
      nm.left--;
      const secret = Number(nm.secret), d = Math.abs(secret - g);
      if (g === secret) { nm.log.push({ g: raw, f: '✅ صح' }); numEnd(true, total - nm.left); numInput.value = ''; return; }
      const heat = d <= 3 ? '🔥 حار جداً' : d <= 10 ? '♨️ حار' : d <= 25 ? '🌤 دافئ' : '❄️ بارد';
      nm.log.push({ g: raw, f: `${secret > g ? 'أعلى ⬆️' : 'أقل ⬇️'} · ${heat}` });
    } else {
      if (!/^\d{4}$/.test(raw) || new Set(raw).size !== 4) { R.toast('اكتب 4 أرقام مختلفة', true); return; }
      nm.left--;
      let green = 0, yellow = 0;
      for (let i = 0; i < 4; i++) { if (raw[i] === nm.secret[i]) green++; else if (nm.secret.includes(raw[i])) yellow++; }
      if (green === 4) { nm.log.push({ g: raw, f: '🟢🟢🟢🟢' }); numEnd(true, total - nm.left); numInput.value = ''; return; }
      nm.log.push({ g: raw, f: `🟢 ${green}  🟡 ${yellow}` });
    }
    numInput.value = '';
    if (nm.left <= 0) numEnd(false, total); else paintNum();
  }
  function numHint() {
    if (nm.over) return;
    if (nm.left <= 1) { R.toast('ما تكفي محاولات للتلميح', true); return; }
    if (nm.mode === 'range') {
      const s = Number(nm.secret), h = nm.hints;
      let text;
      if (h === 0) text = `الرقم ${s % 2 ? 'فردي' : 'زوجي'}`;
      else if (h === 1) { const lo = Math.max(1, Math.min(s - rnd(2, 17), 81)), hi = lo + 19; text = `الرقم بين ${lo} و ${hi}`; }
      else if (h === 2) text = s % 3 === 0 ? 'الرقم يقبل القسمة على 3' : 'الرقم لا يقبل القسمة على 3';
      else { R.toast('خلصت التلميحات', true); return; }
      nm.hints++; nm.left--; nm.log.push({ g: '💡', f: text });
    } else {
      if (nm.hints >= 2) { R.toast('خلصت التلميحات', true); return; }
      const rest = nm.secret.split('').filter((d) => !nm.hintInfo.includes(d));
      const d = rest[rnd(0, rest.length - 1)];
      nm.hintInfo.push(d); nm.hints++; nm.left--; nm.log.push({ g: '💡', f: `الرقم ${d} موجود بالرمز` });
    }
    if (nm.left <= 0) numEnd(false, 0); else paintNum();
  }
  $('#numGo').addEventListener('click', numGuess);
  numInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') numGuess(); });
  $('#numHint').addEventListener('click', numHint);
  $('#numNew').addEventListener('click', () => numNew());
  $('#numMode').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) numNew(b.dataset.m); });
  R.games.num = { state: () => nm, newGame: numNew };
  numNew('range');

  // ====================== الذاكرة: أنت ضد روري ======================
  const EMOJI = ['🍎', '🚀', '🎧', '🌙', '⚡', '🐱', '🎲', '🍉'];
  const memBoard = $('#memBoard'), memStatus = $('#memStatus'), memLevel = $('#memLevel');
  let mem = null;
  const mstat = () => R.stats.get('mem', { w: 0, l: 0, d: 0 });

  function memNew() {
    mem = { cards: shuffle(EMOJI.concat(EMOJI)).map((e) => ({ e, up: false, done: false })), picks: [], known: {}, busy: false, over: false, turn: 'me', score: { me: 0, ai: 0 }, gen: (mem ? mem.gen : 0) + 1 };
    memStatus.textContent = 'دورك — اقلب بطاقتين';
    memPaint();
  }
  function memPaint() {
    memBoard.innerHTML = mem.cards.map((c, i) => `<button type="button" class="mem-card${c.up ? ' up' : ''}${c.done ? ' done' : ''}" data-i="${i}" aria-label="بطاقة ${i + 1}">${c.up || c.done ? c.e : '?'}</button>`).join('');
    $('#memMe').textContent = mem.score.me; $('#memAi').textContent = mem.score.ai;
    const s = mstat();
    $('#memStat').textContent = s.w + s.l + s.d ? `فزت ${s.w} · روري ${s.l} · تعادل ${s.d}` : '';
  }
  function memFlip(i) {
    const c = mem.cards[i];
    c.up = true; mem.picks.push(i);
    if (Math.random() < (memLevel.value === 'hard' ? 1 : 0.62)) mem.known[i] = c.e;   // روري يتذكر أو ينسى
    memPaint();
  }
  async function memResolve(who) {
    const g = mem.gen; mem.busy = true;
    const [a, b] = mem.picks;
    await R.wait(750);
    if (!mem || mem.gen !== g) return;
    if (mem.cards[a].e === mem.cards[b].e) {
      mem.cards[a].done = mem.cards[b].done = true; mem.cards[a].up = mem.cards[b].up = false;
      delete mem.known[a]; delete mem.known[b]; mem.score[who]++; mem.picks = [];
      memPaint();
      if (mem.cards.every((c) => c.done)) return memFinish();
      mem.busy = false;
      if (who === 'ai') await memAi(); else memStatus.textContent = 'أصبت! كمّل';
    } else {
      mem.cards[a].up = mem.cards[b].up = false; mem.picks = [];
      mem.turn = who === 'me' ? 'ai' : 'me'; memPaint(); mem.busy = false;
      if (mem.turn === 'ai') await memAi(); else memStatus.textContent = 'دورك';
    }
  }
  async function memAi() {
    const g = mem.gen; mem.turn = 'ai'; mem.busy = true; memStatus.textContent = 'روري يلعب...';
    await R.wait(500); if (mem.gen !== g) return;
    const free = (i) => !mem.cards[i].done && !mem.cards[i].up;
    // زوج معروف عند روري؟
    const byEmoji = {};
    Object.keys(mem.known).map(Number).filter(free).forEach((i) => { (byEmoji[mem.known[i]] = byEmoji[mem.known[i]] || []).push(i); });
    const pair = Object.values(byEmoji).find((a) => a.length >= 2);
    const all = mem.cards.map((_, i) => i).filter(free);
    const unknown = all.filter((i) => !(i in mem.known));
    const pickFrom = (arr) => arr[rnd(0, arr.length - 1)];
    let i, j;
    if (pair) { i = pair[0]; j = pair[1]; }
    else {
      i = pickFrom(unknown.length ? unknown : all);
      memFlip(i); await R.wait(650); if (mem.gen !== g) return;
      const k = Object.keys(mem.known).map(Number).find((x) => x !== i && free(x) && mem.cards[x].e === mem.cards[i].e);
      const rest = all.filter((x) => x !== i && !(x in mem.known));
      j = k !== undefined ? k : pickFrom(rest.length ? rest : all.filter((x) => x !== i));
      memFlip(j); await memResolve('ai'); return;
    }
    memFlip(i); await R.wait(650); if (mem.gen !== g) return;
    memFlip(j); await memResolve('ai');
  }
  function memFinish() {
    mem.over = true; mem.busy = true;
    const s = mstat(), me = mem.score.me, ai = mem.score.ai;
    if (me > ai) { s.w++; memStatus.textContent = `🏆 فزت ${me} - ${ai}`; } else if (ai > me) { s.l++; memStatus.textContent = `🤖 فاز روري ${ai} - ${me}`; } else { s.d++; memStatus.textContent = '🤝 تعادل'; }
    R.stats.set('mem', s); memPaint();
  }
  memBoard.addEventListener('click', (e) => {
    const b = e.target.closest('.mem-card'); if (!b || !mem || mem.busy || mem.over || mem.turn !== 'me') return;
    const i = Number(b.dataset.i), c = mem.cards[i];
    if (c.up || c.done) return;
    memFlip(i);
    if (mem.picks.length === 2) memResolve('me');
  });
  $('#memNew').addEventListener('click', memNew);
  memLevel.addEventListener('change', memNew);
  R.games.mem = { state: () => mem };
  memNew();

  // ====================== تحدي الحساب ضد الوقت ======================
  const mIn = $('#mathIn'), mGo = $('#mathGo'), mQ = $('#mathQ'), mStart = $('#mathStart');
  let mt = null;
  const mstats = () => R.stats.get('math', { best: 0, played: 0, wins: 0 });

  function makeQ(score) {
    let a, b, op;
    if (score < 5) { op = Math.random() < 0.6 ? '+' : '-'; a = rnd(2, 20); b = rnd(2, 20); }
    else if (score < 12) { op = ['+', '-', '×'][rnd(0, 2)]; if (op === '×') { a = rnd(2, 9); b = rnd(2, 9); } else { a = rnd(10, 60); b = rnd(5, 40); } }
    else { op = ['+', '-', '×'][rnd(0, 2)]; if (op === '×') { a = rnd(3, 12); b = rnd(3, 12); } else { a = rnd(30, 99); b = rnd(10, 80); } }
    if (op === '-' && b > a) [a, b] = [b, a];
    return { q: `${a} ${op} ${b}`, a: op === '+' ? a + b : op === '-' ? a - b : a * b };
  }
  R.games.makeQ = makeQ;
  function mathNext() { mt.cur = makeQ(mt.me); mQ.textContent = mt.cur.q; mIn.value = ''; mIn.focus(); }
  function mathPaint() {
    $('#mathMe').textContent = mt.me; $('#mathAi').textContent = mt.ai;
    const left = Math.max(0, mt.end - Date.now());
    $('#mathT').textContent = Math.ceil(left / (1000 * R.timing.k) );
    $('#mathBar').style.transform = `scaleX(${left / mt.total})`;
  }
  function mathStart() {
    const total = 60000 * R.timing.k;
    mt = { me: 0, ai: 0, total, end: Date.now() + total, run: true, g: Date.now() };
    mIn.disabled = false; mGo.disabled = false; mStart.disabled = true; $('#mathStat').textContent = '';
    mathNext(); mathPaint();
    mt.tick = setInterval(() => { mathPaint(); if (Date.now() >= mt.end) mathEnd(); }, 100);
    const g = mt.g;
    (async function ghost() {                                  // روري يلعب وياك
      while (mt && mt.g === g && mt.run) {
        await new Promise((r) => setTimeout(r, rnd(3500, 6500) * R.timing.k));
        if (mt && mt.g === g && mt.run && Math.random() < 0.9) { mt.ai++; mathPaint(); }
      }
    })();
  }
  function mathAnswer() {
    if (!mt || !mt.run) return;
    const v = mIn.value.trim();
    if (!/^-?\d+$/.test(v)) return;
    if (Number(v) === mt.cur.a) { mt.me++; mathPaint(); }
    else { mIn.classList.add('wrong'); setTimeout(() => mIn.classList.remove('wrong'), 200); }
    mathNext();
  }
  function mathEnd() {
    if (!mt || !mt.run) return;
    mt.run = false; clearInterval(mt.tick);
    mIn.disabled = true; mGo.disabled = true; mStart.disabled = false; mQ.textContent = '⏱';
    const s = mstats(); s.played++;
    const won = mt.me > mt.ai; if (won) s.wins++;
    if (mt.me > s.best) s.best = mt.me;
    R.stats.set('math', s);
    $('#mathStat').textContent = `${won ? '🏆 فزت على روري' : mt.me === mt.ai ? '🤝 تعادل' : '🤖 فاز روري'} (${mt.me} مقابل ${mt.ai}) · أفضل نتيجة لك: ${s.best}`;
    mathPaint();
  }
  mGo.addEventListener('click', mathAnswer);
  mIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') mathAnswer(); });
  mStart.addEventListener('click', mathStart);
  R.games.math = { state: () => mt };
  const s0 = mstats(); if (s0.best) $('#mathStat').textContent = `أفضل نتيجة لك: ${s0.best}`;
})();
