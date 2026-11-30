// Ready answers for Roua: matched by keywords, answered from the real site content, zero model calls.
// Admin-editable extra answers live in settings key "bot_faq" (JSON [{k:"kw1, kw2", a:"answer"}]) and are checked first.
import { getSite } from "./site.js";

const SITE_URL = "https://roua.rouacreative.workers.dev";
export const norm = s => String(s == null ? "" : s).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().replace(/(^| )ال(?=\S{3,})/g, "$1");

const REQ = SITE_URL + "/request.html";
const STATIC = {
  services: () => `ROUA (رؤى) شريكك في الأعمال. بنقدم:\n- منصات وتطبيقات للشركات\n- حلول ذكاء اصطناعي\n- إنتاج فيديو وإعلانات بالذكاء الاصطناعي\n- محتوى شهري للشركات والمصانع\n- فيديوهات تعليمية\n- مسلسلات أنمي بالذكاء الاصطناعي\n\nتحب تعرف تفاصيل أنهي خدمة؟ أو احكيلي فكرتك وأنا أساعدك.`,
  order: () => `طلب الخدمة سهل:\n1) شوف الباقات من ${SITE_URL}/packages.html واختار اللي يناسبك\n2) املا نموذج الطلب (الاسم، وسيلة تواصل، الخدمة، تفاصيل مشروعك): ${REQ}\n3) الفريق بيراجع طلبك ويتواصل معاك.\n\nولو لسه مش متأكد من الباقة، احكيلي عن مشروعك وأنا أرشحلك.`,
  hours: () => `مواعيد العمل مش معلنة على الموقع دلوقتي، فمقدرش أحددها لك. سيب طلبك من هنا والفريق يرد عليك: ${REQ}`,
  turnaround: () => `مدة التنفيذ بتختلف حسب نوع الخدمة وطول الفيديو وحجم المشروع، ومفيش مدة ثابتة معلنة على الموقع. الفريق بيحددها معاك بعد ما تبعت تفاصيل طلبك: ${REQ}`,
  works: () => `تقدر تشوف أعمالنا هنا: ${SITE_URL}/works.html\nوالسلاسل والحلقات هنا: ${SITE_URL}/series.html`,
  who: () => `أنا رؤى، المساعد الذكي لشركة ROUA (رؤى): شريكك في الأعمال. بنقدم منصات وتطبيقات، حلول ذكاء اصطناعي، وإنتاج فيديو وإعلانات. اسألني عن الخدمات والباقات، أو قولي فكرة وأكتبلك برومبت فيديو أو صورة.`,
  greet: () => `أهلًا بيك في ROUA! أنا رؤى. تحب أساعدك في إيه؟ تقدر تسألني عن الخدمات والباقات والأسعار، أو تقولي فكرة وأكتبلك برومبت فيديو أو صورة.`,
  thanks: () => `العفو! لو عندك أي سؤال تاني أنا هنا.`,
};
const LINK_LABELS = [["whatsapp", "واتساب"], ["phone", "تليفون"], ["email", "إيميل"], ["facebook", "فيسبوك"], ["instagram", "إنستجرام"], ["youtube", "يوتيوب"], ["tiktok", "تيك توك"], ["linkedin", "لينكدإن"]];

async function contactAnswer(sql) {
  let L = {}; try { L = (await getSite(sql)).links || {}; } catch (_) {}
  const rows = LINK_LABELS.filter(([k]) => L[k] && String(L[k]).trim()).map(([k, n]) => `- ${n}: ${String(L[k]).trim()}`);
  return rows.length ? `وسائل التواصل مع ROUA:\n${rows.join("\n")}\n\nأو سيب طلبك هنا والفريق يرد عليك: ${REQ}`
    : `أرقام وحسابات التواصل لسه مش منشورة على الموقع، فمقدرش أديك رقم. سيب طلبك من هنا والفريق يتواصل معاك: ${REQ}`;
}
async function pricesAnswer(sql) {
  let site = {}, items = [];
  try { site = await getSite(sql); items = await sql`select title,sub,extra from site_items where published and kind='package' order by position,created_at`; } catch (_) {}
  const lines = Array.isArray(site.package_lines) ? site.package_lines : [];
  const money = x => [x.price, x.unit].filter(Boolean).join(" ").trim();
  const by = {}; for (const it of items) (by[(it.extra && it.extra.line) || ""] = by[(it.extra && it.extra.line) || ""] || []).push(it);
  const blocks = [];
  for (const l of lines) { const a = by[l.id] || []; if (a.length) blocks.push(`${l.name || l.title}\n` + a.map(i => `- ${i.title}${money(i.extra || {}) ? ": " + money(i.extra) : ""}`).join("\n")); }
  if (!blocks.length) return `تفاصيل الباقات والأسعار كلها هنا: ${SITE_URL}/packages.html`;
  return `باقاتنا وأسعارها (من الموقع):\n\n${blocks.join("\n\n")}\n\nالتفاصيل الكاملة: ${SITE_URL}/packages.html\nعايز أرشحلك باقة؟ قولي نوع نشاطك وهدفك.`;
}
export const INTENTS = {
  prices: { label: "الباقات والأسعار", kw: ["سعر", "اسعار", "بكام", "كام", "تكلف", "تكلفه", "تكاليف", "باقه", "باقات", "عروض", "price", "prices", "pricing", "cost", "how much", "package", "packages", "plans"], run: pricesAnswer },
  services: { label: "الخدمات", kw: ["خدمات", "خدماتكم", "بتقدموا", "بتقدمو", "بتعملوا", "بتعملو", "بتعمل ايه", "تعملوا ايه", "شغلكم", "مجالكم", "services", "what do you do", "what you offer", "what do you offer"], run: async () => STATIC.services() },
  order: { label: "إزاي أطلب", kw: ["ازاي اطلب", "اطلب خدمه", "اطلب خدمة", "ازاي ابدا", "ابدا ازاي", "احجز", "اشترك", "اتعاقد", "how to order", "how do i order", "how can i order", "get started", "place an order", "how to start"], run: async () => STATIC.order() },
  contact: { label: "التواصل", kw: ["تواصل", "اتواصل", "رقم", "ارقام", "تليفون", "تلفون", "موبايل", "واتساب", "واتس", "ايميل", "عنوان", "فين", "contact", "phone", "whatsapp", "email", "number", "address", "reach you"], run: contactAnswer },
  hours: { label: "مواعيد العمل", kw: ["مواعيد", "ميعاد", "ساعات العمل", "بتشتغلوا", "بتشتغلو", "مفتوح", "working hours", "opening hours", "business hours", "hours", "open"], run: async () => STATIC.hours() },
  turnaround: { label: "مدة التنفيذ", kw: ["مده التنفيذ", "مده التسليم", "هتخلص", "يخلص", "تسليم", "امتي", "تستغرق", "وقت التنفيذ", "how long", "turnaround", "delivery time", "deadline", "timeline"], run: async () => STATIC.turnaround() },
  works: { label: "أعمالنا", kw: ["اعمالكم", "نماذج", "بورتفوليو", "اعمال سابقه", "portfolio", "samples", "previous work", "your work"], run: async () => STATIC.works() },
  who: { label: "مين رؤى", kw: ["انت مين", "مين انت", "انتي مين", "مين رؤي", "من انتم", "عن الشركه", "who are you", "about you", "about the company"], run: async () => STATIC.who() },
  thanks: { label: "", kw: ["شكرا", "تسلم", "thanks", "thank you", "thx"], run: async () => STATIC.thanks(), short: 4 },
  greet: { label: "", kw: ["مرحبا", "اهلا", "السلام عليكم", "هاي", "هلا", "hello", "hi", "hey", "صباح الخير", "مساء الخير"], run: async () => STATIC.greet(), short: 4 },
};
const PROMPTY = /(برومبت|بروميت|بريموت|برومت|برمبت|بروبت|بروبمت|بريمبت|بومبت|بروموت|promt|promp|prompt|لقطه|لقطات|shot|سيناريو|اكتبلي|اكتب لي|اعملي|صممي|generate|write me)/;

function score(kw, text, tokens) {
  let best = 0;
  for (const k of kw) {
    const n = norm(k); if (!n) continue;
    const hit = n.length <= 3 ? tokens.includes(n) : (" " + text + " ").includes(" " + n) || (n.includes(" ") && text.includes(n));
    if (hit && n.length > best) best = n.length;
  }
  return best;
}
function parseFaq(v) { try { const a = JSON.parse(v); return Array.isArray(a) ? a.filter(x => x && x.k && x.a) : []; } catch (_) { return []; } }
export async function getFaq(sql) { try { const r = (await sql`select v from settings where k='bot_faq'`)[0]; return r ? parseFaq(r.v) : []; } catch (_) { return []; } }

// Returns the answer text, or null when the model should answer.
export async function readyAnswer(sql, message) {
  const text = norm(message), tokens = text.split(" ").filter(Boolean);
  if (!tokens.length || tokens.length > 16) return null;
  let top = null, topN = 0;
  for (const f of await getFaq(sql)) { const s = score(String(f.k).split(/[,،\n]/), text, tokens); if (s > topN) { topN = s; top = f; } }
  if (top) return String(top.a);
  if (PROMPTY.test(text)) return null;
  let id = null, idN = 0;
  for (const [k, d] of Object.entries(INTENTS)) { if (d.short && tokens.length > d.short) continue; const s = score(d.kw, text, tokens); if (s > idN) { idN = s; id = k; } }
  return id ? INTENTS[id].run(sql) : null;
}
export const intentAnswer = (sql, id) => INTENTS[id] ? INTENTS[id].run(sql) : null;
export const MENU = ["prices", "services", "order", "contact", "turnaround", "hours", "works", "who"];
export const menuKeyboard = () => ({ inline_keyboard: MENU.reduce((r, id, i) => { if (i % 2 === 0) r.push([]); r[r.length - 1].push({ text: INTENTS[id].label, callback_data: "q:" + id }); return r; }, []) });
