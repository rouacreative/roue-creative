// Exam generator for منصة الامتحانات (Dodt Elkotob). POST /api/exam-gen.
// Auth: worker secret EXAM_API_KEY, sent as `x-exam-key` or `Authorization: Bearer ...`.
// Same Workers AI binding "AI" as رؤى, small model (llama-3.1-8b). Short prompt, capped tokens,
// at most two model calls per request, so the daily neuron quota is not burned.
// Called server-side only (from the Vercel app), so no CORS headers on purpose: the key must not live in a browser.

const MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
const MAX_Q = 15, MIN_MARKS = 1, MAX_MARKS = 20;
const TYPES = { mcq: "اختيار من متعدد", essay: "مقالي" };
const DIFF = { easy: "سهل", medium: "متوسط", hard: "صعب" };

const SYS = `انت معلم مصري بتحضّر امتحانات مدرسية. رجّع JSON فقط، بدون أي كلام قبله أو بعده:
{"questions":[{"type":"mcq","text":"نص السؤال","options":["أ","ب","ج","د"],"answer":0,"marks":1},{"type":"essay","text":"نص السؤال","model_answer":"الإجابة النموذجية","marks":2}]}
قواعد: answer رقم الاختيار الصح ويبدأ من 0. كل سؤال mcq له 4 اختيارات بالظبط، اختيار واحد بس صح والباقي غلط بشكل واضح. السؤال المقالي فيه model_answer. اكتب كل الأسئلة بالعربي الفصيح المبسط وعلى مستوى المنهج المصري. كل سؤال لازم يكون مختلف عن التاني وبيغطي جزء مختلف من الموضوع، وممنوع تكرار نفس السؤال. التزم بعدد الأسئلة المطلوب وأنواعها. ممنوع أي نص خارج JSON.`;

const str = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
const int = (v, lo, hi, d) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x >= lo && x <= hi ? x : d; };
const eq = (a, b) => { a = String(a || ""); b = String(b || ""); if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const norm = t => String(t || "").replace(/[\s\u064B-\u0652؟?.,،:;!]/g, "").trim();

// The binding returns either {response:"..."} or a full chat.completion; take the text either way.
const textOf = (r) => {
  if (!r) return "";
  if (typeof r.response === "string") return r.response;
  const c = r.choices && r.choices[0] && r.choices[0].message;
  if (c && typeof c.content === "string") return c.content;
  if (Array.isArray(r.output)) return r.output.map(o => (o && o.content || []).map(x => (x && x.text) || "").join("")).join("");
  return "";
};

function parseJson(t) {
  t = String(t || "").replace(/<\|[^>]*\|>/g, "").replace(/```json|```/g, "").trim();
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s < 0 || e <= s) return null;
  try { const o = JSON.parse(t.slice(s, e + 1)); return o && Array.isArray(o.questions) ? o : null; } catch (_) { return null; }
}

// Keep only well-formed questions, drop repeats (including ones already in `seen`).
// A malformed question is dropped, never guessed at.
function clean(qs, marks, want, seen) {
  const out = [];
  for (const q of qs) {
    if (out.length >= want) break;
    if (!q || typeof q !== "object") continue;
    const type = String(q.type || "").toLowerCase() === "essay" ? "essay" : "mcq";
    const text = str(q.text, 600);
    if (!text || /[a-z]{4,}/i.test(text)) continue; // Arabic only: a stray English question is dropped
    const k = norm(text);
    if (!k || seen.has(k)) continue;
    const m = int(q.marks, MIN_MARKS, MAX_MARKS, marks);
    if (type === "essay") {
      const model_answer = str(q.model_answer, 1200);
      if (!model_answer) continue;
      seen.add(k);
      out.push({ type, text, model_answer, marks: m });
    } else {
      const opts = (Array.isArray(q.options) ? q.options : []).map(o => str(o, 300)).filter(Boolean);
      if (opts.length < 2) continue;
      const answer = int(q.answer, 0, opts.length - 1, -1);
      if (answer < 0) continue;
      seen.add(k);
      out.push({ type, text, options: opts.slice(0, 6), answer, answer_text: opts[answer], marks: m });
    }
  }
  return out;
}

const aiFail = (e) => {
  const m = String((e && e.message) || e || "");
  console.log("exam-gen ai error:", m.slice(0, 400));
  if (/4006|daily free allocation|neurons|quota/i.test(m)) return { error: "ai_quota", status: 503 };
  if (/3040|capacity|overloaded/i.test(m)) return { error: "ai_busy", status: 503 };
  return { error: "ai_failed", status: 502 };
};

export async function handleExamGen(req, env, json) {
  const model = str(env.EXAM_MODEL, 80) || MODEL; // worker var, never the caller, may pick another Workers AI model
  if (!env.EXAM_API_KEY) return json({ error: "not_configured" }, 503);
  const given = req.headers.get("x-exam-key") || String(req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!eq(given, env.EXAM_API_KEY)) return json({ error: "unauthorized" }, 401);
  if (!env.AI) return json({ error: "no_ai" }, 503);

  let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const subject = str(b.subject, 60), grade = str(b.grade, 60), topic = str(b.topic, 160);
  if (!subject || !grade || !topic) return json({ error: "missing_fields", need: ["subject", "grade", "topic"] }, 400);

  const count = int(b.count, 1, MAX_Q, 5);
  const marks = int(b.marks, MIN_MARKS, MAX_MARKS, 1);
  const difficulty = DIFF[str(b.difficulty, 20).toLowerCase()] ? str(b.difficulty, 20).toLowerCase() : "medium";
  let types = (Array.isArray(b.types) ? b.types : ["mcq"]).map(t => str(t, 20).toLowerCase()).filter(t => TYPES[t]);
  types = [...new Set(types)];
  if (!types.length) return json({ error: "bad_types", allowed: Object.keys(TYPES) }, 400);

  const head = `المادة: ${subject}\nالصف: ${grade}\nالموضوع: ${topic}\nالأنواع: ${types.map(t => TYPES[t]).join(" و ")}\nدرجة كل سؤال: ${marks}\nالصعوبة: ${DIFF[difficulty]}`;
  const out = [], seen = new Set();
  let lastErr = null, calls = 0;

  // Two passes at most: ask for a couple extra (repeats get dropped), then ask only for what is still missing.
  for (let pass = 0; pass < 2 && out.length < count; pass++) {
    const need = count - out.length;
    const askN = Math.min(MAX_Q, need + (pass ? 0 : 2));
    const avoid = [...seen].length ? `\nممنوع تكرار الأسئلة دي: ${out.slice(-6).map(q => q.text.slice(0, 90)).join(" | ")}` : "";
    const ask = `${head}\nعدد الأسئلة: ${askN}${avoid}`;
    const max_tokens = Math.min(2400, 190 * askN + 160);
    calls++;
    try {
      const r = await env.AI.run(model, {
        max_tokens, temperature: pass ? 0.3 : 0.5,
        messages: [{ role: "system", content: SYS }, { role: "user", content: ask }],
      });
      const o = parseJson(textOf(r));
      if (o) out.push(...clean(o.questions, marks, need, seen));
      if (!o) lastErr = lastErr || "bad_json";
    } catch (e) { lastErr = e; break; }
  }

  if (!out.length) {
    if (lastErr && lastErr !== "bad_json") { const f = aiFail(lastErr); return json({ error: f.error }, f.status); }
    return json({ error: "ai_bad_json" }, 502);
  }

  return json({
    ok: 1, model, subject, grade, topic, difficulty, marks,
    count: out.length, requested: count, calls,
    questions: out.map((q, i) => ({ n: i + 1, ...q })),
  });
}
