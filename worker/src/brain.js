// رَسم Brain: route POST /api/brain for the ROUA worker. Same Workers AI binding and models as bot.js (Roua).
// Mount in the worker router:  if (p === "/api/brain") return handleBrain(req, env, json, rateLimited);
// Needs only env.AI. No new secrets. Returns { reply, actions[] }; the browser validates and applies actions.
const MODEL = "@cf/openai/gpt-oss-120b", FALLBACK = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const COMMON = `أنت رؤى، مساعد منصة ROUA الذكي، تعمل داخل أداة. ردّ دائمًا بعامية مصرية مختصرة. أخرج JSON فقط بهذا الشكل بدون أي نص خارجه:
{"reply":"جملة أو جملتين للمستخدم","actions":[...]}
لا تخترع أوامر خارج القائمة. لو الطلب غير واضح أو خارج الأداة، اجعل actions فارغة واشرح في reply بجملة.`;

const SPEC = {
  motion: `${COMMON}
الأداة: استوديو الحركة (موشن جرافيك). الحالة تصلك في state: project {dur, ratio, bg}, time, layers[{i,name,type,t0,dur,text}], selected.
الأوامر المسموحة (أقصى 10):
- {"a":"add_template","id":"<قالب>","at":ثانية,"text":"نص","text2":"نص ثانٍ","value":رقم,"suffix":"+","color":"#rrggbb","items":[{"l":"اسم","v":رقم}]}
  القوالب المتاحة (id): عناوين: title(سينمائي) t_big(كلمة ضخمة) t_type(كتابة) t_stack(سطران) t_band(شريط) hl(ماركر) t_kicker t_quote t_split. شرائح أسماء: lower l_gold l_line l_pill l_sub l_tag. أرقام: counter(الرقم النهائي value والوصف text) c_pct c_count bars(items) c_bars5 ring(value 0-100) c_trio c_steps c_prog. انتقالات: wipe tr_circle tr_slash tr_black tr_white tr_ring tr_flash. سوشيال: s_reel s_sale s_new s_follow s_cta s_prod s_story s_outro. أشكال: arrow sh_circle sh_star sh_line sh_under sh_frame sh_dots sh_tri. تأثيرات: burst fx_color fx_star fx_sparks fx_waves fx_flash. شخصيات: ch_robot ch_blob ch_cat ch_owl ch_ghost ch_alien ch_duo (text هو الفقاعة). ستيكرز: st_rocket st_bulb st_heart st_star st_trophy st_megaphone st_camera st_clap st_crown st_gem st_fire st_check st_bell st_pin st_play st_chat st_bolt st_gift st_balloon st_coin sticker.
- {"a":"update_layer","target":"last|selected|اسم أو رقم","props":{"text":"","color":"#rrggbb","size":0.02-0.4,"t0":ثانية,"dur":ثانية,"x":0-1,"y":0-1,"rot":درجات,"opacity":0-1,"inP":"none|fade|up|down|left|right|pop|zoom|spin|wipe|stretch|drop|type|words","outP":"same","loop":"none|float|pulse|wiggle|spin","to":رقم}}
- {"a":"delete_layer","target":"last|selected|اسم أو رقم"}
- {"a":"set_project","dur":ثواني,"ratio":"16:9|9:16|1:1|4:5","bg":"black|night|white|paper|purple|gold|mint"}
- {"a":"clear"}
رتّب العناصر زمنيًا بالتتابع (at) بحيث لا تتراكب، ومدة كل قالب نحو 3 إلى 5 ثواني، والانتقال wipe يوضع عند حدود العناصر.`,
  draw: `${COMMON}
الأداة: رسم الوايت بورد (صور تتحول لفيديو بيد ترسم). الحالة في state: scenes عدد المشاهد، selected رقم المشهد، settings {duration, speed, hold, handSize, side}.
الأوامر المسموحة:
- {"a":"set_scene","duration":ثواني 1-180,"speed":رقم 0.1-4,"hold":0-70,"handSize":55-160,"side":"right|left"} (أي حقل اختياري)
- {"a":"select_scene","index":رقم يبدأ من 1}
- {"a":"all_speed"} يطبق سرعة المشهد على كل المشاهد.
لو سأل المستخدم كيف يعمل شيئًا في الأداة (استيراد صور، تعليق صوتي، تصدير) اشرح بخطوات قصيرة بدون أوامر.`,
};

const textOf = r => {
  if (!r) return "";
  if (typeof r.response === "string") return r.response;
  const c = r.choices && r.choices[0] && r.choices[0].message; if (c && typeof c.content === "string") return c.content;
  if (Array.isArray(r.output)) return r.output.map(o => (o && o.content || []).map(x => x && x.text || "").join("")).join("");
  return "";
};

export function parseModelJson(t) {
  t = String(t || "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```json|```/g, "").trim();
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s < 0 || e <= s) throw new Error("no_json");
  const o = JSON.parse(t.slice(s, e + 1));
  const actions = Array.isArray(o.actions) ? o.actions.filter(a => a && typeof a.a === "string").slice(0, 10) : [];
  return { reply: String(o.reply || "تمام.").slice(0, 600), actions };
}

export async function handleBrain(req, env, json, rateLimited) {
  if (rateLimited && rateLimited(req, "brain", 20, 400)) return json({ error: "rate" }, 429, { "retry-after": "60" });
  let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const tool = b && b.tool === "draw" ? "draw" : b && b.tool === "motion" ? "motion" : null;
  const text = String(b && b.text || "").trim().slice(0, 600);
  if (!tool || !text) return json({ error: "bad_request" }, 400);
  if (!env.AI) return json({ error: "no_ai" }, 503);
  const state = JSON.stringify(b.state || {}).slice(0, 4000);
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6).map(m => ({ role: m && m.r === "assistant" ? "assistant" : "user", content: String(m && m.t || "").slice(0, 400) })).filter(m => m.content);
  const msgs = [{ role: "system", content: SPEC[tool] }, ...hist.slice(0, -1), { role: "user", content: `state: ${state}\nالطلب: ${text}` }];
  const run = m => env.AI.run(m, { max_tokens: 900, temperature: 0.3, ...(m === MODEL ? { reasoning: { effort: "low" } } : {}), messages: msgs });
  try {
    let r;
    try { r = await run(env.BOT_MODEL || MODEL); if (!textOf(r).trim()) throw new Error("empty"); }
    catch (e) { if (/4006|daily free allocation|neurons/i.test(String(e && e.message || e))) return json({ error: "quota" }, 503); r = await run(FALLBACK); }
    return json(parseModelJson(textOf(r)));
  } catch (e) { return json({ error: "brain_failed" }, 502); }
}
