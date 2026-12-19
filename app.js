const STORAGE_KEY = "care-flow-demo-state-v3";

const categoryMeta = {
  vital: { icon: "⌁", title: "生命徵象", subtitle: "血壓、脈搏、體溫", message: "以下為生命徵象表單示意。未量測的數值請留白，系統會在報告中顯示未記錄。", fields: [
    ["systolic", "收縮壓（mmHg）", "number", "例如：128"], ["diastolic", "舒張壓（mmHg）", "number", "例如：76"], ["pulse", "脈搏（次／分鐘）", "number", "例如：72"], ["temperature", "體溫（°C）", "number", "例如：36.5"], ["oxygen", "血氧（%）", "number", "例如：98"], ["glucose", "血糖（mg/dL）", "number", "依醫囑選填"], ["note", "照護備註", "textarea", "例如：量測時精神穩定。", "full"]] },
  io: { icon: "◒", title: "出入量與排泄", subtitle: "飲水、排尿、排便", message: "紀錄觀察到的實際狀況；數量不明時請使用備註說明，請勿猜測補填。", fields: [
    ["water", "飲水量（mL）", "number", "例如：250"], ["urine", "排尿狀況／次數", "text", "例如：1 次，淡黃"], ["stool", "排便狀況／型態", "text", "例如：無／1 次，成形"], ["diaper", "尿布／失禁處理", "select", "", "", ["未使用", "已更換", "失禁處理", "未記錄"]], ["note", "照護備註", "textarea", "例如：已補充溫開水。", "full"]] },
  meal: { icon: "♜", title: "進食與吞嚥", subtitle: "餐食、攝取量、吞嚥", message: "請記錄實際攝取比例與吞嚥觀察。若未發生嗆咳，請選擇「無」。", fields: [
    ["meal", "餐別", "select", "", "", ["早餐", "午餐", "點心", "晚餐"]], ["intake", "攝取比例", "select", "", "", ["全數", "九成", "八成", "五成", "未進食"]], ["thickener", "增稠劑", "select", "", "", ["未使用", "已使用", "未記錄"]], ["swallow", "吞嚥／嗆咳狀況", "select", "", "", ["無嗆咳", "有嗆咳", "進食困難", "未記錄"]], ["note", "照護備註", "textarea", "例如：進食速度正常，已完成口腔清潔。", "full"]] },
  attendance: { icon: "▣", title: "出席與接送", subtitle: "入托、離托、交通車", message: "簽到、簽退與接送可分次登錄；不同時間將各自保留，不會互相覆蓋。", fields: [
    ["event", "紀錄類型", "select", "", "", ["入托簽到", "離托簽退", "上交通車", "下交通車"]], ["transport", "搭乘／接送狀態", "select", "", "", ["正常", "家屬接送", "交通車搭乘", "異常待確認"]], ["companion", "接送人員／家屬", "text", "例如：女兒王○○"], ["note", "照護備註", "textarea", "例如：精神狀態良好，已完成交接。", "full"]] },
  medication: { icon: "◇", title: "用藥配合", subtitle: "配合情形、觀察反應", message: "此區僅紀錄服藥配合與觀察反應；實際給藥與專業評估須由符合機構規範的人員確認。", fields: [
    ["compliance", "配合情形", "select", "", "", ["已配合", "拒服", "漏服", "待護理確認"]], ["reason", "拒服／漏服原因", "text", "沒有請留白"], ["reaction", "服藥後觀察", "text", "例如：精神穩定，無不適主訴"], ["note", "照護備註", "textarea", "輸入實際觀察內容，不輸入醫療判斷。", "full"]] },
  activity: { icon: "♧", title: "活動與情緒", subtitle: "活動、認知、情緒表現", message: "可記錄體適能、認知訓練與團體活動的參與度，以及實際觀察到的情緒表現。", fields: [
    ["activity", "活動名稱", "text", "例如：團體認知訓練"], ["duration", "參與時間（分鐘）", "number", "例如：15"], ["participation", "參與度", "select", "", "", ["主動參與", "在引導下參與", "部分參與", "未參與"]], ["emotion", "情緒／精神表現", "select", "", "", ["穩定", "愉悅", "焦躁", "低落", "需持續觀察"]], ["note", "照護備註", "textarea", "例如：能配合指令並與同儕互動。", "full"]] },
  safety: { icon: "⌑", title: "皮膚與安全", subtitle: "皮膚、步態、事件處理", message: "請記錄已觀察到的皮膚、步態與安全事件。重大異常仍須依中心流程通報與處理。", fields: [
    ["skin", "皮膚狀況", "text", "例如：薦骨處無紅腫"], ["gait", "步態／跌倒風險", "select", "", "", ["步態穩定", "需攙扶", "高跌倒風險", "未觀察"]], ["event", "安全事件", "select", "", "", ["無", "差點跌倒", "跌倒", "衝突／其他事件"]], ["action", "處理／通報情形", "text", "例如：已通知護理師"], ["note", "照護備註", "textarea", "例如：加強行走時陪同。", "full"]] }
};

const initialState = {
  currentStaffId: "S01",
  selectedResidentId: "L01",
  reportResidentId: "L01",
  activeCategory: "vital",
  staff: [
    { id: "S01", name: "王小安", role: "照服員", rights: ["新增日常照護紀錄", "查詢授權長者資料", "送出待確認紀錄"] },
    { id: "S02", name: "陳小美", role: "照服員", rights: ["新增日常照護紀錄", "查詢授權長者資料", "送出待確認紀錄"] },
    { id: "S03", name: "李明哲", role: "行政人員", rights: ["查詢中心每日總報告", "彙整確認狀態", "依權限查看個別日報"] },
    { id: "N01", name: "林怡君", role: "護理人員", rights: ["查詢照護紀錄", "確認護理相關項目", "依規範處理用藥資訊"] }
  ],
  residents: [
    { id: "L01", name: "王OO", gender: "女性", birth: "民國 34 年", contact: "王○○／09xx-xxx-xxx", notice: "吞嚥時須注意；行走時建議陪同。" },
    { id: "L02", name: "李OO", gender: "女性", birth: "民國 39 年", contact: "李○○／09xx-xxx-xxx", notice: "無已知食物過敏。" },
    { id: "L03", name: "陳OO", gender: "男性", birth: "民國 32 年", contact: "陳○○／09xx-xxx-xxx", notice: "步態不穩，外出活動時須留意跌倒風險。" }
  ],
  records: [
    { id: "R01", residentId: "L01", staffId: "S01", time: "09:00", category: "attendance", values: { event: "入托簽到", transport: "交通車搭乘", companion: "" }, note: "已完成簽到，精神狀態穩定。", status: "confirmed" },
    { id: "R02", residentId: "L01", staffId: "S01", time: "09:10", category: "vital", values: { systolic: "128", diastolic: "76", pulse: "72", temperature: "36.5", oxygen: "", glucose: "" }, note: "到班後量測，精神穩定。", status: "confirmed" },
    { id: "R03", residentId: "L01", staffId: "S02", time: "10:20", category: "activity", values: { activity: "團體認知訓練", duration: "15", participation: "主動參與", emotion: "愉悅" }, note: "能與同儕互動。", status: "confirmed" },
    { id: "R04", residentId: "L02", staffId: "S02", time: "12:05", category: "meal", values: { meal: "午餐", intake: "八成", thickener: "未使用", swallow: "無嗆咳" }, note: "進食順利。", status: "confirmed" },
    { id: "R05", residentId: "L03", staffId: "S01", time: "13:40", category: "safety", values: { skin: "無明顯紅腫", gait: "需攙扶", event: "無", action: "" }, note: "行走時已由照服員陪同。", status: "confirmed" },
    { id: "R06", residentId: "L01", staffId: "S01", time: "14:30", category: "vital", values: { systolic: "", diastolic: "", pulse: "", temperature: "", oxygen: "", glucose: "" }, note: "已再次量測，但原始紀錄尚未填入數值。", status: "pending" }
  ]
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function loadState() { try { return { ...clone(initialState), ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; } catch { return clone(initialState); } }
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
const formatId = value => value.replace(/^L/, "L");

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function showToast(message) { const toast = byId("toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2900); }
function statusLabel(status) { return status === "confirmed" ? "已確認" : "待確認"; }

function summary(record) {
  const v = record.values || {}; const note = record.note ? `；${record.note}` : "";
  if (record.category === "vital") {
    const parts = []; if (v.systolic || v.diastolic) parts.push(`血壓 ${v.systolic || "?"}/${v.diastolic || "?"} mmHg`); if (v.pulse) parts.push(`脈搏 ${v.pulse} 次／分`); if (v.temperature) parts.push(`體溫 ${v.temperature} °C`); if (v.oxygen) parts.push(`血氧 ${v.oxygen}%`); if (v.glucose) parts.push(`血糖 ${v.glucose} mg/dL`);
    return (parts.length ? parts.join("，") : "生命徵象數值未記錄") + note;
  }
  if (record.category === "io") return `飲水 ${v.water ? `${v.water} mL` : "未記錄"}；排尿 ${v.urine || "未記錄"}；排便 ${v.stool || "未記錄"}` + note;
  if (record.category === "meal") return `${v.meal || "餐食"}攝取 ${v.intake || "未記錄"}；${v.thickener || "增稠劑未記錄"}；${v.swallow || "吞嚥狀況未記錄"}` + note;
  if (record.category === "attendance") return `${v.event || "出席紀錄"}；${v.transport || "接送狀態未記錄"}${v.companion ? `；${v.companion}` : ""}` + note;
  if (record.category === "medication") return `用藥配合：${v.compliance || "未記錄"}${v.reason ? `；原因：${v.reason}` : ""}${v.reaction ? `；觀察：${v.reaction}` : ""}` + note;
  if (record.category === "activity") return `${v.activity || "活動未記錄"}${v.duration ? `，參與 ${v.duration} 分鐘` : ""}；${v.participation || "參與度未記錄"}；情緒：${v.emotion || "未記錄"}` + note;
  return `皮膚：${v.skin || "未記錄"}；步態：${v.gait || "未記錄"}；事件：${v.event || "未記錄"}${v.action ? `；處理：${v.action}` : ""}` + note;
}

function navigate(viewId) {
  all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  all(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const titles = { dashboard: "今日照護總覽", residents: "長者管理", record: "新增照護紀錄", reports: "照護報告", staff: "人員與權限" };
  byId("pageTitle").textContent = titles[viewId];
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStaffSwitcher() {
  byId("staffSwitcher").innerHTML = state.staff.map(person => `<option value="${person.id}" ${person.id === state.currentStaffId ? "selected" : ""}>${escapeHtml(person.name)}｜${escapeHtml(person.role)}</option>`).join("");
}

function renderDashboard() {
  const usedStaff = new Set(state.records.map(record => record.staffId)).size;
  const pending = state.records.filter(record => record.status === "pending");
  const vitalResidents = new Set(state.records.filter(record => record.category === "vital" && (record.values.systolic || record.values.pulse || record.values.temperature)).map(record => record.residentId)).size;
  byId("residentCount").textContent = state.residents.length;
  byId("recordCount").textContent = state.records.length;
  byId("pendingCount").textContent = pending.length;
  byId("staffCount").textContent = usedStaff;
  byId("reviewBadge").textContent = pending.length;
  byId("vitalRecorded").textContent = vitalResidents;

  byId("statusBars").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => {
    const count = state.records.filter(record => record.category === key).length; const percent = Math.min(100, count * 32);
    return `<div class="status-row"><span>${meta.title}</span><div class="status-bar"><i style="width:${percent}%"></i></div><strong>${count} 筆</strong></div>`;
  }).join("");
  byId("vitalLegend").innerHTML = `<li><i class="legend-dot"></i>已量測 ${vitalResidents} 位</li><li><i class="legend-dot alt"></i>本日長者 ${state.residents.length} 位</li><li><i class="legend-dot amber"></i>待確認 ${pending.filter(record => record.category === "vital").length} 筆</li><li><i class="legend-dot grey"></i>未量測 ${Math.max(0, state.residents.length - vitalResidents)} 位</li>`;
  byId("dashboardTimeline").innerHTML = orderedRecords().slice(0, 4).map(record => {
    const resident = residentById(record.residentId); const meta = categoryMeta[record.category];
    return `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(resident.id)}・${escapeHtml(meta.title)}</b><p>${escapeHtml(summary(record))}</p></div></li>`;
  }).join("");
  byId("reviewQueue").innerHTML = pending.length ? pending.slice(0, 4).map(record => {
    const resident = residentById(record.residentId); const meta = categoryMeta[record.category];
    return `<div class="review-item"><span>${meta.icon}</span><div><b>${escapeHtml(resident.id)}・${escapeHtml(meta.title)}</b><small>${escapeHtml(record.time)}・${escapeHtml(staffById(record.staffId).name)} 登錄</small></div><button class="confirm-button" data-confirm="${record.id}">確認</button></div>`;
  }).join("") : `<p class="empty-state">今日沒有待確認事項。</p>`;
  all("[data-confirm]").forEach(button => button.addEventListener("click", () => confirmRecord(button.dataset.confirm)));
}

function renderResidents() {
  const query = byId("residentSearch").value.trim().toLowerCase();
  const residents = state.residents.filter(resident => `${resident.id}${resident.name}`.toLowerCase().includes(query));
  byId("residentList").innerHTML = residents.length ? residents.map(resident => `<button class="resident-row ${resident.id === state.selectedResidentId ? "selected" : ""}" data-resident="${resident.id}"><span class="avatar">${escapeHtml(resident.name.charAt(0))}</span><span><b>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</b><small>${escapeHtml(resident.gender)}・${escapeHtml(resident.birth || "生日未記錄")}</small></span><em>${recordsFor(resident.id).length} 筆</em></button>`).join("") : `<p class="empty-state">找不到符合的長者。</p>`;
  const resident = residentById(state.selectedResidentId) || state.residents[0];
  if (!resident) return;
  const records = recordsFor(resident.id);
  const info = [["性別", resident.gender], ["生日", resident.birth || "未記錄"], ["緊急聯絡人", resident.contact || "未記錄"]].map(([label, value]) => `<div class="info-cell"><span>${label}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const history = records.length ? records.slice().reverse().map(record => `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(categoryMeta[record.category].title)} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span></b><p>${escapeHtml(summary(record))}<br><small>登錄：${escapeHtml(staffById(record.staffId).name)}</small></p></div></li>`).join("") : `<p class="empty-state">今日尚未有照護紀錄。</p>`;
  byId("residentProfile").innerHTML = `<div class="profile-top"><span class="profile-avatar">${escapeHtml(resident.name.charAt(0))}</span><div><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</h3><p>個人照護檔案・今日 ${records.length} 筆紀錄</p></div><div class="profile-actions"><button class="secondary-button" data-profile-report="${resident.id}">查看日報</button></div></div><div class="profile-info">${info}</div><div class="notice-box"><b>照護注意事項：</b>${escapeHtml(resident.notice || "未記錄")}</div><h4 class="profile-timeline-title">今日照護時間軸</h4><ol class="timeline">${history}</ol>`;
  all("[data-resident]").forEach(button => button.addEventListener("click", () => { state.selectedResidentId = button.dataset.resident; state.reportResidentId = button.dataset.resident; saveState(); renderAll(); }));
  all("[data-profile-report]").forEach(button => button.addEventListener("click", () => { state.reportResidentId = button.dataset.profileReport; saveState(); navigate("reports"); }));
}

function fieldHtml(field) {
  const [key, label, type, placeholder, width, options] = field; const classes = ["field-card", width || ""].join(" ");
  let control = "";
  if (type === "select") control = `<select name="${key}">${options.map(option => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join("")}</select>`;
  else if (type === "textarea") control = `<textarea name="${key}" rows="3" placeholder="${escapeHtml(placeholder)}"></textarea>`;
  else control = `<input type="${type}" name="${key}" placeholder="${escapeHtml(placeholder)}" ${type === "number" ? "min=\"0\" step=\"any\"" : ""} />`;
  return `<div class="${classes}"><label for="field-${key}">${escapeHtml(label)}</label>${control}</div>`;
}

function renderRecordWorkspace() {
  const selected = state.selectedResidentId;
  byId("recordResident").innerHTML = state.residents.map(resident => `<option value="${resident.id}" ${resident.id === selected ? "selected" : ""}>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</option>`).join("");
  const staff = currentStaff(); byId("currentStaffName").textContent = staff.name; byId("currentStaffRole").textContent = staff.role;
  if (!byId("recordTime").value) byId("recordTime").value = "15:00";
  byId("categoryGrid").innerHTML = Object.entries(categoryMeta).map(([key, meta]) => `<button type="button" class="category-button ${key === state.activeCategory ? "active" : ""}" data-category="${key}"><span class="category-icon">${meta.icon}</span><span><b>${meta.title}</b><small>${meta.subtitle}</small></span></button>`).join("");
  const meta = categoryMeta[state.activeCategory]; byId("dynamicFields").innerHTML = meta.fields.map(fieldHtml).join(""); byId("categoryMessage").textContent = meta.message; byId("categoryMessage").className = `form-message ${state.activeCategory === "medication" ? "medication" : ""}`;
  all("[data-category]").forEach(button => button.addEventListener("click", () => { state.activeCategory = button.dataset.category; saveState(); renderRecordWorkspace(); }));
}

function renderReports() {
  const selected = state.reportResidentId;
  byId("reportResident").innerHTML = state.residents.map(resident => `<option value="${resident.id}" ${resident.id === selected ? "selected" : ""}>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</option>`).join("");
  state.reportResidentId = selected || state.residents[0]?.id;
  const resident = residentById(state.reportResidentId); if (!resident) return;
  byId("individualReportName").textContent = `${resident.id}・${resident.name}`;
  const records = recordsFor(resident.id); const pending = records.filter(record => record.status === "pending").length;
  const reportSections = Object.entries(categoryMeta).map(([key, meta]) => {
    const items = records.filter(record => record.category === key);
    const content = items.length ? `<ul>${items.map(record => `<li><b>${escapeHtml(record.time)}</b>　${escapeHtml(summary(record))} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span><br><small>登錄人員：${escapeHtml(staffById(record.staffId).name)}</small></li>`).join("")}</ul>` : `<p class="not-recorded">未記錄</p>`;
    return `<section class="report-section"><h4>${meta.icon} ${meta.title}</h4>${content}</section>`;
  }).join("");
  const staffChips = [...new Set(records.map(record => record.staffId))].map(id => `<span class="staff-chip">${escapeHtml(staffById(id).name)}・${escapeHtml(staffById(id).role)}</span>`).join("") || `<span class="staff-chip">尚無登錄人員</span>`;
  byId("dailyReport").innerHTML = `<div class="report-head"><div><p class="section-label">DAILY CARE REPORT</p><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)} 一日照護報告</h3><p>日期：115 年 12 月 19 日　｜　共 ${records.length} 筆紀錄</p></div><span class="status-chip ${pending ? "pending" : "confirmed"}">${pending ? `${pending} 筆待確認` : "已完成確認"}</span></div>${reportSections}<section class="report-section"><h4>♧ 紀錄人員及覆核狀態</h4><div class="report-staff">${staffChips}</div></section>`;

  const countBy = key => state.records.filter(record => record.category === key).length;
  byId("centerStats").innerHTML = `<div class="center-stat"><strong>${state.residents.length}</strong><span>今日服務長者</span></div><div class="center-stat"><strong>${state.records.length}</strong><span>累計照護紀錄</span></div><div class="center-stat"><strong>${state.records.filter(record => record.status === "pending").length}</strong><span>待人工確認</span></div><div class="center-stat"><strong>${countBy("safety")}</strong><span>安全觀察紀錄</span></div>`;
  byId("centerResidentRows").innerHTML = state.residents.map(person => { const personRecords = recordsFor(person.id); const attendance = personRecords.some(record => record.category === "attendance"); return `<div class="center-row"><div><b>${escapeHtml(person.id)}｜${escapeHtml(person.name)}</b><span>　${attendance ? "已出席紀錄" : "出席未記錄"}</span></div><span>${personRecords.length} 筆紀錄</span></div>`; }).join("");
  const alerts = state.records.filter(record => record.status === "pending");
  byId("centerAlerts").innerHTML = alerts.length ? alerts.map(record => `<div class="center-row"><div><b>${escapeHtml(residentById(record.residentId).id)}・${escapeHtml(categoryMeta[record.category].title)}</b><span>　${escapeHtml(record.time)}</span></div><span>待確認</span></div>`).join("") : `<p class="empty-state">今日沒有待確認事項。</p>`;
}

function renderStaff() {
  byId("staffList").innerHTML = state.staff.map(person => `<article class="panel staff-card ${person.id === state.currentStaffId ? "current" : ""}"><div class="staff-card-top"><span class="avatar">${escapeHtml(person.name.charAt(0))}</span><div><h3>${escapeHtml(person.name)}</h3><p>帳號：${escapeHtml(person.id)}</p></div></div><span class="role-badge">${escapeHtml(person.role)}</span><ul>${person.rights.map(right => `<li>${escapeHtml(right)}</li>`).join("")}</ul>${person.id === state.currentStaffId ? `<p class="current-user">✓ 目前登入身分</p>` : `<button class="secondary-button" data-login="${person.id}">以此身分登入</button>`}</article>`).join("");
  all("[data-login]").forEach(button => button.addEventListener("click", () => { state.currentStaffId = button.dataset.login; saveState(); renderAll(); showToast(`已切換為 ${currentStaff().name}（${currentStaff().role}）。`); }));
}

function renderAll() { renderStaffSwitcher(); renderDashboard(); renderResidents(); renderRecordWorkspace(); renderReports(); renderStaff(); }

function confirmRecord(id) { const record = recordById(id); if (!record) return; record.status = "confirmed"; saveState(); renderAll(); showToast("已完成人工確認，紀錄現在可納入正式日報。"); }

function submitCareRecord(event) {
  event.preventDefault(); const form = event.currentTarget; const formData = new FormData(form); const values = {};
  categoryMeta[state.activeCategory].fields.forEach(([key]) => { if (key !== "note") values[key] = String(formData.get(key) || "").trim(); });
  const record = { id: `R${Date.now()}`, residentId: formData.get("resident"), staffId: state.currentStaffId, time: formData.get("time"), category: state.activeCategory, values, note: String(formData.get("note") || "").trim(), status: "pending" };
  state.records.push(record); state.selectedResidentId = record.residentId; state.reportResidentId = record.residentId; saveState(); form.reset(); byId("recordTime").value = "15:00"; renderAll(); showToast("原始紀錄已保存，並建立一筆待人工確認項目。"); navigate("dashboard");
}

function submitResident(event) {
  event.preventDefault(); const formData = new FormData(event.currentTarget); const existingIds = state.residents.map(resident => Number(resident.id.slice(1))).filter(Number.isFinite); const id = `L${String(Math.max(0, ...existingIds) + 1).padStart(2, "0")}`;
  state.residents.push({ id, name: String(formData.get("name")).trim(), gender: formData.get("gender"), birth: String(formData.get("birth")).trim(), contact: String(formData.get("contact")).trim(), notice: String(formData.get("notice")).trim() }); state.selectedResidentId = id; state.reportResidentId = id; saveState(); event.currentTarget.reset(); byId("residentFormPanel").classList.add("hidden"); renderAll(); showToast(`${id} 已建立長者基本檔案。`);
}

function downloadIndividualReport() {
  const resident = residentById(state.reportResidentId); const records = recordsFor(resident.id); const lines = [`CARE FLOW｜${resident.id} ${resident.name} 一日照護報告`, "日期：115 年 12 月 19 日", ""];
  Object.entries(categoryMeta).forEach(([key, meta]) => { lines.push(`【${meta.title}】`); const items = records.filter(record => record.category === key); if (!items.length) lines.push("未記錄"); else items.forEach(record => lines.push(`${record.time} ${summary(record)}（${staffById(record.staffId).name} 登錄・${statusLabel(record.status)}）`)); lines.push(""); });
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }); const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `${resident.id}_${resident.name}_每日照護報告.txt`; link.click(); URL.revokeObjectURL(link.href); showToast("已下載個別長者一日照護報告。 ");
}

all(".nav-item").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view)));
all("[data-go]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.go)));
byId("staffSwitcher").addEventListener("change", event => { state.currentStaffId = event.target.value; saveState(); renderAll(); showToast(`已切換為 ${currentStaff().name}（${currentStaff().role}）。`); });
byId("residentSearch").addEventListener("input", renderResidents);
byId("openResidentForm").addEventListener("click", () => byId("residentFormPanel").classList.remove("hidden"));
byId("closeResidentForm").addEventListener("click", () => byId("residentFormPanel").classList.add("hidden"));
byId("residentForm").addEventListener("submit", submitResident);
byId("careRecordForm").addEventListener("submit", submitCareRecord);
byId("recordResident").addEventListener("change", event => { state.selectedResidentId = event.target.value; saveState(); });
byId("reportResident").addEventListener("change", event => { state.reportResidentId = event.target.value; saveState(); renderReports(); });
all("[data-report]").forEach(button => button.addEventListener("click", () => { all(".report-switch").forEach(item => item.classList.toggle("active", item === button)); all(".report-panel").forEach(panel => panel.classList.toggle("active", panel.id === `${button.dataset.report}Report`)); }));
byId("downloadReport").addEventListener("click", downloadIndividualReport);
byId("helpButton").addEventListener("click", () => byId("modalBackdrop").classList.remove("hidden"));
byId("modalClose").addEventListener("click", () => byId("modalBackdrop").classList.add("hidden"));
byId("modalBackdrop").addEventListener("click", event => { if (event.target === byId("modalBackdrop")) byId("modalBackdrop").classList.add("hidden"); });

renderAll();
