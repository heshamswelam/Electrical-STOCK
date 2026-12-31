// ⬇️ الصق مفتاح Gemini بين علامتي التنصيص في السطر 2 (بدل الكلمة PASTE_KEY_HERE)
const MY_KEY = "PASTE_KEY_HERE";

// Cloudflare Worker: يوصّل تطبيق Electrical Stock بـ Gemini من غير ما المفتاح يبان في التطبيق.
// الإعداد: Settings > Variables and Secrets > أضف Secret اسمه GEMINI_KEY (مفتاحك من aistudio.google.com).
// اختياري: متغير MODEL لو عايز موديل معيّن (الافتراضي gemini-3.5-flash ولو مش متاح gemini-2.5-flash).
const ALLOW = ['https://heshamswelam.github.io'];

const READ = `You are looking at a photo of an industrial electrical / automation spare part (or its label, box or nameplate).
Read EVERYTHING printed on it carefully, including small, rotated or partly hidden text.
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
    if (req.method !== 'POST') return out({ ok: true, msg: 'Electrical Stock AI is running' });
    if (!ALLOW.includes(origin)) return out({ error: 'origin' }, 403);
    const raw = String(env.GEMINI_KEY || (MY_KEY !== 'PASTE_KEY_HERE' ? MY_KEY : ''));
    const m = raw.match(/AIza[0-9A-Za-z_\-]{20,}/);
    const key = m ? m[0] : raw.replace(/[\s\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF"'`]/g, '');
    if (!key) return out({ error: 'no key' }, 500);
    if (!/^[\x21-\x7E]+$/.test(key)) return out({ error: 'المفتاح مش مفهوم (طوله ' + raw.length + ' حرف). امسح GEMINI_KEY وحطه تاني من زرار النسخ في aistudio.' }, 500);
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
    const body = JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: img } }, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
    });
    let r;
    for (const model of [env.MODEL, 'gemini-3.5-flash', 'gemini-2.5-flash'].filter(Boolean)) {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body });
      if (r.status !== 404 && r.status !== 429) break;
    }
    if (!r.ok) return out({ error: 'gemini ' + r.status, detail: (await r.text()).slice(0, 300) }, 502);
    const j = await r.json();
    const t = j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
    try { return out(JSON.parse(t.replace(/^```json|```$/g, '').trim())) } catch { return out({ error: 'parse', raw: t.slice(0, 300) }, 502) }
  }
}
