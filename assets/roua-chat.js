/* Roua (رؤى) chat widget: floating button + chat panel. Talks to POST /api/chat. */
(function () {
  if (window.__rouaChat) return; window.__rouaChat = 1;
  var css = '#rc-b{position:fixed;bottom:18px;inset-inline-start:18px;z-index:9998;width:58px;height:58px;border-radius:50%;border:1px solid #F4B749;background:#0b0b0b;color:#F4B749;font:700 22px system-ui;cursor:pointer;box-shadow:0 6px 24px rgba(244,183,73,.35)}' +
    '#rc-p{position:fixed;bottom:88px;inset-inline-start:18px;z-index:9999;width:min(380px,calc(100vw - 24px));height:min(540px,calc(100vh - 110px));background:#0b0b0b;border:1px solid #AE6E1E;border-radius:18px;display:none;flex-direction:column;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.5);font-family:inherit;direction:rtl}' +
    '@media(max-width:700px){#rc-b{bottom:86px}#rc-p{bottom:156px;height:min(500px,calc(100vh - 180px))}}#rc-p.o{display:flex}#rc-h{padding:12px 14px;background:linear-gradient(90deg,#1a1408,#0b0b0b);color:#F4B749;font-weight:700;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2a2111}' +
    '#rc-h small{display:block;color:#b9a77a;font-weight:400;font-size:11px}#rc-x{background:none;border:0;color:#F4B749;font-size:20px;cursor:pointer}' +
    '#rc-m{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px}' +
    '.rc-r{max-width:86%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.7;white-space:pre-wrap;word-break:break-word}' +
    '.rc-r.a{background:#1b1710;color:#FEF6B5;align-self:flex-start;border:1px solid #2a2111}.rc-r.u{background:#F4B749;color:#0b0b0b;align-self:flex-end}' +
    '#rc-f{display:flex;gap:6px;padding:10px;border-top:1px solid #2a2111}#rc-i{flex:1;background:#15120b;color:#FEF6B5;border:1px solid #3a2e17;border-radius:12px;padding:10px;font:inherit;font-size:14px}' +
    '#rc-s{background:#F4B749;color:#0b0b0b;border:0;border-radius:12px;padding:0 16px;font-weight:700;cursor:pointer}';
  css += '#rc-q{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}#rc-q button{background:#15120b !important;color:#F4B749 !important;border:1px solid #3a2e17 !important;border-radius:999px !important;padding:6px 12px !important;font:inherit;font-size:12.5px !important;cursor:pointer;min-height:0 !important;width:auto !important;box-shadow:none !important}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var b = document.createElement('button'); b.id = 'rc-b'; b.setAttribute('aria-label', 'تكلم مع رؤى'); b.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F4B749" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  var p = document.createElement('div'); p.id = 'rc-p';
  p.innerHTML = '<div id="rc-h"><div>رؤى<small>مساعد ROUA الذكي</small></div><button id="rc-x" aria-label="إغلاق">×</button></div><div id="rc-m"></div><div id="rc-q"><button>الخدمات</button><button>الباقات والأسعار</button><button>إزاي أطلب؟</button><button>التواصل</button></div><form id="rc-f"><input id="rc-i" placeholder="اكتب رسالتك..." autocomplete="off" maxlength="600"><button id="rc-s">إرسال</button></form>';
  document.body.appendChild(b); document.body.appendChild(p);
  var m = p.querySelector('#rc-m'), i = p.querySelector('#rc-i'), hist = [], busy = false;
  function fill(d, t) { d.textContent = ''; String(t).split(/(https?:\/\/[^\s)]+)/).forEach(function (x, k) { if (k % 2) { var a = document.createElement('a'); a.href = x; a.target = '_blank'; a.rel = 'noopener'; a.textContent = x; a.style.color = '#F4B749'; a.style.wordBreak = 'break-all'; d.appendChild(a); } else d.appendChild(document.createTextNode(x)); }); }
  function add(t, who) { var d = document.createElement('div'); d.className = 'rc-r ' + who; fill(d, t); m.appendChild(d); m.scrollTop = m.scrollHeight; return d; }
  add('أهلًا بيك في ROUA أنا رؤى. اسألني عن خدماتنا وباقاتنا، أو قولي فكرة وأنا أكتبلك برومبت فيديو أو صورة جاهز.', 'a');
  b.onclick = function () { p.classList.toggle('o'); if (p.classList.contains('o')) i.focus(); };
  p.querySelector('#rc-x').onclick = function () { p.classList.remove('o'); };
  function go(t) { if (!t || busy) return; i.value = ''; busy = true;
    add(t, 'u'); hist.push({ role: 'user', content: t }); var w = add('...', 'a');
    fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: hist.slice(-10) }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { var a = j.reply || 'معلش، حصلت مشكلة. جرّب تاني.'; fill(w, a); hist.push({ role: 'assistant', content: a }); })
      .catch(function () { w.textContent = 'معلش، النت فصل. جرّب تاني.'; })
      .then(function () { busy = false; m.scrollTop = m.scrollHeight; });
  }
  p.querySelector('#rc-f').onsubmit = function (e) { e.preventDefault(); go(i.value.trim()); };
  Array.prototype.forEach.call(p.querySelectorAll('#rc-q button'), function (x) { x.onclick = function () { go(x.textContent.replace('؟', '')); }; });
})();
