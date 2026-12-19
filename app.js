const initialRecords = [
  { id: "R-0910", time: "09:10", resident: "L01", type: "到班與量測", text: "L01 到班，血壓 128/76 mmHg，照服員已記錄。", source: "紙本量測單", sourceClass: "paper", fields: { "服務對象": "L01", "事件": "到班／血壓量測", "血壓": "128 / 76 mmHg", "紀錄時間": "09:10" }, state: "正常" },
  { id: "R-1020", time: "10:20", resident: "L01", type: "活動參與", text: "L01 參與團體活動 15 分鐘，照服員另寫在活動表。", source: "活動表", sourceClass: "activity", fields: { "服務對象": "L01", "事件": "團體活動", "參與時間": "15 分鐘", "紀錄時間": "10:20" }, state: "正常" },
  { id: "R-1205-P", time: "12:05", resident: "L02", type: "午餐紀錄", text: "L02 午餐約吃八成，紙本有相同紀錄。", source: "紙本餐食單", sourceClass: "paper", fields: { "服務對象": "L02", "事件": "午餐", "攝取量": "約八成", "紀錄時間": "12:05" }, state: "重複候選" },
  { id: "R-1205-S", time: "12:05", resident: "L02", type: "午餐紀錄", text: "L02 午餐約吃八成，系統有相同紀錄。", source: "既有系統", sourceClass: "system", fields: { "服務對象": "L02", "事件": "午餐", "攝取量": "約八成", "紀錄時間": "12:05" }, state: "重複候選" },
  { id: "R-1430", time: "14:30", resident: "L01", type: "再次量測", text: "L01 再次量測，紀錄尚未填入數值。", source: "紙本量測單", sourceClass: "paper", fields: { "服務對象": "L01", "事件": "再次量測", "血壓": "未填寫", "紀錄時間": "14:30" }, state: "缺漏", humanAddition: null }
];

const reviewItems = [
  { id: "vital", icon: "⌁", title: "確認 L01 09:10 的血壓紀錄", description: "AI 已辨識為到班量測：128/76 mmHg。請核對原始量測單後確認。", sources: ["R-0910"], action: "confirm", status: "pending", preview: "09:10 到班，血壓 128/76 mmHg。" },
  { id: "activity", icon: "↗", title: "確認 L01 的活動參與", description: "活動表顯示 L01 於 10:20 參與團體活動 15 分鐘；建議納入當日服務紀錄。", sources: ["R-1020"], action: "confirm", status: "pending", preview: "10:20 參與團體活動 15 分鐘。" },
  { id: "duplicate", icon: "≋", title: "處理 L02 午餐的重複紀錄", description: "紙本餐食單與既有系統皆記載「午餐約吃八成」。AI 建議合併顯示，但兩份原始來源都會保留。", sources: ["R-1205-P", "R-1205-S"], action: "duplicate", status: "pending", preview: "12:05 午餐攝取約八成。（已核對紙本與系統）" },
  { id: "missing", icon: "!", title: "補登 L01 14:30 的再次量測數值", description: "原始資料只記載「再次量測」，沒有數值。AI 不會推測或沿用上午的血壓；請由第一線人員輸入並確認。", sources: ["R-1430"], action: "manual", status: "pending", preview: "14:30 再次量測：尚待人工補登。", manualValue: "", manualNote: "" }
];

let records = structuredClone(initialRecords);
let reviews = structuredClone(reviewItems);
let selectedRecordId = "R-0910";
let toastTimer;

const byId = id => document.getElementById(id);
const $all = selector => [...document.querySelectorAll(selector)];
const pendingCount = () => reviews.filter(item => item.status === "pending").length;
const completedCount = () => reviews.filter(item => item.status !== "pending").length;
const getRecord = id => records.find(record => record.id === id);
const orderedRecords = () => [...records].sort((a, b) => a.time.localeCompare(b.time));
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);

function sourceLabel(sourceClass) {
  return ({ paper: "紙本", system: "系統", activity: "活動表" })[sourceClass] || "來源";
}

function statusText(item) {
  if (item.status === "confirmed") return "已確認";
  if (item.status === "kept") return "已保留原文";
  return "待覆核";
}

function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function navigate(viewId) {
  $all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  $all(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const names = { dashboard: "今日照護紀錄", source: "原始紀錄", review: "人工覆核", output: "輸出紀錄" };
  byId("pageTitle").textContent = names[viewId];
  if (viewId === "source") renderSource();
  if (viewId === "review") renderReview();
  if (viewId === "output") renderOutput();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderTimeline() {
  byId("timeline").innerHTML = orderedRecords().map(record => {
    const warn = record.state === "缺漏" || record.state === "重複候選";
    return `<li><time>${escapeHtml(record.time)}</time><span class="timeline-dot ${warn ? "warn" : ""}"></span><div class="timeline-entry"><strong>${escapeHtml(record.resident)}・${escapeHtml(record.type)}</strong><span class="source-tag">${escapeHtml(record.source)}</span><br>${escapeHtml(record.text)}</div></li>`;
  }).join("");
}

function renderDashboardAlerts() {
  const items = reviews.filter(item => item.status === "pending" && (item.id === "duplicate" || item.id === "missing" || item.isCustom));
  byId("dashboardAlerts").innerHTML = items.length ? items.map(item => `<div class="alert-card"><div class="alert-symbol">${item.icon}</div><div><h4>${item.title}</h4><p>${item.description}</p></div></div>`).join("") : `<div class="alert-card"><div class="alert-symbol">✓</div><div><h4>今日例外事項已完成</h4><p>可前往「輸出紀錄」建立可查核的當日服務紀錄。</p></div></div>`;
}

function refreshSummary() {
  const complete = completedCount();
  const urgent = reviews.filter(item => item.status === "pending" && (["duplicate", "manual"].includes(item.action) || item.isCustom)).length;
  byId("sourceCount").textContent = records.length;
  byId("attentionCount").textContent = urgent;
  byId("confirmedCount").textContent = complete;
  byId("reviewBadge").textContent = pendingCount();
  renderTimeline();
  renderDashboardAlerts();
}

function renderSource() {
  byId("rawCountChip").textContent = `${records.length} 筆`;
  byId("sourceList").innerHTML = orderedRecords().map(record => `<button class="source-row ${record.id === selectedRecordId ? "selected" : ""}" data-record="${record.id}"><time>${escapeHtml(record.time)}</time><div><strong>${escapeHtml(record.resident)}・${escapeHtml(record.type)}</strong><span>${escapeHtml(record.text)}</span></div><em class="source-state ${record.sourceClass}">${sourceLabel(record.sourceClass)}</em></button>`).join("");
  const record = getRecord(selectedRecordId) || records[0];
  const fieldHtml = Object.entries(record.fields).map(([key, value]) => `<div class="detail-cell"><span>${escapeHtml(key)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
  const addition = record.humanAddition ? `<div class="human-addition"><b>人工覆核補登（獨立於原始資料）</b><br>血壓：${escapeHtml(record.humanAddition.value)} mmHg${record.humanAddition.note ? `<br>備註：${escapeHtml(record.humanAddition.note)}` : ""}</div>` : "";
  byId("sourceDetail").innerHTML = `<p class="detail-id">${escapeHtml(record.id)}・${escapeHtml(record.source)}</p><h3 class="detail-title">${escapeHtml(record.resident)}｜${escapeHtml(record.type)}</h3><p class="section-label">ORIGINAL CONTENT（唯讀保存）</p><div class="raw-block">${escapeHtml(record.text)}</div><div class="detail-grid">${fieldHtml}</div>${addition}<p class="source-protection"><span>⌑</span> 此來源已保留，不能由 AI 修改或覆寫。</p>`;
  $all("[data-record]").forEach(button => button.addEventListener("click", () => { selectedRecordId = button.dataset.record; renderSource(); }));
}

function reviewCard(item) {
  const sourceNames = item.sources.map(id => getRecord(id).source).join("、");
  const isPending = item.status === "pending";
  const stateClass = item.status === "confirmed" ? "confirmed" : item.status === "kept" ? "rejected" : "";
  let actionArea = "";
  if (!isPending) {
    actionArea = `<p class="resolved-text">✓ ${statusText(item)}${item.manualValue ? `：${item.manualValue} mmHg` : ""}。此動作已寫入覆核軌跡。</p>`;
  } else if (item.action === "manual") {
    actionArea = `<form class="manual-form" data-manual-form="${item.id}"><div class="form-field"><label for="value-${item.id}">血壓數值</label><input id="value-${item.id}" required placeholder="例如 126/74" value="${item.manualValue}" /></div><div class="form-field"><label for="note-${item.id}">確認備註（選填）</label><input id="note-${item.id}" placeholder="例如：已依原始量測單補登" value="${item.manualNote}" /></div><button class="save-button" type="submit">補登並確認</button><p class="form-help">系統只會接受由人員輸入的數值，並保留「14:30 再次量測」這筆獨立原始事件。</p></form>`;
  } else if (item.action === "duplicate") {
    actionArea = `<div class="review-actions"><button class="outline-button" data-review-action="keep" data-review-id="${item.id}">保留兩筆分別呈現</button><button class="save-button" data-review-action="confirm" data-review-id="${item.id}">確認合併顯示</button></div>`;
  } else {
    actionArea = `<div class="review-actions"><button class="outline-button" data-review-action="keep" data-review-id="${item.id}">保留原文，暫不採用</button><button class="save-button" data-review-action="confirm" data-review-id="${item.id}">核對無誤，確認採用</button></div>`;
  }
  return `<article class="review-card ${stateClass}"><div class="review-card-top"><div class="review-icon">${item.status === "confirmed" ? "✓" : item.icon}</div><div class="review-copy"><p class="section-label">${item.status === "pending" ? "AI DRAFT・WAITING FOR REVIEW" : "REVIEW COMPLETED"}</p><h4>${escapeHtml(item.title)}</h4><p>${escapeHtml(item.description)}</p><div class="review-meta"><span class="meta-chip">來源：${escapeHtml(sourceNames)}</span>${item.sources.map(id => `<span class="meta-chip">${escapeHtml(id)}</span>`).join("")}</div></div><span class="status-pill ${isPending ? "neutral" : "ready"}">${statusText(item)}</span></div>${actionArea}</article>`;
}

function renderReview() {
  const complete = completedCount();
  byId("progressText").textContent = `已完成 ${complete} / ${reviews.length}`;
  byId("progressBar").style.width = `${(complete / reviews.length) * 100}%`;
  byId("reviewList").innerHTML = reviews.map(reviewCard).join("");
  $all("[data-review-action]").forEach(button => button.addEventListener("click", () => resolveReview(button.dataset.reviewId, button.dataset.reviewAction)));
  $all("[data-manual-form]").forEach(form => form.addEventListener("submit", event => {
    event.preventDefault();
    const item = reviews.find(review => review.id === form.dataset.manualForm);
    const value = byId(`value-${item.id}`).value.trim();
    if (!/^\d{2,3}\s*\/\s*\d{2,3}$/.test(value)) {
      showToast("請以「收縮壓/舒張壓」格式輸入，例如 126/74。");
      return;
    }
    item.manualValue = value.replace(/\s/g, "");
    item.manualNote = byId(`note-${item.id}`).value.trim();
    const raw = getRecord("R-1430");
    raw.humanAddition = { value: item.manualValue, note: item.manualNote };
    raw.state = "已人工補登";
    resolveReview(item.id, "confirm", false);
  }));
}

function resolveReview(id, action, showMessage = true) {
  const item = reviews.find(review => review.id === id);
  item.status = action === "confirm" ? "confirmed" : "kept";
  refreshSummary();
  renderReview();
  if (showMessage) showToast(action === "confirm" ? "已完成確認，並保留覆核軌跡。" : "已保留原文，尚未將 AI 草稿納入正式紀錄。");
}

function previewRows() {
  const confirmed = id => reviews.find(item => item.id === id);
  const vital = confirmed("vital");
  const activity = confirmed("activity");
  const duplicate = confirmed("duplicate");
  const missing = confirmed("missing");
  const row = (title, content, item) => {
    const display = item.status === "pending" ? "待人工覆核，尚不列入正式紀錄。" : item.status === "kept" ? "已保留原文，暫不列入正式紀錄。" : content;
    return `<section class="preview-section"><h4>${escapeHtml(title)}</h4><p class="${item.status === "pending" ? "pending" : ""}">${escapeHtml(display)}</p></section>`;
  };
  const lunch = duplicate.status === "confirmed" ? duplicate.preview : duplicate.status === "kept" ? "12:05 紙本與系統紀錄均保留並分別呈現：午餐攝取約八成。" : duplicate.preview;
  const remeasure = missing.status === "confirmed" ? `14:30 再次量測，血壓 ${missing.manualValue} mmHg。${missing.manualNote ? `（${missing.manualNote}）` : ""}` : missing.preview;
  const addedRows = reviews.filter(item => item.isCustom).map(item => {
    const record = getRecord(item.sources[0]);
    return row(`${record.resident}｜${record.type}`, item.preview, item);
  }).join("");
  return `${row("L01｜到班與量測", vital.preview, vital)}${row("L01｜活動參與", activity.preview, activity)}${row("L02｜午餐", lunch, duplicate)}${row("L01｜下午再次量測", remeasure, missing)}${addedRows}`;
}

function renderOutput() {
  const complete = pendingCount() === 0;
  const status = byId("recordStatus");
  status.textContent = complete ? "可輸出" : `待覆核 ${pendingCount()} 項`;
  status.className = `status-pill ${complete ? "ready" : "neutral"}`;
  byId("exportButton").disabled = !complete;
  byId("recordPreview").innerHTML = `<p class="preview-date">日期：115 年 12 月 19 日　｜　建立狀態：${complete ? "已完成人工覆核" : "草稿，尚不可作為正式照護紀錄"}</p>${previewRows()}`;
  const audit = records.map(record => `<li><b>${record.time}</b>・${record.id}<br>${record.source}原始資料已保存</li>`).join("") + reviews.filter(item => item.status !== "pending").map(item => `<li><b>人工覆核</b><br>${item.title}：${statusText(item)}</li>`).join("");
  byId("auditTrail").innerHTML = audit;
}

function exportRecord() {
  if (pendingCount()) return;
  const approvedEntries = reviews.filter(item => item.status === "confirmed").sort((a, b) => getRecord(a.sources[0]).time.localeCompare(getRecord(b.sources[0]).time)).map(item => {
    const record = getRecord(item.sources[0]);
    if (item.id === "missing") return `${record.time} 再次量測，血壓 ${item.manualValue} mmHg。來源：${record.source}（人工補登並確認）`;
    if (item.id === "duplicate") return `${record.time} 午餐攝取約八成。來源：紙本餐食單、既有系統（已人工覆核）`;
    const summary = item.preview.replace(/[。．.]+$/, "");
    return `${record.resident} ${summary}。來源：${record.source}（已人工確認）`;
  });
  const content = [
    "日照中心｜每日照護紀錄（人工覆核完成）",
    "日期：115 年 12 月 19 日",
    "",
    "已確認紀錄",
    ...approvedEntries,
    "",
    "覆核原則：原始資料保留；AI 僅提供草稿與提示；本紀錄已由第一線人員確認。"
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "1151219_日照中心每日照護紀錄.txt";
  link.click();
  URL.revokeObjectURL(link.href);
  showToast("已下載人工覆核完成的今日照護紀錄。 ");
}

function resetDemo() {
  records = structuredClone(initialRecords);
  reviews = structuredClone(reviewItems);
  selectedRecordId = "R-0910";
  refreshSummary();
  renderSource();
  renderReview();
  renderOutput();
  showToast("示範資料已重設。");
}

function showEntryForm(show) {
  byId("entryCard").classList.toggle("hidden", !show);
  if (show) byId("entryTime").focus();
}

function submitNewRecord(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const time = formData.get("time").trim();
  const resident = formData.get("resident").trim();
  const type = formData.get("type");
  const sourceClass = formData.get("source");
  const text = formData.get("text").trim();
  const note = formData.get("note").trim();
  const sourceMap = { paper: "紙本紀錄單", activity: "活動表", system: "既有系統" };
  const id = `R-${Date.now()}`;
  const fields = { "服務對象": resident, "事件": type, "紀錄時間": time };
  if (note) fields["補充資訊"] = note;
  records.push({ id, time, resident, type, text, source: sourceMap[sourceClass], sourceClass, fields, state: "待人工覆核", humanAddition: null, isCustom: true });
  reviews.push({ id: `review-${id}`, icon: "＋", title: `確認 ${resident} ${time} 的${type}`, description: "由第一線人員新增的原始紀錄。AI 已整理欄位，請核對內容後確認是否納入正式紀錄。", sources: [id], action: "confirm", status: "pending", preview: `${time} ${type}：${text}${note ? `（${note}）` : ""}`, isCustom: true });
  selectedRecordId = id;
  form.reset();
  refreshSummary();
  renderSource();
  renderReview();
  renderOutput();
  showEntryForm(false);
  showToast("原始紀錄已保存，並已建立一筆待人工覆核草稿。 ");
}

$all(".nav-item").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view)));
$all("[data-go]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.go)));
byId("helpButton").addEventListener("click", () => byId("modalBackdrop").classList.remove("hidden"));
byId("showPrinciples").addEventListener("click", () => byId("modalBackdrop").classList.remove("hidden"));
byId("modalClose").addEventListener("click", () => byId("modalBackdrop").classList.add("hidden"));
byId("modalBackdrop").addEventListener("click", event => { if (event.target === byId("modalBackdrop")) byId("modalBackdrop").classList.add("hidden"); });
byId("exportButton").addEventListener("click", exportRecord);
byId("resetDemo").addEventListener("click", resetDemo);
byId("showEntryForm").addEventListener("click", () => showEntryForm(true));
byId("hideEntryForm").addEventListener("click", () => showEntryForm(false));
byId("recordForm").addEventListener("submit", submitNewRecord);

refreshSummary();
renderSource();
renderReview();
renderOutput();
