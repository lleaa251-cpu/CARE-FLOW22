const STORAGE_KEY = "care-flow-demo-state-v4";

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
  currentStaffId: "S01", signedIn: false, selectedResidentId: "L01", reportResidentId: "L01", activeCategory: "vital", reviewFilter: "all", reviewResidentFilter: "all",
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
    { id: "R01", residentId: "L01", staffId: "S01", time: "09:00", category: "attendance", values: { event: "入托簽到", transport: "交通車搭乘", companion: "" }, note: "已完成簽到，精神狀態穩定。", status: "confirmed", reviewNote: "" },
    { id: "R02", residentId: "L01", staffId: "S01", time: "09:10", category: "vital", values: { systolic: "128", diastolic: "76", pulse: "72", temperature: "36.5", oxygen: "", glucose: "" }, note: "到班後量測，精神穩定。", status: "confirmed", reviewNote: "" },
    { id: "R03", residentId: "L01", staffId: "S02", time: "10:20", category: "activity", values: { activity: "團體認知訓練", duration: "15", participation: "主動參與", emotion: "愉悅" }, note: "能與同儕互動。", status: "confirmed", reviewNote: "" },
    { id: "R04", residentId: "L02", staffId: "S02", time: "12:05", category: "meal", values: { meal: "午餐", intake: "八成", thickener: "未使用", swallow: "無嗆咳" }, note: "進食順利。", status: "confirmed", reviewNote: "" },
    { id: "R05", residentId: "L03", staffId: "S01", time: "13:40", category: "safety", values: { skin: "無明顯紅腫", gait: "需攙扶", event: "無", action: "" }, note: "行走時已由照服員陪同。", status: "confirmed", reviewNote: "" },
    { id: "R06", residentId: "L01", staffId: "S01", time: "14:30", category: "vital", values: { systolic: "", diastolic: "", pulse: "", temperature: "", oxygen: "", glucose: "" }, note: "已再次量測，但原始紀錄尚未填入數值。", status: "pending", reviewNote: "" }
  ]
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return clone(initialState);
    saved.signedIn = saved.signedIn === true;
    saved.staff = saved.staff || clone(initialState.staff);
    const knownStaff = new Set(saved.staff.map(person => person.id));
    initialState.staff.filter(person => !knownStaff.has(person.id)).forEach(person => saved.staff.push(clone(person)));
    saved.residents = (saved.residents || []).map(resident => ({ ...resident, dailyPlan: resident.dailyPlan || defaultPlan }));
    saved.records = (saved.records || []).map(record => ({ ...record, reviewNote: record.reviewNote || "" }));
    return { ...clone(initialState), ...saved };
  } catch { return clone(initialState); }
}
let state = loadState();
let toastTimer;

const byId = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
const staffById = id => state.staff.find(item => item.id === id);
const residentById = id => state.residents.find(item => item.id === id);
const recordById = id => state.records.find(item => item.id === id);
const currentStaff = () => staffById(state.currentStaffId);
const recordsFor = residentId => state.records.filter(item => item.residentId === residentId).sort((a, b) => a.time.localeCompare(b.time));
const orderedRecords = () => [...state.records].sort((a, b) => b.time.localeCompare(a.time));
const planFor = resident => resident?.dailyPlan || defaultPlan;
const pendingRecords = () => state.records.filter(record => record.status === "pending");

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function showToast(message) { const toast = byId("toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 3000); }
function statusLabel(status) { return status === "confirmed" ? "已確認" : "待確認"; }
function categoryStatus(residentId, category) { const records = recordsFor(residentId).filter(record => record.category === category); if (!records.length) return "missing"; return records.some(record => record.status === "pending") ? "pending" : "confirmed"; }
function statusCopy(status) { return ({ confirmed: "已登錄", pending: "待確認", missing: "尚未登錄", notApplicable: "不適用" })[status] || "未記錄"; }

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

function navigate(viewId) {
  all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  all(".nav-item, .mobile-nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const titles = { dashboard: "今日照護總覽", residents: "長者管理", record: "新增照護紀錄", reviews: "紀錄管理與覆核", reports: "照護報告", staff: "人員與權限" };
  byId("pageTitle").textContent = titles[viewId]; renderAll(); window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStaffIdentity() { const staff = currentStaff(); byId("staffIdentityName").textContent = staff.name; byId("staffIdentityRole").textContent = staff.role; }
function renderLoginOptions() { byId("loginOptions").innerHTML = state.staff.map(person => `<button class="login-option" data-login-gate="${person.id}"><span class="login-avatar">${escapeHtml(person.name.charAt(0))}</span><span><b>${escapeHtml(person.name)}</b><small>${escapeHtml(person.role)}</small></span><i>→</i></button>`).join(""); all("[data-login-gate]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.loginGate, "登入成功，已在此裝置記住您的身分。"))); }
function renderLoginGate() { renderLoginOptions(); byId("loginGate").classList.toggle("hidden", state.signedIn); document.body.classList.toggle("login-required", !state.signedIn); }
function signInAs(id, message = "已切換登入身分。") { state.currentStaffId = id; state.signedIn = true; saveState(); renderAll(); renderLoginGate(); showToast(message); }
function signOut() { state.signedIn = false; saveState(); renderLoginGate(); showToast("已登出此裝置，請重新選擇登入身分。"); }

function renderOutstandingResidents() {
  const outstanding = state.residents.map(resident => {
    const plan = planFor(resident); const missing = plan.filter(category => categoryStatus(resident.id, category) === "missing"); const pending = plan.filter(category => categoryStatus(resident.id, category) === "pending"); return { resident, missing, pending };
  }).filter(item => item.missing.length || item.pending.length);
  byId("outstandingResidents").innerHTML = outstanding.length ? outstanding.map(item => {
    const messages = [...item.pending.map(category => `${categoryMeta[category].title}待確認`), ...item.missing.map(category => `${categoryMeta[category].title}尚未登錄`)];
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
      ["!", `${pending} 筆待人工確認`, "完成確認後，才會成為正式日報內容", "reviews", "amber"],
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
  const pending = pendingRecords(); const usedStaff = new Set(state.records.map(record => record.staffId)).size; const vitalResidents = new Set(state.records.filter(record => record.category === "vital" && (record.values.systolic || record.values.pulse || record.values.temperature)).map(record => record.residentId)).size;
  byId("residentCount").textContent = state.residents.length; byId("recordCount").textContent = state.records.length; byId("pendingCount").textContent = pending.length; byId("staffCount").textContent = usedStaff; byId("reviewBadge").textContent = pending.length; byId("navReviewBadge").textContent = pending.length; byId("vitalRecorded").textContent = vitalResidents;
  byId("mobileReviewBadge").textContent = pending.length;
  byId("statusBars").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => { const count = state.records.filter(record => record.category === key).length; return `<div class="status-row"><span>${meta.title}</span><div class="status-bar"><i style="width:${Math.min(100, count * 32)}%"></i></div><strong>${count} 筆</strong></div>`; }).join("");
  byId("vitalLegend").innerHTML = `<li><i class="legend-dot"></i>已量測 ${vitalResidents} 位</li><li><i class="legend-dot alt"></i>本日長者 ${state.residents.length} 位</li><li><i class="legend-dot amber"></i>待確認 ${pending.filter(record => record.category === "vital").length} 筆</li><li><i class="legend-dot grey"></i>照護計畫未登錄 ${state.residents.filter(resident => planFor(resident).includes("vital") && categoryStatus(resident.id, "vital") === "missing").length} 位</li>`;
  byId("dashboardTimeline").innerHTML = orderedRecords().slice(0, 4).map(record => { const resident = residentById(record.residentId); return `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(resident.id)}・${escapeHtml(categoryMeta[record.category].title)}</b><p>${escapeHtml(summary(record))}</p></div></li>`; }).join("");
  byId("reviewQueue").innerHTML = pending.length ? pending.slice(0, 4).map(record => { const resident = residentById(record.residentId); return `<div class="review-item"><span>${categoryMeta[record.category].icon}</span><div><b>${escapeHtml(resident.id)}・${escapeHtml(categoryMeta[record.category].title)}</b><small>${escapeHtml(record.time)}・${escapeHtml(staffById(record.staffId).name)} 登錄</small></div><button class="confirm-button" data-confirm="${record.id}">確認</button></div>`; }).join("") : `<p class="empty-state">今日沒有待確認事項。</p>`;
  all("[data-confirm]").forEach(button => button.addEventListener("click", () => confirmRecord(button.dataset.confirm, "")));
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
  byId("recordResidentOptions").innerHTML = state.residents.map(item => `<option value="${escapeHtml(`${item.id}｜${item.name}`)}"></option>`).join(""); byId("recordResidentSearch").value = `${resident.id}｜${resident.name}`; byId("recordResident").value = resident.id;
  const staff = currentStaff(); byId("currentStaffName").textContent = staff.name; byId("currentStaffRole").textContent = staff.role; if (!byId("recordTime").value) byId("recordTime").value = "15:00";
  byId("categoryGrid").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => `<button type="button" class="category-button ${key === state.activeCategory ? "active" : ""}" data-category="${key}"><span class="category-icon">${meta.icon}</span><span><b>${meta.title}</b><small>${meta.subtitle}</small></span></button>`).join("");
  const meta = categoryMeta[state.activeCategory]; byId("fieldStepTitle").textContent = `步驟 3｜填寫「${meta.title}」對應欄位`; byId("dynamicFields").innerHTML = meta.fields.map(fieldHtml).join(""); byId("categoryMessage").textContent = meta.message; byId("categoryMessage").className = `form-message ${state.activeCategory === "medication" ? "medication" : ""}`;
  all("[data-category]").forEach(button => button.addEventListener("click", () => { state.activeCategory = button.dataset.category; saveState(); renderRecordWorkspace(); }));
}

function getPlannedReportRows(resident) {
  return Object.entries(categoryMeta).map(([category, meta]) => { const status = planFor(resident).includes(category) ? categoryStatus(resident.id, category) : "notApplicable"; return `<div class="completeness-row"><span>${meta.icon} ${meta.title}</span><span class="completeness-status ${status}">${statusCopy(status)}</span></div>`; }).join("");
}

function renderReports() {
  const resident = residentById(state.reportResidentId) || state.residents[0]; state.reportResidentId = resident.id; byId("reportResident").innerHTML = state.residents.map(item => `<option value="${item.id}" ${item.id === resident.id ? "selected" : ""}>${escapeHtml(item.id)}｜${escapeHtml(item.name)}</option>`).join(""); byId("individualReportName").textContent = `${resident.id}・${resident.name}`;
  const records = recordsFor(resident.id); const pending = records.filter(record => record.status === "pending").length;
  const reportSections = Object.entries(categoryMeta).map(([category, meta]) => { const isPlanned = planFor(resident).includes(category); const items = records.filter(record => record.category === category); const content = items.length ? `<ul>${items.map(record => `<li><b>${escapeHtml(record.time)}</b>　${escapeHtml(summary(record))} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span><br><small>登錄人員：${escapeHtml(staffById(record.staffId).name)}${record.reviewNote ? `・覆核附註：${escapeHtml(record.reviewNote)}` : ""}</small></li>`).join("")}</ul>` : `<p class="not-recorded">${isPlanned ? "照護計畫項目尚未登錄（不代表照護工作未完成）" : "此長者今日計畫不適用"}</p>`; return `<section class="report-section"><h4>${meta.icon} ${meta.title}</h4>${content}</section>`; }).join("");
  const staffChips = [...new Set(records.map(record => record.staffId))].map(id => `<span class="staff-chip">${escapeHtml(staffById(id).name)}・${escapeHtml(staffById(id).role)}</span>`).join("") || `<span class="staff-chip">尚無登錄人員</span>`;
  byId("dailyReport").innerHTML = `<div class="report-head"><div><p class="section-label">DAILY CARE REPORT</p><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)} 一日照護報告</h3><p>日期：115 年 12 月 19 日　｜　共 ${records.length} 筆紀錄</p></div><span class="status-chip ${pending ? "pending" : "confirmed"}">${pending ? `${pending} 筆待確認` : "已完成確認"}</span></div><section class="report-completeness"><div><h4>報告產生前資料完整性檢查</h4><p>依此長者今日照護計畫比對；尚未登錄僅供提醒，請由人員確認實際情況。</p></div><div class="completeness-grid">${getPlannedReportRows(resident)}</div></section>${reportSections}<section class="report-section"><h4>♧ 紀錄人員及覆核狀態</h4><div class="report-staff">${staffChips}</div></section>`;
  const incompleteResidents = state.residents.filter(item => planFor(item).some(category => ["missing", "pending"].includes(categoryStatus(item.id, category)))); const pendingAll = pendingRecords();
  byId("centerStats").innerHTML = `<div class="center-stat"><strong>${state.residents.length}</strong><span>今日服務長者</span></div><div class="center-stat"><strong>${state.records.length}</strong><span>累計照護紀錄</span></div><div class="center-stat"><strong>${pendingAll.length}</strong><span>待人工確認</span></div><div class="center-stat"><strong>${incompleteResidents.length}</strong><span>尚有提示項目長者</span></div>`;
  byId("centerResidentRows").innerHTML = state.residents.map(item => { const recordsForResident = recordsFor(item.id); const planned = planFor(item); const missing = planned.filter(category => categoryStatus(item.id, category) === "missing").length; const pendingCount = planned.filter(category => categoryStatus(item.id, category) === "pending").length; return `<div class="center-row"><div><b>${escapeHtml(item.id)}｜${escapeHtml(item.name)}</b><span>　${missing ? `${missing} 項尚未登錄` : pendingCount ? `${pendingCount} 項待確認` : "照護計畫已登錄"}</span></div><span>${recordsForResident.length} 筆紀錄</span></div>`; }).join("");
  const alerts = pendingAll; byId("centerAlerts").innerHTML = alerts.length ? alerts.map(record => `<div class="center-row"><div><b>${escapeHtml(residentById(record.residentId).id)}・${escapeHtml(categoryMeta[record.category].title)}</b><span>　${escapeHtml(record.time)}</span></div><span>待確認</span></div>`).join("") : `<p class="empty-state">今日沒有待確認事項。</p>`;
}

function renderReviewManagement() {
  byId("reviewFilter").value = state.reviewFilter; byId("reviewResidentFilter").innerHTML = `<option value="all">全部長者</option>${state.residents.map(resident => `<option value="${resident.id}" ${resident.id === state.reviewResidentFilter ? "selected" : ""}>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</option>`).join("")}`;
  const visible = orderedRecords().filter(record => (state.reviewFilter === "all" || record.status === state.reviewFilter) && (state.reviewResidentFilter === "all" || record.residentId === state.reviewResidentFilter)); byId("reviewResultCount").textContent = `顯示 ${visible.length} 筆紀錄`;
  byId("reviewManagement").innerHTML = visible.length ? visible.map(record => { const resident = residentById(record.residentId); const staff = staffById(record.staffId); return `<article class="panel managed-record ${record.status}"><div class="managed-record-head"><div><p class="section-label">${escapeHtml(record.id)}・ORIGINAL RECORD</p><h3>${escapeHtml(record.time)}｜${escapeHtml(resident.id)} ${escapeHtml(resident.name)}・${escapeHtml(categoryMeta[record.category].title)}</h3><p>登錄人員：${escapeHtml(staff.name)}（${escapeHtml(staff.role)}）</p></div><span class="status-chip ${record.status}">${statusLabel(record.status)}</span></div><div class="original-record"><b>原始輸入（唯讀）</b><p>${escapeHtml(summary(record))}</p></div>${record.reviewNote ? `<p class="existing-review-note"><b>既有覆核附註：</b>${escapeHtml(record.reviewNote)}</p>` : ""}${record.status === "pending" ? `<form class="review-form" data-review-form="${record.id}"><label>人工覆核附註（選填）<input name="reviewNote" maxlength="160" placeholder="例如：已核對紙本量測單；請於交班時補填數值" /></label><div><button type="button" class="outline-button" data-keep-pending="${record.id}">保留待確認</button><button class="save-button" type="submit">確認此筆紀錄</button></div></form>` : `<p class="reviewed-text">✓ 已由人工確認；原始輸入與覆核軌跡均已保留。</p>`}</article>`; }).join("") : `<article class="panel"><p class="empty-state">沒有符合篩選條件的紀錄。</p></article>`;
  all("[data-review-form]").forEach(form => form.addEventListener("submit", event => { event.preventDefault(); confirmRecord(form.dataset.reviewForm, new FormData(form).get("reviewNote").trim()); }));
  all("[data-keep-pending]").forEach(button => button.addEventListener("click", () => showToast("此筆紀錄維持待確認狀態，原始內容已保存。")));
}

function renderStaff() { byId("staffList").innerHTML = state.staff.map(person => `<article class="panel staff-card ${person.id === state.currentStaffId ? "current" : ""}"><div class="staff-card-top"><span class="avatar">${escapeHtml(person.name.charAt(0))}</span><div><h3>${escapeHtml(person.name)}</h3><p>帳號：${escapeHtml(person.id)}</p></div></div><span class="role-badge">${escapeHtml(person.role)}</span><ul>${person.rights.map(right => `<li>${escapeHtml(right)}</li>`).join("")}</ul>${person.id === state.currentStaffId ? `<p class="current-user">✓ 目前登入身分</p>` : `<button class="secondary-button" data-login="${person.id}">切換為此身分</button>`}</article>`).join(""); all("[data-login]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.login, `已切換為 ${staffById(button.dataset.login).name}（${staffById(button.dataset.login).role}）。`))); }

function renderAll() { renderStaffIdentity(); renderRoleDashboard(); renderDashboard(); renderResidents(); renderRecordWorkspace(); renderReports(); renderReviewManagement(); renderStaff(); }
function confirmRecord(id, note) { const record = recordById(id); if (!record) return; record.status = "confirmed"; record.reviewNote = note || record.reviewNote; saveState(); renderAll(); showToast("已完成人工確認，紀錄現在可納入正式日報。"); }
function resolveResidentInput(value) { const text = String(value || "").trim().toLowerCase(); return state.residents.find(resident => [resident.id, resident.name, `${resident.id}｜${resident.name}`].some(item => item.toLowerCase() === text)) || state.residents.find(resident => `${resident.id}${resident.name}`.toLowerCase().includes(text)); }

function submitCareRecord(event) {
  event.preventDefault(); const form = event.currentTarget; const formData = new FormData(form); const resident = resolveResidentInput(byId("recordResidentSearch").value); if (!resident) { showToast("請從清單選擇有效的長者姓名或編號。"); return; }
  const values = {}; categoryMeta[state.activeCategory].fields.forEach(([key]) => { if (key !== "note") values[key] = String(formData.get(key) || "").trim(); }); const record = { id: `R${Date.now()}`, residentId: resident.id, staffId: state.currentStaffId, time: formData.get("time"), category: state.activeCategory, values, note: String(formData.get("note") || "").trim(), status: "pending", reviewNote: "" };
  const continuous = byId("continueEntry").checked; state.records.push(record); state.selectedResidentId = resident.id; state.reportResidentId = resident.id; saveState();
  form.reset(); byId("recordTime").value = "15:00"; renderAll(); showToast("原始紀錄已保存，並建立一筆待人工確認項目。");
  if (continuous) { const currentIndex = state.residents.findIndex(item => item.id === resident.id); state.selectedResidentId = state.residents[(currentIndex + 1) % state.residents.length].id; saveState(); renderAll(); byId("continueEntry").checked = true; showToast(`已保存，準備為 ${residentById(state.selectedResidentId).id} 連續新增同類紀錄。`); } else navigate("dashboard");
}

function submitResident(event) {
  event.preventDefault(); const formData = new FormData(event.currentTarget); const ids = state.residents.map(resident => Number(resident.id.slice(1))).filter(Number.isFinite); const id = `L${String(Math.max(0, ...ids) + 1).padStart(2, "0")}`; const dailyPlan = all("[name='dailyPlan']:checked").map(input => input.value);
  state.residents.push({ id, name: String(formData.get("name")).trim(), gender: formData.get("gender"), birth: String(formData.get("birth")).trim(), contact: String(formData.get("contact")).trim(), notice: String(formData.get("notice")).trim(), dailyPlan }); state.selectedResidentId = id; state.reportResidentId = id; saveState(); event.currentTarget.reset(); byId("residentFormPanel").classList.add("hidden"); renderAll(); showToast(`${id} 已建立長者基本檔案與每日照護計畫。`);
}

function renderPlanOptions() { byId("residentPlanOptions").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => `<label><input type="checkbox" name="dailyPlan" value="${key}" ${defaultPlan.includes(key) ? "checked" : ""} /> ${meta.icon} ${meta.title}</label>`).join(""); }
function downloadIndividualReport() { const resident = residentById(state.reportResidentId); const records = recordsFor(resident.id); const lines = [`CARE FLOW｜${resident.id} ${resident.name} 一日照護報告`, "日期：115 年 12 月 19 日", "", "【資料完整性檢查】"]; Object.entries(categoryMeta).forEach(([key, meta]) => lines.push(`${meta.title}：${statusCopy(planFor(resident).includes(key) ? categoryStatus(resident.id, key) : "notApplicable")}`)); lines.push(""); Object.entries(categoryMeta).forEach(([key, meta]) => { lines.push(`【${meta.title}】`); const items = records.filter(record => record.category === key); if (!items.length) lines.push(planFor(resident).includes(key) ? "尚未登錄（不代表照護工作未完成）" : "不適用"); else items.forEach(record => lines.push(`${record.time} ${summary(record)}（${staffById(record.staffId).name} 登錄・${statusLabel(record.status)}）`)); lines.push(""); }); const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${resident.id}_${resident.name}_每日照護報告.txt`; link.click(); URL.revokeObjectURL(link.href); showToast("已下載個別長者一日照護報告。 "); }

all(".nav-item, .mobile-nav-item").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view))); all("[data-go]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.go)));
byId("logoutButton").addEventListener("click", signOut);
byId("residentSearch").addEventListener("input", renderResidents); byId("openResidentForm").addEventListener("click", () => { renderPlanOptions(); byId("residentFormPanel").classList.remove("hidden"); }); byId("closeResidentForm").addEventListener("click", () => byId("residentFormPanel").classList.add("hidden")); byId("residentForm").addEventListener("submit", submitResident);
byId("careRecordForm").addEventListener("submit", submitCareRecord); byId("recordResidentSearch").addEventListener("change", event => { const resident = resolveResidentInput(event.target.value); if (resident) { state.selectedResidentId = resident.id; byId("recordResident").value = resident.id; saveState(); renderRecordWorkspace(); } });
byId("reportResident").addEventListener("change", event => { state.reportResidentId = event.target.value; saveState(); renderReports(); }); all("[data-report]").forEach(button => button.addEventListener("click", () => { all(".report-switch").forEach(item => item.classList.toggle("active", item === button)); all(".report-panel").forEach(panel => panel.classList.toggle("active", panel.id === `${button.dataset.report}Report`)); })); byId("downloadReport").addEventListener("click", downloadIndividualReport);
byId("reviewFilter").addEventListener("change", event => { state.reviewFilter = event.target.value; saveState(); renderReviewManagement(); }); byId("reviewResidentFilter").addEventListener("change", event => { state.reviewResidentFilter = event.target.value; saveState(); renderReviewManagement(); });
byId("helpButton").addEventListener("click", () => byId("modalBackdrop").classList.remove("hidden")); byId("modalClose").addEventListener("click", () => byId("modalBackdrop").classList.add("hidden")); byId("modalBackdrop").addEventListener("click", event => { if (event.target === byId("modalBackdrop")) byId("modalBackdrop").classList.add("hidden"); });

renderAll();
renderLoginGate();
