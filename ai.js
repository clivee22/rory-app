/* ai.js — كل الاتصال بخدمة الذكاء (Gemini API) بمكان واحد. إذا تغيّر الموديل أو الرابط تعدّل هنا فقط. */
(() => {
  'use strict';
  const R = window.Rory;
  const MODEL = 'gemini-3.5-flash-lite';
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const key = () => (R.store.get(R.KEYS.apiKey, '') || '').trim();
  const hasKey = () => key().length > 10;

  function friendly(status, msg) {
    if (status === 400 && /api key/i.test(msg)) return 'مفتاح API غير صالح — راجعه من زر 🔑';
    if (status === 401 || status === 403) return 'المفتاح مرفوض أو غير مفعّل لهذا الموديل.';
    if (status === 429) return 'وصلت حد الاستخدام المجاني مؤقتاً، انتظر شوي وجرّب.';
    if (status >= 500) return 'خدمة الذكاء مشغولة حالياً، جرّب بعد لحظات.';
    return msg || 'خطأ بالاتصال بخدمة الذكاء';
  }

  // يرسل الطلب. thinking = مستوى التفكير (MINIMAL أسرع). إذا الموديل رفض الحقل نرجع نرسل بدونه ونتذكر.
  async function post(method, { contents, system, maxTokens, thinking, signal }) {
    const url = `${BASE}${MODEL}:${method}${method.startsWith('stream') ? '?alt=sse&' : '?'}key=${encodeURIComponent(key())}`;
    let useThink = !!thinking && R.store.get(R.KEYS.noThink) !== '1';
    const send = () => {
      const gen = { maxOutputTokens: maxTokens || 1200 };
      if (useThink) gen.thinkingConfig = { thinkingLevel: thinking };
      const body = { contents, generationConfig: gen };
      if (system) body.systemInstruction = { parts: [{ text: system }] };
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
    };
    let res = await send();
    if (!res.ok && useThink && res.status === 400) {
      let m = ''; try { m = (await res.clone().json())?.error?.message || ''; } catch (_) {}
      if (/think/i.test(m)) { R.store.set(R.KEYS.noThink, '1'); useThink = false; res = await send(); }
    }
    if (res.status === 429 || res.status >= 500) { await sleep(500); res = await send(); }
    if (!res.ok) {
      let m = ''; try { m = (await res.json())?.error?.message || ''; } catch (_) {}
      const err = new Error(friendly(res.status, m));
      err.status = res.status;
      throw err;
    }
    return res;
  }

  const textOf = (parts) => (parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');

  // بث الرد: onText(النصالكامل) يُستدعى كل ما يوصل جزء جديد
  async function stream(opts) {
    const res = await post('streamGenerateContent', opts);
    let full = '', buf = '';
    const consume = (chunk, flush) => {
      buf += chunk;
      const lines = buf.split('\n');
      buf = flush ? '' : lines.pop();
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const t = textOf(JSON.parse(payload)?.candidates?.[0]?.content?.parts);
          if (t) { full += t; opts.onText && opts.onText(full); }
        } catch (_) {}
      }
    };
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        consume(dec.decode(value, { stream: true }), false);
      }
      consume('', true);
    } else {
      consume(await res.text(), true);
    }
    return full;
  }

  // رد كامل بدفعة وحدة (يُستخدم بتحليل الصور)
  async function generate(opts) {
    const res = await post('generateContent', opts);
    const j = await res.json();
    return textOf(j?.candidates?.[0]?.content?.parts);
  }

  R.ai = { MODEL, hasKey, stream, generate };
})();
