/* games.js — قسم الألعاب: XO (ضد روري أو لاعبين) + حجر ورقة مقص + تحدي عشوائي. مستقل تماماً عن الدردشة. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;

  // ---------- التبديل بين الألعاب ----------
  $('#gameChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-game]'); if (!b) return;
    R.$$('#gameChips .chip').forEach((c) => c.classList.toggle('active', c === b));
    ['xo', 'rps', 'chaos'].forEach((g) => { $('#game-' + g).hidden = g !== b.dataset.game; });
  });

  // =========================== XO ===========================
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const boardEl = $('#xoBoard'), statusEl = $('#xoStatus'), modeEl = $('#xoMode'), levelEl = $('#xoLevel');
  let board, turn, over, roryStarts = false, score = Object.assign({ X: 0, O: 0, D: 0 }, R.store.getJSON(R.KEYS.xoScore, {}));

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
  // كم رد خاطئ ممكن يسويه الخصم بعد هالحركة (يخسر بسببه)؟ = "فخاخ"
  function traps(b, i) {
    b[i] = 'O';
    let n = 0;
    for (const j of empties(b)) {
      b[j] = 'X';
      if (winnerOf(b) || !empties(b).length ? false : minimax(b, 'O', 2) > 0) n++;
      b[j] = null;
    }
    b[i] = null;
    return n;
  }
  // الاختيار: كل الحركات المثلى، ومنها نختار الأكثر فخاخاً، وعند التساوي عشوائي (تنوّع بكل جولة)
  function pickMove(b, level) {
    const e = empties(b);
    if (level === 'easy' || (level === 'medium' && Math.random() < 0.4)) return e[Math.floor(Math.random() * e.length)];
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
  const aiPick = () => pickMove(board, levelEl.value);
  R.games = { xoPick: pickMove };   // للاختبار والتطوير المستقبلي

  function labels() {
    const two = modeEl.value === 'two';
    $('#xoLblX').textContent = two ? 'لاعب 1 (X)' : 'أنت (X)';
    $('#xoLblO').textContent = two ? 'لاعب 2 (O)' : 'روري (O)';
    levelEl.hidden = two;
    modeEl.parentElement.style.gridTemplateColumns = two ? '1fr' : '';
  }
  function paintScore() {
    $('#scX').textContent = score.X; $('#scO').textContent = score.O; $('#scD').textContent = score.D;
    R.store.setJSON(R.KEYS.xoScore, score);
  }
  function paint(winLine) {
    cells.forEach((c, i) => {
      c.textContent = board[i] || '';
      c.classList.toggle('win', !!winLine && winLine.includes(i));
    });
  }
  function status() {
    if (over) return;
    const two = modeEl.value === 'two';
    statusEl.textContent = two ? `دور اللاعب ${turn === 'X' ? '1 (X)' : '2 (O)'}` : (turn === 'X' ? (roryStarts ? 'دورك (روري بدأ)' : 'دورك') : 'روري يفكر...');
  }
  function finish() {
    const w = winnerOf(board), two = modeEl.value === 'two';
    if (w) {
      over = true; score[w.who]++; paint(w.line);
      statusEl.textContent = two ? `🏆 فاز اللاعب ${w.who === 'X' ? '1' : '2'}!` : (w.who === 'X' ? '🏆 فزت! ممتاز' : '🤖 فاز روري هالمرة');
      paintScore(); return true;
    }
    if (!empties(board).length) { over = true; score.D++; statusEl.textContent = '🤝 تعادل'; paintScore(); return true; }
    return false;
  }
  function play(i, who) { board[i] = who; paint(); if (finish()) return; turn = who === 'X' ? 'O' : 'X'; status(); }

  boardEl.addEventListener('click', (e) => {
    const c = e.target.closest('.xo-cell'); if (!c || over) return;
    const i = Number(c.dataset.i), two = modeEl.value === 'two';
    if (board[i] || (!two && turn !== 'X')) return;
    play(i, turn);
    if (!over && !two && turn === 'O') setTimeout(() => { if (!over && turn === 'O') play(aiPick(), 'O'); }, 220);
  });
  function newRound(flip) {
    if (flip === true && modeEl.value === 'ai') roryStarts = !roryStarts;   // روري يبدأ كل جولة ثانية
    board = Array(9).fill(null); over = false; labels();
    const rory = modeEl.value === 'ai' && roryStarts;
    turn = rory ? 'O' : 'X';
    paint(); status();
    if (rory) setTimeout(() => { if (!over && turn === 'O') play(aiPick(), 'O'); }, 350);
  }
  modeEl.addEventListener('change', () => newRound(false));
  $('#xoReset').addEventListener('click', () => newRound(true));
  R.armed($('#xoScoreReset'), () => { score = { X: 0, O: 0, D: 0 }; paintScore(); newRound(false); }, 'تأكيد؟');
  paintScore(); newRound(false);

  // ====================== حجر ورقة مقص ======================
  const MOVES = { rock: '✊', paper: '✋', scissors: '✌️' };
  const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  let rps = Object.assign({ me: 0, d: 0, ai: 0 }, R.store.getJSON(R.KEYS.rpsScore, {}));
  function paintRps() {
    $('#rpsMe').textContent = rps.me; $('#rpsDraw').textContent = rps.d; $('#rpsAi').textContent = rps.ai;
    R.store.setJSON(R.KEYS.rpsScore, rps);
  }
  document.querySelector('.rps').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rps]'); if (!b) return;
    const mine = b.dataset.rps, keys = Object.keys(MOVES), theirs = keys[Math.floor(Math.random() * 3)];
    let msg;
    if (mine === theirs) { rps.d++; msg = 'تعادل 🤝'; }
    else if (BEATS[mine] === theirs) { rps.me++; msg = 'فزت 🏆'; }
    else { rps.ai++; msg = 'فاز روري 🤖'; }
    $('#rpsStatus').textContent = `${MOVES[mine]}  ضد  ${MOVES[theirs]}  —  ${msg}`;
    paintRps();
  });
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
    'اكتب فكرة وحدة لتحسين روري وخزّنها بالملاحظات.'
  ];
  let lastChaos = -1;
  $('#chaosBtn').addEventListener('click', () => {
    let i; do { i = Math.floor(Math.random() * CHALLENGES.length); } while (i === lastChaos);
    lastChaos = i; $('#chaosOut').textContent = CHALLENGES[i];
  });
})();
