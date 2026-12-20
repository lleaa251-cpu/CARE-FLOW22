const STORAGE_KEY = "care-flow-demo-state-v5";
const LEGACY_STORAGE_KEY = "care-flow-demo-state-v4";
const MIGRATION_BACKUP_KEY = "care-flow-demo-pre-phase1-backup";
const SCHEMA_VERSION = 6;
let migrationBackup = null, loadedStorageRaw = null;
let storageReadIssue = "", storageWriteIssue = false;
const clinicalCategories = ["vital", "medication", "safety"];

const categoryMeta = {
  vital: { icon: "⌁", title: "生命徵象", subtitle: "血壓、脈搏、體溫", message: "以下為生命徵象表單。未量測或不明的數值請留白，系統會提示待補資料，不會推定已完成量測。", fields: [["systolic", "收縮壓（mmHg）", "number", "例如：128"], ["diastolic", "舒張壓（mmHg）", "number", "例如：76"], ["pulse", "脈搏（次／分鐘）", "number", "例如：72"], ["temperature", "體溫（°C）", "number", "例如：36.5"], ["oxygen", "血氧（%）", "number", "例如：98"], ["glucose", "血糖（mg/dL）", "number", "依醫囑選填"], ["note", "照護備註", "textarea", "例如：量測時精神穩定。", "full"]] },
  io: { icon: "◒", title: "出入量與排泄", subtitle: "飲水、排尿、排便", message: "紀錄實際觀察到的狀況；數量不明時以備註說明，請勿猜測補填。", fields: [["water", "飲水量（mL）", "number", "例如：250"], ["urine", "排尿狀況／次數", "text", "例如：1 次，淡黃"], ["stool", "排便狀況／型態", "text", "例如：無／1 次，成形"], ["diaper", "尿布／失禁處理", "select", "", "", ["未使用", "已更換", "失禁處理", "未記錄"]], ["note", "照護備註", "textarea", "例如：已補充溫開水。", "full"]] },
  meal: { icon: "♜", title: "進食與吞嚥", subtitle: "餐食、攝取量、吞嚥", message: "請記錄實際攝取比例與吞嚥觀察。若未發生嗆咳，請選擇「無嗆咳」。", fields: [["meal", "餐別", "select", "", "", ["早餐", "午餐", "點心", "晚餐"]], ["intake", "攝取比例", "select", "", "", ["全數", "九成", "八成", "七成", "六成", "五成", "四成", "三成", "二成", "一成", "未進食"]], ["thickener", "增稠劑", "select", "", "", ["未使用", "已使用", "未記錄"]], ["swallow", "吞嚥／嗆咳狀況", "select", "", "", ["無嗆咳", "有嗆咳", "進食困難", "未記錄"]], ["note", "照護備註", "textarea", "例如：進食速度正常，已完成口腔清潔。", "full"]] },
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
function todayKey() { return CareCore.dateKey(); }
const currentTime = () => CareCore.clockTime();
const formatDate = date => CareCore.validDate(date) ? new Intl.DateTimeFormat("zh-TW-u-ca-roc", { year:"numeric", month:"long", day:"numeric", timeZone:CareCore.TZ }).format(new Date(date+"T12:00:00+08:00")) : "日期待確認";
const formatTimestamp = value => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat("zh-TW", {timeZone:CareCore.TZ,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(value)) : "未記錄";
const displayTime = time => CareCore.validTime(time) ? time : "時間待確認";
const uid = prefix => prefix + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2));
const toPlan = plan => [...new Set((Array.isArray(plan)?plan:defaultPlan).filter(k=>categoryMeta[k]))];
const issuesFor = record => [...CareCore.validation(record,categoryMeta),...(record.sourceRecheck?[record.sourceRecheck]:[])];
function snapshotRecord(record) { return {residentId:record.residentId,date:record.date,time:record.time,status:record.status,values:clone(record.values||{}),note:record.note||"",reviewNote:record.reviewNote||"",duplicateOf:record.duplicateOf||null,duplicateDecision:record.duplicateDecision||null,duplicateDistinctWith:clone(record.duplicateDistinctWith||[]),sourceRecheck:record.sourceRecheck||null,confirmedBy:record.confirmedBy||null,confirmedAt:record.confirmedAt||null}; }
function markStatus(record, pool, preserveConfirmed=false) {
  record.completenessIssues = issuesFor(record);
  const candidates=CareCore.duplicateCandidates(record,pool).filter(r=>!record.duplicateDistinctWith?.includes(r.id)&&!r.duplicateDistinctWith?.includes(record.id));
  const target=pool.find(r=>r.id===record.duplicateOf);
  const validLink=target && target.status==="confirmed"&&!issuesFor(target).length&&!target.duplicateOf&&CareCore.equivalent(record,target)&&CareCore.primaryContains(target,record);
  const linkedToThis = r => r.duplicateOf===record.id && r.status==="confirmed";
  const unlinkedCandidates=candidates.filter(r=>!linkedToThis(r) && !(validLink && (r.id===target.id || r.duplicateOf===target.id)));
  if (record.duplicateOf && !validLink) { record.previousDuplicateOf=record.duplicateOf; record.duplicateOf=null;record.duplicateDecision=null; }
  record.duplicateWith=unlinkedCandidates.map(r=>r.id);
  record.duplicateStatus=validLink?"linked":unlinkedCandidates.length?"possible":record.duplicateDistinctWith?.length?"distinct":"unchecked";
  record.completenessStatus=record.completenessIssues.length?"missing":"complete";
  if(record.completenessIssues.length) record.status="needs_data";
  else if(unlinkedCandidates.length&&!validLink&&!preserveConfirmed) record.status="suspected_duplicate";
  else if(!preserveConfirmed || record.status!=="confirmed") record.status="pending";
  record.reviewStatus=record.status==="confirmed"?"confirmed":"pending";
  record.statusReason=[...record.completenessIssues,...(record.duplicateStatus==="possible"?["疑似同日、同長者、同類別及時間的重複來源，需人工判定"]:[])].join("；") || (record.status==="confirmed"?"已完成人工核對":"待人工覆核");
  return record.status;
}
function freshState() {
  const fresh=clone(initialState);fresh.schemaVersion=SCHEMA_VERSION;fresh.reportDate=todayKey();fresh.recordDate=todayKey();fresh.reviewDate=todayKey();fresh.reportHistory={};fresh.legacyDrafts={};fresh.rawSources=[];fresh.formDrafts={};fresh.planEvents=[];
  fresh.residents=fresh.residents.map(r=>({...r,dailyPlans:{}}));
  fresh.records=fresh.records.map(r=>({...r,date:todayKey(),createdAt:new Date().toISOString(),source:"manual",originalValues:clone(r.values),originalNote:r.note,originalDate:todayKey(),originalTime:r.time,originalResidentId:r.residentId,originalStaffId:r.staffId,revisionHistory:[],completenessIssues:issuesFor({...r,date:todayKey()}),completenessStatus:r.status==="needs_data"?"missing":"complete",duplicateStatus:"unchecked",reviewStatus:r.status==="confirmed"?"confirmed":"pending",duplicateDistinctWith:[]}));
  return fresh;
}
function migrateState(saved) {
  if(!saved||!Array.isArray(saved.residents)||!Array.isArray(saved.records)||!saved.residents.length) throw Error("資料格式或長者清單無法辨識");
  const old=Number(saved.schemaVersion||0)<SCHEMA_VERSION;
  if(Number(saved.schemaVersion||0)>SCHEMA_VERSION) throw Error("此資料來自較新的程式版本");
  saved.staff=Array.isArray(saved.staff)&&saved.staff.length?saved.staff:clone(initialState.staff);
  for(const member of initialState.staff) if(!saved.staff.some(r=>r.id===member.id)) saved.staff.push(clone(member));
  saved.currentStaffId=saved.staff.some(r=>r.id===saved.currentStaffId)?saved.currentStaffId:saved.staff[0].id;
  saved.signedIn=saved.signedIn===true;
  saved.residents=saved.residents.map(r=>({...r,dailyPlan:toPlan(r.dailyPlan),dailyPlans:r.dailyPlans||{}}));
  saved.selectedResidentId=saved.residents.some(r=>r.id===saved.selectedResidentId)?saved.selectedResidentId:saved.residents[0].id;
  saved.reportResidentId=saved.residents.some(r=>r.id===saved.reportResidentId)?saved.reportResidentId:saved.residents[0].id;
  saved.activeCategory=categoryMeta[saved.activeCategory]?saved.activeCategory:"vital";
  saved.rawSources=saved.rawSources||[];saved.reportVersions=saved.reportVersions||{};saved.reportHistory=saved.reportHistory||{};saved.planEvents=saved.planEvents||[];
  saved.formDrafts=saved.formDrafts||{};saved.legacyDrafts=saved.legacyDrafts||{};
  if(old){saved.legacyDrafts={...saved.formDrafts,...saved.legacyDrafts};saved.formDrafts={};}
  saved.reportDate=CareCore.validDate(saved.reportDate)?saved.reportDate:todayKey();
  saved.recordDate=CareCore.validDate(saved.recordDate)?saved.recordDate:todayKey();
  saved.reviewDate=CareCore.validDate(saved.reviewDate)||saved.reviewDate==="unknown"||saved.reviewDate==="all"?saved.reviewDate:todayKey();
  saved.records=saved.records.map(r=>{
    if(!categoryMeta[r.category]||!saved.residents.some(x=>x.id===r.residentId)) throw Error("存在無法識別的紀錄，原始資料需要人工復原");
    return {...r,date:CareCore.validDate(r.date)?r.date:null,time:CareCore.validTime(r.time)?r.time:null,
      originalDate:r.originalDate!==undefined?r.originalDate:r.date??null,originalTime:r.originalTime!==undefined?r.originalTime:r.time??null,originalResidentId:r.originalResidentId||r.residentId,
      createdAt:r.createdAt||null,source:r.source||"manual",reviewNote:r.reviewNote||"",sourceId:r.sourceId||null,
      originalStaffId:r.originalStaffId!==undefined?r.originalStaffId:(r.source==="manual"||!r.source?r.staffId:null),
      values:r.values||{},originalValues:r.originalValues||clone(r.values||{}),originalNote:r.originalNote??r.note??"",statusReason:r.statusReason||"",revisionHistory:Array.isArray(r.revisionHistory)?r.revisionHistory:[],duplicateDistinctWith:r.duplicateDistinctWith||[]};
  });
  if(old) {
    const records=saved.records;
    // Recheck known legacy parser mistakes using the original text; never substitute newly parsed values for stored values.
    for(const entry of saved.rawSources.filter(e=>e.source!=="manual"&&typeof e.text==="string")){
      const parsed=CareCore.parseRaw(entry,saved.residents.map(r=>r.id));
      const related=records.filter(r=>r.sourceId===entry.id);
      const warnings=[...(entry.extractionWarnings||[]),...parsed.warnings];
      if(parsed.events.length!==related.length)warnings.push("舊版擷取筆數可能不同，原始資料須人工核對");
      for(const r of related){
        const original={residentId:r.originalResidentId,date:r.originalDate,time:r.originalTime,category:r.category,values:r.originalValues};
        const matches=parsed.events.some(e=>e.residentId===original.residentId&&e.date===original.date&&e.time===original.time&&e.category===original.category&&CareCore.primaryContains(original,e));
        if(!matches){r.sourceRecheck="舊版整理結果可能與原文的長者、日期、時間或數值不同";warnings.push(r.id+" 需要重新核對原文");}
      }
      if(warnings.length){entry.extractionWarnings=[...new Set(warnings)];entry.warningResolution=null;}
    }
    for(const r of records) {
      const before=snapshotRecord(r);
      // Old versions could confirm missing values or fail to flag duplicates. Preserve history, never replace the original.
      if(r.duplicateDecision==="linked"&&!r.duplicateOf){const matches=(r.linkedDuplicateWith||[]).map(id=>records.find(x=>x.id===id)).filter(x=>x&&x.status==="confirmed"&&CareCore.equivalent(r,x));if(matches.length===1)r.duplicateOf=matches[0].id;}
      markStatus(r,records,r.status==="confirmed"&&!!r.duplicateOf);
      if(before.status==="confirmed"&&!r.completenessIssues.length&&r.duplicateStatus!=="possible"&&(r.duplicateDecision!=="linked"||r.duplicateOf)){r.status="confirmed";r.reviewStatus="confirmed";r.statusReason="舊版已確認，原始紀錄保留";}
      if(before.status==="confirmed"&&r.status!=="confirmed") r.revisionHistory.push({action:"版本升級：重新核對舊紀錄",at:new Date().toISOString(),by:null,note:"舊版確認狀態保留於歷程；缺漏或疑似重複須重新覆核",before,after:snapshotRecord(r)});
    }
  } else for(const r of saved.records){r.completenessIssues=issuesFor(r);r.completenessStatus=r.completenessIssues.length?"missing":"complete";if(r.completenessIssues.length&&r.status==="confirmed"){const before=snapshotRecord(r);r.status="needs_data";r.reviewStatus="pending";r.statusReason=r.completenessIssues.join("；");r.revisionHistory.push({action:"重載：發現未完成資料",at:new Date().toISOString(),by:null,before,after:snapshotRecord(r)});}}
  saved.schemaVersion=SCHEMA_VERSION;
  return {...freshState(),...saved};
}
function loadState() {
  try {
    loadedStorageRaw=localStorage.getItem(STORAGE_KEY);const raw=loadedStorageRaw||localStorage.getItem(LEGACY_STORAGE_KEY);
    if(!raw) return freshState();
    const saved=JSON.parse(raw);
    if(Number(saved.schemaVersion||0)<SCHEMA_VERSION) migrationBackup=raw;
    return migrateState(saved);
  } catch(e) { storageReadIssue="現有本機資料無法安全載入，已阻止寫入，請先備份並復原原始資料。("+e.message+")";const demo=freshState();demo.signedIn=false;return demo; }
}
let state=loadState(),toastTimer,selectedReportVersion=null,reportScope="individual";
const byId=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const escapeHtml=value=>String(value??"").replace(/[&<>'"]/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[char]);
const staffById=id=>state.staff.find(x=>x.id===id)||{id:id||"",name:"未記錄／系統",role:"未記錄"};
const residentById=id=>state.residents.find(x=>x.id===id);
const recordById=id=>state.records.find(x=>x.id===id);
const currentStaff=()=>staffById(state.currentStaffId);
const timeSort=(a,b)=>String(a.time||"99:99").localeCompare(String(b.time||"99:99"));
const recordsFor=(residentId,date=todayKey())=>state.records.filter(x=>x.residentId===residentId&&x.date===date).sort(timeSort);
const orderedRecords=(date=todayKey())=>state.records.filter(x=>date==="all"||(date==="unknown"?!CareCore.validDate(x.date):x.date===date)).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||""))||timeSort(b,a));
const planFor=(resident,date=todayKey())=>toPlan(resident?.dailyPlans?.[date]??resident?.dailyPlan);
const pendingRecords=(date=todayKey())=>orderedRecords(date).filter(r=>r.status!=="confirmed");
const effectiveRecords=CareCore.effectiveRecords;
function saveState() {
  try {
    if(storageReadIssue) throw Error(storageReadIssue);
    if(localStorage.getItem(STORAGE_KEY)!==loadedStorageRaw)throw Error("其他分頁已變更資料，請先下載本機備份再重新載入。");
    if(migrationBackup&&!localStorage.getItem(MIGRATION_BACKUP_KEY)) localStorage.setItem(MIGRATION_BACKUP_KEY,migrationBackup);
    const serialized=JSON.stringify(state);localStorage.setItem(STORAGE_KEY,serialized);loadedStorageRaw=serialized;migrationBackup=null;storageWriteIssue=false;return true;
  } catch(e) { storageWriteIssue=true;const message="資料未能儲存。請勿關閉頁面，原有已儲存資料仍保留。";const banner=byId("storageNotice");if(banner){banner.hidden=false;banner.textContent=message+" "+String(e.message||e);}const loginNotice=byId("loginStorageNotice");if(loginNotice){loginNotice.hidden=false;loginNotice.textContent=message+" "+String(e.message||e);byId("backupRecovery").hidden=false;}showToast(message);throw e; }
}
function showToast(message) { const toast=byId("toast");if(!toast)return;toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),4000); }
function inferRecordStatus(record) { return issuesFor(record).length?"needs_data":"pending"; }
function statusLabel(status) { return ({pending:"待覆核",needs_data:"待補資料",suspected_duplicate:"疑似重複",confirmed:"確認完成"})[status]||"待覆核"; }
function statusCopy(status,category="") { if(status==="missing")return "尚未登錄";return ({confirmed:"已登錄",pending:"待覆核",needs_data:category==="vital"?"待補數值／時間":"待補資料",suspected_duplicate:"疑似重複",notApplicable:"不適用"})[status]||"未記錄"; }
function categoryStatus(residentId,category,date=todayKey()) { const records=recordsFor(residentId,date).filter(r=>r.category===category);if(!records.length)return "missing";if(records.some(r=>r.status==="needs_data"))return "needs_data";if(records.some(r=>r.status==="suspected_duplicate"))return "suspected_duplicate";if(records.some(r=>r.status!=="confirmed"))return "pending";return "confirmed"; }
function rolePermissions() {
  const role=state.signedIn?currentStaff().role:"";
  return {create:["照服員","護理人員"].includes(role),manageResidents:["行政人員","日照中心主任"].includes(role),review:["行政人員","護理人員"].includes(role),finalize:["行政人員","日照中心主任"].includes(role),
    canReviewRecord:r=>role==="護理人員"?clinicalCategories.includes(r.category):role==="行政人員"&&!clinicalCategories.includes(r.category)};
}
function detectDuplicates(candidate,pool=state.records){return CareCore.duplicateCandidates(candidate,pool).filter(r=>!candidate.duplicateDistinctWith?.includes(r.id)&&!r.duplicateDistinctWith?.includes(candidate.id));}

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

function extractionRecord({residentId,date=null,time,category,values={},note="",rawEntry,source,sourceFragment=null,sourceOffset=null}) {
  const record={id:uid("R"),residentId,staffId:state.currentStaffId,originalStaffId:source==="manual"?state.currentStaffId:null,date:CareCore.validDate(date)?date:null,time:CareCore.validTime(time)?time:null,category,values:clone(values),originalValues:clone(values),note,originalNote:note,originalDate:date,originalTime:time,originalResidentId:residentId,source,sourceId:rawEntry?.id||null,originalText:rawEntry?.text||note,sourceFragment,sourceOffset,createdAt:new Date().toISOString(),status:"pending",reviewNote:"",duplicateDistinctWith:[],revisionHistory:[]};
  markStatus(record,[]);record.revisionHistory.push({action:source==="manual"?"手動登錄":"規則式擷取",at:record.createdAt,by:state.currentStaffId,before:null,after:snapshotRecord(record)});return record;
}
function extractRawText(rawEntry) { const result=CareCore.parseRaw(rawEntry,state.residents.map(r=>r.id));rawEntry.extractionWarnings=result.warnings;return result.events.map(event=>extractionRecord({...event,rawEntry,source:rawEntry.source})); }
function addParsedRecords(rawEntry) {
  const records=extractRawText(rawEntry),pool=[...state.records,...records];
  records.forEach(r=>markStatus(r,pool));state.records.push(...records);return records;
}
const rawDraftKey=()=>state.currentStaffId+":raw";
function renderRawCapture() {
  const draft=state.formDrafts[rawDraftKey()]||{},canCreate=rolePermissions().create;
  byId("rawSource").value=draft.source||"paper";byId("rawText").value=draft.text||"";byId("rawDate").value=draft.date||"";
  const entries=state.rawSources.filter(r=>r.enteredBy===state.currentStaffId&&r.source!=="manual").slice().reverse();
  const entry=entries.find(r=>r.id===byId("rawHistory").value)||entries[0];
  byId("rawHistory").innerHTML='<option value="">尚無已匯入原文</option>'+entries.map(r=>`<option value="${escapeHtml(r.id)}" ${entry?.id===r.id?"selected":""}>${escapeHtml(r.date||"日期待確認")}｜${escapeHtml(sourceLabel(r.source))}｜${escapeHtml(String(r.text||"").slice(0,42))}</option>`).join("");
  const results=entry?state.records.filter(r=>r.sourceId===entry.id):[];
  byId("rawPreview").innerHTML=entry?`<section class="raw-result"><div><h4>原文與 ${results.length} 筆擷取紀錄</h4><p class="raw-original"><b>原文：</b>${escapeHtml(entry.text)}</p>${entry.extractionWarnings?.length?`<p class="status-reason">${escapeHtml(entry.extractionWarnings.join("；"))}</p>`:""}</div><div class="raw-result-list">${results.map(r=>`<div><span>${escapeHtml(r.residentId)}｜${escapeHtml(displayTime(r.time))}</span><b>${categoryMeta[r.category].title}</b><p>${escapeHtml(summary(r))}</p><em class="status-chip ${r.status}">${statusLabel(r.status)}</em></div>`).join("")}</div></section>`:"";
  byId("rawCaptureForm").querySelectorAll("input,select,textarea,button").forEach(control=>control.disabled=!canCreate);
  byId("loadChallengeCases").disabled=!canCreate;
  byId("restoreRawLegacy").hidden=!(canCreate&&state.legacyDrafts.raw?.text);
}
function saveRawDraft(){if(!rolePermissions().create)return;state.formDrafts[rawDraftKey()]={source:byId("rawSource").value,text:byId("rawText").value,date:byId("rawDate").value};saveState();}
function submitRawCapture(event) {
  event.preventDefault();if(!rolePermissions().create)return showToast("目前角色沒有新增照護紀錄權限。");
  const text=byId("rawText").value.trim(),date=byId("rawDate").value;
  if(!text||!CareCore.validDate(date))return showToast("請輸入原文並核對實際照護日期。");
  const entry={id:uid("RAW"),text,source:byId("rawSource").value,enteredBy:state.currentStaffId,enteredAt:new Date().toISOString(),date};
  state.rawSources.push(entry);const records=addParsedRecords(entry);state.formDrafts[rawDraftKey()]={source:entry.source,text:"",date};saveState();byId("rawHistory").value="";renderAll();
  showToast(records.length?`已保留原文及 ${records.length} 筆草稿，請核對。`:"已保留原文，尚無可辨識紀錄，需人工核對。");
}
function loadChallengeCases(){
  if(!rolePermissions().create)return showToast("目前角色沒有新增照護紀錄權限。");
  const date=byId("rawDate").value;if(!CareCore.validDate(date))return showToast("請先選擇案例的照護日期。");
  const cases=[[["paper","L01 09:10 到班，血壓 128/76 mmHg，照服員已記錄。"]],[["activity","L01 10:20 參與團體活動 15 分鐘，照服員另寫在活動表。"]],[["paper","L02 12:05 午餐約吃八成，紙本有相同紀錄。"],["system","L02 12:05 午餐約吃八成，系統有相同紀錄。"]],[["paper","L01 14:30 再次量測，紀錄尚未填入數值。"]]];
  let count=0;
  cases.forEach((sources,i)=>sources.forEach(([source,text],j)=>{
    const caseId=`C${i+1}-${j+1}`;
    if(state.rawSources.some(r=>r.caseId===caseId&&r.date===date))return;
    const e={id:uid("CASE"),caseId,text,source,enteredBy:state.currentStaffId,enteredAt:new Date().toISOString(),date};
    state.rawSources.push(e);count+=addParsedRecords(e).length;
  }));
  saveState();renderAll();showToast(count?`已載入示範案例，新增 ${count} 筆草稿。`:"當日案例已載入，沒有重複加入。");
}

function navigate(viewId, skipDraft=false) {
  if (!skipDraft && document.querySelector("#record.view.active") && rolePermissions().create) saveStructuredDraft();
  if (!state.signedIn || !allowedViews().includes(viewId)) { showToast("目前角色沒有此功能的展示版操作權限。 "); return; }
  all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  all(".nav-item, .mobile-nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const titles = { dashboard: "今日照護總覽", residents: "長者管理", record: "新增照護紀錄", reviews: "紀錄管理與覆核", reports: "照護報告", staff: "人員與權限" };
  byId("pageTitle").textContent = titles[viewId]; renderAll(); window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStaffIdentity() { const staff = currentStaff(); byId("staffIdentityName").textContent = staff.name; byId("staffIdentityRole").textContent = staff.role; }
function renderLoginOptions() { byId("loginOptions").innerHTML = state.staff.map(person => `<button class="login-option" data-login-gate="${person.id}"><span class="login-avatar">${escapeHtml(person.name.charAt(0))}</span><span><b>${escapeHtml(person.name)}</b><small>${escapeHtml(person.role)}</small></span><i>→</i></button>`).join(""); all("[data-login-gate]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.loginGate, "登入成功，已在此裝置記住您的身分。"))); }
function renderLoginGate() { renderLoginOptions(); byId("loginGate").classList.toggle("hidden", state.signedIn); document.body.classList.toggle("login-required", !state.signedIn); }
function signInAs(id,message="已切換示範身分。"){if(!state.staff.some(r=>r.id===id))return;if(state.signedIn&&document.querySelector("#record.view.active"))saveStructuredDraft();state.currentStaffId=id;state.signedIn=true;state.recordDate=todayKey();selectedReportVersion=null;saveState();navigate("dashboard",true);renderLoginGate();showToast(message);}
function signOut(){if(document.querySelector("#record.view.active"))saveStructuredDraft();state.signedIn=false;saveState();renderLoginGate();showToast("已登出此裝置，請重新選擇登入身分。");}

function renderOutstandingResidents() {
  const outstanding = state.residents.map(resident => {
    const plan = planFor(resident); const missing = plan.filter(category => categoryStatus(resident.id, category) === "missing"); const pending = plan.filter(category => ["pending", "needs_data", "suspected_duplicate"].includes(categoryStatus(resident.id, category))); return { resident, missing, pending };
  }).filter(item => item.missing.length || item.pending.length);
  byId("outstandingResidents").innerHTML = outstanding.length ? outstanding.map(item => {
    const messages = [...item.pending.map(category => `${categoryMeta[category].title}${statusCopy(categoryStatus(item.resident.id, category), category)}`), ...item.missing.map(category => `${categoryMeta[category].title}尚未登錄`)];
    return `<div class="outstanding-row"><span class="avatar">${escapeHtml(item.resident.name.charAt(0))}</span><div><b>${escapeHtml(item.resident.id)}｜${escapeHtml(item.resident.name)}</b><p>${escapeHtml(messages.join("、"))}</p></div><button class="confirm-button" data-outstanding="${item.resident.id}">查看</button></div>`;
  }).join("") : `<p class="empty-state">所有長者的照護計畫項目皆已登錄並確認。</p>`;
  all("[data-outstanding]").forEach(button => button.addEventListener("click", () => { state.reportResidentId=button.dataset.outstanding;state.selectedResidentId=button.dataset.outstanding;state.reportDate=todayKey();selectedReportVersion=null;setReportScope("individual",true); }));
}

function roleDashboardConfig() {
  const staff = currentStaff();
  const pending = pendingRecords().length;
  const incomplete = state.residents.filter(resident => planFor(resident).some(category => ["missing", "pending", "needs_data", "suspected_duplicate"].includes(categoryStatus(resident.id, category)))).length;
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
      ["♙", `${CareCore.actualAttendance(effectiveRecords(orderedRecords())).attended} 位今日已確認出席`, "查看出席與照護紀錄分布", "reports", "mint"],
      ["!", `${incomplete} 位尚有提示`, "待確認與尚未登錄僅為提醒，需由現場人員確認", "reports", "amber"],
      ["♧", `${new Set(orderedRecords().map(record => record.staffId)).size} 位登錄人員`, "追溯今日各項紀錄的登錄來源", "staff", "purple"]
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
  all("[data-role-target]").forEach(button => {button.onclick=()=>{if(button.dataset.roleTarget==="reports")setReportScope("center",true);else if(button.dataset.roleTarget==="reviews"){state.reviewDate=todayKey();state.reviewFilter="all";navigate("reviews");}else navigate(button.dataset.roleTarget);};});
}


function renderDashboard(){
  const records=effectiveRecords(orderedRecords()),pending=pendingRecords(),permissions=rolePermissions(),attendance=CareCore.actualAttendance(records);
  const vitalRecords=records.filter(r=>r.category==="vital");
  const planned=state.residents.filter(r=>planFor(r).includes("vital"));
  const target=new Set([...planned.map(r=>r.id),...vitalRecords.map(r=>r.residentId)]);
  const counts={confirmed:0,pending:0,missing:0};
  for(const id of target){const st=categoryStatus(id,"vital");if(st==="confirmed")counts.confirmed++;else if(st==="missing")counts.missing++;else counts.pending++;}
  byId("residentCount").textContent=attendance.attended;byId("attendanceMetric").textContent=attendance.inCenter+" 位在中心（已確認）";
  byId("recordCount").textContent=records.length;byId("pendingCount").textContent=pending.length;byId("staffCount").textContent=new Set(records.map(r=>r.staffId)).size;
  for(const id of ["reviewBadge","navReviewBadge","mobileReviewBadge"])byId(id).textContent=pending.length;
  byId("vitalRecorded").textContent=counts.confirmed;
  const max=Math.max(1,...Object.keys(categoryMeta).map(k=>records.filter(r=>r.category===k).length));
  byId("statusBars").innerHTML=Object.entries(categoryMeta).map(([key,meta])=>{const count=records.filter(r=>r.category===key).length;return `<div class="status-row"><span>${meta.title}</span><div class="status-bar"><i style="width:${100*count/max}%"></i></div><strong>${count} 筆</strong></div>`;}).join("");
  const total=target.size,a=total?counts.confirmed/total*100:0,b=total?(counts.confirmed+counts.pending)/total*100:0;
  byId("vitalDonut").style.background=total?`conic-gradient(var(--green) 0 ${a}%, var(--amber) ${a}% ${b}%, #dde8e6 ${b}% 100%)`:"#dde8e6";
  byId("vitalLegend").innerHTML=`<li><i class="legend-dot"></i>確認完成 ${counts.confirmed} 位</li><li><i class="legend-dot amber"></i>待處理 ${counts.pending} 位</li><li><i class="legend-dot grey"></i>計畫尚未登錄 ${counts.missing} 位</li><li>追蹤／有登錄 ${total} 位</li>`;
  byId("dashboardTimeline").innerHTML=records.slice(0,4).map(r=>`<li><time>${escapeHtml(displayTime(r.time))}</time><i class="timeline-dot ${r.status!=="confirmed"?"pending":""}"></i><div class="timeline-copy"><b>${escapeHtml(r.residentId)}・${escapeHtml(categoryMeta[r.category].title)}</b><p>${escapeHtml(summary(r))}</p></div></li>`).join("")||'<li class="empty-state">今日尚無紀錄。</li>';
  const unknownCount=orderedRecords("unknown").length;byId("unknownDateNotice").hidden=!unknownCount;byId("unknownDateNotice").textContent=unknownCount+" 筆歷史紀錄日期待確認（請在覆核日期範圍中查看）。";
  byId("reviewQueue").innerHTML=pending.length?pending.slice(0,4).map(r=>`<div class="review-item"><span>${categoryMeta[r.category].icon}</span><div><b>${escapeHtml(r.residentId)}・${categoryMeta[r.category].title}</b><small>${escapeHtml(displayTime(r.time))}・${escapeHtml(staffById(r.staffId).name)} 登錄・${statusLabel(r.status)}</small></div>${permissions.canReviewRecord(r)?`<button class="confirm-button" data-confirm="${escapeHtml(r.id)}">前往覆核</button>`:'<small class="review-role-note">待適當人員覆核</small>'}</div>`).join(""):'<p class="empty-state">今日沒有待確認事項。</p>';
  all("[data-confirm]").forEach(button=>button.onclick=()=>{const r=recordById(button.dataset.confirm);state.reviewDate=r.date||"unknown";state.reviewResidentFilter=r.residentId;state.reviewFilter="all";navigate("reviews");});
  renderOutstandingResidents();
}

function renderPlanStatus(resident) {
  return planFor(resident).map(category => { const status = categoryStatus(resident.id, category); return `<span class="plan-status ${status}">${categoryMeta[category].icon} ${categoryMeta[category].title}・${statusCopy(status)}</span>`; }).join("");
}

function renderResidents() {
  const query = byId("residentSearch").value.trim().toLowerCase(); const residents = state.residents.filter(resident => `${resident.id}${resident.name}`.toLowerCase().includes(query));
  byId("residentList").innerHTML = residents.length ? residents.map(resident => `<button class="resident-row ${resident.id === state.selectedResidentId ? "selected" : ""}" data-resident="${resident.id}"><span class="avatar">${escapeHtml(resident.name.charAt(0))}</span><span><b>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</b><small>${escapeHtml(resident.gender)}・${escapeHtml(resident.birth || "生日未記錄")}</small></span><em>${recordsFor(resident.id).length} 筆</em></button>`).join("") : `<p class="empty-state">找不到符合的長者。</p>`;
  const resident = residentById(state.selectedResidentId) || state.residents[0]; if (!resident) return; const records = recordsFor(resident.id); const canManage=rolePermissions().manageResidents; byId("openResidentForm").hidden=!canManage; if(!canManage)byId("residentFormPanel").classList.add("hidden");
  const info = [["性別", resident.gender], ["生日", resident.birth || "未記錄"], ["緊急聯絡人", resident.contact || "未記錄"]].map(([label, value]) => `<div class="info-cell"><span>${label}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const history = records.length ? records.slice().reverse().map(record => `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(categoryMeta[record.category].title)} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span></b><p>${escapeHtml(summary(record))}<br><small>登錄：${escapeHtml(staffById(record.staffId).name)}</small></p></div></li>`).join("") : `<p class="empty-state">今日尚未有照護紀錄。</p>`;
  const planEditor = Object.entries(categoryMeta).map(([category, meta]) => `<label><input type="checkbox" name="planCategory" value="${category}" ${planFor(resident).includes(category) ? "checked" : ""} /> ${meta.icon} ${meta.title}</label>`).join("");
  byId("residentProfile").innerHTML = `<div class="profile-top"><span class="profile-avatar">${escapeHtml(resident.name.charAt(0))}</span><div><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</h3><p>個人照護檔案・今日 ${records.length} 筆紀錄</p></div><div class="profile-actions">${canManage?`<button class="secondary-button" data-edit-plan="${resident.id}">調整今日計畫</button>`:""}<button class="secondary-button" data-profile-report="${resident.id}">查看日報</button></div></div><div class="profile-info">${info}</div><div class="notice-box"><b>照護注意事項：</b>${escapeHtml(resident.notice || "未記錄")}</div><section class="plan-status-box"><h4>今日照護計畫追蹤</h4><p>依個別計畫提示；「尚未登錄」不代表照護工作未完成。</p><div>${renderPlanStatus(resident)}</div></section><form class="profile-plan-form hidden" data-profile-plan-form="${resident.id}"><b>調整今日照護計畫</b><p>勾選今天需要追蹤的項目；未勾選會在完整性檢查中顯示為不適用。</p><div>${planEditor}</div><button class="save-button" type="submit">儲存今日計畫</button></form><h4 class="profile-timeline-title">今日照護時間軸</h4><ol class="timeline">${history}</ol>`;
  all("[data-resident]").forEach(button => button.addEventListener("click", () => { state.selectedResidentId = button.dataset.resident; state.reportResidentId = button.dataset.resident; selectedReportVersion=null; saveState(); renderAll(); }));
  all("[data-profile-report]").forEach(button => button.addEventListener("click", () => { state.reportResidentId=button.dataset.profileReport;state.reportDate=todayKey();selectedReportVersion=null;setReportScope("individual",true); }));
  all("[data-edit-plan]").forEach(button => button.addEventListener("click", () => document.querySelector(`[data-profile-plan-form="${button.dataset.editPlan}"]`).classList.toggle("hidden")));
  all("[data-profile-plan-form]").forEach(form => form.addEventListener("submit", event => { event.preventDefault(); if(!rolePermissions().manageResidents)return showToast("目前角色沒有調整計畫權限。"); const target=residentById(form.dataset.profilePlanForm),date=todayKey(),before=planFor(target,date),after=toPlan([...form.querySelectorAll("[name='planCategory']:checked")].map(input=>input.value));target.dailyPlans={...target.dailyPlans,[date]:after};state.planEvents.push({residentId:target.id,date,before,after,by:state.currentStaffId,at:new Date().toISOString()});saveState(); renderAll(); showToast(`${target.id} 的今日照護計畫已更新。`); }));
}


function fieldHtml(field,value=""){
  const [key,label,type,placeholder,width,options]=field, id="field-"+key;let control="";
  if(type==="select"){const choices=[...options];if(value&&!choices.includes(value))choices.push(value);control=`<select id="${id}" name="${key}"><option value="">未選擇／未記錄</option>${choices.map(opt=>`<option value="${escapeHtml(opt)}" ${opt===value?"selected":""}>${escapeHtml(opt)}</option>`).join("")}</select>`;}
  else if(type==="textarea")control=`<textarea id="${id}" name="${key}" rows="3" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>`;
  else control=`<input id="${id}" type="${type}" name="${key}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" ${type==="number"?'min="0" step="any"'+(key==="oxygen"?' max="100"':key==="duration"?' max="1440"':""):""} />`;
  return `<div class="field-card ${width||""}"><label for="${id}">${escapeHtml(label)}</label>${control}</div>`;
}
const structuredDraftKey=(residentId=state.selectedResidentId,date=state.recordDate,category=state.activeCategory)=>[state.currentStaffId,residentId,date,category].join(":");
function renderRecordWorkspace(){
  const resident=residentById(state.selectedResidentId)||state.residents[0],permissions=rolePermissions(),draft=state.formDrafts[structuredDraftKey(resident.id)]||{};
  byId("recordResidentOptions").innerHTML=state.residents.map(r=>`<option value="${escapeHtml(r.id+"｜"+r.name)}"></option>`).join("");
  byId("recordResidentSearch").value=resident.id+"｜"+resident.name;byId("recordResidentSearch").setCustomValidity("");byId("recordResident").value=resident.id;
  byId("recordDate").value=state.recordDate;byId("recordTime").value=draft.time!==undefined?draft.time:(state.recordDate===todayKey()?currentTime():"");
  byId("currentStaffName").textContent=currentStaff().name;byId("currentStaffRole").textContent=currentStaff().role;
  byId("categoryGrid").innerHTML=Object.entries(categoryMeta).map(([key,meta])=>`<button type="button" class="category-button ${key===state.activeCategory?"active":""}" data-category="${key}"><span class="category-icon">${meta.icon}</span><span><b>${meta.title}</b><small>${meta.subtitle}</small></span></button>`).join("");
  const meta=categoryMeta[state.activeCategory];byId("fieldStepTitle").textContent=`步驟 3｜填寫「${meta.title}」對應欄位`;byId("dynamicFields").innerHTML=meta.fields.map(f=>fieldHtml(f,draft.values?.[f[0]]??"")).join("");
  byId("categoryMessage").textContent=permissions.create?meta.message:"目前角色僅可查看紀錄。";byId("categoryMessage").className="form-message"+(state.activeCategory==="medication"?" medication":"");
  byId("continueEntry").checked=Boolean(draft.continuous);byId("careRecordForm").classList.toggle("form-locked",!permissions.create);
  byId("careRecordForm").querySelectorAll("input,select,textarea,button").forEach(c=>c.disabled=!permissions.create);
  byId("restoreStructuredLegacy").hidden=!(permissions.create&&Object.keys(state.legacyDrafts[resident.id+":"+state.activeCategory]||{}).length);
  all("[data-category]").forEach(button=>button.onclick=()=>{saveStructuredDraft();state.activeCategory=button.dataset.category;saveState();renderRecordWorkspace();});
}
function saveStructuredDraft(){
  if(!rolePermissions().create||!residentById(state.selectedResidentId)||!byId("careRecordForm"))return;
  const values={};byId("careRecordForm").querySelectorAll("#dynamicFields [name]").forEach(f=>values[f.name]=f.value);
  state.formDrafts[structuredDraftKey()]={time:byId("recordTime").value,values,continuous:byId("continueEntry").checked,updatedAt:new Date().toISOString()};saveState();
}


function reportCompleteness(resident,date,records=recordsFor(resident.id,date),plan=planFor(resident,date)){
  return Object.fromEntries(Object.keys(categoryMeta).map(k=>{const rs=records.filter(r=>r.category===k);return [k,!plan.includes(k)?"notApplicable":!rs.length?"missing":rs.some(r=>r.status==="needs_data")?"needs_data":rs.some(r=>r.status==="suspected_duplicate")?"suspected_duplicate":rs.some(r=>r.status!=="confirmed")?"pending":"confirmed"];}));
}
function rawIssuesFor(resident,date){
  return state.rawSources.filter(e=>e.source!=="manual"&&!e.warningResolution&&e.extractionWarnings?.length&&(e.date===date||!CareCore.validDate(e.date))&&(!String(e.text).match(/\bL\d+\b/gi)||String(e.text).match(/\bL\d+\b/gi).map(id=>id.toUpperCase()).includes(resident.id)||e.extractionWarnings.some(w=>w.includes("未知長者"))));
}
function reportEligibility(resident,date){
  const allRecords=recordsFor(resident.id,date),unresolved=allRecords.filter(r=>r.status!=="confirmed"||issuesFor(r).length||(r.duplicateOf&&!allRecords.some(t=>t.id===r.duplicateOf&&t.status==="confirmed"&&!t.duplicateOf&&CareCore.equivalent(r,t)&&CareCore.primaryContains(t,r))));
  const unknown=state.records.filter(r=>r.residentId===resident.id&&!CareCore.validDate(r.date));
  const missing=planFor(resident,date).filter(k=>categoryStatus(resident.id,k,date)==="missing");
  const warnings=rawIssuesFor(resident,date);
  return {allRecords,unresolved,unknown,missing,warnings,ready:CareCore.validDate(date)&&date<=todayKey()&&allRecords.length>0&&!unresolved.length&&!unknown.length&&!missing.length&&!warnings.length};
}
function reportHash(records,resident,date){
  return JSON.stringify({date,plan:planFor(resident,date),resident:{id:resident.id,name:resident.name},staff:records.map(r=>[r.staffId,staffById(r.staffId).name,staffById(r.staffId).role]),records:records.map(r=>({id:r.id,...snapshotRecord(r),sourceId:r.sourceId,originalStaffId:r.originalStaffId,createdAt:r.createdAt,reviewedAt:r.reviewedAt,reviewedBy:r.reviewedBy,revisionHistory:r.revisionHistory}))});
}
function reportKey(resident,date){return resident.id+":"+date;}
function allVersions(key){return [...(state.reportHistory[key]||[]),...(state.reportVersions[key]?[state.reportVersions[key]]:[])];}
function buildReportModel(resident,date,selected=selectedReportVersion){
  const key=reportKey(resident,date),eligibility=reportEligibility(resident,date),last=state.reportVersions[key];
  const currentFinal=!!(last?.snapshot&&last.schemaVersion===SCHEMA_VERSION&&eligibility.ready&&last.recordHash===reportHash(eligibility.allRecords,resident,date));
  const explicit=selected?allVersions(key).find(v=>v.id===selected):null;
  const version=explicit||(currentFinal?last:null),historical=Boolean(version&&(!currentFinal||version.id!==last.id));
  const records=version?(Array.isArray(version.snapshot)?version.snapshot:[]):eligibility.allRecords;
  const plan=version?(version.plan||Object.keys(version.completeness||{}).filter(k=>version.completeness[k]!=="notApplicable")):planFor(resident,date);
  const completeness=version?.completeness||reportCompleteness(resident,date,records,plan);
  const staff=version?.staffSnapshot||Object.fromEntries(state.staff.map(r=>[r.id,{name:r.name,role:r.role}]));
  const rawSources=version?.sourceSnapshot||state.rawSources;
  const identity=version?.residentSnapshot||{id:resident.id,name:resident.name};
  return {key,eligibility,version,historical,currentFinal,records,effective:effectiveRecords(records),plan,completeness,staff,rawSources,identity,legacy:!!version&&version.schemaVersion!==SCHEMA_VERSION};
}
function renderReports(){
  const resident=residentById(state.reportResidentId)||state.residents[0],date=state.reportDate,model=buildReportModel(resident,date);
  state.reportResidentId=resident.id;byId("reportResident").innerHTML=state.residents.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===resident.id?"selected":""}>${escapeHtml(r.id+"｜"+r.name)}</option>`).join("");
  byId("reportDatePicker").value=date;byId("individualReportName").textContent=resident.id+"・"+resident.name;
  byId("reportVersionSelect").innerHTML='<option value="">目前版本（依完整性判斷）</option>'+allVersions(model.key).slice().reverse().map(v=>`<option value="${escapeHtml(v.id)}" ${selectedReportVersion===v.id?"selected":""}>${escapeHtml(v.id+"｜"+formatTimestamp(v.generatedAt)+(v.schemaVersion!==SCHEMA_VERSION?"｜舊格式":""))}</option>`).join("");
  byId("downloadReport").textContent=reportScope==="center"?"↓ 下載中心總報告":model.version?"↓ 下載"+(model.historical?"歷史版本":"正式確認版"):"↓ 下載工作草稿";
  byId("finalizeReport").disabled=!rolePermissions().finalize||!model.eligibility.ready||!!selectedReportVersion;
  byId("finalizeReport").classList.toggle("hidden",reportScope==="center"||model.currentFinal||!!selectedReportVersion);
  const e=model.eligibility;
  byId("reportVersionBar").innerHTML=model.version?`<span class="report-version ${model.historical?"draft":"final"}">${model.historical?"歷史報告版本（不可作為目前正式版）":"正式確認版本"} ${escapeHtml(model.version.id)}・${escapeHtml(formatTimestamp(model.version.generatedAt))}・確認人員：${escapeHtml(model.version.confirmedByName||model.staff[model.version.confirmedBy]?.name||staffById(model.version.confirmedBy).name)}${model.legacy?"・舊版格式，待重新核對，不保證具完整快照":""}</span>`:`<span class="report-version draft">工作草稿・${e.unresolved.length} 筆待處理、${e.unknown.length} 筆日期未確認、${e.missing.length} 項計畫未登錄、${e.warnings.length} 份原文待核對${!e.allRecords.length?"；尚無當日紀錄":""}${state.reportVersions[model.key]?"；保留了先前歷史版本":""}</span>`;
  const sections=Object.entries(categoryMeta).map(([k,meta])=>{
    const items=model.effective.filter(r=>r.category===k),content=items.length?`<ul>${items.map(r=>{const aliases=model.records.filter(x=>x.duplicateOf===r.id&&x.status==="confirmed");const sources=[r,...aliases].map(x=>x.sourceId||x.id).join("、");return `<li><b>${escapeHtml(displayTime(r.time))}</b>　${escapeHtml(summary(r))} <span class="status-chip ${escapeHtml(r.status)}">${statusLabel(r.status)}</span><br><small>${r.source==="manual"?"登錄":"匯入"}：${escapeHtml(model.staff[r.staffId]?.name||"未記錄")}・來源：${escapeHtml(sources)}${r.reviewNote?"・覆核附註："+escapeHtml(r.reviewNote):""}${aliases.length?"・另有 "+aliases.length+" 筆關聯來源":""}</small>${aliases.filter(x=>x.note&&x.note!==r.note).map(x=>`<p class="linked-note">關聯來源補充（${escapeHtml(x.id)}）：${escapeHtml(x.note)}</p>`).join("")}</li>`;}).join("")}</ul>`:`<p class="not-recorded">${model.plan.includes(k)?"照護計畫尚未登錄（不代表照護工作未完成）":"此照護計畫不適用"}</p>`;
    return `<section class="report-section"><h4>${meta.icon} ${meta.title}</h4>${content}</section>`;
  }).join("");
  const completeness=Object.entries(categoryMeta).map(([k,m])=>`<div class="completeness-row"><span>${m.icon} ${m.title}</span><span class="completeness-status ${escapeHtml(model.completeness[k]||"missing")}">${statusCopy(model.completeness[k],k)}</span></div>`).join("");
  const staffChips=[...new Set(model.records.map(r=>r.staffId))].map(id=>`<span class="staff-chip">${escapeHtml(model.staff[id]?.name||"未記錄")}・${escapeHtml(model.staff[id]?.role||"未記錄")}</span>`).join("")||'<span class="staff-chip">尚無登錄人員</span>';
  byId("dailyReport").innerHTML=`<div class="report-head"><div><h3>${escapeHtml(model.identity.id+"｜"+model.identity.name)} 一日照護報告</h3><p>日期：${formatDate(date)}　｜　照護事件 ${model.effective.length} 筆（原始紀錄 ${model.records.length} 筆）</p></div><span class="status-chip ${model.version&&!model.historical?"confirmed":"pending"}">${model.historical?"歷史版本":model.version?"正式確認版":"工作草稿"}</span></div><section class="report-completeness"><div><h4>報告資料完整性</h4><p>依該日照護計畫；尚未登錄不代表照護工作未完成。</p></div><div class="completeness-grid">${completeness}</div></section>${sections}<section class="report-section"><h4>紀錄人員及覆核狀態</h4><div class="report-staff">${staffChips}</div></section>`;
  const raw=orderedRecords(date),effective=effectiveRecords(raw),pending=pendingRecords(date),att=CareCore.actualAttendance(effective);
  const incomplete=state.residents.filter(r=>!reportEligibility(r,date).ready);
  byId("centerStats").innerHTML=`<div class="center-stat"><strong>${att.attended}</strong><span>當日確認出席</span></div><div class="center-stat"><strong>${effective.length}</strong><span>照護事件（來源 ${raw.length} 筆）</span></div><div class="center-stat"><strong>${pending.length}</strong><span>待處理紀錄</span></div><div class="center-stat"><strong>${incomplete.length}</strong><span>尚未具備發行條件</span></div>`;
  byId("centerResidentRows").innerHTML=state.residents.map(r=>{const v=reportEligibility(r,date),count=effectiveRecords(v.allRecords).length;return `<div class="center-row"><div><b>${escapeHtml(r.id+"｜"+r.name)}</b><span>　${v.missing.length} 項尚未登錄・${v.unresolved.length+v.unknown.length} 筆待處理・${v.warnings.length} 份原文待核對</span></div><span>${count} 筆事件</span></div>`;}).join("");
  byId("centerAlerts").innerHTML=pending.map(r=>`<div class="center-row"><div><b>${escapeHtml(r.residentId)}・${categoryMeta[r.category].title}</b><span>　${escapeHtml(displayTime(r.time))}・${statusLabel(r.status)}</span></div><span>待處理</span></div>`).join("")||'<p class="empty-state">當日沒有待處理紀錄。</p>';
  byId("reportResidentLabel").hidden=reportScope==="center";byId("reportVersionLabel").hidden=reportScope==="center";
  all("[data-report]").forEach(b=>b.classList.toggle("active",b.dataset.report===reportScope));
  all(".report-panel").forEach(el=>el.classList.toggle("active",el.id===reportScope+"Report"));
}
function setReportScope(scope,navigateTo=false){reportScope=scope==="center"?"center":"individual";selectedReportVersion=null;if(navigateTo){saveState();navigate("reports");}else renderReports();}
function renderReviewManagement(){
  byId("reviewFilter").value=state.reviewFilter;
  byId("reviewResidentFilter").innerHTML='<option value="all">全部長者</option>'+state.residents.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===state.reviewResidentFilter?"selected":""}>${escapeHtml(r.id+"｜"+r.name)}</option>`).join("");
  byId("reviewDatePicker").value=CareCore.validDate(state.reviewDate)?state.reviewDate:"";
  byId("reviewDateMode").value=state.reviewDate==="unknown"?"unknown":state.reviewDate==="all"?"all":"date";byId("reviewDatePicker").disabled=byId("reviewDateMode").value!=="date";
  const visible=orderedRecords(state.reviewDate).filter(r=>(state.reviewFilter==="all"||r.status===state.reviewFilter)&&(state.reviewResidentFilter==="all"||r.residentId===state.reviewResidentFilter)),permissions=rolePermissions();
  byId("reviewResultCount").textContent=`顯示 ${visible.length} 筆來源紀錄`;
  byId("reviewManagement").innerHTML=visible.length?visible.map(r=>reviewCardHtml(r,permissions)).join(""):'<article class="panel"><p class="empty-state">沒有符合篩選條件的紀錄。</p></article>';
  const warnings=state.rawSources.filter(e=>e.extractionWarnings?.length&&!e.warningResolution&&(state.reviewDate==="all"||(state.reviewDate==="unknown"?!CareCore.validDate(e.date):e.date===state.reviewDate)));
  byId("rawWarningQueue").innerHTML=warnings.length?`<section class="panel raw-warning"><h3>未能完整擷取的原文</h3>${warnings.map(e=>`<article><p><b>${escapeHtml(e.id)}｜${escapeHtml(e.date||"日期待確認")}</b>・${escapeHtml(sourceLabel(e.source))}</p><p>${escapeHtml(e.text)}</p><p class="status-reason">${escapeHtml(e.extractionWarnings.join("；"))}</p>${permissions.manageResidents?`<form data-resolve-source="${escapeHtml(e.id)}"><label>處理理由（例如已依原文補登，附紀錄編號）<input name="resolution" maxlength="240" required /></label><button type="submit" class="secondary-button">標記原文已人工核對</button></form>`:""}</article>`).join("")}</section>`:"";
  all("[data-resolve-source]").forEach(form=>form.onsubmit=event=>{event.preventDefault();if(!rolePermissions().manageResidents)return;const entry=state.rawSources.find(e=>e.id===form.dataset.resolveSource),note=String(new FormData(form).get("resolution")||"").trim();if(!entry||!note)return showToast("必須填寫處理理由。");entry.warningResolution={note,by:state.currentStaffId,at:new Date().toISOString()};saveState();renderAll();showToast("已保存原文處理理由；不代表照護資料已確認。");});
  all("[data-review-form]").forEach(form=>form.onsubmit=e=>{e.preventDefault();applyReview(form.dataset.reviewForm,"confirm",form);});
  all("[data-save-review]").forEach(b=>b.onclick=()=>applyReview(b.dataset.saveReview,"save",b.closest("form")));
  all("[data-duplicate-action]").forEach(b=>b.onclick=()=>applyReview(b.dataset.duplicateAction,b.dataset.decision,b.closest("form")));
  all("[data-reopen]").forEach(b=>b.onclick=()=>{const r=recordById(b.dataset.reopen);if(!r||!rolePermissions().canReviewRecord(r))return;const note=prompt("請輸入提出更正的理由（原確認版本會保留）");if(note?.trim())reopenRecord(r,note.trim());});
}
function reviewFieldsHtml(record){
  const fields=categoryMeta[record.category].fields.filter(([key])=>key!=="note").map(([key,label,type,placeholder,,options])=>{
    const value=String(record.values?.[key]??"");let control;
    if(type==="select"){const choices=[...options];if(value&&!choices.includes(value))choices.push(value);control=`<select name="field-${key}"><option value="">未選擇／未記錄</option>${choices.map(x=>`<option value="${escapeHtml(x)}" ${x===value?"selected":""}>${escapeHtml(x)}</option>`).join("")}</select>`;}
    else control=`<input name="field-${key}" type="${type==="number"?"text":type==="textarea"?"text":type}" ${type==="number"?'inputmode="decimal"':""} value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder||"")}" />`;
    return `<label class="review-field"><span>${escapeHtml(label)}</span>${control}</label>`;
  }).join("");
  return `<label class="review-field"><span>長者（更正須填理由）</span><select name="field-resident">${state.residents.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===record.residentId?"selected":""}>${escapeHtml(r.id+"｜"+r.name)}</option>`).join("")}</select></label><label class="review-field"><span>照護日期</span><input type="date" name="field-date" value="${escapeHtml(record.date||"")}" /></label><label class="review-field"><span>照護時間</span><input type="time" name="field-time" value="${escapeHtml(record.time||"")}" /></label>${fields}<label class="review-field full"><span>修正後照護說明</span><input name="field-note" value="${escapeHtml(record.note||"")}" /></label>`;
}
function reviewCardHtml(record,permissions){
  const resident=residentById(record.residentId),staff=staffById(record.staffId),raw=state.rawSources.find(e=>e.id===record.sourceId),can=permissions.canReviewRecord(record);
  const history=record.revisionHistory?.length?`<details class="review-history"><summary>修訂／覆核歷程 ${record.revisionHistory.length} 筆</summary>${record.revisionHistory.slice().reverse().map(item=>`<div><p><b>${escapeHtml(item.action)}</b>・${escapeHtml(formatTimestamp(item.at))}・${escapeHtml(staffById(item.by).name)}${item.note?"："+escapeHtml(item.note):""}</p>${item.before?`<p class="history-change"><span>前：${escapeHtml(JSON.stringify(item.before))}</span><span>後：${escapeHtml(JSON.stringify(item.after))}</span></p>`:""}</div>`).join("")}</details>`:"";
  const source=raw?`${sourceLabel(raw.source)}・${raw.id}・原文：${raw.text}`:sourceLabel(record.source);
  const candidates=detectDuplicates(record).filter(r=>r.duplicateOf!==record.id);
  const duplicateControls=candidates.length?`<div class="duplicate-actions"><label>選擇同一事件的主要紀錄（其餘來源保留）<select name="canonical"><option value="">請選擇</option>${candidates.filter(r=>!r.duplicateOf).map(r=>`<option value="${escapeHtml(r.id)}">${escapeHtml(r.id+"｜"+displayTime(r.time)+"｜"+summary(r)+"｜"+statusLabel(r.status))}</option>`).join("")}</select></label><button type="button" class="outline-button" data-duplicate-action="${escapeHtml(record.id)}" data-decision="keep_separate">上述候選均為不同事件</button><button type="button" class="save-button" data-duplicate-action="${escapeHtml(record.id)}" data-decision="linked_duplicate">人工確認並關聯指定來源</button></div>`:"";
  let actions=record.status==="confirmed"?`<p class="reviewed-text">✓ 已確認${record.duplicateOf?"・關聯至 "+escapeHtml(record.duplicateOf):""}。</p>${can?`<button class="outline-button" data-reopen="${escapeHtml(record.id)}">提出更正／重新覆核</button>`:""}`:`<p class="reviewed-text pending-access">待具備該分類覆核權限的人員處理。</p>`;
  if(can&&record.status!=="confirmed")actions=`<form class="review-form expanded" data-review-form="${escapeHtml(record.id)}"><div class="review-edit-grid">${reviewFieldsHtml(record)}</div><label class="review-note-field">人工覆核附註／修正理由<input name="reviewNote" maxlength="240" value="${escapeHtml(record.reviewNote||"")}" /></label>${record.sourceRecheck?`<label class="source-recheck"><input type="checkbox" name="sourceRecheckConfirmed" /> 已核對本筆原文、長者、日期及數值（需填理由）</label>`:""}${duplicateControls}<div><button type="button" class="outline-button" data-save-review="${escapeHtml(record.id)}">儲存附註並保留待處理</button><button type="submit" class="save-button">確認此筆紀錄</button></div></form>`;
  return `<article class="panel managed-record ${escapeHtml(record.status)}"><div class="managed-record-head"><div><p class="section-label">${escapeHtml(record.id)}・原始紀錄</p><h3>${escapeHtml(record.date||"日期待確認")} ${escapeHtml(displayTime(record.time))}｜${escapeHtml(resident.id+" "+resident.name)}・${categoryMeta[record.category].title}</h3><p>${record.source==="manual"?"登錄":"匯入"}人員：${escapeHtml(staff.name)}・原始登錄者：${escapeHtml(record.originalStaffId?staffById(record.originalStaffId).name:"待確認")}・建立：${escapeHtml(formatTimestamp(record.createdAt))}</p></div><span class="status-chip ${escapeHtml(record.status)}">${statusLabel(record.status)}</span></div><div class="original-record"><b>原始資料（唯讀保存）</b><p>${escapeHtml(source)}</p><p>原始長者：${escapeHtml(record.originalResidentId||"未確認")}・原始日期／時間：${escapeHtml(record.originalDate||"未確認")} ${escapeHtml(displayTime(record.originalTime))}</p><p>${escapeHtml(summary({...record,values:record.originalValues,note:record.originalNote}))}</p></div><p class="review-current"><b>目前整理結果：</b>${escapeHtml(summary(record))}</p>${record.completenessIssues?.length?`<p class="status-reason">${escapeHtml(record.completenessIssues.join("；"))}</p>`:""}${record.duplicateStatus==="possible"?'<p class="status-reason">另有疑似重複來源，須人工處理。</p>':""}${record.reviewNote?`<p class="existing-review-note">覆核附註：${escapeHtml(record.reviewNote)}</p>`:""}${actions}${history}</article>`;
}
function recordRevision(record,before,action,note){
  record.reviewedBy=state.currentStaffId;record.reviewedAt=new Date().toISOString();
  record.revisionHistory.push({action,at:record.reviewedAt,by:state.currentStaffId,role:currentStaff().role,note,before,after:snapshotRecord(record)});
}
function confirmByReviewer(record){record.status="confirmed";record.reviewStatus="confirmed";record.confirmedBy=state.currentStaffId;record.confirmedAt=new Date().toISOString();record.statusReason="已完成人工核對";}
function reopenRecord(record,note){
  if(!state.signedIn||!rolePermissions().canReviewRecord(record)||record.status!=="confirmed"||!note)return false;
  const before=snapshotRecord(record);record.duplicateOf=null;record.duplicateDecision=null;record.status="pending";record.confirmedBy=null;record.confirmedAt=null;markStatus(record,state.records);recordRevision(record,before,"提出更正",note);
  for(const alias of state.records.filter(r=>r.duplicateOf===record.id)){
    const b=snapshotRecord(alias);alias.duplicateOf=null;alias.duplicateDecision=null;alias.status="pending";alias.confirmedBy=null;alias.confirmedAt=null;markStatus(alias,state.records);recordRevision(alias,b,"主要紀錄重新覆核，解除關聯",note);
  }
  saveState();renderAll();showToast("已保留原確認歷程，現在需要重新覆核。");return true;
}
function applyReview(id,mode,form){
  const record=recordById(id),permissions=rolePermissions();
  if(!record||!permissions.canReviewRecord(record)||record.status==="confirmed")return showToast("目前角色沒有此筆紀錄的待覆核操作權限。");
  if(!["confirm","save","keep_separate","linked_duplicate"].includes(mode))return;
  const before=snapshotRecord(record),candidate={...record,values:clone(record.values)};
  const data=form?new FormData(form):null,note=data?String(data.get("reviewNote")||"").trim():record.reviewNote||"";
  if(data){for(const [k] of categoryMeta[record.category].fields){if(k==="note")candidate.note=String(data.get("field-note")||"").trim();else {const v=String(data.get("field-"+k)||"").trim();if(v!==""||Object.hasOwn(record.values,k))candidate.values[k]=v;}}const newResident=data.get("field-resident");if(newResident){if(!residentById(newResident))return showToast("請選擇有效長者。");candidate.residentId=newResident;}candidate.date=CareCore.validDate(data.get("field-date"))?data.get("field-date"):null;candidate.time=CareCore.validTime(data.get("field-time"))?data.get("field-time"):null;}
  if(candidate.sourceRecheck&&data?.get("sourceRecheckConfirmed")==="on"){if(!note)return showToast("重新核對原文必須填寫理由。");candidate.sourceRecheck=null;}
  const identityChanged=JSON.stringify([candidate.residentId,candidate.date,candidate.time,candidate.values])!==JSON.stringify([record.residentId,record.date,record.time,record.values]);
  const altered=identityChanged||candidate.note!==record.note;
  if(altered&&!note)return showToast("修正原整理結果必須填寫原因。");
  const candidates=(identityChanged?CareCore.duplicateCandidates(candidate,state.records):detectDuplicates(candidate,state.records)).filter(r=>r.duplicateOf!==record.id),issues=issuesFor(candidate);
  const target=mode==="linked_duplicate"?candidates.find(r=>r.id===data?.get("canonical")&&!r.duplicateOf):null;
  const duplicateAction=mode==="keep_separate"||mode==="linked_duplicate";
  if(duplicateAction&&!note)return showToast("重複判定請填寫人工核對理由。");
  if(mode==="linked_duplicate"&&(!target||!permissions.canReviewRecord(target)||issuesFor(target).length||issues.length))return showToast("請選擇具有完整資料的相符來源；須先補齊缺漏。");
  if(mode==="linked_duplicate"&&!CareCore.primaryContains(target,candidate))return showToast("主要紀錄未包含本筆所有已知欄位，請選擇資訊完整的主要紀錄或先人工補正，避免漏掉觀察內容。");
  Object.assign(record,candidate,{reviewNote:note,status:record.status==="confirmed"?"confirmed":"pending"});
  if(identityChanged){record.duplicateOf=null;record.duplicateDecision=null;record.duplicateDistinctWith=[];for(const other of state.records){if(other.id!==record.id&&other.duplicateDistinctWith?.includes(record.id)){const prior=snapshotRecord(other);other.duplicateDistinctWith=other.duplicateDistinctWith.filter(id=>id!==record.id);markStatus(other,state.records,other.status==="confirmed");recordRevision(other,prior,"相關紀錄內容更正，先前不同事件判定失效",note);}}}
  markStatus(record,state.records);
  let action="儲存覆核附註",message="已保存覆核附註與修訂歷程。";
  if(mode==="keep_separate"&&candidates.length){
    record.duplicateDistinctWith=[...new Set([...(record.duplicateDistinctWith||[]),...candidates.map(x=>x.id)])];record.duplicateDecision="distinct";
    for(const other of candidates){const prior=snapshotRecord(other);other.duplicateDistinctWith=[...new Set([...(other.duplicateDistinctWith||[]),record.id])];markStatus(other,state.records,other.status==="confirmed");recordRevision(other,prior,"人工判定為不同事件",note);}
    markStatus(record,state.records);action="判定不同事件";
  }
  if(mode==="linked_duplicate"){
    const targetBefore=snapshotRecord(target);
    record.duplicateOf=target.id;record.duplicateDecision="linked";
    if(target.status!=="confirmed"){confirmByReviewer(target);recordRevision(target,targetBefore,"人工確認主要紀錄及關聯來源",note);}
    markStatus(record,state.records);confirmByReviewer(record);record.duplicateStatus="linked";record.statusReason="同一事件的關聯來源，原始資料保留，統計一次。";
    action="關聯重複來源";message="已人工確認關聯，同一事件統計一次。";
  } else if(mode==="confirm"||mode==="keep_separate"){
    if(issuesFor(record).length){action="嘗試確認：待補資料";message="已保存；仍有缺漏，不能確認完成。";}
    else if(record.duplicateStatus==="possible"){action="嘗試確認：待處理疑似重複";message="已保存；疑似重複必須先判定。";}
    else {confirmByReviewer(record);action=mode==="keep_separate"?"判定不同事件並確認":"人工確認";message="已完成人工確認。";}
  }
  recordRevision(record,before,action,note);saveState();renderAll();showToast(message);
}

function renderStaff() { byId("backupLocal").hidden=!rolePermissions().manageResidents; byId("staffList").innerHTML = state.staff.map(person => `<article class="panel staff-card ${person.id === state.currentStaffId ? "current" : ""}"><div class="staff-card-top"><span class="avatar">${escapeHtml(person.name.charAt(0))}</span><div><h3>${escapeHtml(person.name)}</h3><p>帳號：${escapeHtml(person.id)}</p></div></div><span class="role-badge">${escapeHtml(person.role)}</span><ul>${person.rights.map(right => `<li>${escapeHtml(right)}</li>`).join("")}</ul>${person.id === state.currentStaffId ? `<p class="current-user">✓ 目前登入身分</p>` : `<button class="secondary-button" data-login="${person.id}">切換為此身分</button>`}</article>`).join(""); all("[data-login]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.login, `已切換為 ${staffById(button.dataset.login).name}（${staffById(button.dataset.login).role}）。`))); }

function renderAll() { byId("appDate").textContent = `日照中心・${formatDate(todayKey())}`; renderStaffIdentity(); renderRoleDashboard(); renderDashboard(); renderResidents(); renderRawCapture(); renderRecordWorkspace(); renderReports(); renderReviewManagement(); renderStaff(); setRoleViewVisibility(); }
function allowedViews() { const role = currentStaff().role; return role === "照服員" ? ["dashboard", "residents", "record", "reports", "staff"] : role === "行政人員" ? ["dashboard", "residents", "reviews", "reports", "staff"] : role === "日照中心主任" ? ["dashboard", "residents", "reports", "staff"] : ["dashboard", "residents", "record", "reviews", "reports", "staff"]; }
function setRoleViewVisibility() { const views = allowedViews(); all("[data-view]").forEach(button => button.classList.toggle("hidden", !views.includes(button.dataset.view))); }

function resolveResidentInput(value){
  const q=String(value||"").normalize("NFKC").trim().toLowerCase();
  const matches=state.residents.filter(r=>[r.id,r.name,r.id+"｜"+r.name].some(v=>String(v).normalize("NFKC").toLowerCase()===q));
  return matches.length===1?matches[0]:null;
}
function submitCareRecord(event){
  event.preventDefault();if(!rolePermissions().create)return showToast("目前角色沒有新增紀錄權限。");
  const data=new FormData(event.currentTarget),resident=resolveResidentInput(byId("recordResidentSearch").value),date=data.get("date"),time=data.get("time");
  if(!resident||resident.id!==state.selectedResidentId||date!==state.recordDate||!CareCore.validDate(date)||!CareCore.validTime(time))return showToast("請先確認長者、實際照護日期與時間。");
  const values={};for(const [key] of categoryMeta[state.activeCategory].fields)if(key!=="note")values[key]=String(data.get(key)||"").trim();
  const note=String(data.get("note")||"").trim(),rawEntry={id:uid("RAW"),text:resident.id+" "+date+" "+time+" "+categoryMeta[state.activeCategory].title+"："+Object.entries(values).filter(([,v])=>v).map(([k,v])=>k+"："+v).join("、")+(note?"；"+note:""),source:"manual",enteredBy:state.currentStaffId,enteredAt:new Date().toISOString(),date};
  state.rawSources.push(rawEntry);
  const record=extractionRecord({residentId:resident.id,date,time,category:state.activeCategory,values,note,rawEntry,source:"manual"});markStatus(record,state.records);
  const continuous=byId("continueEntry").checked;state.records.push(record);state.reportResidentId=resident.id;state.reportDate=date;selectedReportVersion=null;
  delete state.formDrafts[structuredDraftKey()];saveState();
  if(continuous){const i=state.residents.findIndex(r=>r.id===resident.id);state.selectedResidentId=state.residents[(i+1)%state.residents.length].id;const key=structuredDraftKey();state.formDrafts[key]={...(state.formDrafts[key]||{}),continuous:true};saveState();renderAll();showToast("已儲存，準備為 "+state.selectedResidentId+" 連續新增；"+statusLabel(record.status)+"。");}
  else {navigate("dashboard",true);showToast("已保存原始紀錄・"+statusLabel(record.status)+"。");}
}
function submitResident(event){
  event.preventDefault();if(!rolePermissions().manageResidents)return showToast("目前角色沒有新增長者權限。");
  const data=new FormData(event.currentTarget),name=String(data.get("name")||"").trim();if(!name)return showToast("請輸入姓名或代號。");
  const ids=state.residents.map(r=>Number(r.id.slice(1))).filter(Number.isFinite),id="L"+String(Math.max(0,...ids)+1).padStart(2,"0");
  state.residents.push({id,name,gender:data.get("gender"),birth:String(data.get("birth")||"").trim(),contact:String(data.get("contact")||"").trim(),notice:String(data.get("notice")||"").trim(),dailyPlan:toPlan(data.getAll("dailyPlan")),dailyPlans:{},createdAt:new Date().toISOString()});
  state.selectedResidentId=id;state.reportResidentId=id;selectedReportVersion=null;saveState();event.currentTarget.reset();byId("residentFormPanel").classList.add("hidden");renderAll();showToast(id+" 已建立。");
}
function renderPlanOptions(){byId("residentPlanOptions").innerHTML=Object.entries(categoryMeta).map(([k,m])=>`<label><input type="checkbox" name="dailyPlan" value="${k}" ${defaultPlan.includes(k)?"checked":""} /> ${m.icon} ${m.title}</label>`).join("");}
function finalizeCurrentReport(){
  const resident=residentById(state.reportResidentId),date=state.reportDate;if(!rolePermissions().finalize||!resident||reportScope!=="individual"||selectedReportVersion)return showToast("目前角色或報告類型無法建立正式版本。");
  const e=reportEligibility(resident,date);if(!e.ready)return showToast("仍有待處理、日期未確認或缺漏資料，不能建立正式版本。");
  const key=reportKey(resident,date),last=state.reportVersions[key],hash=reportHash(e.allRecords,resident,date);
  if(last?.schemaVersion===SCHEMA_VERSION&&last.recordHash===hash)return showToast("此版本已確認。");
  if(last)state.reportHistory[key]=[...(state.reportHistory[key]||[]),clone(last)];
  const sourceIds=new Set(e.allRecords.map(r=>r.sourceId).filter(Boolean));
  state.reportVersions[key]={id:uid("V"),schemaVersion:SCHEMA_VERSION,generatedAt:new Date().toISOString(),confirmedBy:state.currentStaffId,confirmedByName:currentStaff().name,recordHash:hash,recordIds:e.allRecords.map(r=>r.id),snapshot:clone(e.allRecords),plan:clone(planFor(resident,date)),completeness:reportCompleteness(resident,date,e.allRecords),residentSnapshot:{id:resident.id,name:resident.name},staffSnapshot:Object.fromEntries(state.staff.map(r=>[r.id,{name:r.name,role:r.role}])),sourceSnapshot:clone(state.rawSources.filter(r=>sourceIds.has(r.id)))};
  saveState();renderReports();showToast("已建立新的正式確認版本；舊版本仍保留。");
}
function exportLocalBackup(){
  if(!rolePermissions().manageResidents&&!storageReadIssue&&!storageWriteIssue)return showToast("請以管理身分下載備份。");
  let raw=null,legacy=null,prePhase1=null;try{raw=localStorage.getItem(STORAGE_KEY);legacy=localStorage.getItem(LEGACY_STORAGE_KEY);prePhase1=localStorage.getItem(MIGRATION_BACKUP_KEY)||migrationBackup;}catch(e){}
  const content={exportedAt:new Date().toISOString(),storedRaw:raw,legacyRaw:legacy,prePhase1Raw:prePhase1,inMemory:state};
  const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:"application/json"})),link=document.createElement("a");link.href=url;link.download="CARE_FLOW_本機備份_"+todayKey()+".json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function downloadText(lines,name){
  const blob=new Blob(["\uFEFF"+lines.join("\n")],{type:"text/plain;charset=utf-8"}),link=document.createElement("a"),url=URL.createObjectURL(blob);
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function reportExport(){
  if(!state.signedIn)return null;
  const date=state.reportDate;
  if(reportScope==="center"){
    const raw=orderedRecords(date),records=effectiveRecords(raw),att=CareCore.actualAttendance(records);
    return {name:"CARE_FLOW_中心總報告_"+date+".txt",lines:["CARE FLOW｜中心每日總報告（管理摘要／非正式個別日報）","日期："+formatDate(date),"確認出席："+att.attended+" 位","照護事件："+records.length+" 筆；原始來源："+raw.length+" 筆","待處理："+pendingRecords(date).length+" 筆","",...state.residents.map(r=>{const v=reportEligibility(r,date);return r.id+"｜"+r.name+"："+effectiveRecords(v.allRecords).length+" 筆事件；"+v.missing.length+" 項計畫未登錄；"+(v.unresolved.length+v.unknown.length)+" 筆待處理；"+v.warnings.length+" 份原文待核對";})]};
  }
  const resident=residentById(state.reportResidentId),model=buildReportModel(resident,date);
  const lines=["CARE FLOW｜"+model.identity.id+" "+model.identity.name+" 一日照護報告","日期："+formatDate(date),"版本："+(model.version?(model.historical?"歷史版本（非目前正式版） ":"正式確認版 ")+model.version.id+"・"+formatTimestamp(model.version.generatedAt)+"・確認人員："+(model.version.confirmedByName||model.staff[model.version.confirmedBy]?.name||"未記錄"):"工作草稿"),"照護事件："+model.effective.length+" 筆；原始來源紀錄："+model.records.length+" 筆","","【資料完整性】"];
  for(const [key,meta] of Object.entries(categoryMeta))lines.push(meta.title+"："+statusCopy(model.completeness[key],key));
  if(!model.version)lines.push("日期未確認："+model.eligibility.unknown.length+" 筆；未核對原文："+model.eligibility.warnings.length+" 份");
  for(const [key,meta] of Object.entries(categoryMeta)){
    lines.push("","【"+meta.title+"】");const items=model.effective.filter(r=>r.category===key);
    if(!items.length)lines.push(model.plan.includes(key)?"尚未登錄（不代表照護工作未完成）":"不適用");
    for(const r of items){const aliases=model.records.filter(x=>x.duplicateOf===r.id&&x.status==="confirmed");lines.push(displayTime(r.time)+" "+summary(r)+"（"+(model.staff[r.staffId]?.name||"未記錄")+"・"+statusLabel(r.status)+"）","來源："+[r,...aliases].map(x=>x.sourceId||x.id).join("、")+(r.reviewNote?"；覆核附註："+r.reviewNote:""));for(const alias of aliases.filter(x=>x.note&&x.note!==r.note))lines.push("關聯來源補充（"+alias.id+"）："+alias.note);}
  }
  if(model.version?.sourceSnapshot){lines.push("","【原始來源索引】",...model.rawSources.map(r=>r.id+"｜"+sourceLabel(r.source)+"｜"+r.text));}
  return {name:model.identity.id+"_"+date+"_"+(model.historical?"歷史":model.version?"正式":"草稿")+"日報.txt",lines};
}
function downloadReport(){const content=reportExport();if(content){downloadText(content.lines,content.name);showToast("已下載目前顯示的報告。");}}


all(".nav-item, .mobile-nav-item").forEach(b=>b.onclick=()=>{if(b.dataset.view==="reports"){setReportScope("individual",true);}else navigate(b.dataset.view);});
all("[data-go]").forEach(b=>b.onclick=()=>{if(b.dataset.go==="reports"){state.reportDate=todayKey();setReportScope("center",true);}else navigate(b.dataset.go);});
byId("logoutButton").onclick=signOut;byId("backupLocal").onclick=exportLocalBackup;byId("backupRecovery").onclick=exportLocalBackup;
byId("residentSearch").oninput=renderResidents;
byId("openResidentForm").onclick=()=>{if(!rolePermissions().manageResidents)return showToast("目前角色沒有新增長者權限。");renderPlanOptions();byId("residentFormPanel").classList.remove("hidden");};
byId("closeResidentForm").onclick=()=>byId("residentFormPanel").classList.add("hidden");byId("residentForm").onsubmit=submitResident;
byId("careRecordForm").onsubmit=submitCareRecord;
byId("recordResidentSearch").onchange=e=>{if(!rolePermissions().create)return;saveStructuredDraft();const r=resolveResidentInput(e.target.value);if(!r){byId("recordResidentSearch").setCustomValidity("請選擇唯一、完整的長者姓名或編號。");byId("recordResidentSearch").reportValidity();return;}byId("recordResidentSearch").setCustomValidity("");state.selectedResidentId=r.id;saveState();renderRecordWorkspace();};
byId("recordResidentSearch").oninput=e=>e.target.setCustomValidity("");
byId("recordDate").onchange=e=>{if(!rolePermissions().create)return;saveStructuredDraft();if(!CareCore.validDate(e.target.value)){e.target.value=state.recordDate;showToast("請選擇有效照護日期。");return;}state.recordDate=e.target.value;saveState();renderRecordWorkspace();};
byId("careRecordForm").oninput=e=>{if(!["recordResidentSearch","recordDate"].includes(e.target.id))saveStructuredDraft();};
byId("careRecordForm").onchange=e=>{if(!["recordResidentSearch","recordDate"].includes(e.target.id))saveStructuredDraft();};
byId("restoreStructuredLegacy").onclick=()=>{if(!rolePermissions().create)return;const k=state.selectedResidentId+":"+state.activeCategory,old=state.legacyDrafts[k];if(!old)return;if(confirm("舊草稿未記錄使用者與日期。確定將它複製到目前長者、日期與登入身分？目前草稿不會被自動覆寫。")){const key=structuredDraftKey();if(state.formDrafts[key]&&Object.values(state.formDrafts[key].values||{}).some(v=>v))return showToast("目前已有草稿，請先處理。");state.formDrafts[key]={values:clone(old.values||{}),time:old.time||"",continuous:!!old.continuous};saveState();renderRecordWorkspace();}};
byId("rawCaptureForm").onsubmit=submitRawCapture;byId("rawCaptureForm").oninput=saveRawDraft;byId("rawCaptureForm").onchange=saveRawDraft;
byId("rawHistory").onchange=renderRawCapture;byId("loadChallengeCases").onclick=loadChallengeCases;
byId("restoreRawLegacy").onclick=()=>{if(!rolePermissions().create||!state.legacyDrafts.raw?.text)return;if(state.formDrafts[rawDraftKey()]?.text)return showToast("目前已有原文草稿，請先處理。");if(confirm("舊原文草稿未記錄使用者或日期，確定複製給目前身分？")){state.formDrafts[rawDraftKey()]={...state.legacyDrafts.raw,date:""};saveState();renderRawCapture();}};
byId("reportResident").onchange=e=>{state.reportResidentId=e.target.value;selectedReportVersion=null;saveState();renderReports();};
byId("reportDatePicker").onchange=e=>{if(!CareCore.validDate(e.target.value)){e.target.value=state.reportDate;return;}state.reportDate=e.target.value;selectedReportVersion=null;saveState();renderReports();};
byId("reportVersionSelect").onchange=e=>{selectedReportVersion=e.target.value||null;renderReports();};
all("[data-report]").forEach(b=>b.onclick=()=>setReportScope(b.dataset.report));byId("downloadReport").onclick=downloadReport;byId("finalizeReport").onclick=finalizeCurrentReport;
byId("reviewFilter").onchange=e=>{state.reviewFilter=e.target.value;saveState();renderReviewManagement();};
byId("reviewResidentFilter").onchange=e=>{state.reviewResidentFilter=e.target.value;saveState();renderReviewManagement();};
byId("reviewDateMode").onchange=e=>{state.reviewDate=e.target.value==="date"?todayKey():e.target.value;saveState();renderReviewManagement();};
byId("reviewDatePicker").onchange=e=>{if(CareCore.validDate(e.target.value)){state.reviewDate=e.target.value;saveState();renderReviewManagement();}};
byId("helpButton").onclick=()=>byId("modalBackdrop").classList.remove("hidden");byId("modalClose").onclick=()=>byId("modalBackdrop").classList.add("hidden");byId("modalBackdrop").onclick=e=>{if(e.target===byId("modalBackdrop"))byId("modalBackdrop").classList.add("hidden");};
document.addEventListener("keydown",e=>{if(e.key==="Escape")byId("modalBackdrop").classList.add("hidden");});
renderAll();renderLoginGate();
if(storageReadIssue){byId("storageNotice").hidden=false;byId("storageNotice").textContent=storageReadIssue;byId("loginStorageNotice").hidden=false;byId("loginStorageNotice").textContent=storageReadIssue;byId("backupRecovery").hidden=false;byId("loginOptions").querySelectorAll("button").forEach(b=>b.disabled=true);}
else if(migrationBackup){try{saveState();}catch(e){console.error("Migration was not written",e);}}
