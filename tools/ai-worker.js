// الترتيب: Claude (Secret اسمه ANTHROPIC_KEY) ← Gemini (GEMINI_KEY أو السطر 2) ← ذكاء Cloudflare (binding اسمه AI).
const MY_KEY = "PASTE_KEY_HERE";

// Cloudflare Worker: يوصّل تطبيق Electrical Stock بـ Gemini من غير ما المفتاح يبان في التطبيق.
// الإعداد: Settings > Variables and Secrets > أضف Secret اسمه GEMINI_KEY (مفتاحك من aistudio.google.com).
// اختياري: متغير MODEL لو عايز موديل معيّن (الافتراضي gemini-3.5-flash ولو مش متاح gemini-2.5-flash).
const ALLOW = ['https://heshamswelam.github.io'];

const READ = `You are looking at a photo of an industrial electrical / automation spare part (or its label, box or nameplate).
Read EVERYTHING printed on it carefully, including small, rotated or partly hidden text.
Ignore plant/panel tag stickers like '=XG90-K1' or '-K3' (they are positions in the machine, not part codes). The real order code is printed on the device itself, e.g. 'DILM12-10', '24VDC'.
Return JSON only:
{"brand": "manufacturer or empty",
 "type_en": "short English type, e.g. 'inductive proximity sensor', 'contactor', 'PLC digital input terminal'",
 "model_codes": ["manufacturer order/model codes exactly as printed, e.g. KL9210, 6ES7158-0AD01-0XA0, BIM-UNT-AP6X"],
 "part_numbers": ["any long numbers, e.g. 888829065, 5081259"],
 "other_text": ["other useful printed text: voltages, currents, series names"],
 "keywords_en": ["5-10 English search words describing the part"],
 "summary_ar": "جملة قصيرة بالعامية المصرية: إيه القطعة دي وماركتها إيه"}`;

const PICK = (list) => `Photo of an industrial electrical spare part. Below is a list of parts from our store (part number | brand | description).
Choose the parts that are the SAME part as the photo (or the closest equivalent). Check model codes and numbers printed in the photo first, then type and brand.
Return JSON only: {"matches":[{"p":"part number from the list","conf":0-100,"why_ar":"سبب قصير بالعامية المصرية"}]}
At most 6 matches, best first. Use only part numbers from the list. If none fits, return {"matches":[]}.
LIST:
${list}`;

export default {
  async fetch(req, env) {
    try { return await handle(req, env) }
    catch (e) {
      return new Response(JSON.stringify({ error: 'worker: ' + String(e && e.message || e).slice(0, 200) }),
        { status: 500, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } });
    }
  }
};

async function handle(req, env) {
  {
    const origin = req.headers.get('Origin') || '';
    const cors = { 'Access-Control-Allow-Origin': ALLOW.includes(origin) ? origin : ALLOW[0], 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    const raw = String(env.GEMINI_KEY || (MY_KEY !== 'PASTE_KEY_HERE' ? MY_KEY : ''));
    const km = raw.match(/AIza[0-9A-Za-z_\-]{20,}/);
    const tok = raw.split(/[\s"'=:,;]+/).filter(x => /^[0-9A-Za-z_.\-]{30,120}$/.test(x)).pop() || '';
    const key = km ? km[0] : tok;
    const aName = Object.keys(env).find(k => /anthropic|claude/i.test(k) && typeof env[k] === 'string') || 'ANTHROPIC_KEY';
    const araw = String(env[aName] || '');
    const ck = (araw.match(/sk-ant-[0-9A-Za-z_\-]{20,}/) || araw.split(/[\s"'=:,;]+/).filter(x => /^[0-9A-Za-z_.\-]{40,200}$/.test(x)) || [''])[0] || '';
    if (req.method !== 'POST') return out({ ok: true, msg: 'Electrical Stock AI is running', engine: ck ? 'claude' : key ? 'gemini' : (env.AI ? 'cloudflare' : 'none'), claude_key_found: !!ck, claude_key_name: env[aName] ? aName : 'missing', claude_key_chars: araw.length, claude_key_ok_start: /^\s*sk-ant-/.test(araw), env_names: Object.keys(env).map(k => /sk-|AIza|^[A-Za-z0-9_.\-]{30,}$/.test(k) ? 'KEY_PUT_IN_NAME_FIELD' : k), key_found: !!key, key_type: km ? 'AIza' : (tok ? 'other' : 'none'), key_chars: raw.length, used_chars: key.length });
    if (!ALLOW.includes(origin)) return out({ error: 'origin' }, 403);
    let b; try { b = await req.json() } catch { return out({ error: 'bad json' }, 400) }
    const img = String(b.image || '');
    if (!img || img.length > 2_000_000) return out({ error: 'image' }, 400);
    let prompt = READ;
    if (b.mode === 'pick') {
      const c = (Array.isArray(b.candidates) ? b.candidates : []).slice(0, 60)
        .map(x => [x.p, x.b, x.n].map(v => String(v || '').slice(0, 120)).join(' | ')).join('\n');
      if (!c) return out({ matches: [] });
      prompt = PICK(c);
    }
    let t, engine = '', gerr = '', cerr = '';
    if (ck) {
      for (const model of [env.CLAUDE_MODEL, 'claude-haiku-5-5', 'claude-sonnet-5-5'].filter(Boolean)) {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': ck, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 1000,
            system: 'You read industrial part labels very carefully. Answer with one JSON object only, no other text.',
            messages: [{ role: 'user', content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img } },
              { type: 'text', text: prompt }] }] })
        });
        if (r.ok) { const j = await r.json(); t = (j.content || []).map(c => c.text || '').join(''); engine = 'claude'; break }
        cerr = 'claude ' + r.status + ': ' + (await r.text()).slice(0, 200);
        if ([400, 401, 403].includes(r.status) && !/model/i.test(cerr)) break;
      }
    }
    if (!engine && key) {
      const body = JSON.stringify({
        contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: img } }, { text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
      });
      let r;
      for (const model of [env.MODEL, 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'].filter(Boolean)) {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body });
        if (r.ok || [400, 401, 403].includes(r.status)) break;
      }
      if (r.ok) {
        const j = await r.json();
        t = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
        engine = 'gemini';
      } else {
        gerr = 'gemini ' + r.status + ': ' + (await r.text()).slice(0, 200);
      }
    }
    if (!engine && env.AI) {
      const MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
      const ask = () => env.AI.run(MODEL, {
        messages: [{ role: 'system', content: 'You answer with one JSON object only, no other text.' }, { role: 'user', content: prompt }],
        image: 'data:image/jpeg;base64,' + img, max_tokens: 900, temperature: 0.1 });
      let res;
      try { res = await ask() } catch (e) {
        if (/agree|5016|license/i.test(String(e && e.message))) { await env.AI.run(MODEL, { prompt: 'agree' }); res = await ask() } else throw e;
      }
      t = typeof res?.response === 'string' ? res.response : JSON.stringify(res?.response || {});
      engine = 'cloudflare';
    } else if (!engine) {
      if (cerr || gerr) return out({ error: cerr || gerr }, 502);
      return out({ error: 'no key: ضيف Workers AI binding باسم AI أو حط مفتاح Gemini في السطر 2' }, 500);
    }
    const jm = String(t).match(/\{[\s\S]*\}/);
    try { return out({ ...JSON.parse(jm ? jm[0] : t), engine, gemini_error: (engine !== 'claude' && (cerr || gerr)) || undefined }) } catch { return out({ error: 'parse', raw: String(t).slice(0, 300), engine }, 502) }
  }
}
