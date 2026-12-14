// AssistiveCare AI — مميزات النسخة 3 (تعديلات م. محمد فوزي)
// مكونات موحدة بين الويب والموبايل: كل دالة بتاخد m = true للموبايل.
// كل البيانات محلية (Demo)، والحفظ في localStorage بدل قاعدة البيانات.

// ===== 1. القراءات الخمس من ساعة ESP32 =====
AC.sensors = [
  { k: "hr", n: "النبض", en: "HR", u: "ن/د", v: 96, min: 50, max: 160, ok: [60, 110], ic: "heart-pulse" },
  { k: "hrv", n: "تقلب النبض", en: "HRV", u: "ms", v: 38, min: 0, max: 120, ok: [40, 100], ic: "activity", low: true },
  { k: "gsr", n: "التعرق العصبي", en: "GSR", u: "µS", v: 6.8, min: 0, max: 12, ok: [0, 5], ic: "droplets" },
  { k: "temp", n: "حرارة الجلد", en: "Skin Temp", u: "°C", v: 34.1, min: 30, max: 38, ok: [32, 35.5], ic: "thermometer" },
  { k: "noise", n: "مستوى الضوضاء", en: "Noise", u: "dB", v: 78, min: 30, max: 110, ok: [30, 70], ic: "volume-2" }
];
AC.stress = { level: "high", trigger: "ضوضاء عالية", since: "منذ 4 دقائق", detail: "الضوضاء 78 dB (أعلى من 70) مع ارتفاع التعرق العصبي وانخفاض HRV." };
const STRESS = {
  calm: ["هادئ", "grn", "smile", "كل القراءات في المعدل الطبيعي."],
  elevated: ["مرتفع", "amb", "meh", "بعض القراءات أعلى من المعتاد. راقب الحالة."],
  high: ["توتر عالٍ", "red", "frown", "يحتاج تدخل تهدئة الآن."]
};
const TRIGGERS = ["ضوضاء عالية", "توتر صامت", "حركة متكررة", "تغيير الروتين"];

function gauge(s) {
  const f = Math.max(0, Math.min(1, (s.v - s.min) / (s.max - s.min)));
  const bad = s.low ? s.v < s.ok[0] : s.v > s.ok[1];
  const col = bad ? "#c79a3b" : "#5c8aa8";
  const a = Math.PI * (1 - f), x = 60 + 46 * Math.cos(a), y = 60 - 46 * Math.sin(a);
  return `<div class="card gauge"><div class="between"><span class="mut" style="font-size:12px">${s.en}</span>${bad ? `<span class="chip amb">خارج المعدل</span>` : `<span class="chip blu">طبيعي</span>`}</div>
    <svg viewBox="0 0 120 70" style="width:100%;max-width:150px;display:block;margin:6px auto 0">
      <path d="M14 60 A46 46 0 0 1 106 60" fill="none" stroke="#e3e9ee" stroke-width="10" stroke-linecap="round"/>
      <path d="M14 60 A46 46 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>
      <text x="60" y="56" text-anchor="middle" font-size="20" font-weight="700" fill="#1f2a24">${s.v}</text></svg>
    <div style="text-align:center"><b style="font-size:14px">${s.n}</b> <span class="mut" style="font-size:12px">${s.u}</span></div></div>`;
}
function stressCard(m) {
  const S = STRESS[AC.stress.level];
  return `<div class="card stress ${S[1]}"><div class="row" style="align-items:flex-start">
    <div class="ico ${S[1]}" style="width:${m ? 52 : 64}px;height:${m ? 52 : 64}px">${ic(S[2])}</div>
    <div class="grow"><div class="mut">حالة التوتر الحالية · ${AC.stress.since}</div><div class="h1" style="font-size:${m ? 22 : 28}px">${S[0]}</div>
    ${AC.stress.level !== "calm" ? `<div class="row" style="flex-wrap:wrap;margin-top:4px"><span class="chip ${S[1]}">${ic("zap")} السبب: ${AC.stress.trigger}</span></div><div class="mut" style="margin-top:6px">${AC.stress.detail}</div>` : `<div class="mut">${S[3]}</div>`}</div></div>
    <div class="row" style="margin-top:12px;flex-wrap:wrap"><span class="mut" style="font-size:12px">محاكاة:</span>${Object.keys(STRESS).map(k => `<button class="chip ${k === AC.stress.level ? STRESS[k][1] : ""}" onclick="setStress('${k}')">${STRESS[k][0]}</button>`).join("")}
    <a href="#calming" class="btn sm ghost" style="margin-inline-start:auto">${ic("waves")} أدوات التهدئة</a></div></div>`;
}
function setStress(k) {
  AC.stress.level = k;
  if (k === "calm") { AC.sensors.forEach(s => s.v = { hr: 82, hrv: 62, gsr: 2.4, temp: 33.4, noise: 48 }[s.k]); }
  else if (k === "elevated") { AC.stress.trigger = "توتر صامت"; AC.stress.detail = "النبض والتعرق أعلى من المعتاد من غير ضوضاء أو حركة واضحة."; AC.sensors.forEach(s => s.v = { hr: 104, hrv: 44, gsr: 5.6, temp: 34.6, noise: 52 }[s.k]); }
  else { AC.stress.trigger = "ضوضاء عالية"; AC.stress.detail = "الضوضاء 78 dB (أعلى من 70) مع ارتفاع التعرق العصبي وانخفاض HRV."; AC.sensors.forEach(s => s.v = { hr: 96, hrv: 38, gsr: 6.8, temp: 34.1, noise: 78 }[s.k]); }
  AC.stress.since = "الآن"; render();
}
// تذبذب بسيط عشان القراءات تبان لحظية
setInterval(() => {
  if (!document.querySelector(".gauge")) return;
  AC.sensors.forEach(s => { const d = (s.max - s.min) * 0.01; s.v = +(s.v + (Math.random() - .5) * 2 * d).toFixed(s.v % 1 ? 1 : 0); });
  const g = document.getElementById("gauges"); if (g) g.innerHTML = AC.sensors.map(gauge).join("");
}, 2500);

function monitorView(m) {
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div class="between"><div><div class="h1">المتابعة اللحظية</div><div class="mut">قراءات مباشرة من ساعة ESP32 · تحديث كل 2.5 ثانية</div></div><span class="chip grn">${ic("bluetooth")} متصلة</span></div>`}
    ${stressCard(m)}
    <div id="gauges" class="gauges" style="display:grid;grid-template-columns:repeat(${m ? 2 : 5},1fr);gap:${m ? 10 : 16}px">${AC.sensors.map(gauge).join("")}</div>
    <div class="note">${ic("info")} المؤشرات للمتابعة ودعم القرار فقط، وليست تشخيصًا طبيًا.</div></div>`;
}

// ===== 2. التحليلات والتقارير =====
AC.timeSeries = (() => {
  const hrs = ["8", "9", "10", "11", "12", "1", "2", "3", "4", "5", "6", "7"];
  const noise = [45, 52, 61, 82, 79, 55, 48, 74, 58, 50, 47, 44];
  const imu = [20, 35, 40, 85, 70, 30, 25, 65, 30, 28, 22, 15];
  const ep = [0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0];
  return { hrs, noise, imu, ep };
})();
function corrChart(h = 220) {
  const T = AC.timeSeries, w = 640, n = T.hrs.length, step = w / n;
  const y = v => h - 24 - v / 110 * (h - 40);
  const line = (arr, c, dash) => `<path d="${arr.map((v, i) => (i ? "L" : "M") + (i * step + step / 2).toFixed(1) + " " + y(v).toFixed(1)).join(" ")}" fill="none" stroke="${c}" stroke-width="2.5" ${dash ? 'stroke-dasharray="6 4"' : ""}/>`;
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto">
    ${T.ep.map((e, i) => e ? `<rect x="${i * step}" y="8" width="${step}" height="${h - 32}" fill="#f7e3e1" rx="6"/>` : "").join("")}
    <line x1="0" x2="${w}" y1="${y(70)}" y2="${y(70)}" stroke="#c79a3b" stroke-dasharray="3 4"/><text x="4" y="${y(70) - 4}" font-size="11" fill="#9a7420">حد الضوضاء 70 dB</text>
    ${line(T.noise, "#5c8aa8")}${line(T.imu, "#6f8f7c", 1)}
    ${T.hrs.map((l, i) => `<text x="${i * step + step / 2}" y="${h - 6}" font-size="12" fill="#6b766f" text-anchor="middle">${l}</text>`).join("")}</svg>
    <div class="row" style="flex-wrap:wrap;gap:14px;font-size:12px"><span class="row" style="gap:6px"><i style="width:14px;height:10px;background:#f7e3e1;display:inline-block;border-radius:3px"></i>نوبة توتر</span><span class="row" style="gap:6px"><i style="width:18px;height:3px;background:#5c8aa8;display:inline-block"></i>الضوضاء dB</span><span class="row" style="gap:6px"><i style="width:18px;height:3px;background:#6f8f7c;display:inline-block"></i>الحركة IMU</span></div>`;
}
function analyticsView(m) {
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div class="between"><div><div class="h1">التحليلات</div><div class="mut">ربط نوبات التوتر بالضوضاء والحركة لاكتشاف المحفزات المتكررة</div></div><div class="tabs" style="width:260px"><button class="on">اليوم</button><button>أسبوع</button><button>شهر</button></div></div>`}
    <div class="card"><div class="h2">النوبات مقابل الضوضاء والحركة</div><div class="mut" style="margin-bottom:8px">اليوم · 3 نوبات</div>${corrChart(m ? 200 : 240)}</div>
    <div style="display:grid;grid-template-columns:${m ? "1fr" : "repeat(3,1fr)"};gap:${m ? 10 : 16}px">
      <div class="card"><div class="ico amb">${ic("volume-2")}</div><b style="display:block;margin-top:8px">الضوضاء العالية</b><div class="mut">سبقت 3 من 3 نوبات اليوم (أكتر من 70 dB)</div></div>
      <div class="card"><div class="ico blu">${ic("move")}</div><b style="display:block;margin-top:8px">حركة متكررة</b><div class="mut">ارتفاع الحركة IMU بيبدأ قبل النوبة بحوالي دقيقتين</div></div>
      <div class="card"><div class="ico">${ic("clock")}</div><b style="display:block;margin-top:8px">التوقيت المتكرر</b><div class="mut">11 ص – 12 م و 3 م: وقت الفسحة والخروج من المدرسة</div></div></div>
    <div class="card"><div class="h2">المحفزات هذا الأسبوع</div><div class="list">${[["ضوضاء عالية", 62], ["توتر صامت", 18], ["حركة متكررة", 12], ["تغيير الروتين", 8]].map(x => `<div class="li"><span style="width:110px">${x[0]}</span><div class="bar grow"><i style="width:${x[1]}%;background:#5c8aa8"></i></div><b>${x[1]}٪</b></div>`).join("")}</div></div>
    <a href="#reports" class="btn ghost">${ic("file-down")} استخراج تقرير</a></div>`;
}
let repFrom = "2026-12-08", repTo = "2026-12-14";
const EVENTS = [
  ["2026-12-08", "10:40", "توتر عالٍ", "ضوضاء عالية", 112, 81], ["2026-12-09", "11:15", "مرتفع", "حركة متكررة", 104, 58], ["2026-12-10", "03:05", "توتر عالٍ", "ضوضاء عالية", 118, 84],
  ["2026-12-11", "12:20", "مرتفع", "توتر صامت", 101, 49], ["2026-12-12", "11:50", "توتر عالٍ", "ضوضاء عالية", 115, 79], ["2026-12-13", "09:30", "مرتفع", "تغيير الروتين", 99, 55],
  ["2026-12-14", "11:05", "توتر عالٍ", "ضوضاء عالية", 116, 82], ["2026-12-14", "03:10", "مرتفع", "حركة متكررة", 103, 60]
];
const repRows = () => EVENTS.filter(e => e[0] >= repFrom && e[0] <= repTo);
function reportsView(m) {
  const rows = repRows();
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div><div class="h1">تقارير المتابعة</div><div class="mut">فلترة بالتاريخ وتصدير PDF أو CSV</div></div>`}
    <div class="card"><div style="display:grid;grid-template-columns:${m ? "1fr 1fr" : "1fr 1fr auto auto"};gap:10px;align-items:end">
      <label class="f">من<input type="date" class="input" value="${repFrom}" onchange="repFrom=this.value;render()"></label>
      <label class="f">إلى<input type="date" class="input" value="${repTo}" onchange="repTo=this.value;render()"></label>
      <button class="btn" onclick="exportPDF()">${ic("file-text")} PDF</button><button class="btn ghost" onclick="exportCSV()">${ic("sheet")} CSV</button></div></div>
    <div style="display:grid;grid-template-columns:repeat(${m ? 2 : 4},1fr);gap:10px">${[["عدد النوبات", rows.length], ["توتر عالٍ", rows.filter(r => r[2] === "توتر عالٍ").length], ["أكثر محفز", "ضوضاء"], ["متوسط الضوضاء", rows.length ? Math.round(rows.reduce((a, r) => a + r[5], 0) / rows.length) + " dB" : "—"]].map(x => `<div class="card"><div class="mut">${x[0]}</div><div class="h2">${x[1]}</div></div>`).join("")}</div>
    <div class="card" id="repTable"><div class="h2">سجل النوبات (${rows.length})</div><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>التاريخ</th><th>الوقت</th><th>المستوى</th><th>المحفز</th><th>النبض</th><th>الضوضاء</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td><span class="chip ${r[2] === "توتر عالٍ" ? "amb" : "blu"}">${r[2]}</span></td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]} dB</td></tr>`).join("") || `<tr><td colspan="6" class="empty">مفيش نوبات في الفترة دي</td></tr>`}</tbody></table></div></div></div>`;
}
function exportCSV() {
  const csv = "﻿التاريخ,الوقت,المستوى,المحفز,النبض,الضوضاء dB\n" + repRows().map(r => r.join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `assistivecare-report-${repFrom}_${repTo}.csv`; a.click();
}
function exportPDF() {
  const w = open("", "_blank"); if (!w) return alert("اسمح بالنوافذ المنبثقة عشان يطلع الـ PDF");
  w.document.write(`<html dir="rtl"><head><meta charset="utf-8"><title>تقرير المتابعة</title><style>body{font-family:system-ui;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:right}</style></head><body><h2>AssistiveCare AI — تقرير متابعة ${AC.child.name}</h2><p>الفترة: ${repFrom} إلى ${repTo}</p>${document.querySelector("#repTable table").outerHTML}<script>print()<\/script></body></html>`);
  w.document.close();
}

// ===== 3. التنبيهات مع تقييم الدقة =====
const FB_STATES = ["هادئ", "متوتر قليلًا", "نوبة توتر", "بيلعب / مجهود بدني", "نايم"];
function feedbackBox(a) {
  const fb = (store("feedback") || {})[a.id];
  if (fb) return `<div class="fb done">${ic("check-circle")} شكرًا، اتسجل تقييمك: <b>${fb.ok ? "دقيق" : "غير دقيق"}</b>${fb.state ? ` · الحالة الفعلية: <b>${fb.state}</b>` : ""} <button class="mut" style="text-decoration:underline" onclick="clearFb(${a.id})">تعديل</button></div>`;
  return `<div class="fb"><div class="row" style="flex-wrap:wrap"><span style="font-size:13px;font-weight:600">هل التنبيه دقيق؟</span>
    <button class="btn sm ghost" onclick="fbPick(${a.id},true)">${ic("thumbs-up")} نعم</button><button class="btn sm ghost" onclick="fbPick(${a.id},false)">${ic("thumbs-down")} لا</button></div>
    <div class="row" id="fbs-${a.id}" style="display:none;flex-wrap:wrap;margin-top:8px"><span class="mut" style="font-size:12px">الحالة الفعلية للطفل:</span>
    ${FB_STATES.map(s => `<button class="chip" onclick="fbSave(${a.id},'${s}')">${s}</button>`).join("")}</div></div>`;
}
let fbTmp = {};
function fbPick(id, ok) { fbTmp[id] = ok; document.getElementById("fbs-" + id).style.display = "flex"; }
function fbSave(id, state) { const f = store("feedback") || {}; f[id] = { ok: fbTmp[id], state, at: new Date().toISOString() }; store("feedback", f); render(); }
function clearFb(id) { const f = store("feedback") || {}; delete f[id]; store("feedback", f); render(); }
AC.alerts.unshift({ id: 7, type: "warning", icon: "volume-2", title: "توتر عالٍ — ضوضاء", text: "ضوضاء 78 dB مع ارتفاع التعرق العصبي GSR. السبب المتوقع: ضوضاء عالية.", time: "منذ 4 دقائق", read: false });
alertIco["volume-2"] = "volume-2";
function alertsView(m) {
  const n = Object.keys(store("feedback") || {}).length;
  return `<div class="col" style="gap:${m ? 10 : 16}px">
    ${m ? "" : `<div class="between"><div><div class="h1">التنبيهات</div><div class="mut">قيّم كل تنبيه عشان نحسّن دقة نموذج الذكاء الاصطناعي</div></div><span class="chip blu">${ic("brain")} ${n} تقييم محفوظ</span></div>`}
    ${m ? `<div class="note">${ic("brain")} قيّم التنبيهات عشان النموذج يتعلم · ${n} تقييم محفوظ</div>` : ""}
    ${AC.alerts.map(a => `<div class="card" style="${a.type === "critical" ? "border-color:#efcfcb" : ""}"><div class="row" style="align-items:flex-start">
      <div class="ico ${alertCls[a.type]}">${ic(alertIco[a.icon] || a.icon)}</div><div class="grow"><div class="row" style="flex-wrap:wrap"><b>${a.title}</b><span class="chip ${alertCls[a.type]}">${alertLbl[a.type]}</span>${a.read ? "" : `<span class="chip">جديد</span>`}</div>
      <div style="font-size:14px">${a.text}</div><div class="mut" style="font-size:12px">${a.time}</div></div>
      ${a.read || m ? "" : `<button class="btn sm ghost" onclick="ack(${a.id})">تأكيد الاستلام</button>`}</div>${feedbackBox(a)}</div>`).join("")}</div>`;
}

// ===== 4. كروت التواصل البصري AAC ومزامنة الساعة =====
AC.aac = [
  { id: 1, e: "💧", t: "عايز أشرب" }, { id: 2, e: "🍎", t: "جعان" }, { id: 3, e: "🚻", t: "الحمام" }, { id: 4, e: "🛑", t: "كفاية / وقف" },
  { id: 5, e: "🤗", t: "حضن" }, { id: 6, e: "🎧", t: "دوشة" }, { id: 7, e: "😴", t: "تعبان" }, { id: 8, e: "🤕", t: "بيوجعني" },
  { id: 9, e: "🎮", t: "عايز ألعب" }, { id: 10, e: "🏠", t: "عايز أروح" }, { id: 11, e: "👍", t: "أيوه" }, { id: 12, e: "👎", t: "لأ" }
];
let oledIdx = 0;
const aacSel = () => store("aac") || [1, 3, 4, 6];
function aacToggle(id) {
  let s = aacSel();
  if (s.includes(id)) s = s.filter(x => x !== id); else if (s.length < 4) s = [...s, id]; else return alert("الساعة بتعرض 4 كروت بس. شيل كارت الأول.");
  store("aac", s); store("aacSynced", false); oledIdx = 0; render();
}
function oled(lines, sub) {
  return `<div class="watch"><div class="oled">${lines}</div>${sub ? `<div class="wbtns"><span>◀ زر 1</span><span>زر 2 ✓</span><span>زر 3 ▶</span></div>` : ""}</div>`;
}
function aacView(m) {
  const s = aacSel(), cards = s.map(id => AC.aac.find(c => c.id === id)), cur = cards[oledIdx % (cards.length || 1)];
  const synced = store("aacSynced");
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div><div class="h1">التواصل البصري AAC</div><div class="mut">اختار 4 كروت بالظبط تتزامن مع شاشة الساعة OLED (بتشتغل بالأزرار)</div></div>`}
    <div style="display:grid;grid-template-columns:${m ? "1fr" : "1fr 360px"};gap:16px;align-items:start">
    <div class="card"><div class="between"><div class="h2">مكتبة الكروت</div><span class="chip ${s.length === 4 ? "grn" : "amb"}">${s.length}/4 مختار</span></div>
      <div style="display:grid;grid-template-columns:repeat(${m ? 3 : 6},1fr);gap:10px;margin-top:12px">${AC.aac.map(c => { const i = s.indexOf(c.id); return `<button class="aac ${i > -1 ? "on" : ""}" onclick="aacToggle(${c.id})">${i > -1 ? `<span class="n">${i + 1}</span>` : ""}<span style="font-size:${m ? 30 : 34}px">${c.e}</span><span>${c.t}</span></button>`; }).join("")}</div>
      <button class="btn ghost sm" style="margin-top:12px" onclick="alert('تجريبي: هنا بتضيف كارت بصورة وكلمة')">${ic("plus")} كارت جديد</button></div>
    <div class="card col" style="align-items:center"><div class="h2">معاينة شاشة الساعة</div><div class="mut" style="font-size:12px">OLED 128×64 · غير لمسية</div>
      ${cur ? oled(`<div style="font-size:30px;line-height:1">${cur.e}</div><div>${cur.t}</div><div style="font-size:10px;opacity:.7">${(oledIdx % cards.length) + 1}/${cards.length}</div>`, 1) : oled("اختار كروت", 0)}
      <div class="row"><button class="btn sm ghost" onclick="oledIdx=(oledIdx+${cards.length}-1)%${cards.length || 1};render()">${ic("chevron-right")} زر 1</button><button class="btn sm ghost" onclick="alert('الطفل اختار: ${cur ? cur.t : ""} — هيوصل إشعار لولي الأمر')">زر 2 ✓</button><button class="btn sm ghost" onclick="oledIdx=(oledIdx+1)%${cards.length || 1};render()">زر 3 ${ic("chevron-left")}</button></div>
      <button class="btn block" ${s.length === 4 ? "" : "disabled style='opacity:.5'"} onclick="store('aacSynced',true);render()">${ic("refresh-cw")} ${synced ? "تمت المزامنة ✓" : "مزامنة مع الساعة"}</button>
      ${s.length !== 4 ? `<div class="mut" style="font-size:12px">لازم تختار 4 كروت عشان تزامن</div>` : ""}</div></div></div>`;
}

// ===== 5. إعدادات التهدئة الآمنة (مقفولة افتراضيًا) =====
function calmGet() { return store("calm") || { vib: false, audio: false, vol: 40, file: "" }; }
function calmSet(k, v) { const c = calmGet(); c[k] = v; store("calm", c); render(); }
function calmingView(m) {
  const c = calmGet();
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div><div class="h1">إعدادات التهدئة الآمنة</div><div class="mut">كل أدوات التهدئة على الساعة مقفولة افتراضيًا، ومتتفعلش غير بموافقة ولي الأمر</div></div>`}
    <div class="note" style="background:#e4eef4">${ic("shield-check")} <b>حماية:</b> الاهتزاز والصوت ممكن يزعجوا الطفل الحساس حسيًا، عشان كده الإعدادات دي OFF من الأول.</div>
    <div style="display:grid;grid-template-columns:${m ? "1fr" : "1fr 1fr"};gap:16px">
    <div class="card"><div class="row"><div class="ico blu">${ic("vibrate")}</div><div class="grow"><b>الاهتزاز المهدئ</b><div class="mut">نبضات اهتزاز بطيئة وقت التوتر العالي</div></div><button class="tog ${c.vib ? "on" : ""}" onclick="calmSet('vib',${!c.vib})" aria-label="الاهتزاز"></button></div>
      <div class="mut" style="margin-top:8px">${c.vib ? "✅ مفعّل" : "⏸ مقفول (الوضع الافتراضي)"}</div></div>
    <div class="card"><div class="row"><div class="ico blu">${ic("music")}</div><div class="grow"><b>الصوت المهدئ</b><div class="mut">تشغيل تسجيل صوتي هادي من سماعة الساعة</div></div><button class="tog ${c.audio ? "on" : ""}" onclick="calmSet('audio',${!c.audio})" aria-label="الصوت"></button></div>
      <div class="mut" style="margin-top:8px">${c.audio ? "✅ مفعّل" : "⏸ مقفول (الوضع الافتراضي)"}</div>
      <label class="f" style="margin-top:10px;${c.audio ? "" : "opacity:.5"}">مستوى الصوت ${c.vol}٪<input type="range" min="0" max="80" value="${c.vol}" ${c.audio ? "" : "disabled"} onchange="calmSet('vol',+this.value)"></label></div></div>
    <div class="card"><div class="h2">التسجيل الصوتي المهدئ</div><div class="mut">مثلًا صوت الأم بتقول جملة مطمئنة، أو موسيقى هادية (MP3 / WAV)</div>
      <label class="upl">${ic("upload")} <span>${c.file ? "🎵 " + esc(c.file) : "اضغط لرفع تسجيل صوتي"}</span><input type="file" accept="audio/*" hidden onchange="this.files[0]&&calmSet('file',this.files[0].name)"></label>
      ${c.file ? `<div class="row"><button class="btn sm ghost" onclick="alert('تجريبي: تشغيل المعاينة')">${ic("play")} معاينة</button><button class="btn sm ghost" onclick="calmSet('file','')">${ic("trash-2")} حذف</button></div>` : ""}</div></div>`;
}

// ===== 6. الخريطة والمناطق الآمنة ووضع الضياع =====
function geoGet() { return store("geo") || { x: 50, y: 45, r: 120, name: "المدرسة" }; }
function geoSet(o) { store("geo", Object.assign(geoGet(), o)); render(); }
function mapClick(e) { const b = e.currentTarget.getBoundingClientRect(); geoSet({ x: Math.round((b.right - e.clientX) / b.width * 100), y: Math.round((e.clientY - b.top) / b.height * 100) }); }
function lostGet() { return store("lost") || { on: false, phone: "0100 000 1111", msg: "أنا تايه. من فضلك كلّم ماما على الرقم ده." }; }
function lostSet(o) { store("lost", Object.assign(lostGet(), o)); render(); }
function safezoneView(m) {
  const g = geoGet(), L = lostGet(), px = Math.round(g.r * (m ? .35 : .6)); // مقياس تقريبي متر ← بكسل
  return `<div class="col" style="gap:${m ? 12 : 18}px">
    ${m ? "" : `<div class="between"><div><div class="h1">الخريطة والمناطق الآمنة</div><div class="mut">اضغط على الخريطة لتحديد مركز المنطقة، وحرّك الشريط لتغيير نصف القطر</div></div><span class="chip grn">${ic("navigation")} GPS مباشر</span></div>`}
    ${m && !L.on ? `<button class="btn red block lostbtn" style="margin:0" onclick="document.querySelector('.lostcard').scrollIntoView({behavior:'smooth'})">${ic("siren")} وضع الضياع</button>` : ""}
    ${L.on ? `<div class="card lostbar"><div class="row"><div class="ico" style="background:#fff;color:var(--red)">${ic("siren")}</div><div class="grow"><b>وضع الضياع مفعّل</b><div style="font-size:13px">شاشة الساعة مقفولة على رسالة الطوارئ</div></div><button class="btn sm" style="background:#fff;color:var(--red)" onclick="lostSet({on:false})">إيقاف</button></div></div>` : ""}
    <div style="display:grid;grid-template-columns:${m ? "1fr" : "2fr 1fr"};gap:16px">
    <div class="col"><div class="map gmap" onclick="mapClick(event)" style="height:${m ? 280 : 420}px">
      <div class="ring" style="width:${px * 2}px;height:${px * 2}px;right:calc(${g.x}% - ${px}px);top:calc(${g.y}% - ${px}px)"><span>${esc(g.name)}</span></div>
      <div class="pin" style="right:calc(${Math.min(92, g.x + 9)}% - 22px);top:calc(${Math.min(88, g.y + 6)}% - 22px)">${AC.child.avatar}</div></div>
      <div class="card"><div class="h2">المنطقة الآمنة (Geofence)</div><div style="display:grid;grid-template-columns:${m ? "1fr" : "1fr 1fr"};gap:12px;margin-top:8px">
        <label class="f">اسم المنطقة<input class="input" value="${esc(g.name)}" onchange="geoSet({name:this.value})"></label>
        <label class="f">نصف القطر: ${g.r} متر<input type="range" min="40" max="400" step="10" value="${g.r}" oninput="geoSet({r:+this.value})"></label></div>
        <div class="row" style="margin-top:10px"><button class="btn sm" onclick="alert('تجريبي: اتحفظت المنطقة واتبعتت للساعة')">${ic("save")} حفظ المنطقة</button><span class="mut" style="font-size:12px">المركز: ${g.x}٪ ، ${g.y}٪</span></div></div></div>
    <div class="col"><div class="card lostcard"><div class="h2" style="color:var(--red)">${ic("siren")} وضع الضياع</div><div class="mut">بيقفل شاشة الساعة على رقم ورسالة عشان أي حد يلاقي الطفل يتصل بيك.</div>
      <label class="f" style="margin-top:10px">رقم هاتف الطوارئ<input class="input" dir="ltr" value="${esc(L.phone)}" onchange="lostSet({phone:this.value})"></label>
      <label class="f" style="margin-top:8px">الرسالة على شاشة الساعة<textarea class="input" style="min-height:70px;padding:10px" maxlength="60" onchange="lostSet({msg:this.value})">${esc(L.msg)}</textarea></label>
      <div class="mut" style="font-size:12px">حد أقصى 60 حرف عشان تظهر على OLED</div>
      ${oled(`<div style="font-size:11px">${esc(L.msg)}</div><div style="font-size:13px;margin-top:4px" dir="ltr">☎ ${esc(L.phone)}</div>`, 0)}
      <button class="btn red block lostbtn" onclick="lostSet({on:${!L.on}})">${ic("siren")} ${L.on ? "إيقاف وضع الضياع" : "تفعيل وضع الضياع"}</button></div>
    <div class="card"><div class="h2">مناطق محفوظة</div><div class="list">${AC.zones.map((z, i) => `<div class="li"><span class="grow">${z.name}<div class="mut">${z.r} م</div></span><button class="tog ${z.on ? "on" : ""}" onclick="AC.zones[${i}].on=!AC.zones[${i}].on;render()" aria-label="تفعيل"></button></div>`).join("")}</div></div></div></div></div>`;
}

// ===== 7. شات بوت RAG مع المصادر + الأدوية =====
const RAG_SRC = {
  "غضب": ["دليل NICE لإدارة سلوك أطفال التوحد (CG170)", "كتاب «تحليل السلوك التطبيقي ABA للأهل» — فصل 3"],
  "نبض": ["سجل قراءات الساعة — اليوم", "AHA: معدلات النبض الطبيعية للأطفال"],
  "نوم": ["كتاب «النوم عند أطفال التوحد» — فصل 2", "AAP: Melatonin use in children with ASD"],
  "ملخص": ["سجل قراءات الساعة — اليوم", "جدول الأدوية"],
  "كتاب": ["مكتبة AssistiveCare"],
  "دوا": ["جدول الأدوية", "وصفة د. خالد العتيبي — 1 نوفمبر"],
  "مكان": ["آخر موقع GPS من الساعة"],
  "اكل": ["كتاب «التغذية والانتقائية في الأكل» — فصل 1"]
};
function ragSources(q) {
  const t = q.replace(/[أإآ]/g, "ا");
  for (const k in RAG_SRC) if (t.includes(k) || (k === "دوا" && /ادوي|علاج|فيتامين/.test(t)) || (k === "نبض" && /قلب/.test(t)) || (k === "نوم" && /ينام/.test(t)) || (k === "غضب" && /نوب|اهدي|عصبي/.test(t))) return RAG_SRC[k];
  return [];
}
function msgHTML(mm) {
  if (mm.me) return `<div class="msg me">${esc(mm.t)}</div>`;
  return `<div class="msg bot">${esc(mm.t)}${mm.src && mm.src.length ? `<div class="src">${ic("book-marked")} <b>المصادر:</b>${mm.src.map((s, i) => `<span>[${i + 1}] ${s}</span>`).join("")}</div>` : ""}</div>`;
}
function chatbotView(compact) {
  const hist = store("chat") || [{ me: false, t: "أهلًا 👋 أنا المساعد الطبي الذكي. بجاوب من مصادر طبية موثوقة ومن بيانات ساعة " + AC.child.name.split(" ")[0] + ". اسألني أي حاجة." }];
  return `<div class="col" style="height:100%;gap:10px">
    ${compact ? "" : `<div class="between"><div><div class="h1">المساعد الطبي الذكي (RAG)</div><div class="mut">إجابات مبنية على مصادر، والمصادر تحت كل إجابة</div></div><button class="btn ghost sm" onclick="clearChat()">${ic("rotate-ccw")} محادثة جديدة</button></div>`}
    <div class="disclaimer">${ic("shield-alert")} <span><b>إخلاء مسؤولية طبي:</b> المساعد للمعلومات ودعم القرار فقط، ولا يغني عن استشارة الطبيب. في الطوارئ كلّم الإسعاف 123.</span></div>
    <div id="chat" class="chat card" style="flex:1;background:var(--bg);min-height:260px">${hist.map(msgHTML).join("")}</div>
    <div class="sugs">${AC.chatSuggestions.map(s => `<button onclick="sendChat('${s}')">${s}</button>`).join("")}</div>
    <form class="row" onsubmit="event.preventDefault();sendChat($('#q').value)"><input id="q" class="input" placeholder="اكتب سؤالك هنا..." autocomplete="off"><button class="btn" aria-label="إرسال">${ic("send")}</button></form></div>`;
}
function sendChat(q) {
  q = (q || "").trim(); if (!q) return;
  const hist = store("chat") || [];
  hist.push({ me: true, t: q }); store("chat", hist);
  const c = $("#chat"); c.insertAdjacentHTML("beforeend", msgHTML({ me: true, t: q }) + `<div class="typing" id="typing">بيدوّر في المصادر…</div>`);
  $("#q").value = ""; chatScroll();
  setTimeout(() => { const mm = { me: false, t: botReply(q), src: ragSources(q) }; hist.push(mm); store("chat", hist); $("#typing")?.remove(); c.insertAdjacentHTML("beforeend", msgHTML(mm)); lucide.createIcons(); chatScroll(); }, 800);
}
function medsPanel() {
  return `<div class="card"><div class="between"><div class="h2">${ic("pill")} جدول الأدوية</div><span class="chip">${AC.meds.filter(x => x.done).length}/${AC.meds.length}</span></div>
    <div class="list">${AC.meds.map((x, i) => `<div class="li"><div class="ico ${x.done ? "" : "blu"}" style="width:34px;height:34px">${ic(x.done ? "check" : "clock")}</div><div class="grow"><b style="font-size:14px">${x.name}</b><div class="mut">${x.dose} · ${x.time}</div></div><button class="btn sm ${x.done ? "ghost" : ""}" onclick="AC.meds[${i}].done=!AC.meds[${i}].done;render()">${x.done ? "✓" : "تم"}</button></div>`).join("")}</div></div>`;
}
function ragView(m) {
  if (m) return `<div class="col" style="flex:1;gap:10px"><div class="tabs"><button class="${ragTab === "chat" ? "on" : ""}" onclick="ragTab='chat';render()">المساعد</button><button class="${ragTab === "meds" ? "on" : ""}" onclick="ragTab='meds';render()">الأدوية</button></div>${ragTab === "chat" ? chatbotView(true) : medsPanel()}</div>`;
  return `<div style="display:grid;grid-template-columns:1fr 340px;gap:18px;height:calc(100vh - 130px)"><div>${chatbotView()}</div><div class="col">${medsPanel()}<div class="card note">${ic("info")} المساعد بيقرأ جدول الأدوية، فتقدر تسأله «إيه أدوية النهارده؟».</div></div></div>`;
}
let ragTab = "chat";
