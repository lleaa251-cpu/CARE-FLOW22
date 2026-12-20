const STORAGE_KEY = "care-flow-demo-state-v5";
const LEGACY_STORAGE_KEY = "care-flow-demo-state-v4";

const categoryMeta = {
  vital: { icon: "⌁", title: "生命徵象", subtitle: "血壓、脈搏、體溫", message: "以下為生命徵象表單。未量測的數值請留白，日報將顯示「已登錄但數值未填」。", fields: [["systolic", "收縮壓（mmHg）", "number", "例如：128"], ["diastolic", "舒張壓（mmHg）", "number", "例如：76"], ["pulse", "脈搏（次／分鐘）", "number", "例如：72"], ["temperature", "體溫（°C）", "number", "例如：36.5"], ["oxygen", "血氧（%）", "number", "例如：98"], ["glucose", "血糖（mg/dL）", "number", "依醫囑選填"], ["note", "照護備註", "textarea", "例如：量測時精神穩定。", "full"]] },
  io: { icon: "◒", title: "出入量與排泄", subtitle: "飲水、排尿、排便", message: "紀錄實際觀察到的狀況；數量不明時以備註說明，請勿猜測補填。", fields: [["water", "飲水量（mL）", "number", "例如：250"], ["urine", "排尿狀況／次數", "text", "例如：1 次，淡黃"], ["stool", "排便狀況／型態", "text", "例如：無／1 次，成形"], ["diaper", "尿布／失禁處理", "select", "", "", ["未使用", "已更換", "失禁處理", "未記錄"]], ["note", "照護備註", "textarea", "例如：已補充溫開水。", "full"]] },
  meal: { icon: "♜", title: "進食與吞嚥", subtitle: "餐食、攝取量、吞嚥", message: "請記錄實際攝取比例與吞嚥觀察。若未發生嗆咳，請選擇「無嗆咳」。", fields: [["meal", "餐別", "select", "", "", ["早餐", "午餐", "點心", "晚餐"]], ["intake", "攝取比例", "select", "", "", ["全數", "九成", "八成", "五成", "未進食"]], ["thickener", "增稠劑", "select", "", "", ["未使用", "已使用", "未記錄"]], ["swallow", "吞嚥／嗆咳狀況", "select", "", "", ["無嗆咳", "有嗆咳", "進食困難", "未記錄"]], ["note", "照護備註", "textarea", "例如：進食速度正常，已完成口腔清潔。", "full"]] },
  attendance: { icon: "▣", title: "出席與接送", subtitle: "入托、離托、交通車", message: "簽到、簽退與接送可分次登錄；不同時間的資料獨立保存，不會覆蓋。", fields: [["event", "紀錄類型", "select", "", "", ["入托簽到", "離托簽退", "上交通車", "下交通車"]], ["transport", "搭乘／接送狀態", "select", "", "", ["正常", "家屬接送", "交通車搭乘", "異常待確認"]], ["companion", "接送人員／家屬", "text", "例如：女兒王○○"], ["note", "照護備註", "textarea", "例如：精神狀態良好，已完成交接。", "full"]] },
  medication: { icon: "◇", title: "用藥配合", subtitle: "配合情形、觀察反應", message: "此區只紀錄服藥配合與觀察反應；實際給藥與專業評估須由符合機構規範的人員確認。", fields: [["compliance", "配合情形", "select", "", "", ["已配合", "拒服", "漏服", "待護理確認"]], ["reason", "拒服／漏服原因", "text", "沒有請留白"], ["reaction", "服藥後觀察", "text", "例如：精神穩定，無不適主訴"], ["note", "照護備註", "textarea", "輸入實際觀察內容，不輸入醫療判斷。", "full"]] },
  activity: { icon: "♧", title: "活動與情緒", subtitle: "活動、認知、情緒表現", message: "可記錄體適能、認知訓練與團體活動的參與度，以及實際觀察到的情緒表現。", fields: [["activity", "活動名稱", "text", "例如：團體認知訓練"], ["duration", "參與時間（分鐘）", "number", "例如：15"], ["participation", "參與度", "select", "", "", ["主動參與", "在引導下參與", "部分參與", "未參與"]], ["emotion", "情緒／精神表現", "select", "", "", ["穩定", "愉悅", "焦躁", "低落", "需持續觀察"]], ["note", "照護備註", "textarea", "例如：能配合指令並與同儕互動。", "full"]] },
  safety: { icon: "⌑", title: "皮膚與安全", subtitle: "皮膚、步態、事件處理", message: "請記錄已觀察到的皮膚、步態與安全事件。重大異常仍須依中心流程通報與處理。", fields: [["skin", "皮膚狀況", "text", "例如：薦骨處無紅腫"], ["gait", "步態／跌倒風險", "select", "", "", ["步態穩定", "需攙扶", "高跌倒風險", "未觀察"]], ["event", "安全事件", "select", "", "", ["無", "差點跌倒", "跌倒", "衝突／其他事件"]], ["action", "處理／通報情形", "text", "例如：已通知護理師"], ["note", "照護備註", "textarea", "例如：加強行走時陪同。", "full"]] }
};

const defaultPlan = ["attendance", "vital", "meal", "io", "activity"];
const initialState = {
  currentStaffId: "S01", signedIn: false, selectedResidentId: "L01", reportResidentId: "L01", activeCategory: "vital", reviewFilter: "all", reviewResidentFilter: "all", reportVersions: {}, rawSources: [], formDrafts: {},
  staff: [
    { id: "S01", name: "王小安", role: "照服員", rights: ["新增日常照護紀錄", "查詢授權長者資料", "送出待確認紀錄"] },
    { id: "S02", name: "陳小美", role: "照服員", rights: ["新增日常照護紀錄", "查詢授權長者資料", "送出待確認紀錄"] },
    { id: "S03", name: "李明哲", role: "行政人員", rights: ["查詢中心每日總報告", "彙整確認狀態", "依權限查看個別日報"] },
    { id: "N01", name: "林怡君", role: "護理人員", rights: ["查詢照護紀錄", "確認護理相關項目", "依規範處理用藥資訊"] },
    { id: "D01", name: "周美玲", role: "日照中心主任", rights: ["查看中心營運概況", "檢視例外與完成度", "查閱授權報告"] }
  ],
  residents: [
    { id: "L01", name: "王OO", gender: "女性", birth: "民國 34 年", contact: "王○○／09xx-xxx-xxx", notice: "吞嚥時須注意；行走時建議陪同。", dailyPlan: ["attendance", "vital", "meal", "io", "activity"] },
    { id: "L02", name: "李OO", gender: "女性", birth: "民國 39 年", contact: "李○○／09xx-xxx-xxx", notice: "無已知食物過敏。", dailyPlan: ["attendance", "meal", "io", "activity"] },
    { id: "L03", name: "陳OO", gender: "男性", birth: "民國 32 年", contact: "陳○○／09xx-xxx-xxx", notice: "步態不穩，外出活動時須留意跌倒風險。", dailyPlan: ["attendance", "meal", "activity", "safety"] }
  ],
  records: [
    { id: "R01", residentId: "L01", staffId: "S01", time: "09:00", category: "attendance", values: { event: "入托簽到", transport: "交通車搭乘", companion: "" }, note: "已完成簽到，精神狀態穩定。", status: "confirmed", reviewNote: "", sourceId: null, statusReason: "", revisionHistory: [] },
    { id: "R02", residentId: "L01", staffId: "S01", time: "09:10", category: "vital", values: { systolic: "128", diastolic: "76", pulse: "72", temperature: "36.5", oxygen: "", glucose: "" }, note: "到班後量測，精神穩定。", status: "confirmed", reviewNote: "", sourceId: null, statusReason: "", revisionHistory: [] },
    { id: "R03", residentId: "L01", staffId: "S02", time: "10:20", category: "activity", values: { activity: "團體認知訓練", duration: "15", participation: "主動參與", emotion: "愉悅" }, note: "能與同儕互動。", status: "confirmed", reviewNote: "", sourceId: null, statusReason: "", revisionHistory: [] },
    { id: "R04", residentId: "L02", staffId: "S02", time: "12:05", category: "meal", values: { meal: "午餐", intake: "八成", thickener: "未使用", swallow: "無嗆咳" }, note: "進食順利。", status: "confirmed", reviewNote: "", sourceId: null, statusReason: "", revisionHistory: [] },
    { id: "R05", residentId: "L03", staffId: "S01", time: "13:40", category: "safety", values: { skin: "無明顯紅腫", gait: "需攙扶", event: "無", action: "" }, note: "行走時已由照服員陪同。", status: "confirmed", reviewNote: "", sourceId: null, statusReason: "", revisionHistory: [] },
    { id: "R06", residentId: "L01", staffId: "S01", time: "14:30", category: "vital", values: { systolic: "", diastolic: "", pulse: "", temperature: "", oxygen: "", glucose: "" }, note: "已再次量測，但原始紀錄尚未填入數值。", status: "needs_data", reviewNote: "", sourceId: null, statusReason: "已量測但必要數值未填寫", revisionHistory: [] }
  ]
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY));
    if (!saved) {
      const fresh = clone(initialState); fresh.rawSources = []; fresh.reportVersions = {}; fresh.formDrafts = {}; fresh.reportDate = todayKey(); fresh.records = fresh.records.map(record => ({ ...record, date: todayKey(), createdAt: new Date().toISOString(), source: "manual", originalValues: clone(record.values), originalNote: record.note, revisionHistory: [] })); return fresh;
    }
    saved.signedIn = saved.signedIn === true;
    saved.staff = saved.staff || clone(initialState.staff);
    const knownStaff = new Set(saved.staff.map(person => person.id));
    initialState.staff.filter(person => !knownStaff.has(person.id)).forEach(person => saved.staff.push(clone(person)));
    saved.residents = (saved.residents || []).map(resident => ({ ...resident, dailyPlan: resident.dailyPlan || defaultPlan }));
    saved.rawSources = saved.rawSources || [];
    saved.reportVersions = saved.reportVersions || {};
    saved.formDrafts = saved.formDrafts || {};
    saved.reportDate = saved.reportDate || todayKey();
    saved.records = (saved.records || []).map(record => ({ ...record, date: record.date || todayKey(), createdAt: record.createdAt || new Date().toISOString(), source: record.source || "manual", reviewNote: record.reviewNote || "", sourceId: record.sourceId || null, originalValues: record.originalValues || clone(record.values || {}), originalNote: record.originalNote ?? record.note ?? "", statusReason: record.statusReason || "", revisionHistory: record.revisionHistory || [], status: record.status === "pending" ? inferRecordStatus(record) : record.status }));
    return { ...clone(initialState), ...saved };
  } catch { return clone(initialState); }
}
let state = loadState();
let toastTimer;
function todayKey() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; }
const currentTime = () => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const formatDate = date => new Intl.DateTimeFormat("zh-TW-u-ca-roc", { year: "numeric", month: "long", day: "numeric" }).format(new Date(`${date}T12:00:00`));

const byId = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
const staffById = id => state.staff.find(item => item.id === id);
const residentById = id => state.residents.find(item => item.id === id);
const recordById = id => state.records.find(item => item.id === id);
const currentStaff = () => staffById(state.currentStaffId);
const recordsFor = (residentId, date = todayKey()) => state.records.filter(item => item.residentId === residentId && (item.date || todayKey()) === date).sort((a, b) => a.time.localeCompare(b.time));
const orderedRecords = (date = todayKey()) => state.records.filter(item => (item.date || todayKey()) === date).sort((a, b) => b.time.localeCompare(a.time));
const planFor = resident => resident?.dailyPlan || defaultPlan;
const pendingRecords = (date = todayKey()) => state.records.filter(record => (record.date || todayKey()) === date && !["confirmed"].includes(record.status));

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function showToast(message) { const toast = byId("toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 3000); }
function inferRecordStatus(record) {
  if (record.category === "vital") {
    const values = record.values || {}; const noVitalValue = !values.systolic && !values.diastolic && !values.pulse && !values.temperature && !values.oxygen && !values.glucose;
    const incompleteBloodPressure = Boolean(values.systolic) !== Boolean(values.diastolic);
    if (noVitalValue || incompleteBloodPressure) return "needs_data";
  }
  return "pending";
}
function statusLabel(status) { return ({ pending: "待覆核", needs_data: "待補資料", suspected_duplicate: "疑似重複", confirmed: "確認完成" })[status] || "待覆核"; }
function statusCopy(status, category = "") { if (status === "missing") return category === "vital" ? "未量測（未登錄）" : "尚未登錄"; return ({ confirmed: "已登錄", pending: "待覆核", needs_data: "已量測未填寫", suspected_duplicate: "疑似重複", notApplicable: "不適用" })[status] || "未記錄"; }
function categoryStatus(residentId, category, date = todayKey()) { const records = recordsFor(residentId, date).filter(record => record.category === category); if (!records.length) return "missing"; if (records.some(record => record.status === "suspected_duplicate")) return "suspected_duplicate"; if (records.some(record => record.status === "needs_data")) return "needs_data"; if (records.some(record => record.status === "pending")) return "pending"; return "confirmed"; }
function rolePermissions() {
  const role = currentStaff().role;
  return {
    create: ["照服員", "護理人員"].includes(role),
    review: ["行政人員", "護理人員"].includes(role),
    finalize: ["行政人員", "日照中心主任"].includes(role),
    canReviewRecord: record => role === "行政人員" || (role === "護理人員" && ["vital", "medication"].includes(record.category))
  };
}
function recordSignature(record) { const values = record.values || {}; return `${record.residentId}|${record.category}|${record.time}|${Object.entries(values).filter(([, value]) => value).map(([key, value]) => `${key}:${String(value).trim()}`).sort().join(";")}|${String(record.note || "").trim()}`; }
function detectDuplicates(candidate, pool = state.records) { const signature = recordSignature(candidate); return pool.filter(record => record.id !== candidate.id && recordSignature(record) === signature); }
function numberValue(value) { if (/^\d+$/.test(String(value || ""))) return Number(value); const chars = String(value || ""); const map = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }; if (chars === "十") return 10; if (chars.startsWith("十")) return 10 + (map[chars[1]] || 0); if (chars.endsWith("十")) return (map[chars[0]] || 1) * 10; if (chars.length === 3 && chars[1] === "十") return (map[chars[0]] || 1) * 10 + (map[chars[2]] || 0); return map[chars] ?? 0; }
function normalizeTime(hour, minute, prefix = "") { let h = numberValue(hour); const m = numberValue(minute || 0); if (/下午|晚上/.test(prefix) && h < 12) h += 12; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
function nearestTime(text, offset) { const matches = [...text.matchAll(/(早上|上午|下午|晚上)?\s*(\d{1,2}|[一二三四五六七八九十兩]{1,3})\s*(?:點|:|：)\s*(\d{1,2}|[一二三四五六七八九十兩]{1,3})?\s*(?:分)?/g)]; const prior = matches.filter(match => match.index <= offset).pop() || matches[0]; return prior ? normalizeTime(prior[2], prior[3], prior[1]) : currentTime(); }

function summary(record) {
  const v = record.values || {}; const note = record.note ? `；${record.note}` : "";
  if (record.category === "vital") { const parts = []; if (v.systolic || v.diastolic) parts.push(`血壓 ${v.systolic || "?"}/${v.diastolic || "?"} mmHg`); if (v.pulse) parts.push(`脈搏 ${v.pulse} 次／分`); if (v.temperature) parts.push(`體溫 ${v.temperature} °C`); if (v.oxygen) parts.push(`血氧 ${v.oxygen}%`); if (v.glucose) parts.push(`血糖 ${v.glucose} mg/dL`); return (parts.length ? parts.join("，") : "生命徵象數值未記錄") + note; }
  if (record.category === "io") return `飲水 ${v.water ? `${v.water} mL` : "未記錄"}；排尿 ${v.urine || "未記錄"}；排便 ${v.stool || "未記錄"}` + note;
  if (record.category === "meal") return `${v.meal || "餐食"}攝取 ${v.intake || "未記錄"}；${v.thickener || "增稠劑未記錄"}；${v.swallow || "吞嚥狀況未記錄"}` + note;
  if (record.category === "attendance") return `${v.event || "出席紀錄"}；${v.transport || "接送狀態未記錄"}${v.companion ? `；${v.companion}` : ""}` + note;
  if (record.category === "medication") return `用藥配合：${v.compliance || "未記錄"}${v.reason ? `；原因：${v.reason}` : ""}${v.reaction ? `；觀察：${v.reaction}` : ""}` + note;
  if (record.category === "activity") return `${v.activity || "活動未記錄"}${v.duration ? `，參與 ${v.duration} 分鐘` : ""}；${v.participation || "參與度未記錄"}；情緒：${v.emotion || "未記錄"}` + note;
  return `皮膚：${v.skin || "未記錄"}；步態：${v.gait || "未記錄"}；事件：${v.event || "未記錄"}${v.action ? `；處理：${v.action}` : ""}` + note;
}

function sourceLabel(source) { return ({ paper: "紙本紀錄", system: "既有系統", activity: "活動表", voice: "語音轉文字", manual: "結構化表單" })[source] || "未標示來源"; }
function extractionRecord({ residentId, time, category, values = {}, note = "", rawEntry, source }) {
  const record = { id: `R${Date.now()}${Math.random().toString(36).slice(2, 6)}`, residentId, staffId: state.currentStaffId, date: todayKey(), time, category, values, originalValues: clone(values), note, originalNote: note, source, sourceId: rawEntry?.id || null, originalText: rawEntry?.text || note, createdAt: new Date().toISOString(), status: "pending", statusReason: "待人工覆核", reviewNote: "", revisionHistory: [{ action: "規則式擷取", at: new Date().toISOString(), by: state.currentStaffId, before: null, after: { values: clone(values), note } }] };
  record.status = inferRecordStatus(record); if (record.status === "needs_data") record.statusReason = "已量測但必要數值未填寫"; return record;
}
function extractRawText(rawEntry) {
  const text = rawEntry.text.replace(/：/g, ":"); const residentMatch = text.match(/\b(L\d{1,3})\b/i); const residentId = residentMatch?.[1]?.toUpperCase(); if (!residentById(residentId)) return [];
  const outputs = []; const sources = [rawEntry.source];
  const add = (event) => sources.forEach(source => outputs.push(extractionRecord({ ...event, rawEntry, source })));
  for (const match of text.matchAll(/(?:量(?:測)?血壓|血壓)[^，。；\n]{0,18}?(\d{2,3})\s*\/\s*(\d{2,3})/g)) add({ residentId, time: nearestTime(text, match.index), category: "vital", values: { systolic: match[1], diastolic: match[2], pulse: "", temperature: "", oxygen: "", glucose: "" } });
  for (const match of text.matchAll(/(?:參加|參與)[^，。；\n]{0,24}?(?:團體)?活動[^，。；\n]{0,16}?(\d+)\s*分鐘/g)) add({ residentId, time: nearestTime(text, match.index), category: "activity", values: { activity: "團體活動", duration: match[1], participation: "未記錄", emotion: "未記錄" } });
  for (const match of text.matchAll(/(早餐|午餐|點心|晚餐)[^，。；\n]{0,16}?(全數|九成|八成|五成|未進食|[一二三四五六七八九]成)/g)) { const intakeMap = { "一成": "五成", "二成": "五成", "三成": "五成", "四成": "五成", "五成": "五成", "六成": "五成", "七成": "八成", "八成": "八成", "九成": "九成" }; add({ residentId, time: nearestTime(text, match.index), category: "meal", values: { meal: match[1], intake: intakeMap[match[2]] || match[2], thickener: "未記錄", swallow: "未記錄" } }); }
  for (const match of text.matchAll(/(?:到班|到托|簽到)/g)) add({ residentId, time: nearestTime(text, match.index), category: "attendance", values: { event: "入托簽到", transport: "未記錄", companion: "" } });
  for (const match of text.matchAll(/(?:再次量測|再(?:次)?量測|再次量血壓)/g)) { const time = nearestTime(text, match.index); if (!outputs.some(item => item.category === "vital" && item.time === time)) add({ residentId, time, category: "vital", values: { systolic: "", diastolic: "", pulse: "", temperature: "", oxygen: "", glucose: "" }, note: "原始文字記載已再次量測，但未填入數值。" }); }
  return outputs;
}
function addParsedRecords(rawEntry) {
  const records = extractRawText(rawEntry); const existing = [...state.records]; records.forEach(record => { const duplicates = detectDuplicates(record, [...existing, ...records.filter(item => item !== record)]); if (duplicates.length) { record.status = "suspected_duplicate"; record.statusReason = "同長者、同時間、同類別與相同內容，需人工判定是否為重複來源"; record.duplicateWith = duplicates.map(item => item.id); } }); state.records.push(...records); return records;
}
function renderRawCapture() {
  const draft = state.formDrafts.raw || {}; const canCreate = rolePermissions().create; byId("rawSource").value = draft.source || "paper"; byId("rawText").value = draft.text || "";
  const entry = state.rawSources.find(item => item.id === state.lastRawEntryId); const results = entry ? state.records.filter(record => record.sourceId === entry.id) : [];
  byId("rawPreview").innerHTML = entry ? `<section class="raw-result"><div><p class="section-label">LATEST EXTRACTION</p><h4>已保留原文，建立 ${results.length} 筆待覆核草稿</h4><p class="raw-original"><b>原文：</b>${escapeHtml(entry.text)}</p></div><div class="raw-result-list">${results.map(record => `<div><span>${escapeHtml(record.time)}</span><b>${categoryMeta[record.category].title}</b><p>${escapeHtml(summary(record))}</p><em class="status-chip ${record.status}">${statusLabel(record.status)}</em></div>`).join("")}</div></section>` : "";
  [byId("rawSource"), byId("rawText")].forEach(input => { input.addEventListener("input", saveRawDraft); input.addEventListener("change", saveRawDraft); });
  byId("rawCaptureForm").querySelectorAll("select, textarea, button").forEach(control => control.disabled = !canCreate);
}
function saveRawDraft() { state.formDrafts.raw = { source: byId("rawSource").value, text: byId("rawText").value }; saveState(); }
function submitRawCapture(event) { event.preventDefault(); if (!rolePermissions().create) { showToast("目前角色沒有新增照護紀錄權限。 "); return; } const text = byId("rawText").value.trim(); const resident = text.match(/\bL\d{1,3}\b/i)?.[0]?.toUpperCase(); if (!residentById(resident)) { showToast("請在原始文字中包含有效長者編號，例如 L01。"); return; } const rawEntry = { id: `RAW${Date.now()}`, text, source: byId("rawSource").value, enteredBy: state.currentStaffId, enteredAt: new Date().toISOString(), date: todayKey() }; state.rawSources.push(rawEntry); const records = addParsedRecords(rawEntry); state.lastRawEntryId = rawEntry.id; state.formDrafts.raw = { source: byId("rawSource").value, text: "" }; saveState(); renderAll(); if (!records.length) showToast("已保存原文，但目前規則未辨識可建立的紀錄，請改用結構化表單。 "); else showToast(`已保留原文並建立 ${records.length} 筆待覆核草稿。`); }
function loadChallengeCases() {
  if (!rolePermissions().create) { showToast("目前角色沒有新增照護紀錄權限。 "); return; }
  const cases = [
    [["paper", "L01 09:10 到班，血壓 128/76 mmHg，照服員已記錄。"]],
    [["activity", "L01 10:20 參與團體活動 15 分鐘，照服員另寫在活動表。"]],
    [["paper", "L02 12:05 午餐約吃八成，紙本有相同紀錄。"], ["system", "L02 12:05 午餐約吃八成，系統有相同紀錄。"]],
    [["paper", "L01 14:30 再次量測，紀錄尚未填入數值."]]
  ];
  let created = 0; const caseRun = Date.now(); cases.forEach((sources, caseIndex) => { sources.forEach(([source, text], sourceIndex) => { const rawEntry = { id: `CASE${caseRun}${caseIndex}${sourceIndex}`, caseId: `C${caseIndex + 1}`, text, source, enteredBy: state.currentStaffId, enteredAt: new Date().toISOString(), date: todayKey() }; state.rawSources.push(rawEntry); const records = addParsedRecords(rawEntry); state.lastRawEntryId = rawEntry.id; created += records.length; }); }); saveState(); renderAll(); showToast(`已載入題目四個情境案例，建立 ${created} 筆待覆核草稿。`);
}

function navigate(viewId) {
  if (document.querySelector("#record.view.active")) saveStructuredDraft();
  if (!allowedViews().includes(viewId)) { showToast("目前角色沒有此功能的展示版操作權限。 "); return; }
  all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  all(".nav-item, .mobile-nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const titles = { dashboard: "今日照護總覽", residents: "長者管理", record: "新增照護紀錄", reviews: "紀錄管理與覆核", reports: "照護報告", staff: "人員與權限" };
  byId("pageTitle").textContent = titles[viewId]; renderAll(); window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStaffIdentity() { const staff = currentStaff(); byId("staffIdentityName").textContent = staff.name; byId("staffIdentityRole").textContent = staff.role; }
function renderLoginOptions() { byId("loginOptions").innerHTML = state.staff.map(person => `<button class="login-option" data-login-gate="${person.id}"><span class="login-avatar">${escapeHtml(person.name.charAt(0))}</span><span><b>${escapeHtml(person.name)}</b><small>${escapeHtml(person.role)}</small></span><i>→</i></button>`).join(""); all("[data-login-gate]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.loginGate, "登入成功，已在此裝置記住您的身分。"))); }
function renderLoginGate() { renderLoginOptions(); byId("loginGate").classList.toggle("hidden", state.signedIn); document.body.classList.toggle("login-required", !state.signedIn); }
function signInAs(id, message = "已切換登入身分。") { state.currentStaffId = id; state.signedIn = true; saveState(); navigate("dashboard"); renderLoginGate(); showToast(message); }
function signOut() { state.signedIn = false; saveState(); renderLoginGate(); showToast("已登出此裝置，請重新選擇登入身分。"); }

function renderOutstandingResidents() {
  const outstanding = state.residents.map(resident => {
    const plan = planFor(resident); const missing = plan.filter(category => categoryStatus(resident.id, category) === "missing"); const pending = plan.filter(category => ["pending", "needs_data", "suspected_duplicate"].includes(categoryStatus(resident.id, category))); return { resident, missing, pending };
  }).filter(item => item.missing.length || item.pending.length);
  byId("outstandingResidents").innerHTML = outstanding.length ? outstanding.map(item => {
    const messages = [...item.pending.map(category => `${categoryMeta[category].title}${statusCopy(categoryStatus(item.resident.id, category), category)}`), ...item.missing.map(category => `${categoryMeta[category].title}尚未登錄`)];
    return `<div class="outstanding-row"><span class="avatar">${escapeHtml(item.resident.name.charAt(0))}</span><div><b>${escapeHtml(item.resident.id)}｜${escapeHtml(item.resident.name)}</b><p>${escapeHtml(messages.join("、"))}</p></div><button class="confirm-button" data-outstanding="${item.resident.id}">查看</button></div>`;
  }).join("") : `<p class="empty-state">所有長者的照護計畫項目皆已登錄並確認。</p>`;
  all("[data-outstanding]").forEach(button => button.addEventListener("click", () => { state.reportResidentId = button.dataset.outstanding; state.selectedResidentId = button.dataset.outstanding; saveState(); navigate("reports"); }));
}

function roleDashboardConfig() {
  const staff = currentStaff();
  const pending = pendingRecords().length;
  const incomplete = state.residents.filter(resident => planFor(resident).some(category => ["missing", "pending"].includes(categoryStatus(resident.id, category)))).length;
  const role = staff.role;
  if (role === "照服員") return {
    kind: "caregiver", kicker: "CARE TEAM WORKSPACE", title: `${staff.name}，先完成今天最重要的照護紀錄。`, description: "從長者、紀錄類別到登錄人員一次帶入，連續登錄時只需切換下一位長者。", action: "新增照護紀錄", target: "record",
    cards: [
      ["＋", "快速新增紀錄", "從選擇長者開始，立即記錄今天的觀察", "record", "mint"],
      ["!", `${pending} 筆待人工確認`, "等待適當人員完成核對；可先查看工作草稿", "reports", "amber"],
      ["♙", `${incomplete} 位長者需留意`, "查看照護計畫中待確認或尚未登錄的項目", "reports", "blue"]
    ]
  };
  if (role === "行政人員") return {
    kind: "admin", kicker: "ADMINISTRATION WORKSPACE", title: `${staff.name}，今天的紀錄完成度已為您整理。`, description: "集中處理人工覆核、追蹤各長者的照護計畫完整性，快速完成行政彙整。", action: "前往紀錄覆核", target: "reviews",
    cards: [
      ["✓", `${pending} 筆待人工確認`, "優先核對原始紀錄與覆核附註", "reviews", "amber"],
      ["▦", `${incomplete} 位尚有提示`, "依個別照護計畫查看尚未登錄項目", "reports", "blue"],
      ["▤", "中心每日總報告", "以統計與待處理事項快速掌握全中心", "reports", "purple"]
    ]
  };
  if (role === "日照中心主任") return {
    kind: "director", kicker: "CENTER OVERVIEW", title: `${staff.name}主任，掌握今天的照護運作概況。`, description: "以中心整體的出席、紀錄完成度與待處理事項為主，細節依權限進入個別長者資料。", action: "查看中心報告", target: "reports",
    cards: [
      ["♙", `${state.residents.length} 位今日服務長者`, "查看出席與照護紀錄分布", "reports", "mint"],
      ["!", `${incomplete} 位尚有提示`, "待確認與尚未登錄僅為提醒，需由現場人員確認", "reports", "amber"],
      ["♧", `${new Set(state.records.map(record => record.staffId)).size} 位登錄人員`, "追溯今日各項紀錄的登錄來源", "staff", "purple"]
    ]
  };
  return {
    kind: "nurse", kicker: "CARE SUPPORT", title: `${staff.name}，協助確認今天的健康照護資訊。`, description: "檢視與護理相關的待確認項目，並保留每一筆照護紀錄的原始內容與覆核軌跡。", action: "查看待確認紀錄", target: "reviews",
    cards: [["✓", `${pending} 筆待確認`, "查看需人工確認的照護紀錄", "reviews", "amber"], ["⌁", "生命徵象摘要", "快速檢視今日已登錄的生命徵象", "reports", "blue"], ["◇", "用藥配合紀錄", "依中心規範查看相關觀察資訊", "reviews", "purple"]]
  };
}

function renderRoleDashboard() {
  const config = roleDashboardConfig(); const dashboard = byId("dashboard"); dashboard.dataset.role = config.kind;
  byId("roleWelcomeKicker").textContent = config.kicker; byId("roleWelcomeTitle").textContent = config.title; byId("roleWelcomeDescription").textContent = config.description;
  const action = byId("roleWelcomeAction"); action.innerHTML = `${config.action} <span>→</span>`; action.dataset.roleTarget = config.target;
  byId("roleFocus").innerHTML = config.cards.map(([icon, title, text, target, tone]) => `<button class="role-focus-card ${tone}" data-role-target="${target}"><span class="role-focus-icon">${icon}</span><span><b>${escapeHtml(title)}</b><small>${escapeHtml(text)}</small></span><i>→</i></button>`).join("");
  all("[data-role-target]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.roleTarget)));
}

function renderDashboard() {
  const pending = pendingRecords(); const permissions = rolePermissions(); const usedStaff = new Set(state.records.map(record => record.staffId)).size; const vitalResidents = new Set(state.records.filter(record => record.category === "vital" && (record.values.systolic || record.values.pulse || record.values.temperature)).map(record => record.residentId)).size;
  byId("residentCount").textContent = state.residents.length; byId("recordCount").textContent = state.records.length; byId("pendingCount").textContent = pending.length; byId("staffCount").textContent = usedStaff; byId("reviewBadge").textContent = pending.length; byId("navReviewBadge").textContent = pending.length; byId("vitalRecorded").textContent = vitalResidents;
  byId("mobileReviewBadge").textContent = pending.length;
  byId("statusBars").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => { const count = state.records.filter(record => record.category === key).length; return `<div class="status-row"><span>${meta.title}</span><div class="status-bar"><i style="width:${Math.min(100, count * 32)}%"></i></div><strong>${count} 筆</strong></div>`; }).join("");
  byId("vitalLegend").innerHTML = `<li><i class="legend-dot"></i>已量測 ${vitalResidents} 位</li><li><i class="legend-dot alt"></i>本日長者 ${state.residents.length} 位</li><li><i class="legend-dot amber"></i>待確認 ${pending.filter(record => record.category === "vital").length} 筆</li><li><i class="legend-dot grey"></i>照護計畫未登錄 ${state.residents.filter(resident => planFor(resident).includes("vital") && categoryStatus(resident.id, "vital") === "missing").length} 位</li>`;
  byId("dashboardTimeline").innerHTML = orderedRecords().slice(0, 4).map(record => { const resident = residentById(record.residentId); return `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(resident.id)}・${escapeHtml(categoryMeta[record.category].title)}</b><p>${escapeHtml(summary(record))}</p></div></li>`; }).join("");
  byId("reviewQueue").innerHTML = pending.length ? pending.slice(0, 4).map(record => { const resident = residentById(record.residentId); const action = permissions.canReviewRecord(record) ? `<button class="confirm-button" data-confirm="${record.id}">前往覆核</button>` : `<small class="review-role-note">待適當人員覆核</small>`; return `<div class="review-item"><span>${categoryMeta[record.category].icon}</span><div><b>${escapeHtml(resident.id)}・${escapeHtml(categoryMeta[record.category].title)}</b><small>${escapeHtml(record.time)}・${escapeHtml(staffById(record.staffId).name)} 登錄・${statusLabel(record.status)}</small></div>${action}</div>`; }).join("") : `<p class="empty-state">今日沒有待確認事項。</p>`;
  all("[data-confirm]").forEach(button => button.addEventListener("click", () => navigate("reviews")));
  renderOutstandingResidents();
}

function renderPlanStatus(resident) {
  return planFor(resident).map(category => { const status = categoryStatus(resident.id, category); return `<span class="plan-status ${status}">${categoryMeta[category].icon} ${categoryMeta[category].title}・${statusCopy(status)}</span>`; }).join("");
}

function renderResidents() {
  const query = byId("residentSearch").value.trim().toLowerCase(); const residents = state.residents.filter(resident => `${resident.id}${resident.name}`.toLowerCase().includes(query));
  byId("residentList").innerHTML = residents.length ? residents.map(resident => `<button class="resident-row ${resident.id === state.selectedResidentId ? "selected" : ""}" data-resident="${resident.id}"><span class="avatar">${escapeHtml(resident.name.charAt(0))}</span><span><b>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</b><small>${escapeHtml(resident.gender)}・${escapeHtml(resident.birth || "生日未記錄")}</small></span><em>${recordsFor(resident.id).length} 筆</em></button>`).join("") : `<p class="empty-state">找不到符合的長者。</p>`;
  const resident = residentById(state.selectedResidentId) || state.residents[0]; if (!resident) return; const records = recordsFor(resident.id);
  const info = [["性別", resident.gender], ["生日", resident.birth || "未記錄"], ["緊急聯絡人", resident.contact || "未記錄"]].map(([label, value]) => `<div class="info-cell"><span>${label}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const history = records.length ? records.slice().reverse().map(record => `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(categoryMeta[record.category].title)} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span></b><p>${escapeHtml(summary(record))}<br><small>登錄：${escapeHtml(staffById(record.staffId).name)}</small></p></div></li>`).join("") : `<p class="empty-state">今日尚未有照護紀錄。</p>`;
  const planEditor = Object.entries(categoryMeta).map(([category, meta]) => `<label><input type="checkbox" name="planCategory" value="${category}" ${planFor(resident).includes(category) ? "checked" : ""} /> ${meta.icon} ${meta.title}</label>`).join("");
  byId("residentProfile").innerHTML = `<div class="profile-top"><span class="profile-avatar">${escapeHtml(resident.name.charAt(0))}</span><div><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</h3><p>個人照護檔案・今日 ${records.length} 筆紀錄</p></div><div class="profile-actions"><button class="secondary-button" data-edit-plan="${resident.id}">調整計畫</button><button class="secondary-button" data-profile-report="${resident.id}">查看日報</button></div></div><div class="profile-info">${info}</div><div class="notice-box"><b>照護注意事項：</b>${escapeHtml(resident.notice || "未記錄")}</div><section class="plan-status-box"><h4>今日照護計畫追蹤</h4><p>依個別計畫提示；「尚未登錄」不代表照護工作未完成。</p><div>${renderPlanStatus(resident)}</div></section><form class="profile-plan-form hidden" data-profile-plan-form="${resident.id}"><b>調整今日照護計畫</b><p>勾選今天需要追蹤的項目；未勾選會在完整性檢查中顯示為不適用。</p><div>${planEditor}</div><button class="save-button" type="submit">儲存今日計畫</button></form><h4 class="profile-timeline-title">今日照護時間軸</h4><ol class="timeline">${history}</ol>`;
  all("[data-resident]").forEach(button => button.addEventListener("click", () => { state.selectedResidentId = button.dataset.resident; state.reportResidentId = button.dataset.resident; saveState(); renderAll(); }));
  all("[data-profile-report]").forEach(button => button.addEventListener("click", () => { state.reportResidentId = button.dataset.profileReport; saveState(); navigate("reports"); }));
  all("[data-edit-plan]").forEach(button => button.addEventListener("click", () => document.querySelector(`[data-profile-plan-form="${button.dataset.editPlan}"]`).classList.toggle("hidden")));
  all("[data-profile-plan-form]").forEach(form => form.addEventListener("submit", event => { event.preventDefault(); const target = residentById(form.dataset.profilePlanForm); target.dailyPlan = [...form.querySelectorAll("[name='planCategory']:checked")].map(input => input.value); saveState(); renderAll(); showToast(`${target.id} 的今日照護計畫已更新。`); }));
}

function fieldHtml(field) { const [key, label, type, placeholder, width, options] = field; let control = ""; if (type === "select") control = `<select name="${key}">${options.map(option => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join("")}</select>`; else if (type === "textarea") control = `<textarea name="${key}" rows="3" placeholder="${escapeHtml(placeholder)}"></textarea>`; else control = `<input type="${type}" name="${key}" placeholder="${escapeHtml(placeholder)}" ${type === "number" ? "min=\"0\" step=\"any\"" : ""} />`; return `<div class="field-card ${width || ""}"><label>${escapeHtml(label)}</label>${control}</div>`; }

function renderRecordWorkspace() {
  const resident = residentById(state.selectedResidentId) || state.residents[0];
  const permissions = rolePermissions(); const draftKey = `${resident.id}:${state.activeCategory}`; const draft = state.formDrafts[draftKey] || {};
  byId("recordResidentOptions").innerHTML = state.residents.map(item => `<option value="${escapeHtml(`${item.id}｜${item.name}`)}"></option>`).join(""); byId("recordResidentSearch").value = draft.residentLabel || `${resident.id}｜${resident.name}`; byId("recordResident").value = resident.id;
  const staff = currentStaff(); byId("currentStaffName").textContent = staff.name; byId("currentStaffRole").textContent = staff.role; byId("recordTime").value = draft.time || currentTime();
  byId("categoryGrid").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => `<button type="button" class="category-button ${key === state.activeCategory ? "active" : ""}" data-category="${key}"><span class="category-icon">${meta.icon}</span><span><b>${meta.title}</b><small>${meta.subtitle}</small></span></button>`).join("");
  const meta = categoryMeta[state.activeCategory]; byId("fieldStepTitle").textContent = `步驟 3｜填寫「${meta.title}」對應欄位`; byId("dynamicFields").innerHTML = meta.fields.map(fieldHtml).join(""); byId("categoryMessage").textContent = meta.message; byId("categoryMessage").className = `form-message ${state.activeCategory === "medication" ? "medication" : ""}`;
  meta.fields.forEach(([key]) => { const field = document.querySelector(`#dynamicFields [name="${key}"]`); if (field && draft.values?.[key] != null) field.value = draft.values[key]; });
  byId("continueEntry").checked = Boolean(draft.continuous);
  byId("careRecordForm").classList.toggle("form-locked", !permissions.create);
  byId("careRecordForm").querySelectorAll("input, select, textarea, button").forEach(control => { if (control.id !== "continueEntry") control.disabled = !permissions.create; });
  if (!permissions.create) byId("categoryMessage").textContent = "目前登入角色僅可查看紀錄；新增照護紀錄請使用照服員或護理人員帳號。";
  all("[data-category]").forEach(button => button.addEventListener("click", () => { saveStructuredDraft(); state.activeCategory = button.dataset.category; saveState(); renderRecordWorkspace(); }));
  byId("careRecordForm").querySelectorAll("input, select, textarea").forEach(control => control.addEventListener("input", saveStructuredDraft));
  byId("careRecordForm").querySelectorAll("select").forEach(control => control.addEventListener("change", saveStructuredDraft));
}

function saveStructuredDraft() {
  const resident = residentById(state.selectedResidentId); if (!resident || !byId("careRecordForm")) return;
  const values = {}; byId("careRecordForm").querySelectorAll("#dynamicFields [name]").forEach(field => { values[field.name] = field.value; });
  const key = `${resident.id}:${state.activeCategory}`; state.formDrafts[key] = { residentLabel: byId("recordResidentSearch").value, time: byId("recordTime").value, values, continuous: byId("continueEntry").checked, updatedAt: new Date().toISOString() }; saveState();
}

function getPlannedReportRows(resident, date) {
  return Object.entries(categoryMeta).map(([category, meta]) => { const status = planFor(resident).includes(category) ? categoryStatus(resident.id, category, date) : "notApplicable"; return `<div class="completeness-row"><span>${meta.icon} ${meta.title}</span><span class="completeness-status ${status}">${statusCopy(status, category)}</span></div>`; }).join("");
}

function renderReports() {
  const resident = residentById(state.reportResidentId) || state.residents[0]; const date = state.reportDate || todayKey(); const versionKey = `${resident.id}:${date}`; const version = state.reportVersions[versionKey]; const permissions = rolePermissions();
  state.reportResidentId = resident.id; byId("reportResident").innerHTML = state.residents.map(item => `<option value="${item.id}" ${item.id === resident.id ? "selected" : ""}>${escapeHtml(item.id)}｜${escapeHtml(item.name)}</option>`).join(""); byId("reportResident").value = resident.id; byId("reportDatePicker").value = date; byId("individualReportName").textContent = `${resident.id}・${resident.name}`;
  const currentRecords = recordsFor(resident.id, date); const isFinal = Boolean(version?.snapshot && version.recordHash === reportHash(currentRecords)); const records = isFinal ? version.snapshot : currentRecords; const unresolved = currentRecords.filter(record => record.status !== "confirmed"); const missingPlan = planFor(resident).filter(category => categoryStatus(resident.id, category, date) === "missing");
  byId("downloadReport").textContent = `↓ 下載${isFinal ? "正式確認版" : "工作草稿"}`; byId("finalizeReport").disabled = !permissions.finalize || Boolean(unresolved.length || missingPlan.length); byId("finalizeReport").classList.toggle("hidden", isFinal);
  byId("reportVersionBar").innerHTML = isFinal ? `<span class="report-version final">正式確認版本 ${escapeHtml(version.id)}・${formatDate(version.generatedAt.slice(0, 10))} ${version.generatedAt.slice(11, 16)}・確認人員：${escapeHtml(staffById(version.confirmedBy).name)}・內容快照已鎖定</span>` : `<span class="report-version draft">工作草稿・尚有 ${unresolved.length} 筆待處理紀錄、${missingPlan.length} 項照護計畫尚未登錄${version ? "；已有舊版正式報告，現有變更將形成新草稿" : ""}</span>`;
  const reportSections = Object.entries(categoryMeta).map(([category, meta]) => { const isPlanned = planFor(resident).includes(category); const items = records.filter(record => record.category === category); const content = items.length ? `<ul>${items.map(record => `<li><b>${escapeHtml(record.time)}</b>　${escapeHtml(summary(record))} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span><br><small>登錄人員：${escapeHtml(staffById(record.staffId).name)}${record.reviewNote ? `・覆核附註：${escapeHtml(record.reviewNote)}` : ""}</small></li>`).join("")}</ul>` : `<p class="not-recorded">${isPlanned ? "照護計畫項目尚未登錄（不代表照護工作未完成）" : "此長者今日計畫不適用"}</p>`; return `<section class="report-section"><h4>${meta.icon} ${meta.title}</h4>${content}</section>`; }).join("");
  const staffChips = [...new Set(records.map(record => record.staffId))].map(id => `<span class="staff-chip">${escapeHtml(staffById(id).name)}・${escapeHtml(staffById(id).role)}</span>`).join("") || `<span class="staff-chip">尚無登錄人員</span>`;
  byId("dailyReport").innerHTML = `<div class="report-head"><div><p class="section-label">DAILY CARE REPORT</p><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)} 一日照護報告</h3><p>日期：${formatDate(date)}　｜　共 ${records.length} 筆紀錄</p></div><span class="status-chip ${isFinal ? "confirmed" : "pending"}">${isFinal ? "正式確認版" : "工作草稿"}</span></div><section class="report-completeness"><div><h4>報告產生前資料完整性檢查</h4><p>依此長者今日照護計畫比對；尚未登錄僅供提醒，請由人員確認實際情況。</p></div><div class="completeness-grid">${getPlannedReportRows(resident, date)}</div></section>${reportSections}<section class="report-section"><h4>♧ 紀錄人員及覆核狀態</h4><div class="report-staff">${staffChips}</div></section>`;
  const incompleteResidents = state.residents.filter(item => planFor(item).some(category => ["missing", "pending", "needs_data", "suspected_duplicate"].includes(categoryStatus(item.id, category, date)))); const pendingAll = pendingRecords(date);
  byId("centerStats").innerHTML = `<div class="center-stat"><strong>${state.residents.length}</strong><span>今日服務長者</span></div><div class="center-stat"><strong>${state.records.filter(record => record.date === date).length}</strong><span>當日照護紀錄</span></div><div class="center-stat"><strong>${pendingAll.length}</strong><span>待處理紀錄</span></div><div class="center-stat"><strong>${incompleteResidents.length}</strong><span>尚有提示項目長者</span></div>`;
  byId("centerResidentRows").innerHTML = state.residents.map(item => { const recordsForResident = recordsFor(item.id, date); const planned = planFor(item); const missing = planned.filter(category => categoryStatus(item.id, category, date) === "missing").length; const pendingCount = planned.filter(category => ["pending", "needs_data", "suspected_duplicate"].includes(categoryStatus(item.id, category, date))).length; return `<div class="center-row"><div><b>${escapeHtml(item.id)}｜${escapeHtml(item.name)}</b><span>　${missing ? `${missing} 項尚未登錄` : pendingCount ? `${pendingCount} 項待處理` : "照護計畫已登錄"}</span></div><span>${recordsForResident.length} 筆紀錄</span></div>`; }).join("");
  byId("centerAlerts").innerHTML = pendingAll.length ? pendingAll.map(record => `<div class="center-row"><div><b>${escapeHtml(residentById(record.residentId).id)}・${escapeHtml(categoryMeta[record.category].title)}</b><span>　${escapeHtml(record.time)}・${statusLabel(record.status)}</span></div><span>待處理</span></div>`).join("") : `<p class="empty-state">今日沒有待處理事項。</p>`;
}

function renderReviewManagement() {
  byId("reviewFilter").value = state.reviewFilter; byId("reviewResidentFilter").innerHTML = `<option value="all">全部長者</option>${state.residents.map(resident => `<option value="${resident.id}" ${resident.id === state.reviewResidentFilter ? "selected" : ""}>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</option>`).join("")}`;
  const visible = orderedRecords(state.reportDate || todayKey()).filter(record => (state.reviewFilter === "all" || record.status === state.reviewFilter) && (state.reviewResidentFilter === "all" || record.residentId === state.reviewResidentFilter)); const permissions = rolePermissions(); byId("reviewResultCount").textContent = `顯示 ${visible.length} 筆紀錄`;
  byId("reviewManagement").innerHTML = visible.length ? visible.map(record => reviewCardHtml(record, permissions)).join("") : `<article class="panel"><p class="empty-state">沒有符合篩選條件的紀錄。</p></article>`;
  all("[data-review-form]").forEach(form => form.addEventListener("submit", event => { event.preventDefault(); applyReview(form.dataset.reviewForm, "confirm", form); }));
  all("[data-save-review]").forEach(button => button.addEventListener("click", () => { const form = button.closest("form"); applyReview(button.dataset.saveReview, "save", form); }));
  all("[data-duplicate-action]").forEach(button => button.addEventListener("click", () => { const form = button.closest("form"); applyReview(button.dataset.duplicateAction, button.dataset.decision, form); }));
}

function reviewFieldsHtml(record) {
  const values = categoryMeta[record.category].fields.filter(([key]) => key !== "note").map(([key, label, type, placeholder, , options]) => { const value = record.values?.[key] || ""; const control = type === "select" ? `<select name="field-${key}">${options.map(option => `<option ${option === value ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}</select>` : `<input name="field-${key}" type="${type === "textarea" ? "text" : type}" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder || "")}" ${type === "number" ? "min=\"0\" step=\"any\"" : ""} />`; return `<label class="review-field"><span>${escapeHtml(label)}</span>${control}</label>`; }).join("");
  return `${values}<label class="review-field full"><span>修正後照護說明</span><input name="field-note" value="${escapeHtml(record.note || "")}" placeholder="若需修正整理結果，請在此補充；原始說明仍會保存" /></label>`;
}
function reviewCardHtml(record, permissions) {
  const resident = residentById(record.residentId); const staff = staffById(record.staffId); const raw = state.rawSources.find(item => item.id === record.sourceId); const canReview = permissions.canReviewRecord(record); const history = record.revisionHistory?.length ? `<details class="review-history"><summary>覆核歷程 ${record.revisionHistory.length} 筆</summary>${record.revisionHistory.slice().reverse().map(item => { const changed = item.before && item.after && JSON.stringify(item.before) !== JSON.stringify(item.after); return `<div><p><b>${escapeHtml(item.action)}</b>・${escapeHtml(item.at.slice(0, 16).replace("T", " "))}・${escapeHtml(staffById(item.by)?.name || "系統")}${item.note ? `：${escapeHtml(item.note)}` : ""}</p>${changed ? `<p class="history-change"><span>前：${escapeHtml(JSON.stringify(item.before))}</span><span>後：${escapeHtml(JSON.stringify(item.after))}</span></p>` : ""}</div>`; }).join("")}</details>` : "";
  const source = raw ? `${sourceLabel(raw.source)}・原文：${raw.text}` : sourceLabel(record.source || "manual"); const editable = canReview && record.status !== "confirmed";
  let actions = `<p class="reviewed-text">✓ 已確認完成。原始輸入與覆核軌跡均已保留。</p>`;
  if (editable) {
    const mainAction = record.status === "needs_data" ? "補齊必要資料後確認" : "確認此筆紀錄";
    const duplicateActions = record.status === "suspected_duplicate" ? `<div class="duplicate-actions"><button type="button" class="outline-button" data-duplicate-action="${record.id}" data-decision="keep_separate">判定為不同事件，分別保留</button><button type="button" class="save-button" data-duplicate-action="${record.id}" data-decision="linked_duplicate">關聯為重複來源，保留原始兩筆</button></div>` : `<div><button type="button" class="outline-button" data-save-review="${record.id}">儲存附註並保留待處理</button><button class="save-button" type="submit">${mainAction}</button></div>`;
    actions = `<form class="review-form expanded" data-review-form="${record.id}"><div class="review-edit-grid">${reviewFieldsHtml(record)}</div><label class="review-note-field">人工覆核附註<input name="reviewNote" maxlength="160" value="${escapeHtml(record.reviewNote || "")}" placeholder="例如：已核對紙本；交班後補填數值" /></label>${duplicateActions}</form>`;
  } else if (record.status !== "confirmed") actions = `<p class="reviewed-text pending-access">此筆紀錄需由行政人員或適當職責的護理人員覆核；目前角色可查看但無法確認。</p>`;
  return `<article class="panel managed-record ${record.status}"><div class="managed-record-head"><div><p class="section-label">${escapeHtml(record.id)}・ORIGINAL RECORD</p><h3>${escapeHtml(record.time)}｜${escapeHtml(resident.id)} ${escapeHtml(resident.name)}・${escapeHtml(categoryMeta[record.category].title)}</h3><p>登錄人員：${escapeHtml(staff.name)}（${escapeHtml(staff.role)}）・資料建立：${escapeHtml(record.createdAt.slice(0, 16).replace("T", " "))}</p></div><span class="status-chip ${record.status}">${statusLabel(record.status)}</span></div><div class="original-record"><b>原始資料（唯讀保存）</b><p>${escapeHtml(source)}</p><p>${escapeHtml(summary({ ...record, values: record.originalValues || record.values, note: record.originalNote ?? record.note }))}</p></div>${record.statusReason ? `<p class="status-reason">提醒：${escapeHtml(record.statusReason)}</p>` : ""}${record.reviewNote ? `<p class="existing-review-note"><b>最新覆核附註：</b>${escapeHtml(record.reviewNote)}</p>` : ""}${actions}${history}</article>`;
}
function applyReview(id, mode, form) {
  const record = recordById(id); if (!record || !rolePermissions().canReviewRecord(record)) { showToast("目前角色沒有此筆紀錄的覆核權限。 "); return; }
  const before = { status: record.status, values: clone(record.values), note: record.note, reviewNote: record.reviewNote }; const note = form ? new FormData(form).get("reviewNote")?.trim() || "" : "";
  if (form) { categoryMeta[record.category].fields.filter(([key]) => key !== "note").forEach(([key]) => { const field = form.querySelector(`[name="field-${key}"]`); if (field) record.values[key] = field.value.trim(); }); const noteField = form.querySelector('[name="field-note"]'); if (noteField) record.note = noteField.value.trim(); }
  record.reviewNote = note || record.reviewNote; record.reviewedBy = state.currentStaffId; record.reviewedAt = new Date().toISOString();
  if (mode === "confirm") { const inferred = inferRecordStatus(record); if (inferred === "needs_data") { record.status = "needs_data"; record.statusReason = "已量測但必要數值未填寫，不能確認為正式紀錄"; } else { record.status = "confirmed"; record.statusReason = "已完成人工核對"; } }
  if (mode === "keep_separate") { record.status = "confirmed"; record.statusReason = "人工判定為不同照護事件，分別保留。"; }
  if (mode === "linked_duplicate") { record.status = "confirmed"; record.duplicateDecision = "linked"; record.linkedDuplicateWith = record.duplicateWith || []; record.statusReason = "人工判定為重複來源，原始兩筆資料均保留並建立關聯。"; }
  const after = { status: record.status, values: clone(record.values), note: record.note, reviewNote: record.reviewNote }; record.revisionHistory.push({ action: mode === "save" ? "儲存覆核附註" : mode === "keep_separate" ? "判定不同事件" : mode === "linked_duplicate" ? "關聯重複來源" : record.status === "needs_data" ? "嘗試確認但待補資料" : "人工確認", at: record.reviewedAt, by: state.currentStaffId, note: record.reviewNote, before, after }); saveState(); renderAll(); showToast(record.status === "needs_data" && mode === "confirm" ? "附註已保存；請補齊必要數值後才能確認。" : "覆核結果與歷程已保存。 ");
}

function renderStaff() { byId("staffList").innerHTML = state.staff.map(person => `<article class="panel staff-card ${person.id === state.currentStaffId ? "current" : ""}"><div class="staff-card-top"><span class="avatar">${escapeHtml(person.name.charAt(0))}</span><div><h3>${escapeHtml(person.name)}</h3><p>帳號：${escapeHtml(person.id)}</p></div></div><span class="role-badge">${escapeHtml(person.role)}</span><ul>${person.rights.map(right => `<li>${escapeHtml(right)}</li>`).join("")}</ul>${person.id === state.currentStaffId ? `<p class="current-user">✓ 目前登入身分</p>` : `<button class="secondary-button" data-login="${person.id}">切換為此身分</button>`}</article>`).join(""); all("[data-login]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.login, `已切換為 ${staffById(button.dataset.login).name}（${staffById(button.dataset.login).role}）。`))); }

function renderAll() { byId("appDate").textContent = `日照中心・${formatDate(todayKey())}`; renderStaffIdentity(); renderRoleDashboard(); renderDashboard(); renderResidents(); renderRawCapture(); renderRecordWorkspace(); renderReports(); renderReviewManagement(); renderStaff(); setRoleViewVisibility(); }
function allowedViews() { const role = currentStaff().role; return role === "照服員" ? ["dashboard", "residents", "record", "reports", "staff"] : role === "行政人員" ? ["dashboard", "residents", "reviews", "reports", "staff"] : role === "日照中心主任" ? ["dashboard", "reports", "staff"] : ["dashboard", "residents", "record", "reviews", "reports", "staff"]; }
function setRoleViewVisibility() { const views = allowedViews(); all("[data-view]").forEach(button => button.classList.toggle("hidden", !views.includes(button.dataset.view))); }
function confirmRecord(id, note) { applyReview(id, "confirm", null); }
function resolveResidentInput(value) { const text = String(value || "").trim().toLowerCase(); return state.residents.find(resident => [resident.id, resident.name, `${resident.id}｜${resident.name}`].some(item => item.toLowerCase() === text)) || state.residents.find(resident => `${resident.id}${resident.name}`.toLowerCase().includes(text)); }

function submitCareRecord(event) {
  event.preventDefault(); if (!rolePermissions().create) { showToast("目前角色沒有新增紀錄權限。 "); return; } const form = event.currentTarget; const formData = new FormData(form); const resident = resolveResidentInput(byId("recordResidentSearch").value); if (!resident) { showToast("請從清單選擇有效的長者姓名或編號。 "); return; }
  const values = {}; categoryMeta[state.activeCategory].fields.forEach(([key]) => { if (key !== "note") values[key] = String(formData.get(key) || "").trim(); }); const rawEntry = { id: `RAW${Date.now()}`, text: `${resident.id} ${categoryMeta[state.activeCategory].title}：${Object.values(values).filter(Boolean).join("、")}${formData.get("note") ? `；${formData.get("note")}` : ""}`, source: "manual", enteredBy: state.currentStaffId, enteredAt: new Date().toISOString(), date: todayKey() }; state.rawSources.push(rawEntry);
  const record = extractionRecord({ residentId: resident.id, time: formData.get("time"), category: state.activeCategory, values, note: String(formData.get("note") || "").trim(), rawEntry, source: "manual" }); const duplicates = detectDuplicates(record); if (duplicates.length) { record.status = "suspected_duplicate"; record.statusReason = "疑似與同長者、同時間、同類別及相同內容的紀錄重複，請人工判定。"; record.duplicateWith = duplicates.map(item => item.id); }
  const continuous = byId("continueEntry").checked; state.records.push(record); state.selectedResidentId = resident.id; state.reportResidentId = resident.id; state.formDrafts[`${resident.id}:${state.activeCategory}`] = {}; saveState();
  form.reset(); renderAll(); showToast(record.status === "suspected_duplicate" ? "原始資料已保存，系統偵測到疑似重複，請前往覆核。" : "原始紀錄已保存，並建立一筆待人工確認項目。");
  if (continuous) { const currentIndex = state.residents.findIndex(item => item.id === resident.id); state.selectedResidentId = state.residents[(currentIndex + 1) % state.residents.length].id; saveState(); renderAll(); byId("continueEntry").checked = true; showToast(`已保存，準備為 ${residentById(state.selectedResidentId).id} 連續新增同類紀錄。`); } else navigate("dashboard");
}

function submitResident(event) {
  event.preventDefault(); const formData = new FormData(event.currentTarget); const ids = state.residents.map(resident => Number(resident.id.slice(1))).filter(Number.isFinite); const id = `L${String(Math.max(0, ...ids) + 1).padStart(2, "0")}`; const dailyPlan = all("[name='dailyPlan']:checked").map(input => input.value);
  state.residents.push({ id, name: String(formData.get("name")).trim(), gender: formData.get("gender"), birth: String(formData.get("birth")).trim(), contact: String(formData.get("contact")).trim(), notice: String(formData.get("notice")).trim(), dailyPlan }); state.selectedResidentId = id; state.reportResidentId = id; saveState(); event.currentTarget.reset(); byId("residentFormPanel").classList.add("hidden"); renderAll(); showToast(`${id} 已建立長者基本檔案與每日照護計畫。`);
}

function renderPlanOptions() { byId("residentPlanOptions").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => `<label><input type="checkbox" name="dailyPlan" value="${key}" ${defaultPlan.includes(key) ? "checked" : ""} /> ${meta.icon} ${meta.title}</label>`).join(""); }
function reportHash(records) { return JSON.stringify(records.map(record => ({ id: record.id, status: record.status, values: record.values, note: record.note, reviewNote: record.reviewNote, reviewedAt: record.reviewedAt || "" }))); }
function finalizeCurrentReport() { const resident = residentById(state.reportResidentId); const date = state.reportDate || todayKey(); const unresolved = recordsFor(resident.id, date).filter(record => record.status !== "confirmed"); const missing = planFor(resident).filter(category => categoryStatus(resident.id, category, date) === "missing"); if (!rolePermissions().finalize || unresolved.length || missing.length) { showToast("報告仍有待處理紀錄或照護計畫尚未登錄項目，不能建立正式版本。 "); return; } const key = `${resident.id}:${date}`; const records = recordsFor(resident.id, date); state.reportVersions[key] = { id: `V${Date.now().toString().slice(-6)}`, generatedAt: new Date().toISOString(), confirmedBy: state.currentStaffId, recordIds: records.map(record => record.id), recordHash: reportHash(records), snapshot: clone(records), completeness: Object.fromEntries(Object.keys(categoryMeta).map(category => [category, planFor(resident).includes(category) ? categoryStatus(resident.id, category, date) : "notApplicable"])) }; saveState(); renderReports(); showToast("已建立正式確認版本，並保存確認人員、時間與內容快照。 "); }
function downloadIndividualReport() { const resident = residentById(state.reportResidentId); const date = state.reportDate || todayKey(); const liveRecords = recordsFor(resident.id, date); const version = state.reportVersions[`${resident.id}:${date}`]; const isFinal = Boolean(version?.snapshot && version.recordHash === reportHash(liveRecords)); const records = isFinal ? version.snapshot : liveRecords; const lines = [`CARE FLOW｜${resident.id} ${resident.name} 一日照護報告`, `日期：${formatDate(date)}`, `版本：${isFinal ? `正式確認版 ${version.id}（確認：${staffById(version.confirmedBy).name}，${version.generatedAt.replace("T", " ").slice(0, 16)}）` : "工作草稿"}`, "", "【資料完整性檢查】"]; Object.entries(categoryMeta).forEach(([key, meta]) => lines.push(`${meta.title}：${statusCopy(planFor(resident).includes(key) ? categoryStatus(resident.id, key, date) : "notApplicable", key)}`)); lines.push(""); Object.entries(categoryMeta).forEach(([key, meta]) => { lines.push(`【${meta.title}】`); const items = records.filter(record => record.category === key); if (!items.length) lines.push(planFor(resident).includes(key) ? "尚未登錄（不代表照護工作未完成）" : "不適用"); else items.forEach(record => lines.push(`${record.time} ${summary(record)}（${staffById(record.staffId).name} 登錄・${statusLabel(record.status)}）`)); lines.push(""); }); const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${resident.id}_${resident.name}_${isFinal ? "正式" : "草稿"}日報.txt`; link.click(); URL.revokeObjectURL(link.href); showToast(`已下載${isFinal ? "正式確認版" : "工作草稿"}日報。`); }

all(".nav-item, .mobile-nav-item").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view))); all("[data-go]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.go)));
byId("logoutButton").addEventListener("click", signOut);
byId("residentSearch").addEventListener("input", renderResidents); byId("openResidentForm").addEventListener("click", () => { renderPlanOptions(); byId("residentFormPanel").classList.remove("hidden"); }); byId("closeResidentForm").addEventListener("click", () => byId("residentFormPanel").classList.add("hidden")); byId("residentForm").addEventListener("submit", submitResident);
byId("careRecordForm").addEventListener("submit", submitCareRecord); byId("recordResidentSearch").addEventListener("change", event => { saveStructuredDraft(); const resident = resolveResidentInput(event.target.value); if (resident) { state.selectedResidentId = resident.id; byId("recordResident").value = resident.id; saveState(); renderRecordWorkspace(); } });
byId("rawCaptureForm").addEventListener("submit", submitRawCapture); byId("loadChallengeCases").addEventListener("click", loadChallengeCases);
byId("reportResident").addEventListener("change", event => { state.reportResidentId = event.target.value; saveState(); renderReports(); }); byId("reportDatePicker").addEventListener("change", event => { state.reportDate = event.target.value || todayKey(); saveState(); renderReports(); }); all("[data-report]").forEach(button => button.addEventListener("click", () => { all(".report-switch").forEach(item => item.classList.toggle("active", item === button)); all(".report-panel").forEach(panel => panel.classList.toggle("active", panel.id === `${button.dataset.report}Report`)); })); byId("downloadReport").addEventListener("click", downloadIndividualReport); byId("finalizeReport").addEventListener("click", finalizeCurrentReport);
byId("reviewFilter").addEventListener("change", event => { state.reviewFilter = event.target.value; saveState(); renderReviewManagement(); }); byId("reviewResidentFilter").addEventListener("change", event => { state.reviewResidentFilter = event.target.value; saveState(); renderReviewManagement(); });
byId("helpButton").addEventListener("click", () => byId("modalBackdrop").classList.remove("hidden")); byId("modalClose").addEventListener("click", () => byId("modalBackdrop").classList.add("hidden")); byId("modalBackdrop").addEventListener("click", event => { if (event.target === byId("modalBackdrop")) byId("modalBackdrop").classList.add("hidden"); });

renderAll();
renderLoginGate();
