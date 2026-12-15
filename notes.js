/* notes.js — الملاحظات بدون نت. تنحفظ بمفتاح مستقل، فمسح الدردشة ما يلمسها. */
(() => {
  'use strict';
  const R = window.Rory, $ = R.$;
  const titleEl = $('#noteTitle'), bodyEl = $('#noteBody'), searchEl = $('#noteSearch'), listEl = $('#noteList');

  function load() {
    let notes = R.store.getJSON(R.KEYS.notes, null);
    if (!Array.isArray(notes)) {          // ترحيل من النسخة القديمة (نص أو {title, body})
      const old = R.store.getJSON(R.KEYS.notesOld, []);
      notes = (Array.isArray(old) ? old : [])
        .map((n) => (typeof n === 'string' ? { title: '', body: n } : n))
        .filter((n) => n && n.body)
        .map((n) => ({ id: R.uid(), title: n.title || '', body: n.body, ts: Date.now() }));
      if (notes.length) R.store.setJSON(R.KEYS.notes, notes);
    }
    return notes;
  }
  let notes = load();
  const persist = () => { if (!R.store.setJSON(R.KEYS.notes, notes)) R.toast('الذاكرة ممتلئة، ما انحفظت الملاحظة', true); };
  const fmt = (ts) => { try { return new Date(ts).toLocaleString('ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return ''; } };

  function render() {
    const q = searchEl.value.trim().toLowerCase();
    const items = notes.filter((n) => !q || (n.title + ' ' + n.body).toLowerCase().includes(q));
    if (!items.length) {
      listEl.innerHTML = `<div class="card muted" style="text-align:center">${notes.length ? 'ما لقيت ملاحظة تطابق البحث.' : 'ما عندك ملاحظات بعد. اكتب أول وحدة فوق 👆'}</div>`;
      return;
    }
    listEl.innerHTML = items.map((n) => `
      <div class="note" data-id="${n.id}">
        ${n.title ? `<h4>${R.esc(n.title)}</h4>` : ''}
        <p>${R.esc(n.body)}</p>
        <div class="meta">${fmt(n.ts)}</div>
        <div class="row wrap">
          <button type="button" class="btn btn-sm" data-act="copy">📋 نسخ</button>
          <button type="button" class="btn btn-sm" data-act="chat">💬 أرسل لروري</button>
          <button type="button" class="btn btn-sm btn-danger" data-act="del">🗑 حذف</button>
        </div>
      </div>`).join('');
  }

  $('#noteSave').addEventListener('click', () => {
    const body = bodyEl.value.trim();
    if (!body) { R.toast('اكتب نص الملاحظة أول', true); return; }
    notes.unshift({ id: R.uid(), title: titleEl.value.trim(), body, ts: Date.now() });
    persist();
    titleEl.value = ''; bodyEl.value = '';
    render(); R.toast('انحفظت — تشتغل بدون نت');
  });
  searchEl.addEventListener('input', render);

  // حذف بضغطتين (بدون نوافذ confirm)
  let armedId = null, armedTimer = null;
  listEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = b.closest('.note').dataset.id, n = notes.find((x) => x.id === id);
    if (!n) return;
    if (b.dataset.act === 'copy') R.copy((n.title ? n.title + '\n' : '') + n.body);
    else if (b.dataset.act === 'chat') { R.nav.go('chat'); R.chat.prefill((n.title ? n.title + '\n' : '') + n.body); }
    else if (b.dataset.act === 'del') {
      if (armedId === id) {
        clearTimeout(armedTimer); armedId = null;
        notes = notes.filter((x) => x.id !== id); persist(); render(); R.toast('انحذفت');
      } else {
        armedId = id; b.textContent = 'تأكيد الحذف؟'; b.classList.add('armed');
        clearTimeout(armedTimer);
        armedTimer = setTimeout(() => { armedId = null; render(); }, 2500);
      }
    }
  });

  render();
})();
