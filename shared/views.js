// أدوات ومكونات مشتركة بين الويب والموبايل
const $ = (s, r = document) => r.querySelector(s);
const ic = (n) => `<i data-lucide="${n}"></i>`;
const fmt = (n) => n.toLocaleString("ar-EG");
const alertCls = { critical: "red", warning: "amb", info: "blu" };
const alertLbl = { critical: "حرج", warning: "تحذير", info: "معلومة" };
const alertIco = { map: "map-pin-off", heart: "heart-pulse", battery: "battery-low", sos: "siren", home: "house", activity: "activity" };

function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("ac_" + k)); localStorage.setItem("ac_" + k, JSON.stringify(v)); } catch (e) { return null; } }

// رسم خطي SVG
function lineChart(data, labels, h = 180) {
  const w = 600, max = Math.max(...data) + 10, min = Math.min(...data) - 10;
  const pts = data.map((v, i) => [i * w / (data.length - 1), h - (v - min) / (max - min) * (h - 20) - 10]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return `<svg viewBox="0 0 ${w} ${h + 22}" style="width:100%;height:auto" preserveAspectRatio="none">
    <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6f8f7c" stop-opacity=".35"/><stop offset="1" stop-color="#6f8f7c" stop-opacity="0"/></linearGradient></defs>
    ${[0.25, 0.5, 0.75].map(f => `<line x1="0" x2="${w}" y1="${h * f}" y2="${h * f}" stroke="#e1e6e1"/>`).join("")}
    <path d="${d} L${w} ${h} L0 ${h}Z" fill="url(#g)"/><path d="${d}" fill="none" stroke="#4f6f5c" stroke-width="2.5"/>
    ${labels.map((l, i) => i % 2 ? "" : `<text x="${pts[i][0]}" y="${h + 18}" font-size="12" fill="#6b766f" text-anchor="middle">${l}</text>`).join("")}
  </svg>`;
}
function barChart(data, labels, h = 160) {
  const max = Math.max(...data);
  return `<div style="display:flex;align-items:flex-end;gap:8px;height:${h}px">${data.map((v, i) =>
    `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
      <div title="${fmt(v)}" style="width:100%;max-width:34px;height:${v / max * (h - 26)}px;background:${i === 4 ? "#4f6f5c" : "#a9c2b1"};border-radius:8px 8px 3px 3px"></div>
      <span class="mut" style="font-size:11px">${labels[i]}</span></div>`).join("")}</div>`;
}

// ===== صفحة الشات بوت =====
function chatbotView(compact) {
  const hist = store("chat") || [{ me: false, t: "أهلًا " + AC.parent.name.split(" ")[0] + " 👋 أنا مساعد AssistiveCare الذكي. بعرف بيانات " + AC.child.name.split(" ")[0] + " النهارده، اسألني أي حاجة." }];
  return `<div class="col" style="height:100%;gap:12px">
    ${compact ? "" : `<div class="between"><div><div class="h1">المساعد الذكي</div><div class="mut">نسخة تجريبية — الردود محلية ومش تشخيص طبي</div></div><button class="btn ghost sm" onclick="clearChat()">${ic("rotate-ccw")} محادثة جديدة</button></div>`}
    <div id="chat" class="chat card" style="flex:1;background:var(--bg);min-height:300px">${hist.map(m => `<div class="msg ${m.me ? "me" : "bot"}">${esc(m.t)}</div>`).join("")}</div>
    <div class="sugs">${AC.chatSuggestions.map(s => `<button onclick="sendChat('${s}')">${s}</button>`).join("")}</div>
    <form class="row" onsubmit="event.preventDefault();sendChat($('#q').value)">
      <input id="q" class="input" placeholder="اكتب سؤالك هنا..." autocomplete="off">
      <button class="btn" aria-label="إرسال">${ic("send")}</button>
    </form></div>`;
}
function esc(s) { return s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }
function chatScroll() { const c = $("#chat"); if (c) c.scrollTop = c.scrollHeight; }
function sendChat(q) {
  q = (q || "").trim(); if (!q) return;
  const hist = store("chat") || [{ me: false, t: "أهلًا 👋 أنا مساعد AssistiveCare الذكي." }];
  hist.push({ me: true, t: q }); store("chat", hist);
  const c = $("#chat"); c.insertAdjacentHTML("beforeend", `<div class="msg me">${esc(q)}</div><div class="typing" id="typing">المساعد بيكتب…</div>`);
  $("#q").value = ""; chatScroll();
  setTimeout(() => { const a = botReply(q); hist.push({ me: false, t: a }); store("chat", hist); $("#typing")?.remove(); c.insertAdjacentHTML("beforeend", `<div class="msg bot">${esc(a)}</div>`); chatScroll(); }, 700);
}
function clearChat() { store("chat", null); try { localStorage.removeItem("ac_" + (typeof _store === "function" ? "drchat" : "chat")); } catch (e) { } render(); }

// ===== صفحة المكتبة =====
let libCat = "الكل", libQ = "";
function libraryView(cols) {
  const cats = ["الكل", ...new Set(AC.books.map(b => b.cat))];
  const saved = store("saved") || [];
  const list = AC.books.filter(b => (libCat === "الكل" || b.cat === libCat || (libCat === "المحفوظة" && saved.includes(b.id))) && (b.title + b.author).includes(libQ));
  return `<div class="col">
    <div><div class="h1">مكتبة التوحد</div><div class="mut">كتب وأدلة متخصصة للأهل والمعلمين — ${AC.books.length} كتب متاحة أوفلاين</div></div>
    <input id="libq" class="input" placeholder="ابحث باسم الكتاب أو المؤلف..." value="${esc(libQ).replace(/"/g,"&quot;")}" oninput="libQ=this.value;render();setTimeout(()=>{const i=document.getElementById('libq');i.focus();i.setSelectionRange(99,99)})">
    <div class="sugs">${[...cats, "المحفوظة"].map(c => `<button style="${c === libCat ? "background:var(--pri);color:#fff;border-color:var(--pri)" : ""}" onclick="libCat='${c}';render()">${c}</button>`).join("")}</div>
    <div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:14px">${list.map(b => `
      <button onclick="openBook(${b.id})" style="text-align:right" class="col">
        <div class="cover" style="background:${b.color}"><small>${b.cat}</small><b>${b.title}</b><small>${b.author}</small></div>
        <div><div class="h3" style="font-size:13px">${b.title}</div><div class="mut" style="font-size:12px">${b.pages} صفحة · ${b.level} ${saved.includes(b.id) ? "· 🔖" : ""}</div></div>
      </button>`).join("") || `<div class="empty">مفيش كتب مطابقة</div>`}</div></div>
    <div class="modal" id="bookModal" onclick="if(event.target===this)this.classList.remove('on')"><div class="card" id="bookBody"></div></div>`;
}
function openBook(id, reading) {
  const b = AC.books.find(x => x.id === id), saved = store("saved") || [], isS = saved.includes(id);
  const prog = (store("prog") || {})[id] || 0;
  $("#bookBody").innerHTML = reading ? `
    <div class="between"><div class="h2">${b.title}</div><button onclick="openBook(${id})">${ic("x")}</button></div>
    <div class="reader" style="margin-top:12px"><div class="h3">الفصل 1: ${b.chapters[0]}</div>
    <p>${b.desc}</p><p>هذا نص تجريبي للعرض فقط داخل النسخة التجريبية من AssistiveCare AI. في النسخة الكاملة يظهر هنا محتوى الكتاب كاملًا، مع إمكانية تكبير الخط والقراءة الصوتية والوضع الهادئ المناسب للحساسية الحسية.</p>
    <p class="note">💡 نصيحة سريعة: ابدأ بخطوة واحدة صغيرة وكررها كل يوم في نفس الميعاد. الثبات أهم من الكمية.</p></div>
    <button class="btn block" style="margin-top:14px" onclick="setProg(${id})">${ic("check")} خلصت الفصل</button>` : `
    <div class="between"><span class="chip">${b.cat}</span><button onclick="$('#bookModal').classList.remove('on')" aria-label="إغلاق">${ic("x")}</button></div>
    <div class="row" style="gap:16px;margin-top:12px;align-items:flex-start">
      <div class="cover" style="background:${b.color};width:120px;flex:none"><small></small><b style="font-size:13px">${b.title}</b><small>${b.author}</small></div>
      <div class="col" style="gap:6px"><div class="h2">${b.title}</div><div class="mut">${b.author} · ${b.pages} صفحة · ${b.level}</div><p style="font-size:14px">${b.desc}</p>
      <div class="mut">التقدم ${prog}٪</div><div class="bar"><i style="width:${prog}%"></i></div></div></div>
    <div class="h3" style="margin-top:16px">الفصول</div>
    <div class="list">${b.chapters.map((c, i) => `<div class="li"><span class="chip">${i + 1}</span><span class="grow">${c}</span></div>`).join("")}</div>
    <div class="row" style="margin-top:14px"><button class="btn grow" onclick="openBook(${id},1)">${ic("book-open")} اقرأ الآن</button>
    <button class="btn ghost" onclick="toggleSave(${id})">${ic(isS ? "bookmark-check" : "bookmark")} ${isS ? "محفوظ" : "احفظ"}</button></div>`;
  $("#bookModal").classList.add("on"); lucide.createIcons();
}
function toggleSave(id) { let s = store("saved") || []; s = s.includes(id) ? s.filter(x => x !== id) : [...s, id]; store("saved", s); openBook(id); }
function setProg(id) { const p = store("prog") || {}; p[id] = Math.min(100, (p[id] || 0) + 25); store("prog", p); openBook(id); }
