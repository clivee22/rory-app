/* games.js — قسم الألعاب (كلها ضد روري وبدون نت): مبدّل الألعاب + XO + حجر ورقة مقص (ذكاء توقع) + تحدي عشوائي.
   باقي الألعاب (رقم سري، ذاكرة، حساب) بملف games-more.js. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  R.games = R.games || {};

  // ---------- التبديل بين الألعاب (يشتغل لكل لعبة تعرّف بطاقة game-<id>) ----------
  R.$$('[data-game]').forEach((b) => b.addEventListener('click', () => {
    R.$$('[data-game]').forEach((c) => c.classList.toggle('active', c === b));
    R.$$('.game-card').forEach((card) => { card.hidden = card.id !== 'game-' + b.dataset.game; });
  }));

  // =========================== XO ضد روري ===========================
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const boardEl = $('#xoBoard'), statusEl = $('#xoStatus'), levelEl = $('#xoLevel');
  let board, turn, over, roryStarts = false;
  let score = R.stats.get('xo', { X: 0, O: 0, D: 0 });

  boardEl.innerHTML = Array.from({ length: 9 }, (_, i) => `<button type="button" class="xo-cell" data-i="${i}" aria-label="خانة ${i + 1}"></button>`).join('');
  const cells = R.$$('.xo-cell', boardEl);

  const winnerOf = (b) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: [a, c, d] }; return null; };
  const empties = (b) => b.reduce((a, v, i) => (v ? a : a.concat(i)), []);

  // minimax مع عمق: يفضّل الفوز السريع والخسارة المتأخرة
  function minimax(b, player, depth) {
    const w = winnerOf(b);
    if (w) return w.who === 'O' ? 10 - depth : depth - 10;
    const e = empties(b);
    if (!e.length) return 0;
    let best = player === 'O' ? -Infinity : Infinity;
    for (const i of e) {
      b[i] = player;
      const s = minimax(b, player === 'O' ? 'X' : 'O', depth + 1);
      b[i] = null;
      best = player === 'O' ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  }
  // "فخاخ": كم رد خاطئ ممكن يسويه الخصم بعد هالحركة ويخسر بسببه
  function traps(b, i) {
    b[i] = 'O';
    let n = 0;
    for (const j of empties(b)) {
      b[j] = 'X';
      if (!(winnerOf(b) || !empties(b).length) && minimax(b, 'O', 2) > 0) n++;
      b[j] = null;
    }
    b[i] = null;
    return n;
  }
  // مستحيل: كل الحركات المثلى، ومنها الأكثر فخاخاً، وعند التساوي عشوائي (تنوّع). متوسط: 40% حركة عشوائية.
  function pickMove(b, level) {
    const e = empties(b);
    if (level === 'medium' && Math.random() < 0.4) return e[Math.floor(Math.random() * e.length)];
    let best = -Infinity, cands = [];
    for (const i of e) {
      b[i] = 'O';
      const s = minimax(b, 'X', 1);
      b[i] = null;
      if (s > best) { best = s; cands = [i]; } else if (s === best) cands.push(i);
    }
    let top = -1, pool = [];
    for (const i of cands) {
      const t = traps(b, i);
      if (t > top) { top = t; pool = [i]; } else if (t === top) pool.push(i);
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }
  R.games.xoPick = pickMove;   // للاختبار والتطوير المستقبلي

  function paintScore() {
    $('#scX').textContent = score.X; $('#scO').textContent = score.O; $('#scD').textContent = score.D;
    R.stats.set('xo', score);
  }
  function paint(winLine) {
    cells.forEach((c, i) => { c.textContent = board[i] || ''; c.classList.toggle('win', !!winLine && winLine.includes(i)); });
  }
  function status() {
    if (!over) statusEl.textContent = turn === 'X' ? (roryStarts ? 'دورك (روري بدأ)' : 'دورك') : 'روري يفكر...';
  }
  function finish() {
    const w = winnerOf(board);
    if (w) {
      over = true; score[w.who]++; paint(w.line);
      statusEl.textContent = w.who === 'X' ? '🏆 فزت! ممتاز' : '🤖 فاز روري هالمرة';
      paintScore(); return true;
    }
    if (!empties(board).length) { over = true; score.D++; statusEl.textContent = '🤝 تعادل'; paintScore(); return true; }
    return false;
  }
  function play(i, who) { board[i] = who; paint(); if (finish()) return; turn = who === 'X' ? 'O' : 'X'; status(); }
  async function roryMove() {
    await R.wait(260);
    if (!over && turn === 'O') play(pickMove(board, levelEl.value), 'O');
  }

  boardEl.addEventListener('click', (e) => {
    const c = e.target.closest('.xo-cell'); if (!c || over) return;
    const i = Number(c.dataset.i);
    if (board[i] || turn !== 'X') return;
    play(i, 'X');
    if (!over && turn === 'O') roryMove();
  });
  function newRound(flip) {
    if (flip === true) roryStarts = !roryStarts;   // روري يبدأ كل جولة ثانية
    board = Array(9).fill(null); over = false;
    turn = roryStarts ? 'O' : 'X';
    paint(); status();
    if (roryStarts) roryMove();
  }
  levelEl.addEventListener('change', () => newRound(false));
  $('#xoReset').addEventListener('click', () => newRound(true));
  R.armed($('#xoScoreReset'), () => { score = { X: 0, O: 0, D: 0 }; paintScore(); newRound(false); }, 'تأكيد؟');
  paintScore(); newRound(false);

  // ================== حجر ورقة مقص: روري يتوقع حركتك ==================
  const MOVES = { rock: '✊', paper: '✋', scissors: '✌️' };
  const KEYS = Object.keys(MOVES);
  const BEAT = { rock: 'paper', paper: 'scissors', scissors: 'rock' };   // الحركة اللي تغلب المفتاح
  const WINS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };   // المفتاح يغلب القيمة
  let rps = R.stats.get('rps', { me: 0, d: 0, ai: 0, hits: 0, rounds: 0, hist: [] });
  const pickMax = (c) => { const m = Math.max(...KEYS.map((k) => c[k])); const t = KEYS.filter((k) => c[k] === m); return t[Math.floor(Math.random() * t.length)]; };

  // توقّع الحركة الجاية: نمط من درجتين (آخر حركتين) ← درجة وحدة ← التكرار العام
  function predict(hist) {
    const n = hist.length;
    if (n < 3) return null;
    const tally = (len) => {
      if (n <= len) return null;
      const ctx = hist.slice(n - len).join(','), c = { rock: 0, paper: 0, scissors: 0 };
      let any = 0;
      for (let i = len; i < n; i++) if (hist.slice(i - len, i).join(',') === ctx) { c[hist[i]]++; any++; }
      return any ? c : null;
    };
    let c = tally(2) || tally(1);
    if (!c) { c = { rock: 0, paper: 0, scissors: 0 }; hist.forEach((m) => c[m]++); }
    return pickMax(c);
  }
  R.games.rpsPredict = predict;
  const roryPick = (hist) => { const p = predict(hist); return p && Math.random() > 0.1 ? BEAT[p] : KEYS[Math.floor(Math.random() * 3)]; };
  R.games.rpsRory = roryPick;

  function paintRps() {
    $('#rpsMe').textContent = rps.me; $('#rpsDraw').textContent = rps.d; $('#rpsAi').textContent = rps.ai;
    $('#rpsStat').textContent = rps.rounds ? `روري توقّع ${rps.hits} من ${rps.rounds} حركة (${Math.round(100 * rps.hits / rps.rounds)}%)` : '';
    R.stats.set('rps', rps);
  }
  document.querySelector('.rps').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rps]'); if (!b) return;
    const mine = b.dataset.rps, guess = predict(rps.hist), theirs = roryPick(rps.hist);
    rps.rounds++; if (guess === mine) rps.hits++;
    rps.hist = rps.hist.concat(mine).slice(-60);
    let msg;
    if (mine === theirs) { rps.d++; msg = 'تعادل 🤝'; }
    else if (WINS[mine] === theirs) { rps.me++; msg = 'فزت 🏆'; }
    else { rps.ai++; msg = 'فاز روري 🤖'; }
    $('#rpsStatus').textContent = `${MOVES[mine]}  ضد  ${MOVES[theirs]}  —  ${msg}`;
    paintRps();
  });
  R.armed($('#rpsReset'), () => { rps = { me: 0, d: 0, ai: 0, hits: 0, rounds: 0, hist: [] }; paintRps(); $('#rpsStatus').textContent = 'اختر حركتك'; }, 'تأكيد؟');
  paintRps();

  // ======================= تحدي عشوائي =======================
  const CHALLENGES = [
    'اشرب كوب ماي، وقف، ومدّد ظهرك 30 ثانية.',
    'اكتب أهم 3 مهام لليوم بورقة وابدأ بأصعبها.',
    '20 تمرين ضغط بأحسن أداء ممكن، وسجّل الرقم بالملاحظات.',
    'عشر دقايق بدون موبايل: امشِ أو رتّب مكانك.',
    'اكتب جملة وحدة تلخّص هدفك الأسبوع هذا.',
    'تنفّس بهدوء: شهيق 4 ثواني، حبس 4، زفير 6، كررها 5 مرات.',
    'امسح 10 صور أو رسائل ما تحتاجها.',
    'راجع تمرين اليوم وحدّد وزن أو تكرار تزيده بالجلسة الجاية.',
    'اتصل أو راسل شخص تحبه وتسأل عن حاله.',
    'تعلّم 5 كلمات جديدة من قسم اللغات.'
  ];
  let lastChaos = -1;
  $('#chaosBtn').addEventListener('click', () => {
    let i; do { i = Math.floor(Math.random() * CHALLENGES.length); } while (i === lastChaos);
    lastChaos = i; $('#chaosOut').textContent = CHALLENGES[i];
  });
})();
