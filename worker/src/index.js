// Zwicky team API: Cloudflare Worker + Neon (Postgres over HTTP).
// Secrets/vars: DATABASE_URL (secret), VAPID_PRIVATE_JWK (secret), VAPID_PUBLIC (var), VAPID_SUBJECT (var).
import { neon } from "@neondatabase/serverless";
import { trSystem } from "./translate-prompt.js";
import { PLAN_SYSTEM } from "./plan-prompt.js";
import { handlePublic, handleAdmin } from "./site.js";
import { handleChat, handleTelegram } from "./bot.js";
import { handleBrain } from "./brain.js";
import { handleExamGen } from "./exam-gen.js";
import { handlePublish, advanceAll } from "./publish.js";

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...h } });
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const DT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/;
const okDT = v => v == null || v === "" || DT.test(v);
const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const genPw = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; return [...crypto.getRandomValues(new Uint8Array(12))].map(x => c[x % c.length]).join(""); };
const DEFAULTS = { platform_name: "ROUA", reminder_hours: 2, notify_assigned: true, notify_handoff: true, notify_deadline: true, notify_request: true };
async function getStages(sql) { return await sql`select id,name from stages order by position`; }
async function getSettings(sql) { const o = { ...DEFAULTS }; for (const r of await sql`select k,v from settings where k<>'site'`) { try { o[r.k] = JSON.parse(r.v); } catch (_) {} } return o; }

async function hash(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256);
  return salt + ":" + hex(bits);
}
const sha = async t => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));

// ---- Web Push (VAPID). Payload-less push: the service worker fetches /api/inbox to get the text.
async function vapidJwt(aud, env) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const pay = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || "https://zwicky.abdullah-elmassry.workers.dev" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + pay));
  return head + "." + pay + "." + b64u(sig);
}
async function sendPush(sql, env, userId) {
  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC) return;
  const subs = await sql`select endpoint from push_subscriptions where user_id=${userId}`;
  for (const s of subs) {
    try {
      const jwt = await vapidJwt(new URL(s.endpoint).origin, env);
      const r = await fetch(s.endpoint, { method: "POST", headers: { TTL: "3600", Urgency: "high", Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`, "Content-Length": "0" } });
      if (r.status === 404 || r.status === 410) await sql`delete from push_subscriptions where endpoint=${s.endpoint}`;
    } catch (_) {}
  }
}
async function notify(sql, env, userId, title, body, kind, url = "./") {
  if (!userId) return;
  if (kind && (await getSettings(sql))[kind] === false) return;
  if (!(await sql`select 1 from users where id=${userId} and active`).length) return;
  await sql`insert into notifications(user_id,title,body,url) values(${userId},${title},${body},${url})`;
  await sendPush(sql, env, userId);
}

async function notifyAdmins(sql, env, title, body, kind) { for (const a of await sql`select id from users where is_admin and active`) await notify(sql, env, a.id, title, body, kind, "./?tab=admin"); }

async function deadlineReminders(sql, env) {
  const hrs = Number((await getSettings(sql)).reminder_hours) || 2;
  const names = Object.fromEntries((await getStages(sql)).map(x => [x.id, x.name]));
  const rows = await sql`select t.id,t.assignee,t.stage,t.due_at::text due_at,v.title from tasks t join videos v on v.id=t.video_id
    where t.status<>'done' and t.assignee is not null and not t.deadline_notified and t.due_at is not null
    and t.due_at <= (now() at time zone 'Africa/Cairo') + make_interval(hours => ${hrs})`;
  for (const r of rows) {
    await sql`update tasks set deadline_notified=true where id=${r.id}`;
    await notify(sql, env, r.assignee, "قرب موعد التسليم", `${r.title} · ${names[r.stage] || ""} · ${r.due_at.slice(0, 16)}`, "notify_deadline");
  }
}

// best-effort per-visitor limit (memory of this worker instance)
function rateLimited(req, key, perMin, perDay) {
  const ip = (req.headers.get("cf-connecting-ip") || "x") + key, now = Date.now(), L = (globalThis.__rl = globalThis.__rl || new Map());
  const e = L.get(ip) || { m: [], d: [] };
  e.m = e.m.filter((t) => now - t < 60000); e.d = e.d.filter((t) => now - t < 86400000);
  if (e.m.length >= perMin || e.d.length >= perDay) return true;
  e.m.push(now); e.d.push(now); L.set(ip, e);
  if (L.size > 5000) for (const k of L.keys()) { L.delete(k); if (L.size < 2500) break; }
  return false;
}
const CAMW = /\b(the camera|camera (?:moves|orbits|pushes|zooms|pans|tilts|follows|glides|circles)|wide shot|wide view|close-?up|close view|close shot|zoom(?:s|ed|ing)? (?:in|out|on)|pan(?:s|ning)? (?:left|right|across|up|down)|panning|orbit(?:s|ing)? around the|tracking shot|slow[- ]motion|slow-mo|time-?lapse|pov|first-person|top-down|overhead|aerial|from above|from directly above|seen from|bird's[- ]eye|push(?:es|ed)? in|pull(?:s|ed)? back|dolly|different angles|camera angle)\b/i;
const clampInt = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) && v >= lo && v <= hi ? v : d; };
const cleanTxt = (x, n) => String(x == null ? "" : x).replace(/[\u0600-\u06FF]/g, "").replace(/\s+/g, " ").replace(/[.,;:!\s]+$/, "").trim().slice(0, n);
// Workers AI failure: log the real message (visible in wrangler tail only), return a distinct code for quota/capacity.
function aiErr(e) {
  const m = String((e && e.message) || e || "");
  console.log("workers-ai error:", m.slice(0, 500));
  if (/4006|daily free allocation|neurons|quota/i.test(m)) return json({ error: "ai_quota" }, 503);
  if (/3040|capacity|overloaded/i.test(m)) return json({ error: "ai_busy" }, 503);
  return json({ error: "ai_failed" }, 502);
}
export default {
  async scheduled(event, env) { const sql = neon(env.DATABASE_URL); await deadlineReminders(sql, env); await sql`delete from notifications where created_at < now() - interval '30 days'`; await sql`delete from sessions where expires_at < now()`; await sql`delete from login_attempts where at < now() - interval '1 day'`; try { if (env.META_PAGE_TOKEN) await advanceAll(sql, env); } catch (_) {} },

  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    if (!p.startsWith("/api/")) return env.ASSETS ? env.ASSETS.fetch(req) : new Response("not found", { status: 404 });
    // Studio assistant (Rasm tools at /studio/). Public with a rate limit; to gate behind login, check the session here first.
    if (p === "/api/brain" && req.method === "POST") return handleBrain(req, env, json, (r, k, a, b) => rateLimited(r, k, a, b));
    // Exam generator for منصة الامتحانات (dodt-elkotob): secret header EXAM_API_KEY, same AI binding, small model.
    if (p === "/api/exam-gen" && req.method === "POST") return handleExamGen(req, env, json);
    if (p === "/api/chat" && req.method === "POST") return handleChat(req, env, neon(env.DATABASE_URL), json, (r, k, a, b) => rateLimited(r, k, a, b));
    if (p.startsWith("/api/telegram/") && req.method === "POST") return handleTelegram(req, env, neon(env.DATABASE_URL), json, p, ctx);
    // Public (no login): Arabic -> short English for the prompt tool. Uses the Workers AI binding "AI". Nothing is stored.
    if (p === "/api/prompt/translate" && req.method === "POST") {
      if (!env.AI) return json({ error: "no_ai" }, 503);
      if (rateLimited(req, "tr", 12, 150)) return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
      let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
      const texts = (Array.isArray(b.texts) ? b.texts : []).slice(0, 12).map((x) => String(x || "").slice(0, 300));
      const TR_MODEL = b.m === "8b" ? "@cf/meta/llama-3.1-8b-instruct-fp8-fast" : "@cf/meta/llama-3.3-70b-instruct-fp8-fast"; // "8b" is a cheaper model, for A/B tests
      if (!texts.length) return json({ error: "empty" }, 400);
      try {
        const out = await Promise.all(texts.map(async (t) => {
          if (!/[\u0600-\u06FF]/.test(t)) return t;
          const r = await env.AI.run(TR_MODEL, { max_tokens: 120, temperature: 0, messages: [
            { role: "system", content: trSystem(t) },
            { role: "user", content: t }] });
          const e = String(r && r.response || "").trim().replace(/^["'`]+|["'`]+$/g, "").replace(/\s+/g, " ").replace(/\.$/, "").slice(0, 400);
          return e && !/[\u0600-\u06FF]/.test(e) ? e : "";
        }));
        return json({ texts: out });
      } catch (e) { return aiErr(e); }
    }
    // Public (no login): smart "surprise me". Reads an idea (Arabic or English) and returns settings for the prompt tool. Nothing stored.
    if (p === "/api/prompt/plan" && req.method === "POST") {
      if (!env.AI) return json({ error: "no_ai" }, 503);
      if (rateLimited(req, "plan", 12, 250)) return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
      let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
      const idea = String(b.idea || "").replace(/\s+/g, " ").trim().slice(0, 400), n = clampInt(b.shots, 2, 24, 4);
      if (idea.length < 2) return json({ error: "empty" }, 400);
      try {
        let plan = null;
        for (let attempt = 0; attempt < 2 && !plan; attempt++) {
          const r = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", { max_tokens: 1400, temperature: attempt ? 0.3 : 0, messages: [
            { role: "system", content: PLAN_SYSTEM },
            { role: "user", content: "Idea: " + idea + "\nNumber of shots: exactly " + n } ] });
          let txt = String(r && r.response != null ? (typeof r.response === "string" ? r.response : JSON.stringify(r.response)) : "");
          const i = txt.indexOf("{"), j = txt.lastIndexOf("}");
          if (i < 0 || j < i) continue;
          let o; try { o = JSON.parse(txt.slice(i, j + 1)); } catch { continue; }
          const subj = cleanTxt(o.subj, 300);
          if (!subj || !Array.isArray(o.shots) || !o.shots.length) continue;
          let shots = o.shots.slice(0, 24).map((x) => ({ t: clampInt(x && x.t, 0, 12, 0), a: cleanTxt(x && x.a, 200) }));
          // camera words belong to the shot type, not the action text: drop an action that has them
          shots.forEach((x) => { if (CAMW.test(x.a)) x.a = ""; });
          while (shots.length < n) shots.push({ t: [0, 4, 1, 3, 2, 5][shots.length % 6], a: "" });
          shots = shots.slice(0, n);
          shots[shots.length - 1].t = 12;
          for (let q = 1; q < shots.length - 1; q++) if (shots[q].t === shots[q - 1].t) shots[q].t = (shots[q].t + 4) % 12;
          plan = { cat: clampInt(o.cat, 0, 11, 2), sty: clampInt(o.sty, 0, 11, 0), set: clampInt(o.set, 0, 7, 3), tod: clampInt(o.tod, 0, 4, 0), mood: clampInt(o.mood, 0, 5, 0), pal: clampInt(o.pal, 0, 5, 0), peo: clampInt(o.peo, 0, 2, 0), rat: o.rat == null ? null : clampInt(o.rat, 0, 2, null), subj, shots };
        }
        if (!plan) return json({ error: "bad_plan" }, 502);
        return json({ plan });
      } catch (e) { return aiErr(e); }
    }
    if (!env.DATABASE_URL) return json({ error: "not_configured" }, 503);
    const sql = neon(env.DATABASE_URL);
    if (p === "/api/push/key") return json({ key: env.VAPID_PUBLIC || "" });
    const cookie = (req.headers.get("cookie") || "").match(/zs=([a-f0-9]+)/)?.[1];
    let me = null;
    if (cookie) {
      const r = await sql`select u.* from sessions s join users u on u.id=s.user_id where s.token_hash=${await sha(cookie)} and s.expires_at>now() and u.active`;
      me = r[0] || null;
    }
    if (req.method !== "GET") { const o = req.headers.get("origin"); if (o && new URL(o).host !== url.host) return json({ error: "origin" }, 403); }
    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));

    { const r = await handlePublic(req, url, p, sql, body, env, (t, b, k) => notifyAdmins(sql, env, t, b, k)); if (r) return r; }

    if (p === "/api/login" && req.method === "POST") {
      const email = String(body.email || "").trim().toLowerCase().slice(0, 254), ip = req.headers.get("cf-connecting-ip") || "?";
      const n = (await sql`select count(*)::int c from login_attempts where at > now() - interval '15 minutes' and (k=${"e:" + email} or k=${"i:" + ip})`)[0].c;
      if (n >= 10) return json({ error: "too_many" }, 429);
      const u = (await sql`select * from users where email=${email}`)[0];
      const salt = u ? u.password_hash.split(":")[0] : "0000000000000000";
      const good = (await hash(String(body.password || "").slice(0, 200), salt));
      if (!u || !u.active || !eq(good, u.password_hash)) { await sql`insert into login_attempts(k) values(${"e:" + email}),(${"i:" + ip})`; return json({ error: "bad_login" }, 401); }
      const t = newToken();
      await sql`delete from sessions where expires_at < now()`;
      await sql`insert into sessions(token_hash,user_id,expires_at) values(${await sha(t)},${u.id},now()+interval '30 days')`;
      return json({ ok: 1 }, 200, { "set-cookie": `zs=${t}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` });
    }
    if (p === "/api/setup" && req.method === "POST") {
      // first-time password: only for accounts the admin added that nobody has claimed yet; every failure gives the same answer
      const email = String(body.email || "").trim().toLowerCase().slice(0, 254), ip = req.headers.get("cf-connecting-ip") || "?", np = String(body.password || "");
      const n = (await sql`select count(*)::int c from login_attempts where at > now() - interval '15 minutes' and (k=${"s:" + email} or k=${"s:" + ip})`)[0].c;
      if (n >= 8) return json({ error: "too_many" }, 429);
      if (np.length < 8 || np.length > 200) return json({ error: "weak" }, 400);
      await sql`insert into login_attempts(k) values(${"s:" + email}),(${"s:" + ip})`;
      const open = (await sql`select v from settings where k='setup_open'`)[0];
      if (open && open.v === "false") return json({ error: "setup_fail" }, 403);
      const r = await sql`update users set password_hash=${await hash(np, newToken().slice(0, 16))}, must_change=false, claimable=false where email=${email} and claimable and must_change and active returning id`;
      if (!r.length) return json({ error: "setup_fail" }, 403);
      const t = newToken();
      await sql`delete from sessions where user_id=${r[0].id}`;
      await sql`insert into sessions(token_hash,user_id,expires_at) values(${await sha(t)},${r[0].id},now()+interval '30 days')`;
      return json({ ok: 1 }, 200, { "set-cookie": `zs=${t}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` });
    }
    if (!me) return json({ error: "auth" }, 401);
    { const r = await handlePublish(p, sql, body, env, me); if (r) return r; }
    if (p === "/api/logout") { await sql`delete from sessions where token_hash=${await sha(cookie)}`; return json({ ok: 1 }, 200, { "set-cookie": "zs=; Max-Age=0; Path=/" }); }

    if (p === "/api/password" && req.method === "POST") {
      const np = String(body.new || "");
      if (np.length < 8 || np.length > 200) return json({ error: "weak" }, 400);
      if (!eq(await hash(String(body.current || ""), me.password_hash.split(":")[0]), me.password_hash)) return json({ error: "bad_current" }, 403);
      await sql`update users set password_hash=${await hash(np, newToken().slice(0, 16))}, must_change=false, claimable=false where id=${me.id}`;
      await sql`delete from sessions where user_id=${me.id} and token_hash<>${await sha(cookie)}`;
      return json({ ok: 1 });
    }
    if (p === "/api/state" && req.method === "GET") {
      const [users, videos, tasks, stages, settings] = await Promise.all([
        sql`select id,name,email,stage,is_admin,active from users order by is_admin desc, created_at`,
        sql`select id,title from videos order by created_at`,
        sql`select id,video_id,stage,assignee,start_at::text as start_at,due_at::text as due_at,completed_at::text as completed_at,status,note,rating,rating_note from tasks`, getStages(sql), getSettings(sql)]);
      // ratings are private: a member sees them only on their own tasks
      const out = me.is_admin ? tasks : tasks.map(t => t.assignee === me.id ? t : { ...t, rating: null, rating_note: null });
      return json({ me: me.id, must_change: !!me.must_change, users, videos, tasks: out, stages, settings });
    }
    if (p === "/api/inbox") {
      const items = await sql`select id,title,body,url from notifications where user_id=${me.id} and read=false order by created_at limit 5`;
      if (url.searchParams.get("mark")) await sql`update notifications set read=true where user_id=${me.id} and read=false`;
      return json({ items });
    }
    if (p === "/api/push/subscribe" && req.method === "POST") {
      if (!body.endpoint) return json({ error: "bad" }, 400);
      await sql`insert into push_subscriptions(endpoint,user_id,p256dh,auth) values(${body.endpoint},${me.id},${body.keys?.p256dh || null},${body.keys?.auth || null})
        on conflict (endpoint) do update set user_id=${me.id}`;
      return json({ ok: 1 });
    }
    if (p === "/api/push/unsubscribe" && req.method === "POST") { await sql`delete from push_subscriptions where endpoint=${body.endpoint} and user_id=${me.id}`; return json({ ok: 1 }); }

    // member: update status only on own task. Done = handoff: notify the next stage's assignee.
    if (p === "/api/task/status" && req.method === "POST") {
      if (!["todo", "doing", "done"].includes(body.status)) return json({ error: "bad" }, 400);
      const r = me.is_admin
        ? await sql`update tasks set status=${body.status}, completed_at=case when ${body.status}='done' then (now() at time zone 'Africa/Cairo') else null end where id=${body.id} returning id,video_id,stage`
        : await sql`update tasks set status=${body.status}, completed_at=case when ${body.status}='done' then (now() at time zone 'Africa/Cairo') else null end where id=${body.id} and assignee=${me.id} returning id,video_id,stage`;
      if (!r.length) return json({ error: "forbidden" }, 403);
      if (body.status === "done") {
        const stg = await getStages(sql), idx = stg.findIndex(x => x.id === r[0].stage), next = stg[idx + 1];
        if (next) {
          const n = (await sql`select t.assignee,v.title from tasks t join videos v on v.id=t.video_id where t.video_id=${r[0].video_id} and t.stage=${next.id}`)[0];
          if (n) await notify(sql, env, n.assignee, "تسليم جاهز للاستلام", `${n.title} · ${stg[idx].name} خلّص، دورك: ${next.name}`, "notify_handoff");
        }
      }
      return json({ ok: 1 });
    }
    // everything below: admin only
    if (!me.is_admin) return json({ error: "forbidden" }, 403);
    if (p.startsWith("/api/admin/")) return handleAdmin(req, url, p, sql, body, env);
    if (!okDT(body.start) || !okDT(body.due)) return json({ error: "bad_time" }, 400);
    if (p === "/api/task/update") {
      const old = (await sql`select assignee,due_at::text d from tasks where id=${body.id}`)[0];
      await sql`update tasks set assignee=${body.assignee || null}, start_at=${body.start || null}, due_at=${body.due || null}, note=${body.note || null},
        deadline_notified=case when due_at is distinct from ${body.due || null}::timestamp then false else deadline_notified end where id=${body.id}`;
      if (body.assignee && old && old.assignee !== body.assignee) {
        const v = (await sql`select v.title,t.stage from tasks t join videos v on v.id=t.video_id where t.id=${body.id}`)[0];
        const sn = (await sql`select name from stages where id=${v.stage}`)[0]?.name || "";
        await notify(sql, env, body.assignee, "مهمة جديدة عليك", `${v.title} · ${sn}`, "notify_assigned");
      }
      return json({ ok: 1 });
    }
    if (p === "/api/task/rate") {
      const r = body.rating == null ? null : Math.round(Number(body.rating));
      if (r !== null && !(r >= 1 && r <= 5)) return json({ error: "bad" }, 400);
      const u = await sql`update tasks set rating=${r}, rating_note=${body.note || null} where id=${body.id} and status='done' returning id`;
      return u.length ? json({ ok: 1 }) : json({ error: "only_done_tasks" }, 400);
    }
    if (p === "/api/video") {
      const title = String(body.title || "").trim().slice(0, 120);
      if (!title) return json({ error: "bad_title" }, 400);
      const vid = crypto.randomUUID();
      const stg = await getStages(sql), lead = {};
      for (const st of stg) lead[st.id] = (await sql`select id from users where stage=${st.id} and active order by created_at limit 1`)[0]?.id || null;
      await sql.transaction([
        sql`insert into videos(id,title) values(${vid},${title})`,
        ...stg.map(st => sql`insert into tasks(video_id,stage,assignee) values(${vid},${st.id},${lead[st.id]})`)]);
      for (const st of stg) if (lead[st.id]) await notify(sql, env, lead[st.id], "مهمة جديدة عليك", `${title} · ${st.name}`, "notify_assigned");
      return json({ id: vid });
    }
    if (p === "/api/video/delete") { await sql`delete from videos where id=${body.id}`; return json({ ok: 1 }); }
    if (p === "/api/user") {
      const name = String(body.name || "").trim().slice(0, 60), email = String(body.email || "").trim().toLowerCase();
      if (!name || !EMAIL.test(email)) return json({ error: "bad_input" }, 400);
      if (body.stage && !(await sql`select 1 from stages where id=${body.stage}`).length) return json({ error: "bad_stage" }, 400);
      if ((await sql`select 1 from users where email=${email}`).length) return json({ error: "exists" }, 409);
      const pw = genPw();
      await sql`insert into users(name,email,password_hash,stage,must_change,claimable) values(${name},${email},${await hash(pw, newToken().slice(0, 16))},${body.stage || null},true,true)`;
      return json({ ok: 1, initial_password: pw }); // shown once to the admin; the user must change it at first login
    }
    if (p === "/api/user/update") {
      if (body.stage && !(await sql`select 1 from stages where id=${body.stage}`).length) return json({ error: "bad_stage" }, 400);
      const name = String(body.name || "").trim().slice(0, 60);
      await sql`update users set name=coalesce(nullif(${name},''),name), stage=${body.stage || null} where id=${body.id}`; return json({ ok: 1 });
    }
    if (p === "/api/user/reset") {
      const pw = genPw();
      await sql`update users set password_hash=${await hash(pw, newToken().slice(0, 16))}, must_change=true where id=${body.id}`;
      await sql`delete from sessions where user_id=${body.id}`;
      return json({ ok: 1, initial_password: pw });
    }
    if (p === "/api/video/rename") { const t = String(body.title || "").trim().slice(0, 120); if (!t) return json({ error: "bad_title" }, 400); await sql`update videos set title=${t} where id=${body.id}`; return json({ ok: 1 }); }
    if (p === "/api/user/active") {
      if (body.id === me.id) return json({ error: "self" }, 400);
      await sql`update users set active=${!!body.active} where id=${body.id}`;
      if (!body.active) { await sql`delete from sessions where user_id=${body.id}`; await sql`delete from push_subscriptions where user_id=${body.id}`; }
      return json({ ok: 1 });
    }
    if (p === "/api/user/delete") {
      if (body.id === me.id) return json({ error: "self" }, 400);
      const t = (await sql`select is_admin from users where id=${body.id}`)[0];
      if (t && t.is_admin && (await sql`select count(*)::int c from users where is_admin and active and id<>${body.id}`)[0].c < 1) return json({ error: "last_admin" }, 400);
      await sql`delete from users where id=${body.id}`; return json({ ok: 1 });
    }
    if (p === "/api/user/admin") {
      if (!body.admin && (await sql`select count(*)::int c from users where is_admin and active and id<>${body.id}`)[0].c < 1) return json({ error: "last_admin" }, 400);
      await sql`update users set is_admin=${!!body.admin} where id=${body.id}`; return json({ ok: 1 });
    }
    if (p === "/api/stage/add") {
      const name = String(body.name || "").trim().slice(0, 60); if (!name) return json({ error: "bad_name" }, 400);
      const id = "s" + newToken().slice(0, 8), pos = (await sql`select coalesce(max(position),0)+1 n from stages`)[0].n;
      await sql.transaction([sql`insert into stages(id,name,position) values(${id},${name},${pos})`, sql`insert into tasks(video_id,stage) select id,${id} from videos`]);
      return json({ id });
    }
    if (p === "/api/stage/rename") { const name = String(body.name || "").trim().slice(0, 60); if (!name) return json({ error: "bad_name" }, 400); await sql`update stages set name=${name} where id=${body.id}`; return json({ ok: 1 }); }
    if (p === "/api/stage/move") {
      const st = await sql`select id,position from stages order by position`, i = st.findIndex(x => x.id === body.id), j = i + (body.dir < 0 ? -1 : 1);
      if (i < 0 || j < 0 || j >= st.length) return json({ ok: 1 });
      await sql.transaction([sql`update stages set position=${st[j].position} where id=${st[i].id}`, sql`update stages set position=${st[i].position} where id=${st[j].id}`]);
      return json({ ok: 1 });
    }
    if (p === "/api/stage/delete") {
      if ((await sql`select count(*)::int c from stages`)[0].c <= 1) return json({ error: "last_stage" }, 400);
      await sql.transaction([sql`delete from tasks where stage=${body.id}`, sql`delete from stages where id=${body.id}`, sql`update users set stage=null where stage=${body.id}`]); return json({ ok: 1 });
    }
    if (p === "/api/settings") {
      const allow = { platform_name: v => String(v).trim().slice(0, 40) || "ROUA", reminder_hours: v => Math.min(24, Math.max(1, Math.round(Number(v)) || 2)), notify_assigned: v => !!v, notify_handoff: v => !!v, notify_deadline: v => !!v, setup_open: v => !!v, publish_live: v => !!v };
      for (const k of Object.keys(allow)) if (k in body) await sql`insert into settings(k,v) values(${k},${JSON.stringify(allow[k](body[k]))}) on conflict (k) do update set v=excluded.v`;
      return json({ ok: 1 });
    }
    if (p === "/api/notify/test") { await notify(sql, env, me.id, "إشعار تجريبي", "الإشعارات شغالة على جهازك"); return json({ ok: 1 }); }
    return json({ error: "not_found" }, 404);
  },
};
