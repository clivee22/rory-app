/* core.js — الأدوات المشتركة: تخزين، إشعارات، نسخ، نوافذ، تنقل، أحداث.
   كل الملفات الثانية تعتمد عليه، وهو ما يعتمد على أي ملف. */
(() => {
  'use strict';
  const R = (window.Rory = window.Rory || {});

  R.KEYS = {
    apiKey: 'rory_gemini_api_key',
    name: 'rory_user_name',
    mode: 'rory_default_speed',
    persona: 'rory_persona_v1',
    chat: 'rory_chat_history',
    notes: 'rory_notes_v2',
    notesOld: 'rory_offline_notes_v1',
    pin: 'rory_pin_v2',
    locked: 'rory_locked_v2',
    lockUntil: 'rory_lock_until',
    noThink: 'rory_no_thinking_cfg',
    xoScore: 'rory_xo_score',
    rpsScore: 'rory_rps_score'
  };

  // ---------- تخزين آمن (ما يكسر التطبيق إذا المتصفح منع التخزين) ----------
  R.store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (_) { return false; } },
    remove(k) { try { localStorage.removeItem(k); } catch (_) {} },
    getJSON(k, d) { const v = R.store.get(k); if (v == null) return d; try { return JSON.parse(v); } catch (_) { return d; } },
    setJSON(k, v) { return R.store.set(k, JSON.stringify(v)); }
  };

  // إعدادات المستخدم: المصدر الوحيد هو التخزين (ما في نسخ مكررة تتضارب)
  R.settings = {
    get name() { return R.store.get(R.KEYS.name) || 'يوسف / كلايف'; },
    set name(v) { R.store.set(R.KEYS.name, v); },
    get mode() { const m = R.store.get(R.KEYS.mode); return ['ultra', 'balanced', 'detailed'].includes(m) ? m : 'ultra'; },
    set mode(v) { R.store.set(R.KEYS.mode, v); },
    get persona() { const p = R.store.get(R.KEYS.persona); return ['direct', 'stoic', 'hype'].includes(p) ? p : 'direct'; },
    set persona(v) { R.store.set(R.KEYS.persona, v); }
  };

  // ---------- مساعدات ----------
  R.$ = (s, r = document) => r.querySelector(s);
  R.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  R.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  R.esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // تنسيق خفيف وآمن للردود: **غامق** و `كود` و ```بلوك``` والنقاط
  R.rich = (text) => String(text).split('```').map((part, i) => {
    if (i % 2 === 1) {
      const code = part.replace(/^[a-zA-Z0-9_+#-]*\n/, '').replace(/\n$/, '');
      return '<pre><code>' + R.esc(code) + '</code></pre>';
    }
    let h = R.esc(part);
    h = h.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    h = h.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    h = h.replace(/^[ \t]*[*-][ \t]+/gm, '• ');
    return h;
  }).join('');

  // ---------- أحداث بسيطة بين الأقسام ----------
  const subs = {};
  R.on = (evt, fn) => { (subs[evt] = subs[evt] || []).push(fn); };
  R.emit = (evt, data) => { (subs[evt] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); };

  // ---------- إشعار ----------
  let toastTimer;
  R.toast = (msg, isError = false) => {
    const t = R.$('#toast');
    if (!t) return;
    t.textContent = (isError ? '⚠️ ' : '✓ ') + msg;
    t.className = 'toast show' + (isError ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2300);
  };

  // ---------- نسخ ----------
  R.copy = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        R.toast('تم النسخ');
        return true;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove();
    R.toast(ok ? 'تم النسخ' : 'تعذر النسخ', !ok);
    return ok;
  };

  // ---------- زر بضغطتين (تأكيد) بدل نوافذ confirm ----------
  R.armed = (btn, onConfirm, label = 'تأكيد؟') => {
    let timer = null, orig = '';
    const reset = () => { clearTimeout(timer); timer = null; btn.classList.remove('armed'); if (orig) btn.innerHTML = orig; orig = ''; };
    btn.addEventListener('click', () => {
      if (timer) { reset(); onConfirm(); return; }
      orig = btn.innerHTML;
      btn.textContent = label;
      btn.classList.add('armed');
      timer = setTimeout(reset, 2500);
    });
  };

  // ---------- النوافذ ----------
  R.modal = {
    open(id) { const m = document.getElementById(id); if (m) m.hidden = false; },
    close(id) { const m = document.getElementById(id); if (m) m.hidden = true; }
  };
  R.$$('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; });
    R.$$('[data-close]', m).forEach((b) => b.addEventListener('click', () => { m.hidden = true; }));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') R.$$('.modal').forEach((m) => { m.hidden = true; });
  });

  // ---------- التنقل بين الأقسام ----------
  const tabBtns = R.$$('[data-tab]');
  const panels = R.$$('[data-panel]');
  R.nav = {
    current: 'chat',
    go(name) {
      if (!panels.some((p) => p.dataset.panel === name)) return;
      R.nav.current = name;
      panels.forEach((p) => { p.hidden = p.dataset.panel !== name; });
      tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
      window.scrollTo(0, 0);
      R.emit('tab:' + name);
    }
  };
  tabBtns.forEach((b) => b.addEventListener('click', () => R.nav.go(b.dataset.tab)));
})();
