const STORAGE_KEY = "care-flow-workflow-test-state-v1";
const LEGACY_STORAGE_KEY = "care-flow-workflow-test-legacy-v1";
const MIGRATION_BACKUP_KEY = "care-flow-workflow-test-backup-v1";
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
  const candidates=CareCore.possibleDuplicates(record,pool).filter(r=>!record.duplicateDistinctWith?.includes(r.id)&&!r.duplicateDistinctWith?.includes(record.id));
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
const DEMO_QR_IDS={L01:"Qb90d127c-f6e1-4b1d-9e65-05f493e7efb0",L02:"Qcf78ab01-9d63-4750-a195-c0276fb3cb32",L03:"Q8e5e293f-835a-4555-a538-111fcb56b11a"};
const validQrId=value=>typeof value==="string"&&/^Q[A-Za-z0-9-]{12,80}$/.test(value);
function ensureQrIds(residents,seed=false){
  const used=new Set(residents.filter(r=>validQrId(r.qrId)).map(r=>r.qrId));let changed=false;
  for(const resident of residents){
    if(validQrId(resident.qrId))continue;
    const demo=initialState.residents.find(r=>r.id===resident.id&&["name","gender","birth","contact"].every(k=>r[k]===resident[k])&&!resident.createdAt);
    let id=seed||demo?DEMO_QR_IDS[resident.id]:null;
    if(!id||used.has(id)){do{id=uid("Q");}while(used.has(id));}
    resident.qrId=id;used.add(id);changed=true;
  }
  return changed;
}

function freshState() {
  const fresh=clone(initialState);fresh.schemaVersion=SCHEMA_VERSION;fresh.reportDate=todayKey();fresh.recordDate=todayKey();fresh.reviewDate=todayKey();fresh.reportHistory={};fresh.legacyDrafts={};fresh.rawSources=[];fresh.qualitySamples=[];fresh.formDrafts={};fresh.planEvents=[];fresh.followupTasks=[];fresh.attendanceNotes=[];fresh.handoffEntries=[];
  fresh.residents=fresh.residents.map(r=>({...r,dailyPlans:{}}));ensureQrIds(fresh.residents,true);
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
  saved.rawSources=saved.rawSources||[];saved.qualitySamples=Array.isArray(saved.qualitySamples)?saved.qualitySamples:[];saved.reportVersions=saved.reportVersions||{};saved.reportHistory=saved.reportHistory||{};saved.planEvents=saved.planEvents||[];
  saved.formDrafts=saved.formDrafts||{};saved.legacyDrafts=saved.legacyDrafts||{};saved.followupTasks=Array.isArray(saved.followupTasks)?saved.followupTasks:[];saved.attendanceNotes=Array.isArray(saved.attendanceNotes)?saved.attendanceNotes:[];saved.handoffEntries=Array.isArray(saved.handoffEntries)?saved.handoffEntries:[];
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
let state=loadState(),toastTimer,selectedReportVersion=null,reportScope="individual",reportPurpose="daily";
const qrIdsNeedSave=ensureQrIds(state.residents);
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
const CARE_FLOW_URL="https://lleaa251-cpu.github.io/CARE-FLOW22/workflow-test/";
function qrBaseUrl(){
  const loc=window.location;
  if(loc&&/^https?:$/.test(loc.protocol))return loc.origin+loc.pathname.replace(/index\.html$/i,"").replace(/\/?$/,"/");
  return CARE_FLOW_URL;
}
function qrPayload(id){return qrBaseUrl()+"#qr="+encodeURIComponent(id);}
function extractQrId(value){
  const input=String(value||"").trim();if(validQrId(input))return input;
  try{
    const url=new URL(input);const normalize=u=>u.origin+u.pathname.replace(/index\.html$/i,"").replace(/\/?$/,"/");
    if(![qrBaseUrl(),CARE_FLOW_URL].includes(normalize(url)))return null;
    const params=new URLSearchParams(url.hash.slice(1)),ids=params.getAll("qr");
    return ids.length===1&&validQrId(ids[0])?ids[0]:null;
  }catch(e){return null;}
}
function qrResident(value){
  const id=extractQrId(value);if(!id)return null;
  const matches=state.residents.filter(r=>r.qrId===id&&r.active!==false);
  if(matches.length||state.residents.some(r=>r.qrId===id))return matches.length===1&&state.residents.filter(r=>r.qrId===id).length===1?matches[0]:null;
  const demoId=Object.keys(DEMO_QR_IDS).find(k=>DEMO_QR_IDS[k]===id),seed=initialState.residents.find(r=>r.id===demoId);
  const demo=state.residents.filter(r=>seed&&r.id===demoId&&r.active!==false&&!r.createdAt&&["name","gender","birth","contact"].every(k=>r[k]===seed[k]));
  return demo.length===1?demo[0]:null;
}
function publicQrId(resident){
  const seed=initialState.residents.find(r=>r.id===resident?.id&&!resident.createdAt&&["name","gender","birth","contact"].every(k=>r[k]===resident[k]));
  const demo=seed&&DEMO_QR_IDS[seed.id];
  return demo&&!state.residents.some(r=>r.id!==resident.id&&r.qrId===demo)?demo:resident?.qrId;
}
const qrSvgCache=new Map();
function qrSvg(resident){
  if(!resident||!validQrId(resident.qrId)||state.residents.filter(r=>r.qrId===resident.qrId).length!==1||resident.active===false)return "";
  const payload=qrPayload(publicQrId(resident));if(qrSvgCache.has(payload))return qrSvgCache.get(payload);
  const matrix=CareQR.matrix(payload),size=matrix.length+8;
  const path=matrix.map((row,y)=>row.map((dark,x)=>dark?"M"+(x+4)+" "+(y+4)+"h1v1h-1z":"").join("")).join("");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="128" height="128" shape-rendering="crispEdges" role="img" aria-label="長者專屬 QR Code"><rect width="${size}" height="${size}" fill="#fff"/><path fill="#152e2d" d="${path}"/></svg>`;
  if(qrSvgCache.size>=150)qrSvgCache.clear();qrSvgCache.set(payload,svg);return svg;
}
function qrBox(resident){const svg=qrSvg(resident);return svg?svg+`<span>專屬 QR Code</span><small>${escapeHtml(resident.id)}</small>`:'<span>QR 待人工核對</span>';}
function downloadResidentQr(id){
  if(!state.signedIn||!allowedViews().includes("residents"))return;
  const resident=residentById(id),svg=qrSvg(resident);if(!svg)return showToast("長者 QR 無法辨識。");
  const u=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="CARE_FLOW_QR_"+resident.id+".svg";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
let qrStream=null,qrCameraSession=0,qrTimer=null;
function stopQrCamera(){
  qrCameraSession++;if(qrTimer!==null){clearInterval(qrTimer);qrTimer=null;}if(qrStream){qrStream.getTracks().forEach(t=>t.stop());qrStream=null;}
  const video=byId("qrVideo");if(video){video.srcObject=null;video.hidden=true;}
}
function closeQrScanner(){stopQrCamera();byId("qrScanner").classList.add("hidden");}
function openQrScanner(){
  if(!rolePermissions().create)return;
  byId("qrScanText").value="";byId("qrScanStatus").textContent=typeof BarcodeDetector==="undefined"?"此瀏覽器不支援內建 QR 辨識，仍可用手機相機開啟 QR 連結，或貼上掃碼槍結果。":"請將長者 QR 對準相機，或選擇圖片。";
  byId("qrScanner").classList.remove("hidden");
}
function selectQrResident(value){
  if(!state.signedIn)return false;
  const resident=qrResident(value);if(!resident){showToast("QR 無法配對：未識別、重複或停用的長者，未變更選擇。");return false;}
  if(document.querySelector("#record.view.active")&&rolePermissions().create)try{saveStructuredDraft();}catch(e){return false;}
  const prev={selectedResidentId:state.selectedResidentId,reportResidentId:state.reportResidentId},beforeVersion=selectedReportVersion;
  state.selectedResidentId=resident.id;state.reportResidentId=resident.id;selectedReportVersion=null;
  try{saveState();}catch(e){Object.assign(state,prev);selectedReportVersion=beforeVersion;return false;}
  navigate(rolePermissions().create?"record":"residents",true);showToast("已帶入長者 "+resident.id+"｜"+resident.name);return true;
}
function applyQrDeepLink(){
  const hash=window.location?.hash||"";if(!hash.startsWith("#qr=")||!state.signedIn)return false;
  if(selectQrResident(qrBaseUrl()+hash)){window.history?.replaceState?.(null,"",window.location.pathname+window.location.search);return true;}
  return false;
}
function scanQrResults(results){
  const values=[...new Set(results.map(r=>r.rawValue).filter(Boolean))];
  if(values.length>1){byId("qrScanStatus").textContent="畫面含多個不同 QR Code，請一次只掃一位長者。";return false;}
  if(values.length!==1)return false;
  if(selectQrResident(values[0])){closeQrScanner();return true;}
  byId("qrScanStatus").textContent="此 QR 沒有唯一可用的長者配對。";return false;
}
async function startQrCamera(){
  if(typeof BarcodeDetector==="undefined"||!globalThis.navigator?.mediaDevices?.getUserMedia){byId("qrScanStatus").textContent="此裝置不支援網頁相機掃碼。請使用手機相機或貼上掃碼內容。";return;}
  stopQrCamera();const session=qrCameraSession;
  try{
    const detector=new BarcodeDetector({formats:["qr_code"]});
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if(session!==qrCameraSession){stream.getTracks().forEach(t=>t.stop());return;}
    qrStream=stream;const video=byId("qrVideo");video.srcObject=stream;video.hidden=false;await video.play();
    byId("qrScanStatus").textContent="請對準一張長者 QR Code。";let busy=false;
    qrTimer=setInterval(async()=>{if(busy||session!==qrCameraSession||video.readyState<2)return;busy=true;try{const found=await detector.detect(video);if(session===qrCameraSession)scanQrResults(found);}catch(e){byId("qrScanStatus").textContent="相機辨識失敗，請使用其他掃描方式。";stopQrCamera();}finally{busy=false;}},300);
  }catch(e){if(session===qrCameraSession){stopQrCamera();byId("qrScanStatus").textContent="無法開啟相機，請確認瀏覽器權限或使用手機相機／掃碼槍。";}}
}
async function scanQrImage(event){
  const file=event.target.files?.[0];if(!file)return;
  if(typeof BarcodeDetector==="undefined"){byId("qrScanStatus").textContent="此瀏覽器不支援圖片 QR 辨識。請改用手機相機或貼上掃碼結果。";return;}
  let bitmap;const session=qrCameraSession;
  try{bitmap=await createImageBitmap(file);const detector=new BarcodeDetector({formats:["qr_code"]}),results=await detector.detect(bitmap);if(session!==qrCameraSession)return;if(!results.length)byId("qrScanStatus").textContent="圖片中找不到 QR Code，請確認清晰度。";else scanQrResults(results);}
  catch(e){byId("qrScanStatus").textContent="圖片辨識失敗，未變更長者。";}finally{bitmap?.close();event.target.value="";}
}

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
function detectDuplicates(candidate,pool=state.records){return CareCore.possibleDuplicates(candidate,pool).filter(r=>!candidate.duplicateDistinctWith?.includes(r.id)&&!r.duplicateDistinctWith?.includes(candidate.id));}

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

function extractionRecord({residentId,date=null,time,category,values={},note="",rawEntry,source,sourceFragment=null,sourceOffset=null,sourceLine=null}) {
  const record={id:uid("R"),residentId,staffId:state.currentStaffId,originalStaffId:source==="manual"?state.currentStaffId:null,date:CareCore.validDate(date)?date:null,time:CareCore.validTime(time)?time:null,category,values:clone(values),originalValues:clone(values),note,originalNote:note,originalDate:date,originalTime:time,originalResidentId:residentId,source,sourceId:rawEntry?.id||null,originalText:rawEntry?.text||note,sourceFragment,sourceOffset,sourceLine,createdAt:new Date().toISOString(),status:"pending",reviewNote:"",duplicateDistinctWith:[],revisionHistory:[]};
  markStatus(record,[]);record.revisionHistory.push({action:source==="manual"?"手動登錄":"規則式擷取",at:record.createdAt,by:state.currentStaffId,before:null,after:snapshotRecord(record)});return record;
}
function extractRawText(rawEntry) { const result=CareCore.parseRaw(rawEntry,state.residents.map(r=>r.id));rawEntry.extractionWarnings=result.warnings;return result.events.map(event=>extractionRecord({...event,rawEntry,source:rawEntry.source})); }
function addParsedRecords(rawEntry) {
  const records=extractRawText(rawEntry),pool=[...state.records,...records];
  records.forEach(r=>markStatus(r,pool));state.records.push(...records);return records;
}
const CONTEST_TEXT="09:10 L01 到班，血壓 128/76 mmHg，照服員已記錄。\n10:20 L01 參與團體活動 15 分鐘，照服員另寫在活動表。\n12:05 L02 午餐約吃八成，紙本與系統均有相同紀錄。\n14:30 L01 再次量測，紀錄尚未填入數值。";
const PHOTO_MAX_BYTES=1000000,PHOTO_INPUT_MAX_BYTES=25*1024*1024;
const safeImage=value=>typeof value==="string"&&value.length<=1500000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
function canImportSources(){const p=rolePermissions();return p.create||p.review;}
function sourceAttachmentHtml(raw){
  return (raw.captureMode==="camera"?'<p>取得方式：手機相機／拍照入口</p>':"")+(raw.imageTransformed?'<p>照片於裝置端縮圖或轉為 JPEG；非原檔位元組，來源畫面留存。</p>':"")+(raw.fileName?'<p>原始檔案：'+escapeHtml(raw.fileName)+'</p>':"")+
    (raw.reviewedText&&raw.reviewedText!==raw.text?'<p class="source-text">人工校正辨識稿：'+escapeHtml(raw.reviewedText)+'</p>':"")+
    (safeImage(raw.originalImage)?'<details class="source-attachment"><summary>檢視原始紙本照片</summary><img alt="原始紙本紀錄" loading="lazy" src="'+raw.originalImage+'"></details>':"");
}
function prepareImport(input){
  if(!canImportSources())throw Error("目前身分不能匯入照護資料。");
  const text=String(input.text??""),reviewedText=String(input.reviewedText??"");
  if(!CareCore.validDate(input.date))throw Error("請確認原始照護日期。");
  if(!["paper","system","activity","voice"].includes(input.source))throw Error("請選擇原始來源。");
  if(!text.trim()&&!reviewedText.trim()&&!safeImage(input.originalImage))throw Error("請提供原始文字或照片。");
  if(text.length>30000||reviewedText.length>30000)throw Error("文字過長，請拆分為較小的原始文件。");
  if(input.originalImage&&!safeImage(input.originalImage))throw Error("照片格式或大小不支援。");
  const entry={id:uid("RAW"),date:input.date,source:input.source,text,reviewedText:reviewedText.trim()?reviewedText:null,originalImage:input.originalImage||null,fileName:String(input.fileName||"").slice(0,200),method:input.method||"text",captureMode:input.captureMode==="camera"?"camera":input.captureMode==="gallery"?"gallery":null,imageTransformed:input.imageTransformed===true,originalPhotoBytes:Number.isSafeInteger(input.originalPhotoBytes)&&input.originalPhotoBytes>0?input.originalPhotoBytes:null,enteredBy:state.currentStaffId,enteredAt:new Date().toISOString()};
  const already=state.rawSources.find(e=>e.source===entry.source&&e.date===entry.date&&((entry.originalImage&&entry.originalImage===e.originalImage)||(!entry.originalImage&&!e.originalImage&&entry.text.trim()&&entry.text===e.text&&(entry.fileName||"")===(e.fileName||""))));
  if(already)throw Error("此日期及來源的相同原始文件已匯入（"+already.id+"）；請查看既有紀錄，無須重新登打。");
  const result=CareCore.parseDocument(entry,state.residents.map(r=>r.id));
  entry.extractionWarnings=result.warnings;
  const records=result.events.map(e=>extractionRecord({...e,rawEntry:entry,source:entry.source}));
  const pool=[...state.records,...records];
  records.forEach(r=>markStatus(r,pool));
  return {entry,records};
}
// Independent quality auditing: original OCR (never the corrected import) is the prediction.
const qualityConditions={normal:"一般／光線充足",dim:"光線不足",angle:"傾斜拍攝",handwritten:"手寫文字",table:"複雜表格",shadow:"陰影／摺痕",other:"其他情境"};
let qualityContext=null,qualityDraft=null,qualitySaving=false;
const qualityKeys=new WeakMap();
const qualityEligible=raw=>raw?.method==="ocr"&&safeImage(raw.originalImage);
// Content fingerprint for duplicate sample accounting, not an authentication hash.
function qualityPhotoKey(raw){
  if(raw.qualityOnly&&raw.qualityPhotoKey)return raw.qualityPhotoKey;
  if(qualityKeys.has(raw))return qualityKeys.get(raw);
  const data=raw.originalImage||"";let a=2166136261,b=0x9e3779b9;
  for(let i=0;i<data.length;i++){const c=data.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^(c+i),0x85ebca6b);}
  const key=data.length+"-"+(a>>>0).toString(16)+"-"+(b>>>0).toString(16);qualityKeys.set(raw,key);return key;
}
async function qualityTestThumbnail(data){
  if(data.length<=40000)return data;
  const image=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error("無法產生品質測試縮圖，請保留原照片並重新選擇。"));i.src=data;});
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx||!image.naturalWidth||!image.naturalHeight)throw Error("裝置無法產生品質測試縮圖。");
  let scale=Math.min(1,720/Math.max(image.naturalWidth,image.naturalHeight));
  for(let i=0;i<6;i++){
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const result=canvas.toDataURL("image/jpeg",.65);if(safeImage(result)&&result.length<=45000){canvas.width=1;canvas.height=1;return result;}scale*=.7;
  }
  throw Error("無法縮小品質測試照片，請改用較小照片。");
}
function qualitySources(){
  const unique=new Map();
  for(const raw of [...state.rawSources,...state.qualitySamples].filter(qualityEligible)){
    const key=qualityPhotoKey(raw),old=unique.get(key);
    if(!old||(!old.qualityAudit&&raw.qualityAudit))unique.set(key,raw);
  }
  return [...unique.values()];
}
function qualityAlreadyAudited(raw){return qualitySources().some(x=>qualityPhotoKey(x)===qualityPhotoKey(raw)&&x.qualityAudit);}
function qualityCanAssess(raw){return state.signedIn&&canImportSources()&&qualityEligible(raw)&&(raw.enteredBy===state.currentStaffId||rolePermissions().review)&&!qualityAlreadyAudited(raw);}
function qualityCandidates(raw){
  const result=CareCore.parseDocument({date:raw.date,text:raw.text,reviewedText:null},state.residents.map(r=>r.id));
  const fields=[],warnings=[...result.warnings];
  for(const [index,event] of result.events.entries()){
    const group="第 "+(index+1)+" 筆｜"+(event.residentId||"未辨識")+"・"+displayTime(event.time)+"・"+categoryMeta[event.category].title;
    const add=(key,label,value)=>{if(String(value??"").trim())fields.push({event:index+1,group,key,label,value:String(value)});};
    add("residentId","長者編號",event.residentId);add("time","實際時間",event.time);add("category","紀錄類別",categoryMeta[event.category].title);
    for(const [key,value] of Object.entries(event.values||{}))add(key,categoryMeta[event.category].fields.find(f=>f[0]===key)?.[1]||key,value);
    // Generated explanations/notes are not OCR fields and are not credited as recognized.
    for(const issue of issuesFor(event))warnings.push(group+"："+issue);
  }
  return {fields,warnings:[...new Set(warnings)]};
}
function qualityMissingLines(value){
  const lines=String(value??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length>100||lines.some(s=>s.length>240))throw Error("每類漏擷取最多 100 行，每行最多 240 字，請拆分文件檢測。");
  return lines;
}
function buildQualityAudit(raw,draft){
  if(!qualityEligible(raw)||!draft?.complete)throw Error("請確認原圖，完成品質核對後再保存。");
  if(!Object.hasOwn(qualityConditions,draft.condition)||!["correct","wrong","na"].includes(draft.warningCheck))throw Error("請選擇拍攝情境及缺漏提示判定。");
  const {fields,warnings}=qualityCandidates(raw);
  const missingIds=qualityMissingLines(draft.missingIds),missingFields=qualityMissingLines(draft.missingFields);
  const counts=CareCore.qualityCounts(fields,draft.decisions,missingIds,missingFields);
  const reference=String(draft.reference??"");
  if(reference.trim()&&!draft.referenceChecked)throw Error("請確認逐字核對過完整原圖文字，才能計算文字準確率。");
  const characters=CareCore.characterQuality(raw.text,reference);
  if(reference.trim()&&!characters)throw Error("文字基準不能只有空白。");
  if(!characters&&!CareCore.qualityTotal(counts.fields)&&draft.warningCheck==="na")throw Error("此次沒有可計算的項目，請先核對照片。");
  return {version:1,at:new Date().toISOString(),by:state.currentStaffId,condition:draft.condition,reference:characters?reference:null,characters,fields:fields.map((f,i)=>({...f,decision:draft.decisions[i]})),missingIds,missingFields,counts,warningCheck:draft.warningCheck,warnings};
}
function qualityPct(value){return value===null||!Number.isFinite(value)?"尚無資料":value.toFixed(1)+"%";}
function qualityCharacterRate(c){return c.reference?Math.max(0,100*(1-c.errors/c.reference)):null;}
function qualitySummary(a){
  return "欄位 "+qualityPct(CareCore.qualityRate(a.counts.fields))+"｜長者 "+qualityPct(CareCore.qualityRate(a.counts.identity))+"｜文字 "+qualityPct(a.characters?qualityCharacterRate(a.characters):null);
}
function renderQualityImport(){
  const eligible=qualityEligible(importPrepared?.entry);
  byId("qualityImportPanel").hidden=!eligible;
  byId("removeQualityDraft").hidden=!qualityDraft;
  byId("openQualityImport").textContent=qualityDraft?"重新核對品質":"檢測辨識品質";
  byId("openQualityImport").disabled=eligible&&qualityAlreadyAudited(importPrepared.entry);
  byId("qualityImportSummary").textContent=qualityDraft?"已完成檢測，匯入時一併保存。"+qualitySummary(buildQualityAudit(importPrepared.entry,qualityDraft)):eligible&&qualityAlreadyAudited(importPrepared.entry)?"此張相同照片已有品質檢測，不重複計算。":"選填：依原始照片逐項檢測；不會將照護紀錄自動確認。";
}
function closeQualityDialog(){
  qualityContext=null;byId("qualityDialog").classList.add("hidden");byId("qualityImage").removeAttribute?.("src");
}
function openQualityDialog(raw,kind){
  if(!qualityCanAssess(raw)||raw.qualityAudit)return showToast("此身分無法檢測該照片，或此照片已完成檢測。");
  if(kind==="import"&&(!importPrepared||JSON.stringify(importInput())!==importStamp))return showToast("預覽已變更，請重新擷取。");
  qualityContext={raw,kind,stamp:kind==="import"?importStamp:null,owner:state.currentStaffId};
  const {fields,warnings}=qualityCandidates(raw),draft=kind==="import"?qualityDraft:null;
  byId("qualityImage").src=raw.originalImage;
  byId("qualityRawText").textContent=raw.text||"OCR 已執行，但未辨識出文字。";
  byId("qualityUseCorrected").disabled=!raw.reviewedText?.trim();
  byId("qualityUseRaw").disabled=!raw.text?.trim();
  byId("qualityCondition").value=draft?.condition||"";
  byId("saveQuality").textContent=kind==="import"?"暫存品質檢測，返回匯入":"保存品質檢測";byId("saveQualityOnly").hidden=kind!=="import";
  byId("qualityReference").value=draft?.reference||"";byId("qualityReferenceChecked").checked=Boolean(draft?.referenceChecked);
  byId("qualityMissingIds").value=draft?.missingIds||"";byId("qualityMissingFields").value=draft?.missingFields||"";
  byId("qualityWarningCheck").value=draft?.warningCheck||"";byId("qualityComplete").checked=Boolean(draft?.complete);
  byId("qualityFields").innerHTML=fields.length?fields.map((f,i)=>(i===0||fields[i-1].event!==f.event?'<h5 class="quality-event">'+escapeHtml(f.group)+'</h5>':"")+'<label class="quality-field-row"><span><b>'+escapeHtml(f.label)+'</b><span class="quality-value">'+escapeHtml(f.value)+'</span></span><select name="quality-field-'+i+'" aria-label="'+escapeHtml(f.group+" "+f.label+"判定")+'" required><option value="">請判定</option>'+[["correct","正確"],["wrong","值錯誤"],["extra","多擷取"]].map(([v,t])=>'<option value="'+v+'" '+(draft?.decisions?.[i]===v?"selected":"")+'>'+t+'</option>').join("")+'</select></label>').join(""):'<p class="inline-notice">原始 OCR 未成功擷取任何欄位。請依原圖列出漏擷取項目，才能反映失敗結果。</p>';
  byId("qualityWarnings").innerHTML=warnings.length?'<ul>'+warnings.map(w=>'<li>'+escapeHtml(w)+'</li>').join("")+'</ul>':"<p>系統未提出缺漏提示。</p>";
  byId("qualityResult").textContent="";byId("qualityDialog").classList.remove("hidden");
}
function readQualityDraft(form,raw){
  const n=qualityCandidates(raw).fields.length,data=new FormData(form);
  return {condition:byId("qualityCondition").value,reference:byId("qualityReference").value,referenceChecked:byId("qualityReferenceChecked").checked,decisions:Array.from({length:n},(_,i)=>String(data.get("quality-field-"+i)||"")),missingIds:byId("qualityMissingIds").value,missingFields:byId("qualityMissingFields").value,warningCheck:byId("qualityWarningCheck").value,complete:byId("qualityComplete").checked};
}
async function submitQuality(event){
  event.preventDefault();if(qualitySaving)return;const context=qualityContext;
  try{
    if(!context||context.owner!==state.currentStaffId||!qualityCanAssess(context.raw))throw Error("身分或來源已變更，請重新開啟檢測。");
    const draft=readQualityDraft(event.currentTarget,context.raw),audit=buildQualityAudit(context.raw,draft);
    if(context.kind==="import"){
      if(context.stamp!==importStamp||!importPrepared||JSON.stringify(importInput())!==importStamp)throw Error("匯入預覽已變更，請重新擷取。");
      if(event.submitter?.id==="saveQualityOnly"){
        const before=state.qualitySamples;
        qualitySaving=true;byId("saveQuality").disabled=true;byId("saveQualityOnly").disabled=true;
        const thumbnail=await qualityTestThumbnail(context.raw.originalImage);
        if(qualityContext!==context||context.owner!==state.currentStaffId||!qualityCanAssess(context.raw)||context.stamp!==importStamp)throw Error("品質檢測已變更，請重新操作。");
        const sample={...context.raw,id:uid("QTEST"),qualityOnly:true,qualityPhotoKey:qualityPhotoKey(context.raw),originalImage:thumbnail,qualityAudit:audit};
        state.qualitySamples=[...before,sample];
        try{saveState();}catch(e){state.qualitySamples=before;throw e;}
        closeQualityDialog();closeImportDialog(true);navigate("dashboard",true);byId("qualityDisclosure").open=true;
        showToast("已保存品質測試，未新增任何照護紀錄。");
      }else{qualityDraft=draft;closeQualityDialog();renderQualityImport();showToast("品質檢測已暫存，將與原始來源一起保存。");}
    }else{
      const raw=state.rawSources.find(r=>r.id===context.raw.id);
      if(!raw||raw!==context.raw||raw.qualityAudit)throw Error("此來源已變更或已檢測。");
      raw.qualityAudit=audit;
      try{saveState();}catch(e){delete raw.qualityAudit;throw e;}
      closeQualityDialog();renderQualityDashboard();showToast("已保存品質檢測，未變更照護紀錄。");
    }
  }catch(e){if(qualityContext===context)byId("qualityResult").textContent=String(e.message||e);}finally{qualitySaving=false;byId("saveQuality").disabled=false;byId("saveQualityOnly").disabled=false;}
}
function qualitySavedDetails(raw,a){
  if(!state.signedIn||!(raw.enteredBy===state.currentStaffId||rolePermissions().review||a.by===state.currentStaffId))return "";
  const decision={correct:"正確",wrong:"值錯誤",extra:"多擷取"};
  const fields=Array.isArray(a.fields)?a.fields:[];
  return '<details class="quality-saved-detail"><summary>檢視核對明細</summary><p>缺漏提示：'+({correct:"正確",wrong:"錯誤／漏報／誤報",na:"未計入"}[a.warningCheck]||"未計入")+'</p>'+
    (fields.length?'<ul>'+fields.map(f=>'<li>'+escapeHtml(f.group+"｜"+f.label+"："+f.value+"（"+(decision[f.decision]||"未判定")+"）")+'</li>').join("")+'</ul>':"<p>沒有擷取欄位。</p>")+
    ((a.missingIds||[]).length||(a.missingFields||[]).length?'<p>漏擷取項目：</p><ul>'+[...(a.missingIds||[]),...(a.missingFields||[])].map(f=>'<li>'+escapeHtml(f)+'</li>').join("")+'</ul>':"")+
    (a.reference?'<p class="source-text">人工文字基準：'+escapeHtml(a.reference)+'</p>':"")+'</details>';
}
function renderQualityDashboard(){
  const sources=qualitySources();
  const audits=sources.map(r=>r.qualityAudit).filter(Boolean),a=CareCore.qualityAggregate(audits);
  const fieldTotal=CareCore.qualityTotal(a.fields),idTotal=CareCore.qualityTotal(a.identity);
  byId("qualityHeadline").textContent=a.samples?"已檢測 "+a.samples+" 份":"尚未檢測";
  const metric=(title,value,detail)=>'<div class="quality-metric"><span>'+title+'</span><strong>'+qualityPct(value)+'</strong><small>'+detail+'</small></div>';
  byId("qualityMetrics").innerHTML='<div class="quality-sample-count"><b>'+a.samples+' / '+sources.length+' 份照片已檢測</b><span>'+Math.max(0,sources.length-a.samples)+' 份未檢測・相同影像指紋只計一次</span></div>'+
    metric("文字辨識準確率",qualityCharacterRate(a.characters),a.characters.reference?a.characters.errors+' 次字元編輯 / '+a.characters.reference+' 基準字元・'+a.characters.samples+' 份':"未提供逐字核對基準")+
    metric("欄位擷取準確率",CareCore.qualityRate(a.fields),a.fields.correct+' / '+fieldTotal+' 項正確')+
    metric("長者識別準確率",CareCore.qualityRate(a.identity),a.identity.correct+' / '+idTotal+' 項正確')+
    metric("缺漏提示準確率",a.warnings.total?100*a.warnings.correct/a.warnings.total:null,a.warnings.correct+' / '+a.warnings.total+' 份判定正確')+
    '<div class="quality-breakdown"><b>欄位判定：</b>正確 '+a.fields.correct+'・錯誤 '+a.fields.wrong+'・多擷取 '+a.fields.extra+'・漏擷取 '+a.fields.missing+'<p>欄位準確率＝正確 ÷（正確＋錯誤＋多擷取＋漏擷取）。文字準確率＝1－字元編輯距離／基準字元數（最低 0%）。</p></div>';
  byId("qualityConditions").innerHTML=a.samples?'<h4>各拍攝情境</h4><div class="quality-condition-grid">'+Object.entries(qualityConditions).map(([k,label])=>{const g=CareCore.qualityAggregate(audits.filter(x=>x.condition===k));return g.samples?'<div><b>'+label+'</b><span>'+g.samples+' 份｜欄位 '+qualityPct(CareCore.qualityRate(g.fields))+'｜文字 '+qualityPct(qualityCharacterRate(g.characters))+'</span></div>':"";}).join("")+'</div>':"";
  byId("qualityHistory").innerHTML=sources.length?sources.slice().reverse().map(r=>{
    const check=r.qualityAudit,valid=check&&CareCore.qualityAggregate([check]).samples;
    return '<article class="quality-history-row"><div><b>'+escapeHtml(formatDate(r.date))+'｜'+(r.captureMode==="camera"?"手機相機":"照片匯入")+(r.qualityOnly?"・僅品質測試":"")+'</b><small>'+escapeHtml(r.fileName||r.id)+'</small>'+(valid?'<span class="quality-status good">已檢測</span><p>'+escapeHtml(qualitySummary(check))+'</p><small>'+escapeHtml(qualityConditions[check.condition]||"未標示情境")+'｜'+escapeHtml(staffById(check.by).name)+'｜'+escapeHtml(formatTimestamp(check.at))+'</small>'+qualitySavedDetails(r,check):'<span class="quality-status pending">尚未檢測</span>')+'</div>'+(!check&&qualityCanAssess(r)?'<button type="button" class="secondary-button" data-quality-source="'+escapeHtml(r.id)+'">開始檢測</button>':"")+'</article>';
  }).join(""):'<p class="workspace-empty">尚無已保存的 OCR 照片。從新增照護紀錄拍照辨識後，即可按原圖進行檢測。</p>';
  all("[data-quality-source]").forEach(b=>b.onclick=()=>{const raw=state.rawSources.find(r=>r.id===b.dataset.qualitySource);if(raw)openQualityDialog(raw,"history");});
}
function commitPreparedImport(prepared,auditDraft=null){
  if(!canImportSources()||!prepared||prepared.entry.enteredBy!==state.currentStaffId)throw Error("匯入身分或預覽已變更，請重新擷取。");
  // Revalidate against the current state and persist source + draft records in a single write.
  const next=prepareImport(prepared.entry);
  if(auditDraft){if(qualityAlreadyAudited(next.entry))throw Error("此張相同照片已有品質檢測，不重複計算。");next.entry.qualityAudit=buildQualityAudit(next.entry,auditDraft);}
  const before={records:state.records,rawSources:state.rawSources};
  state.records=[...before.records,...next.records];
  state.rawSources=[...before.rawSources,next.entry];
  try{saveState();}catch(e){Object.assign(state,before);throw e;}
  return next;
}
let importStep=1;
function setImportStep(step){importStep=step;for(let i=1;i<=3;i++)byId("importStep"+i).hidden=i!==step;all("[data-import-step]").forEach(el=>el.classList.toggle("active",Number(el.dataset.importStep)===step));}
let importImageData=null,importFileName="",importMethod="text",importPrepared=null,importStamp="",importFrame=null,importToken=null,importTimer=null,importGeneration=0,importCaptureMode=null,importImageTransformed=false,importOriginalPhotoBytes=null,importBusy=false;
function importInput(){return {date:byId("importDate").value,source:byId("importSource").value,text:byId("importText").value,reviewedText:byId("importCorrected").value,originalImage:importImageData,fileName:importFileName,method:importMethod,captureMode:importCaptureMode,imageTransformed:importImageTransformed,originalPhotoBytes:importOriginalPhotoBytes};}
function invalidateImport(){
  qualityDraft=null;if(qualityContext?.kind==="import")closeQualityDialog();byId("qualityImportPanel").hidden=true;
  if(importStep===3)setImportStep(2);importPrepared=null;importStamp="";byId("importPreview").innerHTML="";byId("importChecked").checked=false;byId("commitImport").disabled=true;
}
function stopOcr(){
  if(importTimer)clearTimeout(importTimer);importTimer=null;
  if(importFrame)importFrame.remove();importFrame=null;importToken=null;
  byId("performOcr").disabled=!importImageData||importBusy;byId("previewImport").disabled=importBusy;byId("cancelOcr").hidden=true;
}
function resetImport(){
  importGeneration++;importBusy=false;stopOcr();invalidateImport();setImportStep(1);importFileName="";importImageData=null;importMethod="text";importCaptureMode=null;importImageTransformed=false;importOriginalPhotoBytes=null;
  for(const id of ["importFile","importCamera","importRetake"])byId(id).value="";byId("importNext").disabled=false;byId("loadContestExample").disabled=false;byId("importText").value="";byId("importText").readOnly=false;byId("importCorrected").value="";
  byId("capturePreview").hidden=true;byId("importImage").hidden=true;byId("importImageInfo").textContent="";byId("importImage").removeAttribute?.("src");byId("performOcr").disabled=true;byId("importStatus").textContent="";
}
function openImportDialog(){
  if(!canImportSources())return;
  resetImport();byId("importDate").value=document.querySelector("#reviews.view.active")&&CareCore.validDate(state.reviewDate)?state.reviewDate:state.recordDate;
  byId("importSource").value="paper";setImportStep(1);byId("importDialog").classList.remove("hidden");
}
function closeImportDialog(force=false){if(!force&&(importImageData||byId("importText").value.trim()||byId("importCorrected").value.trim())&&!confirm("匯入資料尚未保存，確定放棄？"))return;resetImport();byId("importDialog").classList.add("hidden");}
function readPhotoUrl(file){
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("無法讀取照片。"));reader.readAsDataURL(file);});
}
function photoFile(file){return ["image/jpeg","image/jpg","image/png","image/webp","image/heic","image/heif"].includes(file?.type)||(!file?.type||file.type==="application/octet-stream")&&/\.(jpe?g|png|webp|heic|heif)$/i.test(file?.name||"");}
async function preparePhoto(file){
  if(!photoFile(file)||!file.size||file.size>PHOTO_INPUT_MAX_BYTES)throw Error("照片格式不支援、檔案空白或超過 25 MB，請重新拍攝。");
  // Preserve the exact supported original whenever possible. Phone photos commonly exceed the local-storage size budget.
  if(file.size<=PHOTO_MAX_BYTES&&["image/jpeg","image/png","image/webp"].includes(file.type)){
    const data=await readPhotoUrl(file);
    if(safeImage(data))return {data,transformed:false,originalBytes:file.size};
  }
  const url=URL.createObjectURL(file);
  try{
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("此裝置無法解碼照片。請改用 JPG／PNG，或重新拍照。"));img.src=url;});
    const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h)throw Error("無法取得照片尺寸。");
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("裝置不支援照片縮圖。");
    const long=Math.max(w,h);let scale=Math.min(1,2800/long);
    // Only resize/compress, never crop or edit document contents.
    for(let attempt=0;attempt<5;attempt++){
      canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.92,.84,.76,.68]){
        const data=canvas.toDataURL("image/jpeg",quality);
        if(safeImage(data)&&data.length<=Math.ceil(PHOTO_MAX_BYTES/3)*4+32){canvas.width=1;canvas.height=1;return {data,transformed:true,originalBytes:file.size};}
      }
      scale*=.8;
    }
    canvas.width=1;canvas.height=1;throw Error("照片縮圖後仍過大，請拍攝單張紙本或選擇較小照片。");
  }finally{URL.revokeObjectURL(url);}
}
function setImportBusy(busy){
  importBusy=busy;
  byId("importNext").disabled=busy;byId("loadContestExample").disabled=busy;
  byId("previewImport").disabled=busy||!!importFrame;byId("performOcr").disabled=busy||!!importFrame||!importImageData;
}
async function chooseImportFile(mode="gallery",inputId="importFile"){
  if(!canImportSources())return;
  const input=byId(inputId),file=input.files?.[0];if(!file)return;input.value="";
  if(!CareCore.validDate(byId("importDate").value)){byId("importStatus").textContent="請先選擇原始照護日期。";return;}
  if((importImageData||byId("importText").value.trim()||byId("importCorrected").value.trim())&&!confirm("選擇新來源會替換尚未保存的照片及校正文字。確定繼續？"))return;
  // Keep the current source until the new file has been read successfully.
  const generation=++importGeneration;stopOcr();setImportBusy(true);
  byId("importStatus").textContent=photoFile(file)?"正在讀取照片，必要時在此裝置縮圖…":"正在讀取檔案…";
  try{
    if(photoFile(file)){
      const image=await preparePhoto(file);if(generation!==importGeneration||!canImportSources())return;
      resetImport();importImageData=image.data;importFileName=file.name||"camera-photo.jpg";importMethod="image";importCaptureMode=mode==="camera"?"camera":"gallery";importImageTransformed=image.transformed;importOriginalPhotoBytes=image.originalBytes;
      byId("importImage").src=image.data;byId("importImage").hidden=false;byId("capturePreview").hidden=false;
      byId("importImageInfo").textContent=image.transformed?"已在本機縮圖／轉為 JPEG 保存，請確認文字清晰；不保留原始檔案位元組。":"照片以原檔內容保存。";
      byId("performOcr").disabled=false;setImportStep(2);
      byId("importStatus").textContent="來源照片已載入。請核對照片及辨識文字。";
      if(mode==="camera")beginOcr(true);
    }else if(mode!=="camera"&&(/\.(txt|csv)$/i.test(file.name)||["text/plain","text/csv"].includes(file.type))){
      if(file.size>1000000)throw Error("文字檔超過 1 MB，請分檔匯入。");
      const data=await file.text();if(generation!==importGeneration||!canImportSources())return;
      if(data.length>30000)throw Error("文字超過 30,000 字元，請分檔匯入。");
      resetImport();importFileName=file.name;importMethod="file";byId("importText").value=data;byId("importText").readOnly=true;
      byId("importStatus").textContent="已載入原始文件 "+file.name+"；可在下方校正稿修正，不覆寫原文。";setImportStep(2);
    }else throw Error("請選擇支援的圖片或 UTF-8 文字檔。");
  }catch(e){if(generation===importGeneration){setImportBusy(false);byId("importStatus").textContent=String(e.message||e);}}
}
function beginOcr(captureAuthorized=false){
  if(!canImportSources()||!importImageData||importFrame||importBusy)return;
  if(captureAuthorized!==true&&!confirm("請確認這是模擬資料。OCR 需要從公開 CDN 下載程式及語言模型，選定影像在隔離頁面辨識。是否繼續？"))return;
  invalidateImport();byId("performOcr").disabled=true;byId("previewImport").disabled=true;byId("cancelOcr").hidden=false;
  byId("importStatus").textContent="正在載入 OCR 程式及繁體中文模型…";
  const iframe=document.createElement("iframe");iframe.hidden=true;iframe.setAttribute("sandbox","allow-scripts");iframe.title="隔離的本機 OCR";importToken=uid("OCR");importFrame=iframe;
  const token=importToken,image=importImageData;iframe.onload=()=>{if(importFrame===iframe&&importToken===token)iframe.contentWindow?.postMessage({channel:"care-flow-ocr",token,image},"*");};
  iframe.src="../ocr-worker.html?v=competition-20261220";document.body.append(iframe);
  importTimer=setTimeout(()=>{stopOcr();byId("importStatus").textContent="OCR 載入或辨識逾時。原始照片仍在，可填人工校正稿再送覆核。";},180000);
}
function handleOcrMessage(event){
  const data=event.data;
  if(!importFrame||event.source!==importFrame.contentWindow||data?.channel!=="care-flow-ocr"||data.token!==importToken)return;
  if(data.type==="progress")byId("importStatus").textContent="OCR 辨識中："+String(data.data).slice(0,160);
  else if(data.type==="done"){
    const text=String(data.data??"");stopOcr();
    if(text.length>30000){byId("importStatus").textContent="辨識文字過長，請改用較小的模擬影像。";return;}
    byId("importText").value=text;byId("importText").readOnly=true;importMethod="ocr";invalidateImport();
    byId("importStatus").textContent=text.trim()?"辨識完成。請逐字核對原始照片，必要時填寫人工校正稿。":"未辨識出文字；請人工校正，原始照片保留。";
  }else if(data.type==="error"){stopOcr();byId("importStatus").textContent="OCR 無法完成："+String(data.data).slice(0,200)+"。可保留照片並填寫人工校正稿。";}
}
function renderImportPreview(){
  if(importBusy||importFrame)return;
  invalidateImport();
  try{
    const input=importInput();importPrepared=prepareImport(input);importStamp=JSON.stringify(input);
    const {entry,records}=importPrepared,pool=[...state.records,...records];
    byId("importPreview").innerHTML='<p><b>擷取 '+records.length+' 筆候選，全部待人工覆核</b>；來源會完整保留。</p>'+
      (records.length?'<div class="paper-table-scroll"><table class="paper-table import-preview-table"><thead><tr><th>長者／時間</th><th>分類與擷取結果</th><th>核對提示</th></tr></thead><tbody>'+records.map(r=>{
        const candidates=detectDuplicates(r,pool),near=CareCore.nearbyEvents(r,pool);
        return '<tr><td data-label="長者／時間">'+escapeHtml(r.residentId+"｜"+displayTime(r.time))+'</td><td data-label="分類與擷取結果">'+escapeHtml(categoryMeta[r.category].title+"｜"+summary(r))+'</td><td data-label="核對提示">'+escapeHtml(statusLabel(r.status)+"｜"+r.statusReason)+candidates.map(c=>'<p>'+escapeHtml((CareCore.equivalent(c,r)?"相符":"內容差異／需核對")+"："+c.id+" "+summary(c))+'</p>').join("")+(near.length?'<p>另有鄰近時間紀錄；各自保留，不自動合併。</p>':"")+'</td></tr>';
      }).join("")+'</tbody></table></div>':"")+
      (entry.extractionWarnings.length?'<p class="status-reason">'+escapeHtml(entry.extractionWarnings.join("；"))+'</p>':"");
    byId("importStatus").textContent="請核對資料來源與候選內容；正式確認由適當角色另行執行。";byId("importReviewContext").textContent=formatDate(entry.date)+"｜"+sourceLabel(entry.source)+"｜原始資料將完整保留";setImportStep(3);renderQualityImport();
  }catch(e){byId("importStatus").textContent=String(e.message||e);}
}
function submitImport(){
  if(!importPrepared||!byId("importChecked").checked||JSON.stringify(importInput())!==importStamp)return;
  try{
    const {entry,records}=commitPreparedImport(importPrepared,qualityDraft);
    closeImportDialog(true);state.reviewDate=entry.date;state.reviewFilter="all";state.reviewResidentFilter="all";
    renderAll();if(allowedViews().includes("reviews"))navigate("reviews",true);
    showToast("已保存 1 份原始資料及 "+records.length+" 筆待覆核紀錄；不會自行確認。");
  }catch(e){byId("importStatus").textContent=String(e.message||e);invalidateImport();}
}

function navigate(viewId, skipDraft=false) {
  document.body.classList.remove("print-daily");
  if (!skipDraft && document.querySelector("#record.view.active") && rolePermissions().create) saveStructuredDraft();
  if (!state.signedIn || !allowedViews().includes(viewId)) { showToast("目前角色沒有此功能的展示版操作權限。 "); return; }
  all(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
  all(".nav-item, .mobile-nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === viewId));
  const titles = { dashboard: "今日照護總覽", residents: "長者管理", record: "新增照護紀錄", reviews: "紀錄管理與覆核", reports: "照護報告", handoff: "交班中心", staff: "人員與權限" };
  byId("pageTitle").textContent = titles[viewId]; renderAll(); window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderStaffIdentity() { const staff = currentStaff(); byId("staffIdentityName").textContent = staff.name; byId("staffIdentityRole").textContent = staff.role; }
function renderLoginOptions() { byId("loginOptions").innerHTML = state.staff.map(person => `<button class="login-option" data-login-gate="${person.id}"><span class="login-avatar">${escapeHtml(person.name.charAt(0))}</span><span><b>${escapeHtml(person.name)}</b><small>${escapeHtml(person.role)}</small></span><i>→</i></button>`).join(""); all("[data-login-gate]").forEach(button => button.addEventListener("click", () => signInAs(button.dataset.loginGate, "登入成功，已在此裝置記住您的身分。"))); }
function renderLoginGate() { renderLoginOptions(); byId("loginGate").classList.toggle("hidden", state.signedIn); document.body.classList.toggle("login-required", !state.signedIn); }
function signInAs(id,message="已切換示範身分。"){if(!state.staff.some(r=>r.id===id))return;closeQualityDialog();closeBatchDialog(true);closeImportDialog(true);if(state.signedIn&&document.querySelector("#record.view.active"))saveStructuredDraft();state.currentStaffId=id;state.signedIn=true;for(const key of ["attendanceDisclosure","progressDisclosure","statisticsDisclosure"])byId(key).open=false;entryExpanded=new Set();reviewMineOnly=false;state.recordDate=todayKey();selectedReportVersion=null;saveState();navigate("dashboard",true);renderLoginGate();showToast(message);applyQrDeepLink();}
function signOut(){closeQualityDialog();closeBatchDialog(true);closeImportDialog(true);closeQrScanner();if(document.querySelector("#record.view.active"))saveStructuredDraft();state.signedIn=false;saveState();renderLoginGate();showToast("已登出此裝置，請重新選擇登入身分。");}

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
  byId("roleWelcomeTitle").textContent=({caregiver:"今日照護工作台",admin:"今日行政工作台",director:"中心管理工作台",nurse:"今日護理工作台"}[config.kind]);
  byId("roleWelcomeDescription").textContent=currentStaff().name+"｜"+currentStaff().role;
  byId("workspaceDate").textContent=formatDate(todayKey());
  byId("roleFocus").innerHTML = config.cards.map(([icon, title, text, target, tone]) => `<button class="role-focus-card ${tone}" data-role-target="${target}"><span class="role-focus-icon">${icon}</span><span><b>${escapeHtml(title)}</b><small>${escapeHtml(text)}</small></span><i>→</i></button>`).join("");
  all("[data-role-target]").forEach(button => {button.onclick=()=>{if(button.dataset.roleTarget==="reports")setReportScope("center",true);else if(button.dataset.roleTarget==="reviews"){state.reviewDate=todayKey();state.reviewFilter="all";reviewMineOnly=false;navigate("reviews");}else navigate(button.dataset.roleTarget);};});
}


function openResidentRecord(id,category=null,date=todayKey()){
  if(!rolePermissions().create||!residentById(id)||!CareCore.validDate(date))return;
  if(document.querySelector("#record.view.active")){try{saveStructuredDraft();}catch(e){return;}}
  state.selectedResidentId=id;state.recordDate=date;entryExpanded=new Set(category?[category]:[]);
  try{saveState();}catch(e){return;}navigate("record",true);
}
function openResidentReport(id,date=todayKey()){
  if(!residentById(id)||!CareCore.validDate(date))return;
  state.reportResidentId=id;state.reportDate=date;selectedReportVersion=null;setReportScope("individual",true);
}
function openReviewTask(status="all",date=todayKey(),resident="all"){
  if(!allowedViews().includes("reviews"))return setReportScope("center",true);
  state.reviewDate=date;state.reviewFilter=status;state.reviewResidentFilter=resident;reviewMineOnly=false;navigate("reviews");
}
function draftItemsForCurrentStaff(){
  return Object.entries(state.formDrafts||{}).flatMap(([key,draft])=>{
    const [staff,resident,date,category]=key.split(":");
    if(staff!==state.currentStaffId||!residentById(resident)||!categoryMeta[category]||!CareCore.validDate(date))return [];
    const rows=Array.isArray(draft.rows)?draft.rows:[draft];
    const filled=rows.filter(sheetRowFilled);return filled.length?[{resident,date,category,time:filled[0]?.time||null,count:filled.length}]:[];
  });
}
// Small, consistent line icons. Labels remain visible for every action.
const workspaceIcons={
  attendance:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V2h6v2M9 12l2 2 4-4"/>',
  vital:'<path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 6l-1.1-1.2a5.5 5.5 0 0 0-7.8 7.8l8.9 8.5 8.8-8.5a5.5 5.5 0 0 0 0-7.8Z"/><path d="M3 12h5l2-4 3 8 2-4h6"/>',
  meal:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v19M19 22V3c-3 0-5 3-5 7v3h5"/>',
  io:'<path d="M11 2C8 6 5 10 5 14a6 6 0 0 0 12 0c0-4-3-8-6-12ZM17 6c2 3 4 6 4 9a4 4 0 0 1-3 4M8 14a3 3 0 0 0 3 3"/>',
  activity:'<circle cx="9" cy="7" r="3"/><circle cx="17" cy="8" r="2.5"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 14a5 5 0 0 1 6 5v2"/>',
  handoff:'<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 9h6M9 13h6M9 17h4"/>',
  reviews:'<rect x="4" y="4" width="16" height="18" rx="2"/><path d="M8 13l3 3 6-6M8 4V2h8v2"/>',
  needs_data:'<path d="M7 3h8l4 4v14H5V3h2ZM14 3v5h5M12 11v5M12 19h.01"/>',
  suspected_duplicate:'<rect x="3" y="3" width="13" height="15" rx="2"/><path d="M8 21h11a2 2 0 0 0 2-2V8M6 8h7M6 12h5"/>',
  reports:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 16v-4m4 4V8m4 8v-6"/>',
  progress:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h7M7 16h5"/>',
  residents:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
  staff:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 21v-3a6 6 0 0 1 12 0v3M16 14a6 6 0 0 1 6 6v1"/>',
  medication:'<path d="M6 4a5 5 0 0 1 7 0l7 7a5 5 0 0 1-7 7l-7-7a5 5 0 0 1 0-7ZM9 14l6-6"/>',
  safety:'<path d="m12 2 8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5l8-3ZM8 12l3 3 5-6"/>',
  batch:'<circle cx="7" cy="7" r="3"/><path d="M1 20v-3a6 6 0 0 1 12 0v3M17 7h6M20 4v6"/>'
};
function workspaceIcon(key){return '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(workspaceIcons[key]||workspaceIcons.progress)+'</svg>';}
function openDashboardDisclosure(id){
  const section=byId(id);section.open=true;section.scrollIntoView?.({behavior:"smooth",block:"start"});
}
function openWorkspaceRecordIssue(id){
  const r=recordById(id);if(!r)return;
  if(rolePermissions().review){openReviewTask("all",r.date||"unknown",r.residentId);reviewOpenId=r.id;renderReviewManagement();all("[data-review-detail]").find(el=>el.dataset.reviewDetail===r.id)?.scrollIntoView?.({behavior:"smooth",block:"start"});}
  else if(CareCore.validDate(r.date))openResidentReport(r.residentId,r.date);
  else {state.reportDate=todayKey();setReportScope("center",true);}
}
function renderQuickPanel(){
  const p=rolePermissions(),panel=byId("quickPanel"),drafts=draftItemsForCurrentStaff(),role=currentStaff().role,rows=orderedRecords(todayKey()),pending=rows.filter(r=>r.status!=="confirmed"),attendance=CareCore.actualAttendance(effectiveRecords(rows));
  const options=role==="照服員"?[["attendance","簽到／簽退"],["vital","生命徵象"],["meal","用餐紀錄"],["io","飲水排泄"],["activity","團體活動"],["handoff","交班紀錄"]]:role==="護理人員"?[["vital","生命徵象"],["medication","用藥配合"],["safety","安全照護"],["reviews","紀錄覆核"],["needs_data","待補資料"],["handoff","交班紀錄"]]:role==="行政人員"?[["attendanceManage","出缺席管理","attendance"],["reviews","紀錄覆核"],["needs_data","待補資料"],["suspected_duplicate","疑似重複"],["reports","中心總報告"],["handoff","交班摘要"]]:[["attendanceManage","出缺席管理","attendance"],["progress","照護紀錄進度"],["reports","中心總報告"],["residents","長者管理"],["staff","人員與權限"],["handoff","交班摘要"]];
  const missing=pending.filter(r=>r.status==="needs_data"),duplicates=pending.filter(r=>r.status==="suspected_duplicate"),reviewable=pending.filter(r=>p.canReviewRecord(r));
  const stats=role==="照服員"?[[attendance.attended,"已確認到班","attendanceManage"],[missing.length,"待補資料","needs_data"],[drafts.length,"未送出草稿","drafts"]]:role==="護理人員"?[[reviewable.length,"待護理覆核","reviews"],[missing.filter(r=>p.canReviewRecord(r)).length,"待補資料","needs_data"],[drafts.length,"未送出草稿","drafts"]]:role==="行政人員"?[[attendance.attended,"已確認到班","attendanceManage"],[reviewable.length,"待行政覆核","reviews"],[duplicates.length,"疑似重複","suspected_duplicate"]]:[[attendance.attended,"已確認到班","attendanceManage"],[effectiveRecords(rows).length,"今日照護事件","reports"],[pending.length,"待人工確認","reports"]];
  byId("workspaceStats").innerHTML=stats.map(([value,label,key])=>`<button class="workspace-stat" type="button" data-workspace-action="${key}"><strong>${value}</strong><span>${label}</span></button>`).join("");
  panel.innerHTML='<div class="workspace-quick-heading"><h4>'+(p.create?"快速紀錄":"快速工作入口")+'</h4>'+(p.create?'<label class="quick-resident">長者<select id="quickResidentSelect">'+state.residents.filter(r=>r.active!==false||r.id===state.selectedResidentId).map(r=>'<option value="'+escapeHtml(r.id)+'" '+(r.id===state.selectedResidentId?'selected':'')+'>'+escapeHtml(r.id+'｜'+r.name)+'</option>').join('')+'</select></label>':'')+'</div><div class="quick-grid">'+options.map(([key,label,icon])=>'<button type="button" class="workspace-action" data-quick="'+key+'">'+workspaceIcon(icon||key)+'<span>'+label+'</span></button>').join("")+'</div>';
  const quickAction=k=>{
    if(k==="attendanceManage")return openDashboardDisclosure("attendanceDisclosure");
    if(k==="progress")return openDashboardDisclosure("progressDisclosure");
    if(k==="drafts"){const more=document.querySelector(".workspace-more-tasks");if(more)more.open=true;const first=all("[data-draft-index]")[0];(first||byId("workspacePriorityRows")).scrollIntoView?.({behavior:"smooth",block:"center"});return;}
    if(k==="reviews"||k==="needs_data"||k==="suspected_duplicate"){if(p.review){openReviewTask(k==="reviews"?"all":k);if(k==="reviews"||role==="護理人員"){reviewMineOnly=true;renderReviewManagement();}return;}const more=document.querySelector(".workspace-more-tasks");if(more)more.open=true;const first=all("[data-workspace-issue]").find(el=>recordById(el.dataset.workspaceIssue)?.status===k);(first||byId("workspacePriorityRows")).scrollIntoView?.({behavior:"smooth",block:"center"});return;}
    if(k==="reports"){state.reportDate=todayKey();return setReportScope("center",true);}
    if(["handoff","residents","staff"].includes(k))return navigate(k);
    openResidentRecord(document.querySelector("#quickResidentSelect")?.value||state.selectedResidentId,k);
  };
  all('[data-quick]').forEach(b=>b.onclick=()=>quickAction(b.dataset.quick));
  all('[data-workspace-action]').forEach(b=>b.onclick=()=>quickAction(b.dataset.workspaceAction));
  const ranked=[...pending].filter(r=>r.status!=="pending"||p.review||role==="日照中心主任").sort((a,b)=>({needs_data:0,suspected_duplicate:1,pending:2}[a.status]??3)-({needs_data:0,suspected_duplicate:1,pending:2}[b.status]??3));
  const issueRow=(r)=>'<button class="workspace-issue" type="button" data-workspace-issue="'+escapeHtml(r.id)+'"><span class="workspace-status '+escapeHtml(r.status)+'">'+escapeHtml(statusLabel(r.status))+'</span><span>'+escapeHtml(r.residentId+"｜"+displayTime(r.time)+" "+(r.status==="needs_data"?(r.category==="vital"?(r.completenessIssues?.some(v=>String(v).includes("數值"))?"量測數值缺漏":"量測資料缺漏"):categoryMeta[r.category].title+"缺漏") :categoryMeta[r.category].title+(r.status==="suspected_duplicate"?"疑似重複":"待人工核對")))+'</span><span class="workspace-issue-arrow" aria-hidden="true">›</span></button>';
  const draftRow=(d,i)=>'<button class="workspace-issue" type="button" data-draft-index="'+i+'"><span class="workspace-status draft">草稿</span><span>'+escapeHtml(d.resident+"｜"+(d.date===todayKey()?"":d.date+" ")+(d.time||"時間未填")+" "+categoryMeta[d.category].title+"尚未送出")+'</span><span class="workspace-issue-arrow" aria-hidden="true">›</span></button>';
  // Prioritize incomplete and duplicate records; drafts remain visible even when the review queue is large.
  const cards=[...ranked.filter(r=>r.status!=="pending").map(issueRow),...drafts.map(draftRow),...ranked.filter(r=>r.status==="pending").map(issueRow)];
  const incoming=state.handoffEntries.filter(e=>e.receiver===state.currentStaffId&&e.status==="sent");
  if(incoming.length)cards.unshift('<button class="workspace-issue" type="button" data-workspace-handoff><span class="workspace-status pending">交班</span><span>'+incoming.length+' 份交班待接收確認</span><span class="workspace-issue-arrow" aria-hidden="true">›</span></button>');
  const unknown=orderedRecords("unknown").length;
  if(unknown)cards.push('<button class="workspace-issue" type="button" data-workspace-unknown><span class="workspace-status needs_data">日期待確認</span><span>'+unknown+' 筆歷史紀錄需要核對</span><span class="workspace-issue-arrow" aria-hidden="true">›</span></button>');
  byId("workspacePriorityRows").innerHTML=cards.length?cards.slice(0,5).join("")+(cards.length>5?'<details class="workspace-more-tasks"><summary>查看其餘 '+(cards.length-5)+' 項</summary>'+cards.slice(5).join("")+'</details>':""):(state.followupTasks.some(t=>t.assignee===state.currentStaffId&&t.status==="open")?'':'<p class="workspace-empty">目前沒有待處理事項。</p>');
  all('[data-workspace-issue]').forEach(b=>b.onclick=()=>openWorkspaceRecordIssue(b.dataset.workspaceIssue));
  all('[data-workspace-handoff]').forEach(b=>b.onclick=()=>navigate("handoff"));
  all('[data-workspace-unknown]').forEach(b=>b.onclick=()=>{if(p.review)openReviewTask("all","unknown");else openDashboardDisclosure("statisticsDisclosure");});
  all('[data-draft-index]').forEach(b=>b.onclick=()=>{const d=drafts[Number(b.dataset.draftIndex)];if(d)openResidentRecord(d.resident,d.category,d.date);});
  const tasks=(state.followupTasks||[]).filter(t=>t.assignee===state.currentStaffId&&t.status==="open");
  const box=byId("personalTasks");box.hidden=!tasks.length;box.innerHTML=tasks.length?'<h5>指派給我的補登待辦</h5>'+tasks.map(t=>'<div class="followup-row"><b>'+escapeHtml(t.residentId+"｜"+categoryMeta[t.category].title+"｜"+(t.date||"日期待確認"))+'</b><span>'+escapeHtml(t.reason)+'<br>原紀錄：'+escapeHtml(summary(recordById(t.recordId)||{category:t.category,values:{}}))+'<br>請查核原始資料；若需更正原紀錄，交由具覆核權限人員處理。</span><button class="secondary-button" data-follow-open="'+escapeHtml(t.id)+'">查看紀錄</button><button class="text-button" data-follow-done="'+escapeHtml(t.id)+'">回覆查核結果</button></div>').join(""):"";
  all('[data-follow-open]').forEach(b=>b.onclick=()=>{const t=state.followupTasks.find(x=>x.id===b.dataset.followOpen);if(!t)return;if(rolePermissions().review)return openReviewTask("all",t.date||"unknown",t.residentId);if(CareCore.validDate(t.date))openResidentReport(t.residentId,t.date);});
  all('[data-follow-done]').forEach(b=>b.onclick=()=>{const t=state.followupTasks.find(x=>x.id===b.dataset.followDone);if(!t||t.assignee!==state.currentStaffId||t.status!=="open")return;const response=prompt("請填寫實際查核結果／原始資料出處。不確定時請明確說明，不填造數值。");if(!response?.trim())return;respondFollowup(t.id,response);});
}
function respondFollowup(id,response){
  const t=state.followupTasks.find(x=>x.id===id);
  if(!state.signedIn||!t||t.status!=="open"||t.assignee!==state.currentStaffId||!String(response||"").trim())return false;
  const previous=state.followupTasks;state.followupTasks=previous.map(x=>x.id===id?{...x,status:"answered",response:String(response).trim().slice(0,500),doneAt:new Date().toISOString(),doneBy:state.currentStaffId}:x);
  try{saveState();}catch(e){state.followupTasks=previous;return false;}renderAll();showToast("查核回覆已保存，原紀錄仍須人工覆核。");return true;
}
function requestFollowup(id){
  const r=recordById(id);if(!r||!rolePermissions().review||r.status==="confirmed")return;
  if(state.followupTasks.some(t=>t.recordId===id&&t.status==="open"))return showToast("此紀錄已有待回覆的補登待辦。");
  const person=state.staff.find(x=>x.id===r.originalStaffId)||state.staff.find(x=>x.id===r.staffId);if(!person)return showToast("找不到原登錄人員，請人工交接。");
  const reason=prompt("請輸入需要補登或查核的原因，將交給 "+person.name+"（只保存在本機）：");if(!reason?.trim())return;
  state.followupTasks=state.followupTasks||[];const task={id:uid("T"),recordId:r.id,residentId:r.residentId,category:r.category,date:r.date,assignee:person.id,reason:reason.trim().slice(0,240),by:state.currentStaffId,at:new Date().toISOString(),status:"open"};state.followupTasks.push(task);try{saveState();}catch(e){state.followupTasks.pop();return;}renderAll();showToast("已建立本機待辦；原紀錄與覆核狀態未改變。");
}
function attendanceLabel(id,date=todayKey()){
  const entries=effectiveRecords(recordsFor(id,date)).filter(r=>r.category==="attendance"),confirmed=entries.filter(r=>r.status==="confirmed"&&["入托簽到","離托簽退"].includes(r.values?.event)).sort((a,b)=>String(a.time).localeCompare(String(b.time))),pending=entries.some(r=>r.status!=="confirmed"),note=state.attendanceNotes.filter(n=>n.residentId===id&&n.date===date).at(-1);
  const last=confirmed.at(-1),hasIn=confirmed.some(r=>r.values.event==="入托簽到"),hasEarlierIn=last&&confirmed.some(r=>r.values.event==="入托簽到"&&r.time<=last.time);
  let label=last?(last.values.event==="離托簽退"?(hasEarlierIn?"已確認簽退":"已確認簽退／簽到未確認"):"已確認在中心"):pending?"出席待確認":note&&note.status!=="clear"?(note.status==="leave"?"已登記請假":"已登記缺席"):"尚未登錄出席";
  if(last&&pending)label+="・另有待確認紀錄";
  if(!last&&!pending&&entries.length)label="已有接送紀錄・出席尚未確認";
  if(note&&note.status!=="clear"&&(hasIn||last||pending||entries.length))label+="・請假／缺席與照護紀錄待核對";
  return label;
}
function setAttendanceNote(id,date,status,note){
  if(!rolePermissions().manageResidents||!residentById(id)||!CareCore.validDate(date)||!["leave","absent","clear"].includes(status)||!String(note||"").trim())return false;
  const entry={id:uid("A"),residentId:id,date,status,note:String(note).trim().slice(0,240),by:state.currentStaffId,at:new Date().toISOString()};state.attendanceNotes.push(entry);
  try{saveState();}catch(e){state.attendanceNotes.pop();return false;}renderAll();return true;
}
function renderAttendance(){
  const date=todayKey(),p=rolePermissions();
  byId("attendanceRows").innerHTML=state.residents.filter(r=>r.active!==false).map(r=>{
    const latest=state.attendanceNotes.filter(n=>n.residentId===r.id&&n.date===date).at(-1);
    return `<div class="attendance-row"><b>${escapeHtml(r.id+"｜"+r.name)}</b><span>${escapeHtml(attendanceLabel(r.id,date))}${latest?`<small>${escapeHtml((latest.status==="clear"?"已撤銷登記":"登記原因")+"： "+latest.note+"・"+staffById(latest.by).name)}</small>`:""}</span>${p.create?`<button class="secondary-button" data-attend-record="${escapeHtml(r.id)}">登錄簽到／退</button>`:p.manageResidents?`<div class="attendance-actions"><button class="text-button" data-attend-note="${escapeHtml(r.id)}" data-attend-status="leave">請假</button><button class="text-button" data-attend-note="${escapeHtml(r.id)}" data-attend-status="absent">缺席</button>${latest&&latest.status!=="clear"?`<button class="text-button" data-attend-note="${escapeHtml(r.id)}" data-attend-status="clear">撤銷</button>`:""}</div>`:""}</div>`;
  }).join("")||'<p class="empty-state">尚無服務長者</p>';
  all("[data-attend-record]").forEach(b=>b.onclick=()=>openResidentRecord(b.dataset.attendRecord,"attendance",date));
  all("[data-attend-note]").forEach(b=>b.onclick=()=>{const note=prompt("請填寫實際出席狀況及登記／撤銷原因（不會新增或確認照護紀錄）。");if(note?.trim())setAttendanceNote(b.dataset.attendNote,date,b.dataset.attendStatus,note);});
}
let handoffDate=todayKey();
function sendHandoff(date,receiver,note){
  if(!rolePermissions().create||!CareCore.validDate(date)||receiver===state.currentStaffId||!state.staff.some(s=>s.id===receiver&&["照服員","護理人員"].includes(s.role))||!String(note||"").trim())return false;
  const entry={id:uid("H"),date,sender:state.currentStaffId,receiver,note:String(note).trim().slice(0,1000),sentAt:new Date().toISOString(),status:"sent"};
  state.handoffEntries.push(entry);try{saveState();}catch(e){state.handoffEntries.pop();return false;}renderAll();return true;
}
function acknowledgeHandoff(id){
  const entry=state.handoffEntries.find(e=>e.id===id);
  if(!rolePermissions().create||!entry||entry.receiver!==state.currentStaffId||entry.status!=="sent")return false;
  const previous=state.handoffEntries;state.handoffEntries=previous.map(e=>e.id===id?{...e,status:"acknowledged",ackAt:new Date().toISOString(),ackBy:state.currentStaffId}:e);
  try{saveState();}catch(e){state.handoffEntries=previous;return false;}renderAll();return true;
}
function renderHandoff(){
  const p=rolePermissions(),rows=orderedRecords(handoffDate).filter(r=>r.status!=="confirmed"||r.category==="safety").sort((a,b)=>Number(a.status==="confirmed")-Number(b.status==="confirmed"));
  byId("handoffDate").value=handoffDate;
  byId("handoffExceptions").innerHTML=rows.map(r=>`<div class="attendance-row"><b>${escapeHtml(r.residentId+"｜"+categoryMeta[r.category].title)}</b><span>${escapeHtml(displayTime(r.time)+"・"+statusLabel(r.status)+"・"+summary(r))}</span><button class="text-button" data-handoff-record="${escapeHtml(r.id)}">查看</button></div>`).join("")||'<p class="empty-state">當日沒有待覆核或安全照護紀錄。</p>';
  byId("handoffForm").hidden=!p.create;
  byId("handoffReceiver").innerHTML='<option value="">選擇接班人員</option>'+state.staff.filter(s=>s.id!==state.currentStaffId&&["照服員","護理人員"].includes(s.role)).map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name+"｜"+s.role)}</option>`).join("");
  byId("handoffHistory").innerHTML=state.handoffEntries.filter(e=>e.date===handoffDate).slice().reverse().map(e=>`<article class="handoff-item"><b>${escapeHtml(staffById(e.sender).name+" → "+staffById(e.receiver).name)}</b><span class="status-chip ${e.status==="acknowledged"?"confirmed":"pending"}">${e.status==="acknowledged"?"接班已確認":"待接班確認"}</span><p>${escapeHtml(e.note)}</p><small>交班：${escapeHtml(formatTimestamp(e.sentAt))}${e.ackAt?"｜接班："+escapeHtml(formatTimestamp(e.ackAt)):""}</small>${e.receiver===state.currentStaffId&&e.status==="sent"&&p.create?`<button type="button" class="secondary-button" data-ack-handoff="${escapeHtml(e.id)}">確認收到交班</button>`:""}</article>`).join("")||'<p class="empty-state">這天尚無交班紀錄。</p>';
  byId("handoffDate").onchange=()=>{if(CareCore.validDate(byId("handoffDate").value)){handoffDate=byId("handoffDate").value;renderHandoff();}};
  byId("handoffForm").onsubmit=e=>{e.preventDefault();if(sendHandoff(handoffDate,byId("handoffReceiver").value,byId("handoffNote").value)){byId("handoffNote").value="";showToast("已保存交班，等待指定接班者確認。");}else showToast("請填寫接班人及實際交班內容。");};
  all("[data-ack-handoff]").forEach(b=>b.onclick=()=>{if(confirm("確認已收到這份交班？不會確認任何照護紀錄。")&&acknowledgeHandoff(b.dataset.ackHandoff))showToast("已保存接班確認。");});
  all("[data-handoff-record]").forEach(b=>b.onclick=()=>{const r=recordById(b.dataset.handoffRecord);if(!r)return;if(p.review){reviewOpenId=r.id;openReviewTask("all",r.date,r.residentId);}else openResidentReport(r.residentId,r.date);});
}
function renderWorklist(){
  const permissions=rolePermissions(),date=todayKey(),rows=orderedRecords(date),pending=rows.filter(r=>r.status!=="confirmed"),unknown=orderedRecords("unknown").length;
  byId("dashboardBatch").hidden=!permissions.create;
  byId("worklist").innerHTML=state.residents.filter(r=>r.active!==false).map(resident=>{
    const plan=planFor(resident,date),statuses=plan.map(k=>[k,categoryStatus(resident.id,k,date)]);
    const registered=statuses.filter(([,st])=>st!=="missing").length,confirmed=statuses.filter(([,st])=>st==="confirmed").length;
    const next=statuses.find(([,st])=>st==="missing");
    const label=permissions.create?(next?"登錄 "+categoryMeta[next[0]].title:"查看／新增紀錄"):"查看日報";
    return '<article class="worklist-row"><div class="worklist-person"><span class="avatar">'+escapeHtml(resident.name.charAt(0))+'</span><div><b>'+escapeHtml(resident.id+"｜"+resident.name)+'</b><small>'+registered+'/'+plan.length+' 項已登錄・'+confirmed+' 項已確認</small></div></div><div class="worklist-progress"><div class="worklist-track"><i style="width:'+(plan.length?registered/plan.length*100:0)+'%"></i></div><div class="worklist-chips">'+(statuses.map(([k,st])=>'<span class="worklist-chip '+st+'">'+escapeHtml(categoryMeta[k].title+'・'+statusCopy(st,k))+'</span>').join("")||'<span class="worklist-chip">無當日計畫</span>')+'</div></div><button class="secondary-button" data-worklist-resident="'+escapeHtml(resident.id)+'" data-worklist-category="'+escapeHtml(next?.[0]||"")+'">'+escapeHtml(label)+'</button></article>';
  }).join("")||'<p class="empty-state">尚無服務長者</p>';
  all("[data-worklist-resident]").forEach(b=>b.onclick=()=>permissions.create?openResidentRecord(b.dataset.worklistResident,b.dataset.worklistCategory):openResidentReport(b.dataset.worklistResident));
  const responseCount=state.followupTasks.filter(t=>t.by===state.currentStaffId&&t.status==="answered"&&recordById(t.recordId)?.status!=="confirmed").length;
  const tasks=[["needs_data","待補資料",pending.filter(r=>r.status==="needs_data").length,date],["suspected_duplicate","疑似重複",pending.filter(r=>r.status==="suspected_duplicate").length,date],["pending","待覆核",pending.filter(r=>r.status==="pending").length,date],["all","歷史日期待確認",unknown,"unknown"]];
  byId("worklistTasks").innerHTML=(responseCount?'<button class="task-tile pending" data-task-status="all" data-task-date="all"><strong>'+responseCount+'</strong><span>查核回覆待覆核</span><small>查看紀錄 →</small></button>':"")+tasks.map(([status,label,n,day])=>'<button class="task-tile '+status+'" data-task-status="'+status+'" data-task-date="'+day+'"><strong>'+n+'</strong><span>'+label+'</span><small>'+ (allowedViews().includes("reviews")?"查看紀錄":"查看報告") +' →</small></button>').join("");
  all("[data-task-status]").forEach(b=>b.onclick=()=>{if(allowedViews().includes("reviews"))openReviewTask(b.dataset.taskStatus,b.dataset.taskDate);else{state.reportDate=date;setReportScope("center",true);}});
}
function renderDashboard(){
  const records=effectiveRecords(orderedRecords()),pending=pendingRecords(),permissions=rolePermissions(),attendance=CareCore.actualAttendance(records);
  const vitalRecords=records.filter(r=>r.category==="vital");
  const planned=state.residents.filter(r=>planFor(r).includes("vital"));
  const target=new Set([...planned.map(r=>r.id),...vitalRecords.map(r=>r.residentId)]);
  const counts={confirmed:0,pending:0,missing:0};
  for(const id of target){const st=categoryStatus(id,"vital");if(st==="confirmed")counts.confirmed++;else if(st==="missing")counts.missing++;else counts.pending++;}
  byId("residentCount").textContent=attendance.attended;const awaiting=new Set(orderedRecords().filter(r=>r.category==="attendance"&&r.values?.event==="入托簽到"&&r.status!=="confirmed").map(r=>r.residentId));byId("attendanceMetric").textContent=attendance.inCenter+" 位在中心（已確認）・"+awaiting.size+" 位簽到待處理（可能重複）";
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
  all("[data-confirm]").forEach(button=>button.onclick=()=>{const r=recordById(button.dataset.confirm);state.reviewDate=r.date||"unknown";state.reviewResidentFilter=r.residentId;state.reviewFilter="all";reviewMineOnly=false;navigate("reviews");});
  renderOutstandingResidents();renderWorklist();renderQuickPanel();
}

function renderPlanStatus(resident) {
  return planFor(resident).map(category => { const status = categoryStatus(resident.id, category); return `<span class="plan-status ${status}">${categoryMeta[category].icon} ${categoryMeta[category].title}・${statusCopy(status)}</span>`; }).join("");
}

function renderResidents() {
  const query = byId("residentSearch").value.trim().toLowerCase(); const residents = state.residents.filter(resident => `${resident.id}${resident.name}`.toLowerCase().includes(query));
  byId("residentList").innerHTML = residents.length ? residents.map(resident => `<button class="resident-row ${resident.id === state.selectedResidentId ? "selected" : ""}" data-resident="${resident.id}"><span class="avatar">${escapeHtml(resident.name.charAt(0))}</span><span><b>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</b><small>${escapeHtml(resident.gender)}・${escapeHtml(resident.birth || "生日未記錄")}</small></span><em>${planFor(resident).filter(k=>categoryStatus(resident.id,k)!=="missing").length}/${planFor(resident).length} 項</em></button>`).join("") : `<p class="empty-state">找不到符合的長者。</p>`;
  const resident = residentById(state.selectedResidentId) || state.residents[0]; if (!resident) return; const records = recordsFor(resident.id); const canManage=rolePermissions().manageResidents; byId("openResidentForm").hidden=!canManage; if(!canManage)byId("residentFormPanel").classList.add("hidden");
  const info = [["性別", resident.gender], ["生日", resident.birth || "未記錄"], ["緊急聯絡人", resident.contact || "未記錄"]].map(([label, value]) => `<div class="info-cell"><span>${label}</span><b>${escapeHtml(value)}</b></div>`).join("");
  const history = records.length ? records.slice().reverse().map(record => `<li><time>${escapeHtml(record.time)}</time><i class="timeline-dot ${record.status === "pending" ? "pending" : ""}"></i><div class="timeline-copy"><b>${escapeHtml(categoryMeta[record.category].title)} <span class="status-chip ${record.status}">${statusLabel(record.status)}</span></b><p>${escapeHtml(summary(record))}<br><small>登錄：${escapeHtml(staffById(record.staffId).name)}</small></p></div></li>`).join("") : `<p class="empty-state">今日尚未有照護紀錄。</p>`;
  const planEditor = Object.entries(categoryMeta).map(([category, meta]) => `<label><input type="checkbox" name="planCategory" value="${category}" ${planFor(resident).includes(category) ? "checked" : ""} /> ${meta.icon} ${meta.title}</label>`).join("");
  byId("residentProfile").innerHTML = `<div class="profile-top"><span class="profile-avatar">${escapeHtml(resident.name.charAt(0))}</span><div><h3>${escapeHtml(resident.id)}｜${escapeHtml(resident.name)}</h3><p>個人照護檔案・今日 ${records.length} 筆紀錄</p></div><div class="profile-actions">${rolePermissions().create?'<button class="primary-button" data-profile-entry="'+escapeHtml(resident.id)+'">新增紀錄</button>':""}${canManage?`<button class="secondary-button" data-edit-plan="${resident.id}">調整今日計畫</button>`:""}<button class="secondary-button" data-profile-report="${resident.id}">查看日報</button></div></div><div class="profile-qr-row"><div class="paper-qr-box">${qrBox(resident)}</div><div><b>長者專屬固定 QR Code</b><p>掃描僅用於識別長者，不代表授權登入。示範長者可跨裝置辨識；自行新增的長者資料僅在本機，其他裝置尚無法同步。</p><button type="button" class="secondary-button" data-download-qr="${escapeHtml(resident.id)}">下載 QR Code</button></div></div><div class="profile-info">${info}</div><div class="notice-box"><b>照護注意事項：</b>${escapeHtml(resident.notice || "未記錄")}</div><section class="plan-status-box"><h4>今日照護計畫追蹤</h4><p>依個別計畫提示；「尚未登錄」不代表照護工作未完成。</p><div>${renderPlanStatus(resident)}</div></section><form class="profile-plan-form hidden" data-profile-plan-form="${resident.id}"><b>調整今日照護計畫</b><p>勾選今天需要追蹤的項目；未勾選會在完整性檢查中顯示為不適用。</p><div>${planEditor}</div><button class="save-button" type="submit">儲存今日計畫</button></form><h4 class="profile-timeline-title">今日照護時間軸</h4><ol class="timeline">${history}</ol>`;
  all("[data-resident]").forEach(button => button.addEventListener("click", () => { state.selectedResidentId = button.dataset.resident; state.reportResidentId = button.dataset.resident; selectedReportVersion=null; saveState(); renderAll(); }));
  all("[data-download-qr]").forEach(button=>button.onclick=()=>downloadResidentQr(button.dataset.downloadQr));
  all("[data-profile-entry]").forEach(button=>button.onclick=()=>openResidentRecord(button.dataset.profileEntry));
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
const sheetGroups=[
  {title:"一、出席與接送",keys:["attendance"]},
  {title:"二、生命徵象",keys:["vital"]},
  {title:"三、飲食與吞嚥",keys:["meal"]},
  {title:"四、出入量與排泄",keys:["io"]},
  {title:"五、活動與情緒",keys:["activity"]},
  {title:"六、其他照護事項及交班備註",keys:["medication","safety"]}
];
let entryExpanded=new Set();
const sheetDefaults={attendance:2,vital:3,meal:2,io:1,activity:1,medication:1,safety:1};
const sheetColumns={
  attendance:[["event","入托／離托"],["transport","接送方式"],["companion","接送人員"],["note","交班備註"]],
  vital:[["pressure","血壓（mmHg）"],["pulse","脈搏（次/分）"],["temperature","體溫（°C）"],["oxygen","血氧（%）"],["glucose","血糖（mg/dL）"],["note","備註"]],
  meal:[["meal","餐別"],["intake","攝取比例"],["thickener","增稠劑"],["swallow","吞嚥狀況"],["note","備註"]],
  io:[["water","飲水量（mL）"],["urine","排尿"],["stool","排便"],["diaper","尿布／處理"],["note","備註"]],
  activity:[["activity","活動名稱"],["duration","參與（分鐘）"],["participation","參與度"],["emotion","情緒"],["note","備註"]],
  medication:[["compliance","配合情形"],["reason","拒服／漏服原因"],["reaction","服藥後觀察"],["note","備註"]],
  safety:[["skin","皮膚狀況"],["gait","步態"],["event","事件"],["action","處理／通報"],["note","交班備註"]]
};
const sheetDraftKey=(residentId=state.selectedResidentId,date=state.recordDate)=>structuredDraftKey(residentId,date,"sheet");
const blankSheetRow=()=>({time:"",values:{}});
function sheetRows(category,residentId=state.selectedResidentId,date=state.recordDate){
  const draft=state.formDrafts[structuredDraftKey(residentId,date,category)]||{};
  let rows=Array.isArray(draft.rows)?clone(draft.rows):Object.values(draft.values||{}).some(v=>String(v??"").trim())?[{time:draft.time||"",values:clone(draft.values||{})}]:[];
  while(rows.length<sheetDefaults[category])rows.push(blankSheetRow());return rows;
}
function sheetRowFilled(row){return CareCore.validTime(row.time)||Object.values(row.values||{}).some(v=>String(v??"").trim()!=="");}
function sheetField(category,key,index,value=""){
  const [_,label,type,placeholder,,options]=categoryMeta[category].fields.find(f=>f[0]===key);
  const name="sheet-"+category+"-"+index+"-"+key,aria=categoryMeta[category].title+" 第 "+(index+1)+" 列 "+label;
  if(type==="select"){
    const choices=[...options];if(value&&!choices.includes(value))choices.push(value);
    return `<select name="${name}" aria-label="${escapeHtml(aria)}"><option value="">未填</option>${choices.map(x=>`<option value="${escapeHtml(x)}" ${x===value?"selected":""}>${escapeHtml(x)}</option>`).join("")}</select>`;
  }
  if(key==="note")return `<textarea name="${name}" aria-label="${escapeHtml(aria)}" rows="1" placeholder="備註">${escapeHtml(value)}</textarea>`;
  return `<input name="${name}" aria-label="${escapeHtml(aria)}" type="${type}" value="${escapeHtml(value)}" placeholder="${type==="number"?"—":escapeHtml(placeholder||"")}" ${type==="number"?'min="0" step="any"'+(key==="oxygen"?' max="100"':key==="duration"?' max="1440"':""):""} />`;
}
function renderSheetCategory(category,resident){
  const rows=sheetRows(category,resident.id),cols=sheetColumns[category],legacy=state.legacyDrafts[resident.id+":"+category];
  const plan=planFor(resident,state.recordDate).includes(category);
  return `<div class="paper-category"><div class="paper-category-tools"><span class="paper-plan">${plan?"當日照護計畫":"非當日計畫項目（需要時仍可登錄）"}</span><div>${legacy?'<button type="button" class="text-button" data-restore-category="'+category+'">復原舊草稿</button>':""}<button class="text-button paper-add-row" type="button" data-add-row="${category}">＋ 新增一列</button></div></div>
  <div class="paper-table-scroll"><table class="paper-table paper-input-table paper-${category}"><thead><tr><th scope="col">時間</th>${cols.map(([key,title])=>`<th scope="col" class="paper-col-${key}">${escapeHtml(title)}</th>`).join("")}</tr></thead><tbody>
  ${rows.map((row,i)=>`<tr><td data-label="時間"><input aria-label="${categoryMeta[category].title} 第 ${i+1} 列 實際時間" name="sheet-${category}-${i}-time" type="time" value="${escapeHtml(row.time||"")}" /><button type="button" class="text-button quick-time" data-quick-time="sheet-${category}-${i}-time">現在時間</button></td>${cols.map(([key,title])=>`<td data-label="${escapeHtml(title)}" class="paper-col-${key}">${key==="pressure"?'<div class="paper-pressure">'+sheetField(category,"systolic",i,row.values?.systolic??"")+'<span>/</span>'+sheetField(category,"diastolic",i,row.values?.diastolic??"")+'</div>':sheetField(category,key,i,row.values?.[key]??"")+(key==="water"?`<div class="water-quick">${[100,150,200,250].map(v=>`<button type="button" class="text-button" data-water-field="sheet-${category}-${i}-water" data-water-value="${v}">${v}</button>`).join("")}</div>`:"")}</td>`).join("")}</tr>`).join("")}
  </tbody></table></div><input type="hidden" name="sheet-${category}-count" value="${rows.length}" />${category==="medication"?'<p class="paper-clinical-note">僅記錄實際服藥配合與觀察；不作給藥或治療判斷。</p>':""}</div>`;
}
function readDailySheet(data){
  const entries={};
  for(const category of Object.keys(categoryMeta)){
    const n=Number(data.get("sheet-"+category+"-count"));
    if(!Number.isInteger(n)||n<1||n>100)continue;
    entries[category]=Array.from({length:n},(_,i)=>({time:String(data.get("sheet-"+category+"-"+i+"-time")||""),values:Object.fromEntries(categoryMeta[category].fields.map(([key])=>[key,String(data.get("sheet-"+category+"-"+i+"-"+key)??"").trim()]))}));
  }
  return entries;
}
function sheetEntryCount(entries){return Object.values(entries).flat().filter(sheetRowFilled).length;}
function updateSheetCount(entries=readDailySheet(new FormData(byId("careRecordForm")))){
  renderEntryPreflight(entries);updateEntryGroupBadges(entries);
  byId("entrySavedCount").textContent="本次已填寫 "+sheetEntryCount(entries)+" 筆照護紀錄；完全空白列不送出；只有時間的列將保留待補資料。";
}
function renderExistingEntries(resident,date){
  const rows=recordsFor(resident.id,date),events=effectiveRecords(rows);
  const water=events.filter(r=>r.category==="io"&&r.values?.water!==""&&r.values?.water!=null&&Number.isFinite(Number(r.values.water))&&Number(r.values.water)>=0);
  const total=water.filter(r=>r.status==="confirmed").reduce((n,r)=>n+Number(r.values.water),0);
  const waterSummary=water.length?'<p class="water-total">當日已確認飲水：'+total+' mL'+(water.some(r=>r.status!=="confirmed")?'｜另有 '+water.filter(r=>r.status!=="confirmed").length+' 筆飲水紀錄待處理，未計入':'')+'</p>':"";
  byId("todayEntrySummary").innerHTML='<summary>本日已有 '+events.length+' 筆照護事件（'+rows.length+' 筆來源）｜展開核對，避免重複登打</summary>'+waterSummary+
    (events.length?'<div class="paper-table-scroll"><table class="paper-table"><thead><tr><th>時間</th><th>分類／已登錄內容</th><th>狀態</th></tr></thead><tbody>'+events.map(r=>'<tr><td data-label="時間">'+escapeHtml(displayTime(r.time))+'</td><td data-label="分類／已登錄內容">'+escapeHtml(categoryMeta[r.category].title+'｜'+summary(r))+'</td><td data-label="狀態">'+escapeHtml(statusLabel(r.status))+'</td></tr>').join("")+'</tbody></table></div>':'<p>此日期尚無紀錄。</p>');
}
function renderEntryPreflight(entries){
  const rows=Object.entries(entries).flatMap(([category,items])=>items.filter(sheetRowFilled).map((row,i)=>({id:"preview-"+category+"-"+i,residentId:state.selectedResidentId,date:state.recordDate,time:row.time,category,values:row.values})));
  const pool=[...state.records,...rows],messages=rows.flatMap(r=>{
    const issues=issuesFor(r),duplicates=CareCore.possibleDuplicates(r,pool),near=CareCore.nearbyEvents(r,pool);
    return issues.length||duplicates.length||near.length?[categoryMeta[r.category].title+" "+(r.time||"時間未填")+"："+[...issues,...(duplicates.length?["同時間已有 "+duplicates.length+" 筆候選，須核對"]:[]),...(near.length?["鄰近時間另有紀錄，各自保留"]:[])].join("；")]:[];
  });
  byId("entryPreflight").textContent=messages.length?messages.join("\n"):"";
  byId("entryPreflight").hidden=!messages.length;
}
function entryGroupStatus(group,resident,draftCount=0){
  const date=state.recordDate,plan=planFor(resident,date),items=group.keys.map(k=>[k,categoryStatus(resident.id,k,date)]),count=effectiveRecords(recordsFor(resident.id,date)).filter(r=>group.keys.includes(r.category)).length;
  const flagged=items.filter(([,st])=>st==="needs_data"||st==="suspected_duplicate"),pending=items.some(([,st])=>st==="pending"),missing=items.some(([k,st])=>plan.includes(k)&&st==="missing");
  const label=flagged.length?flagged.map(([k,st])=>statusCopy(st,k)).join("、"):pending?"待覆核":missing?"尚未登錄":count?"已確認":"非當日計畫";
  const tone=flagged.length?"needs_data":pending?"pending":missing?"missing":count?"confirmed":"notApplicable";
  return '<span class="worklist-chip '+tone+'">'+escapeHtml(label)+'</span> <small>'+count+' 筆'+(draftCount?'・'+draftCount+' 筆草稿':"")+'</small>';
}
function bindEntrySections(){
  const groups=all("[data-entry-group]");
  const refresh=()=>{byId("toggleEntrySections").textContent=groups.length&&groups.every(e=>e.open)?"全部收合":"全部展開";};
  groups.forEach(el=>el.ontoggle=()=>{for(const k of el.dataset.entryGroup.split(",")){if(el.open)entryExpanded.add(k);else entryExpanded.delete(k);}refresh();});
  byId("toggleEntrySections").onclick=()=>{const open=!groups.every(e=>e.open);groups.forEach(e=>e.open=open);refresh();};
  refresh();
}
function updateEntryGroupBadges(entries){
  const resident=residentById(state.selectedResidentId);if(!resident)return;
  all("[data-entry-status]").forEach(el=>{const group=sheetGroups[Number(el.dataset.entryStatus)];if(group)el.innerHTML=entryGroupStatus(group,resident,group.keys.reduce((n,k)=>n+(entries[k]||[]).filter(sheetRowFilled).length,0));});
}
function renderRecordWorkspace(){
  const resident=residentById(state.selectedResidentId)||state.residents[0],permissions=rolePermissions(),draft=state.formDrafts[sheetDraftKey(resident.id)]||{};
  byId("recordResidentOptions").innerHTML=state.residents.map(r=>`<option value="${escapeHtml(r.id+"｜"+r.name)}"></option>`).join("");
  byId("recordResidentSearch").value=resident.id+"｜"+resident.name;byId("recordResidentSearch").setCustomValidity("");byId("recordResident").value=resident.id;
  byId("entryDraftStatus").textContent="草稿依長者、日期及登錄人員保存";byId("recordDate").value=state.recordDate;byId("currentStaffName").textContent=currentStaff().name;byId("currentStaffRole").textContent=currentStaff().role;
  byId("entryQr").innerHTML=qrBox(resident);
  renderExistingEntries(resident,state.recordDate);byId("todayEntrySummary").open=recordsFor(resident.id,state.recordDate).length>0;
  byId("dailyEntryFields").innerHTML=sheetGroups.map((group,i)=>{
    const draftCount=group.keys.reduce((n,k)=>n+sheetRows(k,resident.id).filter(sheetRowFilled).length,0);
    const opened=group.keys.some(k=>entryExpanded.has(k))||draftCount>0;
    return '<details class="paper-section entry-section" data-entry-group="'+group.keys.join(",")+'" '+(opened?"open":"")+'><summary><h4 class="paper-section-title">'+group.title+'</h4><span class="entry-group-status" data-entry-status="'+i+'">'+entryGroupStatus(group,resident,draftCount)+'</span><span class="entry-chevron" aria-hidden="true">⌄</span></summary><div class="entry-section-body">'+group.keys.map(k=>(group.keys.length>1?"<h5 class='paper-subheading'>"+categoryMeta[k].title+"</h5>":"")+renderSheetCategory(k,resident)).join("")+'</div></details>';
  }).join("");
  bindEntrySections();

  byId("continueEntry").checked=Boolean(draft.continuous??Object.keys(categoryMeta).some(k=>state.formDrafts[structuredDraftKey(resident.id,state.recordDate,k)]?.continuous));
  byId("careRecordForm").classList.toggle("form-locked",!permissions.create);
  byId("careRecordForm").querySelectorAll("input,select,textarea,button").forEach(c=>c.disabled=!permissions.create);
  all("[data-add-row]").forEach(button=>button.onclick=()=>{
    if(!rolePermissions().create)return;try{saveStructuredDraft();}catch(e){return;}
    const key=structuredDraftKey(state.selectedResidentId,state.recordDate,button.dataset.addRow),rows=sheetRows(button.dataset.addRow);
    if(rows.length>=100)return showToast("單一類別最多暫存 100 列，請先儲存再新增。");
    entryExpanded.add(button.dataset.addRow);rows.push(blankSheetRow());state.formDrafts[key]={...state.formDrafts[key],rows};saveState();renderRecordWorkspace();
  });
  all("[data-quick-time]").forEach(b=>b.onclick=()=>{if(!rolePermissions().create)return;if(state.recordDate!==todayKey())return showToast("非今日紀錄請手動填寫實際時間。");const field=byId("careRecordForm").querySelector('[name="'+b.dataset.quickTime+'"]');if(field){field.value=currentTime();saveStructuredDraft();}});
  all("[data-water-field]").forEach(b=>b.onclick=()=>{if(!rolePermissions().create)return;const field=byId("careRecordForm").querySelector('[name="'+b.dataset.waterField+'"]');if(field){field.value=b.dataset.waterValue;saveStructuredDraft();}});
  all("[data-restore-category]").forEach(button=>button.onclick=()=>restoreSheetLegacy(button.dataset.restoreCategory));
  renderEntryPreflight(Object.fromEntries(Object.keys(categoryMeta).map(k=>[k,sheetRows(k,resident.id)])));
  byId("entrySavedCount").textContent="本次已填寫 "+Object.keys(categoryMeta).reduce((n,k)=>n+sheetRows(k,resident.id).filter(sheetRowFilled).length,0)+" 筆照護紀錄；完全空白列不送出；只有時間的列將保留待補資料。";
}
function saveStructuredDraft(){
  if(!rolePermissions().create||!residentById(state.selectedResidentId)||!byId("careRecordForm"))return;
  const entries=readDailySheet(new FormData(byId("careRecordForm"))),continuous=byId("continueEntry").checked;
  for(const [category,rows] of Object.entries(entries)){
    const key=structuredDraftKey(state.selectedResidentId,state.recordDate,category);
    if(rows.some(r=>sheetRowFilled(r)||r.time)||state.formDrafts[key]||rows.length>sheetDefaults[category])state.formDrafts[key]={...state.formDrafts[key],rows,time:rows[0]?.time||"",values:rows[0]?.values||{},continuous,updatedAt:new Date().toISOString()};
  }
  state.formDrafts[sheetDraftKey()]={continuous};saveState();byId("entryDraftStatus").textContent="草稿已保存於此裝置";updateSheetCount(entries);
}
function restoreSheetLegacy(category){
  if(!rolePermissions().create||!categoryMeta[category])return;
  const old=state.legacyDrafts[state.selectedResidentId+":"+category];if(!old)return;
  // Persist the active form before checking whether the old draft would overwrite values.
  try{saveStructuredDraft();}catch(e){return;}
  const key=structuredDraftKey(state.selectedResidentId,state.recordDate,category);
  if(sheetRows(category).some(r=>sheetRowFilled(r)||r.time))return showToast("目前此分類已有草稿，請先處理。");
  if(confirm("舊草稿未記錄使用者與日期。確定複製到目前長者、日期與登入身分？")){
    state.formDrafts[key]={values:clone(old.values||{}),time:old.time||"",continuous:!!old.continuous};saveState();renderRecordWorkspace();
  }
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
function paperReportHtml(model,date,resident){
  const val=v=>v===undefined||v===null||String(v).trim()===""?"—":escapeHtml(v);
  const e=model.eligibility,version=model.version;
  const reviewer=version?(version.confirmedByName||model.staff[version.confirmedBy]?.name||"未記錄"):"尚未正式確認";
  const status=version?(model.historical?"歷史版本（非目前正式版）":"正式確認版")+"｜"+version.id+"｜"+formatTimestamp(version.generatedAt)+(model.legacy?"｜舊版格式，待重新核對":""):"工作草稿";
  const sections=sheetGroups.map(group=>`<section class="paper-section"><h4 class="paper-section-title">${group.title}</h4>${group.keys.map(k=>{
    const cols=sheetColumns[k],items=model.effective.filter(r=>r.category===k).slice().sort((a,b)=>(a.time||"99:99").localeCompare(b.time||"99:99"));
    return `${group.keys.length>1?'<h5 class="paper-subheading">'+categoryMeta[k].title+'</h5>':""}<div class="paper-report-plan">${escapeHtml(statusCopy(model.completeness[k],k))}</div><div class="paper-table-scroll"><table class="paper-table paper-report-table"><thead><tr><th scope="col">時間</th>${cols.map(([_,title])=>'<th scope="col">'+escapeHtml(title)+'</th>').join("")}</tr></thead><tbody>${items.length?items.map(r=>{
      const aliases=model.records.filter(x=>x.duplicateOf===r.id&&x.status==="confirmed"),sources=[r,...aliases].map(x=>x.sourceId||x.id).join("、"),v=r.values||{};
      const cells=cols.map(([key,title])=>`<td data-label="${escapeHtml(title)}">`+(key==="pressure"?val(v.systolic)+" / "+val(v.diastolic):val(key==="note"?r.note:v[key]))+"</td>").join("");
      const provenance=(r.source==="manual"?"登錄":"匯入")+"："+(model.staff[r.staffId]?.name||"未記錄")+"｜"+statusLabel(r.status)+"｜來源："+sources+(r.reviewNote?"｜覆核附註："+r.reviewNote:"")+(aliases.length?"｜另有 "+aliases.length+" 筆關聯來源":"");
      return `<tr><td data-label="時間">${escapeHtml(displayTime(r.time))}</td>${cells}</tr><tr class="paper-provenance"><td colspan="${cols.length+1}">${escapeHtml(provenance)}${aliases.filter(x=>x.note&&x.note!==r.note).map(x=>'<div>關聯來源補充（'+escapeHtml(x.id)+'）：'+escapeHtml(x.note)+'</div>').join("")}</td></tr>`;
    }).join(""):`<tr><td colspan="${cols.length+1}" class="paper-empty">${model.plan.includes(k)?"尚未登錄（不代表照護工作未完成）":"此照護計畫不適用"}</td></tr>`}</tbody></table></div>`;
  }).join("")}</section>`).join("");
  const people=[...new Set(model.records.map(r=>r.staffId))].map(id=>(model.staff[id]?.name||"未記錄")+"（"+(model.staff[id]?.role||"未記錄")+"）").join("、")||"尚無登錄人員";
  return `<header class="paper-title"><p>CARE FLOW</p><h3>每日照護紀錄表</h3><span>個別長者每日照護報告</span></header><div class="paper-identification paper-report-identity"><div><p>姓名：<b>${escapeHtml(model.identity.name)}</b></p><p>長者編號：${escapeHtml(model.identity.id)}</p><p>日期：${escapeHtml(formatDate(date))}</p><p>照護事件：${model.effective.length} 筆（原始紀錄 ${model.records.length} 筆；草稿含待核對候選）</p></div><div class="paper-qr-box">${qrBox(resident)}</div></div><div class="paper-version ${version&&!model.historical?"confirmed":"draft"}">${escapeHtml(status)}${!version?"｜"+e.unresolved.length+" 筆待處理、"+e.unknown.length+" 筆日期未確認、"+e.missing.length+" 項計畫未登錄、"+e.warnings.length+" 份原文待核對":""}</div>${sections}<footer class="paper-report-footer"><p>登錄人員：${escapeHtml(people)}</p><p>正式報告確認人員：${escapeHtml(reviewer)}</p><small>日報識別：${escapeHtml("CF-"+date.replaceAll("-","")+"-"+model.identity.id)}　｜　未記錄以「—」顯示。</small></footer>`;
}
function printDailyReport(){
  if(!state.signedIn||reportScope!=="individual")return;
  document.body.classList.add("print-daily");
  try{window.print();}catch(e){document.body.classList.remove("print-daily");showToast("無法開啟列印，請改用瀏覽器列印功能。");}
}
const reportPurposes={daily:"每日照護紀錄表",activity:"活動參與紀錄",handoff:"交班摘要",audit:"行政查核來源表"};
function purposeRows(model,purpose){
  const selected=purpose==="activity"?model.effective.filter(r=>r.category==="activity"):purpose==="audit"?model.records:model.effective;
  return selected.slice().sort(timeSort).map(r=>{
    const aliases=purpose==="audit"?[]:model.records.filter(x=>x.duplicateOf===r.id&&x.status==="confirmed");
    const source=[r,...aliases].map(x=>x.sourceId||x.id).join("、");
    const raw=model.rawSources.find(x=>x.id===r.sourceId);
    const detail=purpose==="audit"?[
      "來源："+sourceLabel(r.source)+"｜"+source,
      "原始紀錄："+(r.sourceLine&&raw?.text?raw.text.split(/\r?\n/)[r.sourceLine-1]||"見原始來源索引":raw?.text||r.originalText||summary({...r,values:r.originalValues,note:r.originalNote})),
      ...(raw?.reviewedText?["校正稿："+(r.sourceLine?raw.reviewedText.split(/\r?\n/)[r.sourceLine-1]||"見原始來源索引":raw.reviewedText)]:[]),
      "修訂 "+(r.revisionHistory?.length||0)+" 次｜覆核："+(r.confirmedBy?model.staff[r.confirmedBy]?.name||r.confirmedBy:"未確認"),
      ...(r.duplicateOf?["關聯主要紀錄："+r.duplicateOf]:[])
    ].join("\n"):["來源："+source,r.reviewNote?"覆核附註："+r.reviewNote:"",r.status!=="confirmed"?r.statusReason:""].filter(Boolean).join("\n");
    return [displayTime(r.time),categoryMeta[r.category].title,summary(r),statusLabel(r.status),detail];
  });
}
function purposeReportHtml(model,date,purpose){
  const rows=purposeRows(model,purpose);
  const version=model.version?(model.historical?"依歷史確認版 "+model.version.id:"依確認版 "+model.version.id):"依工作草稿，含未確認候選，不代表已完成照護";
  return '<header class="paper-title"><p>CARE FLOW</p><h3>'+reportPurposes[purpose]+'</h3><span>同一照護資料依用途衍生，不須重複登打</span></header><div class="paper-identification"><div><p>姓名：'+escapeHtml(model.identity.name)+'</p><p>長者編號：'+escapeHtml(model.identity.id)+'</p><p>日期：'+escapeHtml(formatDate(date))+'</p></div></div><p class="paper-version">'+escapeHtml(version)+'｜'+rows.length+' 筆'+(purpose==="audit"?"原始來源紀錄":"事件／候選")+'</p><section class="paper-section"><h4 class="paper-section-title">'+reportPurposes[purpose]+'</h4><div class="paper-table-scroll"><table class="paper-table paper-report-table"><thead><tr><th>時間</th><th>分類</th><th>內容</th><th>狀態</th><th>原始來源／核對提示</th></tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map((v,i)=>'<td class="source-text" data-label="'+['時間','分類','內容','狀態','原始來源／核對提示'][i]+'">'+escapeHtml(v)+'</td>').join("")+'</tr>').join(""):'<tr><td colspan="5">尚無符合用途的紀錄。</td></tr>')+'</tbody></table></div></section>';
}
function renderReports(){
  const resident=residentById(state.reportResidentId)||state.residents[0],date=state.reportDate,model=buildReportModel(resident,date);
  state.reportResidentId=resident.id;byId("reportResident").innerHTML=state.residents.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===resident.id?"selected":""}>${escapeHtml(r.id+"｜"+r.name)}</option>`).join("");
  byId("reportDatePicker").value=date;byId("individualReportName").textContent=resident.id+"・"+resident.name;
  byId("reportVersionSelect").innerHTML='<option value="">目前版本（依完整性判斷）</option>'+allVersions(model.key).slice().reverse().map(v=>`<option value="${escapeHtml(v.id)}" ${selectedReportVersion===v.id?"selected":""}>${escapeHtml(v.id+"｜"+formatTimestamp(v.generatedAt)+(v.schemaVersion!==SCHEMA_VERSION?"｜舊格式":""))}</option>`).join("");
  byId("downloadReport").textContent=reportScope==="center"?"↓ 下載中心總報告":model.version?"↓ 下載"+(model.historical?"歷史版本":"正式確認版"):"↓ 下載工作草稿";
  byId("finalizeReport").disabled=!rolePermissions().finalize||!model.eligibility.ready||!!selectedReportVersion;byId("finalizeReport").title=!rolePermissions().finalize?"需行政或主任身分":!model.eligibility.ready?"先處理下方工作草稿的缺漏與待覆核事項":"";
  byId("finalizeReport").classList.toggle("hidden",reportScope==="center"||model.currentFinal||!!selectedReportVersion);
  const e=model.eligibility;
  byId("reportVersionBar").innerHTML=model.version?`<span class="report-version ${model.historical?"draft":"final"}">${model.historical?"歷史報告版本（不可作為目前正式版）":"正式確認版本"} ${escapeHtml(model.version.id)}・${escapeHtml(formatTimestamp(model.version.generatedAt))}・確認人員：${escapeHtml(model.version.confirmedByName||model.staff[model.version.confirmedBy]?.name||staffById(model.version.confirmedBy).name)}${model.legacy?"・舊版格式，待重新核對，不保證具完整快照":""}</span>`:`<span class="report-version draft">工作草稿・${e.unresolved.length} 筆待處理、${e.unknown.length} 筆日期未確認、${e.missing.length} 項計畫未登錄、${e.warnings.length} 份原文待核對${!e.allRecords.length?"；尚無當日紀錄":""}${state.reportVersions[model.key]?"；保留了先前歷史版本":""}</span>`;
  byId("reportPurposeLabel").hidden=reportScope==="center";
  byId("reportPurpose").value=reportPurpose;
  byId("dailyReport").innerHTML=reportPurpose==="daily"?paperReportHtml(model,date,resident):purposeReportHtml(model,date,reportPurpose);
  if(reportScope==="individual"&&reportPurpose!=="daily"){
    byId("downloadReport").textContent="↓ 下載"+reportPurposes[reportPurpose];
    byId("finalizeReport").classList.add("hidden");
  }
  byId("printReport").hidden=reportScope==="center";
  const raw=orderedRecords(date),effective=effectiveRecords(raw),pending=pendingRecords(date),att=CareCore.actualAttendance(effective);
  const incomplete=state.residents.filter(r=>!reportEligibility(r,date).ready);
  byId("centerStats").innerHTML=`<div class="center-stat"><strong>${att.attended}</strong><span>當日確認出席</span></div><div class="center-stat"><strong>${effective.length}</strong><span>照護事件／候選（來源 ${raw.length} 筆）</span></div><div class="center-stat"><strong>${pending.length}</strong><span>當日待處理紀錄</span></div><div class="center-stat"><strong>${incomplete.length}</strong><span>尚未具備發行條件</span></div>`;
  byId("centerResidentRows").innerHTML=state.residents.map(r=>{const v=reportEligibility(r,date),count=effectiveRecords(v.allRecords).length;return `<div class="center-row"><div><b>${escapeHtml(r.id+"｜"+r.name)}</b><span>　${v.missing.length} 項尚未登錄・${v.unresolved.length} 筆當日待處理・${v.unknown.length} 筆歷史日期待確認・${v.warnings.length} 份原文待核對<br>${escapeHtml(attendanceLabel(r.id,date))}</span></div><button class="text-button" data-center-resident="${escapeHtml(r.id)}">${count} 筆事件・查看日報</button></div>`;}).join("");
  byId("centerAlerts").innerHTML=pending.map(r=>`<div class="center-row"><div><b>${escapeHtml(r.residentId)}・${categoryMeta[r.category].title}</b><span>　${escapeHtml(displayTime(r.time))}・${statusLabel(r.status)}</span></div><button type="button" class="text-button" data-center-review="${escapeHtml(r.id)}">查看處理</button></div>`).join("")||'<p class="empty-state">當日沒有待處理紀錄。</p>';
  all("[data-center-resident]").forEach(b=>b.onclick=()=>openResidentReport(b.dataset.centerResident,date));
  all("[data-center-review]").forEach(b=>b.onclick=()=>{const r=recordById(b.dataset.centerReview);if(!r)return;if(allowedViews().includes("reviews")){openReviewTask("all",r.date||"unknown",r.residentId);reviewOpenId=r.id;renderReviewManagement();}else openResidentReport(r.residentId,r.date);});
  byId("reportResidentLabel").hidden=reportScope==="center";byId("reportVersionLabel").hidden=reportScope==="center";
  all("[data-report]").forEach(b=>b.classList.toggle("active",b.dataset.report===reportScope));
  all(".report-panel").forEach(el=>el.classList.toggle("active",el.id===reportScope+"Report"));
}
function setReportScope(scope,navigateTo=false){reportScope=scope==="center"?"center":"individual";reportPurpose="daily";selectedReportVersion=null;if(navigateTo){saveState();navigate("reports");}else renderReports();}
let reviewMineOnly=false;
let reviewOpenId=null;
function batchReviewEligible(r){
  return !!r&&rolePermissions().canReviewRecord(r)&&r.status==="pending"&&!issuesFor(r).length&&!r.sourceRecheck&&r.duplicateStatus!=="possible"&&!detectDuplicates(r).length&&!state.rawSources.some(e=>e.id===r.sourceId&&e.extractionWarnings?.length&&!e.warningResolution)&&!state.followupTasks.some(t=>t.recordId===r.id&&t.status==="open");
}
function confirmSelectedRecords(ids){
  const rows=[...new Set(ids)].map(recordById);
  if(!rows.length||rows.some(r=>!batchReviewEligible(r)))return false;
  const previous=clone(state.records);for(const r of rows){const before=snapshotRecord(r);confirmByReviewer(r);recordRevision(r,before,"人工批次覆核","已逐筆選取並核對正常紀錄");}
  try{saveState();}catch(e){state.records=previous;return false;}renderAll();return true;
}
function renderReviewManagement(){
  byId("openImportReview").hidden=!canImportSources();
  byId("reviewFilter").value=state.reviewFilter;
  byId("reviewResidentFilter").innerHTML='<option value="all">全部長者</option>'+state.residents.map(r=>`<option value="${escapeHtml(r.id)}" ${r.id===state.reviewResidentFilter?"selected":""}>${escapeHtml(r.id+"｜"+r.name)}</option>`).join("");
  byId("reviewDatePicker").value=CareCore.validDate(state.reviewDate)?state.reviewDate:"";
  byId("reviewDateMode").value=state.reviewDate==="unknown"?"unknown":state.reviewDate==="all"?"all":"date";byId("reviewDatePicker").disabled=byId("reviewDateMode").value!=="date";
  const permissions=rolePermissions(),base=orderedRecords(state.reviewDate).filter(r=>(state.reviewResidentFilter==="all"||r.residentId===state.reviewResidentFilter)&&(!reviewMineOnly||permissions.canReviewRecord(r)));
  const priority={needs_data:0,suspected_duplicate:1,pending:2,confirmed:3};
  const visible=base.filter(r=>state.reviewFilter==="all"||r.status===state.reviewFilter).sort((a,b)=>priority[a.status]-priority[b.status]);
  byId("reviewMine").checked=reviewMineOnly;
  byId("reviewPermissionHint").textContent="依角色權限覆核；不會直接覆寫原文";
  byId("reviewStatusTabs").innerHTML=[["all","全部"],["needs_data","待補資料"],["suspected_duplicate","疑似重複"],["pending","待覆核"],["confirmed","確認完成"]].map(([key,label])=>'<button type="button" class="review-tab '+(state.reviewFilter===key?"selected":"")+'" aria-pressed="'+(state.reviewFilter===key)+'" data-review-tab="'+key+'">'+label+' <b>'+base.filter(r=>key==="all"||r.status===key).length+'</b></button>').join("");
  all("[data-review-tab]").forEach(b=>b.onclick=()=>{state.reviewFilter=b.dataset.reviewTab;reviewOpenId=null;saveState();renderReviewManagement();});
  byId("reviewResultCount").textContent=`顯示 ${visible.length} 筆來源紀錄`;
  byId("reviewManagement").innerHTML=visible.length?visible.map(r=>reviewCardHtml(r,permissions)).join(""):'<article class="panel"><p class="empty-state">沒有符合篩選條件的紀錄。</p></article>';
  byId("batchReview").hidden=!visible.some(batchReviewEligible);
  byId("batchReview").onclick=()=>{const ids=all("[data-batch-review]").filter(el=>el.checked).map(el=>el.dataset.batchReview);if(!ids.length)return showToast("請逐筆展開、核對並勾選正常紀錄。");if(confirm("確認已人工核對所選 "+ids.length+" 筆紀錄？有缺漏或疑似重複者不可批次確認。")){if(confirmSelectedRecords(ids))showToast("已人工批次覆核 "+ids.length+" 筆。");else showToast("選取包含不可批次覆核的紀錄，請重新核對。");}};
  all("[data-review-detail]").forEach(el=>el.ontoggle=()=>{if(el.open)reviewOpenId=el.dataset.reviewDetail;else if(reviewOpenId===el.dataset.reviewDetail)reviewOpenId=null;});
  const warnings=state.rawSources.filter(e=>e.extractionWarnings?.length&&!e.warningResolution&&(state.reviewDate==="all"||(state.reviewDate==="unknown"?!CareCore.validDate(e.date):e.date===state.reviewDate)));
  byId("rawWarningQueue").innerHTML=warnings.length?`<section class="panel raw-warning"><h3>未能完整擷取的原文</h3>${warnings.map(e=>`<article><p><b>${escapeHtml(e.id)}｜${escapeHtml(e.date||"日期待確認")}</b>・${escapeHtml(sourceLabel(e.source))}</p><p class="source-text">${escapeHtml(e.text)}</p>${sourceAttachmentHtml(e)}<p class="status-reason">${escapeHtml(e.extractionWarnings.join("；"))}</p>${permissions.manageResidents?`<form data-resolve-source="${escapeHtml(e.id)}"><label>處理理由（例如已依原文補登，附紀錄編號）<input name="resolution" maxlength="240" required /></label><button type="submit" class="secondary-button">標記原文已人工核對</button></form>`:""}</article>`).join("")}</section>`:"";
  all("[data-resolve-source]").forEach(form=>form.onsubmit=event=>{event.preventDefault();if(!rolePermissions().manageResidents)return;const entry=state.rawSources.find(e=>e.id===form.dataset.resolveSource),note=String(new FormData(form).get("resolution")||"").trim();if(!entry||!note)return showToast("必須填寫處理理由。");entry.warningResolution={note,by:state.currentStaffId,at:new Date().toISOString()};saveState();renderAll();showToast("已保存原文處理理由；不代表照護資料已確認。");});
  all("[data-review-form]").forEach(form=>form.onsubmit=e=>{e.preventDefault();applyReview(form.dataset.reviewForm,"confirm",form);});
  all("[data-save-review]").forEach(b=>b.onclick=()=>applyReview(b.dataset.saveReview,"save",b.closest("form")));
  all("[data-duplicate-action]").forEach(b=>b.onclick=()=>applyReview(b.dataset.duplicateAction,b.dataset.decision,b.closest("form")));
  all("[data-follow-request]").forEach(b=>b.onclick=()=>requestFollowup(b.dataset.followRequest));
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
  const duplicateControls=candidates.length?`<div class="duplicate-compare"><div><b>本筆來源</b><p>${escapeHtml(sourceLabel(record.source)+"｜"+displayTime(record.time))}</p><p>${escapeHtml(summary(record))}</p></div>${candidates.map(c=>`<div><b>待比對來源</b><p>${escapeHtml(sourceLabel(c.source)+"｜"+displayTime(c.time))}</p><p>${escapeHtml(summary(c))}</p><small>${escapeHtml(statusLabel(c.status))}</small></div>`).join("")}</div><div class="duplicate-actions"><label>選擇同一事件的主要紀錄（其餘來源保留）<select name="canonical"><option value="">請選擇</option>${candidates.filter(r=>!r.duplicateOf).map(r=>`<option value="${escapeHtml(r.id)}">${escapeHtml(sourceLabel(r.source)+"｜"+displayTime(r.time)+"｜"+summary(r)+"｜"+statusLabel(r.status))}</option>`).join("")}</select></label><button type="button" class="outline-button" data-duplicate-action="${escapeHtml(record.id)}" data-decision="keep_separate">上述候選均為不同事件</button><button type="button" class="save-button" data-duplicate-action="${escapeHtml(record.id)}" data-decision="linked_duplicate">人工確認並關聯指定來源</button></div>`:"";
  let actions=record.status==="confirmed"?`<p class="reviewed-text">✓ 已確認${record.duplicateOf?"・關聯至 "+escapeHtml(record.duplicateOf):""}。</p>${can?`<button class="outline-button" data-reopen="${escapeHtml(record.id)}">提出更正／重新覆核</button>`:""}`:`<p class="reviewed-text pending-access">待具備該分類覆核權限的人員處理。</p>`;
  if(can&&record.status!=="confirmed")actions=`<form class="review-form expanded" data-review-form="${escapeHtml(record.id)}"><div class="review-edit-grid">${reviewFieldsHtml(record)}</div><label class="review-note-field">人工覆核附註／修正理由<input name="reviewNote" maxlength="240" value="${escapeHtml(record.reviewNote||"")}" /></label>${record.sourceRecheck?`<label class="source-recheck"><input type="checkbox" name="sourceRecheckConfirmed" /> 已核對本筆原文、長者、日期及數值（需填理由）</label>`:""}${duplicateControls}<div><button type="button" class="outline-button" data-save-review="${escapeHtml(record.id)}">儲存附註並保留待處理</button><button type="submit" class="save-button">確認此筆紀錄</button></div></form>`;
  return `<details class="panel review-list-item ${escapeHtml(record.status)}" data-review-detail="${escapeHtml(record.id)}" ${record.id===reviewOpenId?"open":""}><summary class="review-list-summary"><span class="review-list-time">${escapeHtml(record.date||"日期待確認")}<b>${escapeHtml(displayTime(record.time))}</b></span><span class="review-list-main"><b>${escapeHtml(resident.id+"｜"+resident.name+"・"+categoryMeta[record.category].title)}</b><small>${escapeHtml(summary(record))}</small></span><span class="review-list-status"><span class="status-chip ${escapeHtml(record.status)}">${statusLabel(record.status)}</span><small>${can?"可覆核":"僅查看"}</small></span><span class="entry-chevron" aria-hidden="true">⌄</span></summary><div class="managed-record review-detail-body"><div class="managed-record-head"><div><p class="section-label">原始紀錄</p><h3>${escapeHtml(record.date||"日期待確認")} ${escapeHtml(displayTime(record.time))}｜${escapeHtml(resident.id+" "+resident.name)}・${categoryMeta[record.category].title}</h3><p>${record.source==="manual"?"登錄":"匯入"}人員：${escapeHtml(staff.name)}・原始登錄者：${escapeHtml(record.originalStaffId?staffById(record.originalStaffId).name:"待確認")}・建立：${escapeHtml(formatTimestamp(record.createdAt))}</p></div><span class="status-chip ${escapeHtml(record.status)}">${statusLabel(record.status)}</span></div><div class="original-record"><b>原始資料（唯讀保存）</b><p class="source-text">${escapeHtml(source)}</p>${raw?sourceAttachmentHtml(raw):""}${record.sourceLine?'<p>擷取出處：第 '+escapeHtml(record.sourceLine)+' 行｜'+escapeHtml(record.sourceFragment)+'</p>':""}<p>原始長者：${escapeHtml(record.originalResidentId||"未確認")}・原始日期／時間：${escapeHtml(record.originalDate||"未確認")} ${escapeHtml(displayTime(record.originalTime))}</p><p>${escapeHtml(summary({...record,values:record.originalValues,note:record.originalNote}))}</p></div><p class="review-current"><b>目前整理結果：</b>${escapeHtml(summary(record))}</p>${record.completenessIssues?.length?`<p class="status-reason">${escapeHtml(record.completenessIssues.join("；"))}</p>`:""}${record.duplicateStatus==="possible"?'<p class="status-reason">另有疑似重複來源，須人工處理。</p>':""}${record.reviewNote?`<p class="existing-review-note">覆核附註：${escapeHtml(record.reviewNote)}</p>`:""}${(state.followupTasks||[]).filter(t=>t.recordId===record.id).map(t=>`<div class="followup-note"><b>補登待辦｜${escapeHtml(staffById(t.assignee).name)}｜${t.status==="open"?"待回覆":t.status==="answered"?"已回覆，待覆核":"已處理（舊版）"}</b><p>${escapeHtml(t.reason)}</p>${t.response?`<p>查核回覆：${escapeHtml(t.response)}</p>`:""}</div>`).join("")}${batchReviewEligible(record)?`<label class="batch-review-choice"><input type="checkbox" data-batch-review="${escapeHtml(record.id)}" /> 已逐筆核對，選入正常紀錄批次覆核</label>`:""}${actions}${permissions.review&&record.status!=="confirmed"?`<button type="button" class="outline-button" data-follow-request="${escapeHtml(record.id)}">建立補登待辦</button>`:""}${history}</div></details>`;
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
  const candidates=(identityChanged?CareCore.possibleDuplicates(candidate,state.records):detectDuplicates(candidate,state.records)).filter(r=>r.duplicateOf!==record.id),issues=issuesFor(candidate);
  const target=mode==="linked_duplicate"?candidates.find(r=>r.id===data?.get("canonical")&&!r.duplicateOf):null;
  const duplicateAction=mode==="keep_separate"||mode==="linked_duplicate";
  if(duplicateAction&&!note)return showToast("重複判定請填寫人工核對理由。");
  if(mode==="linked_duplicate"&&(!target||!permissions.canReviewRecord(target)||issuesFor(target).length||issues.length))return showToast("請選擇具有完整資料的相符來源；須先補齊缺漏。");
  if(mode==="linked_duplicate"&&(!CareCore.equivalent(target,candidate)||!CareCore.primaryContains(target,candidate)))return showToast("主要紀錄未包含本筆所有已知欄位，請選擇資訊完整的主要紀錄或先人工補正，避免漏掉觀察內容。");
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

function renderAll() { byId("appDate").textContent = `日照中心・${formatDate(todayKey())}`; renderStaffIdentity(); renderRoleDashboard(); renderDashboard(); renderAttendance(); renderHandoff(); renderResidents(); renderRecordWorkspace(); renderReports(); renderReviewManagement(); renderStaff(); renderQualityDashboard(); setRoleViewVisibility(); }
function allowedViews() { const role = currentStaff().role; return role === "照服員" ? ["dashboard", "residents", "record", "reports", "handoff", "staff"] : role === "行政人員" ? ["dashboard", "residents", "reviews", "reports", "handoff", "staff"] : role === "日照中心主任" ? ["dashboard", "residents", "reports", "handoff", "staff"] : ["dashboard", "residents", "record", "reviews", "reports", "handoff", "staff"]; }
function setRoleViewVisibility() { const views = allowedViews(); all("[data-view]").forEach(button => button.classList.toggle("hidden", !views.includes(button.dataset.view))); }

function resolveResidentInput(value){
  const q=String(value||"").normalize("NFKC").trim().toLowerCase();
  const matches=state.residents.filter(r=>[r.id,r.name,r.id+"｜"+r.name].some(v=>String(v).normalize("NFKC").toLowerCase()===q));
  return matches.length===1?matches[0]:null;
}
function submitCareRecord(event){
  event.preventDefault();if(!rolePermissions().create)return showToast("目前角色沒有新增紀錄權限。");
  const data=new FormData(event.currentTarget),resident=resolveResidentInput(byId("recordResidentSearch").value),date=data.get("date");
  if(!resident||resident.id!==state.selectedResidentId||date!==state.recordDate||!CareCore.validDate(date))return showToast("請先確認長者及實際照護日期。");
  const entries=readDailySheet(data),rows=Object.entries(entries).flatMap(([category,items])=>items.map((row,i)=>({...row,category,index:i+1}))).filter(sheetRowFilled);
  if(!rows.length)return showToast("請至少填寫一筆照護內容或實際照護時間。");
  const invalid=rows.filter(r=>!CareCore.validTime(r.time));
  if(invalid.length){all("[data-entry-group]").filter(el=>invalid.some(r=>el.dataset.entryGroup.split(",").includes(r.category))).forEach(el=>el.open=true);return showToast("請填寫實際時間："+invalid.map(r=>categoryMeta[r.category].title+" 第 "+r.index+" 列").join("、"));}
  const before={records:state.records,rawSources:state.rawSources,formDrafts:state.formDrafts,reportResidentId:state.reportResidentId,reportDate:state.reportDate,selectedResidentId:state.selectedResidentId,selectedReportVersion},added=[],sources=[];
  for(const row of rows){
    const {note="",...values}=row.values;
    const rawEntry={id:uid("RAW"),text:resident.id+" "+date+" "+row.time+" "+categoryMeta[row.category].title+"："+Object.entries(values).filter(([,v])=>v!=="").map(([k,v])=>k+"："+v).join("、")+(note?"；"+note:""),source:"manual",enteredBy:state.currentStaffId,enteredAt:new Date().toISOString(),date};
    sources.push(rawEntry);added.push(extractionRecord({residentId:resident.id,date,time:row.time,category:row.category,values,note,rawEntry,source:"manual"}));
  }
  const pool=[...before.records,...added];added.forEach(r=>markStatus(r,pool));
  const checks=added.filter(r=>r.status==="needs_data"||r.duplicateStatus==="possible"||CareCore.nearbyEvents(r,pool).length);
  if(checks.length&&!confirm("儲存前檢查：\n"+checks.map(r=>r.time+"・"+categoryMeta[r.category].title+"："+r.statusReason+(CareCore.nearbyEvents(r,pool).length?"；另有五分鐘內獨立紀錄，請核對，不會合併":"")).join("\n")+"\n仍要保留原始資料並送人工覆核？"))return;
  state.records=pool;state.rawSources=[...before.rawSources,...sources];state.formDrafts={...before.formDrafts};
  for(const category of Object.keys(entries))delete state.formDrafts[structuredDraftKey(resident.id,date,category)];
  delete state.formDrafts[sheetDraftKey(resident.id,date)];
  state.reportResidentId=resident.id;state.reportDate=date;selectedReportVersion=null;
  const continuous=byId("continueEntry").checked;
  if(continuous){
    const active=state.residents.filter(r=>r.active!==false),index=active.findIndex(r=>r.id===resident.id);state.selectedResidentId=active[(index+1)%active.length]?.id||resident.id;
    const key=sheetDraftKey();state.formDrafts[key]={...(state.formDrafts[key]||{}),continuous:true};
  }
  try{saveState();}catch(e){const {selectedReportVersion:previousVersion,...previousState}=before;Object.assign(state,previousState);selectedReportVersion=previousVersion;return;}
  const text="已儲存 "+added.length+" 筆紀錄，待覆核；"+added.filter(r=>r.status==="needs_data").length+" 筆待補資料，"+added.filter(r=>r.status==="suspected_duplicate").length+" 筆疑似重複。";
  if(continuous){renderAll();showToast(text+" 下一位："+state.selectedResidentId);}
  else{renderAll();showToast(text);}
}
function submitResident(event){
  event.preventDefault();if(!rolePermissions().manageResidents)return showToast("目前角色沒有新增長者權限。");
  const data=new FormData(event.currentTarget),name=String(data.get("name")||"").trim();if(!name)return showToast("請輸入姓名或代號。");
  const ids=state.residents.map(r=>Number(r.id.slice(1))).filter(Number.isFinite),id="L"+String(Math.max(0,...ids)+1).padStart(2,"0");
  state.residents.push({id,name,gender:data.get("gender"),birth:String(data.get("birth")||"").trim(),contact:String(data.get("contact")||"").trim(),notice:String(data.get("notice")||"").trim(),dailyPlan:toPlan(data.getAll("dailyPlan")),dailyPlans:{},createdAt:new Date().toISOString()});
  ensureQrIds(state.residents);state.selectedResidentId=id;state.reportResidentId=id;selectedReportVersion=null;saveState();event.currentTarget.reset();byId("residentFormPanel").classList.add("hidden");renderAll();showToast(id+" 已建立。");
}
function renderPlanOptions(){byId("residentPlanOptions").innerHTML=Object.entries(categoryMeta).map(([k,m])=>`<label><input type="checkbox" name="dailyPlan" value="${k}" ${defaultPlan.includes(k)?"checked":""} /> ${m.icon} ${m.title}</label>`).join("");}
function finalizeCurrentReport(){
  const resident=residentById(state.reportResidentId),date=state.reportDate;if(!rolePermissions().finalize||!resident||reportScope!=="individual"||reportPurpose!=="daily"||selectedReportVersion)return showToast("目前角色或報告類型無法建立正式版本。");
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
    return {name:"CARE_FLOW_中心總報告_"+date+".txt",lines:["CARE FLOW｜中心每日總報告（管理摘要／非正式個別日報）","日期："+formatDate(date),"確認出席："+att.attended+" 位","照護事件／候選："+records.length+" 筆；原始來源："+raw.length+" 筆","待處理："+pendingRecords(date).length+" 筆","",...state.residents.map(r=>{const v=reportEligibility(r,date);return r.id+"｜"+r.name+"："+effectiveRecords(v.allRecords).length+" 筆事件；"+v.missing.length+" 項計畫未登錄；"+(v.unresolved.length+v.unknown.length)+" 筆待處理；"+v.warnings.length+" 份原文待核對";})]};
  }
  const resident=residentById(state.reportResidentId),model=buildReportModel(resident,date);
  if(reportPurpose!=="daily"){
    return {name:model.identity.id+"_"+date+"_"+reportPurposes[reportPurpose]+".txt",lines:["CARE FLOW｜"+reportPurposes[reportPurpose],model.identity.id+" "+model.identity.name+"｜"+formatDate(date),model.version?(model.historical?"依歷史確認版 ":"依確認版 ")+model.version.id:"依工作草稿；含未確認候選，不代表已完成照護","",...purposeRows(model,reportPurpose).map(row=>row.join("｜"))]};
  }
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


// Multiresident entry is deliberately limited to non-clinical categories.
// Shared information is entered once; every selected resident gets an independent record/source.
const batchKinds={attendance:{shared:"event",rowKeys:["transport","companion","note"]},activity:{shared:"activity",rowKeys:["duration","participation","emotion","note"]},meal:{shared:"meal",rowKeys:["intake","thickener","swallow","note"]},io:{shared:"water",rowKeys:["water","note"]}};
let batchPrepared=null,batchStamp="",batchDirty=false,batchOwner=null,batchCategoryCurrent="attendance";
function batchControl(category,key,name,value=""){
  const field=categoryMeta[category].fields.find(f=>f[0]===key),[,label,type,placeholder,,options]=field;
  const control=type==="select"?'<select name="'+name+'"><option value="">未提供</option>'+options.map(v=>'<option value="'+escapeHtml(v)+'" '+(v===value?"selected":"")+'>'+escapeHtml(v)+'</option>').join("")+'</select>':
    '<input name="'+name+'" type="'+(type==="number"?"number":"text")+'" '+(type==="number"?('min="0" step="any"'+(key==="duration"?' max="1440"':"")):'maxlength="240"')+' value="'+escapeHtml(value)+'" placeholder="'+escapeHtml(placeholder||"")+'" />';
  return '<label>'+escapeHtml(label)+control+'</label>';
}
function renderBatchRows(){
  const category=byId("batchCategory").value,kind=batchKinds[category];if(!kind)return;batchCategoryCurrent=category;
  byId("batchShared").innerHTML=(category==="io"?batchControl(category,kind.shared,"shared").replace("飲水量（mL）","已逐位核對的共同飲水量（mL）"):batchControl(category,kind.shared,"shared"))+(category==="activity"?batchControl(category,"duration","shared-duration").replace("參與時間（分鐘）","共同參與時間（分鐘；個別未填時套用）"):"");
  byId("batchRows").innerHTML=state.residents.filter(r=>r.active!==false).map((r,i)=>'<article class="batch-row"><label class="batch-person"><input type="checkbox" name="include-'+i+'" value="'+escapeHtml(r.id)+'" /> <b>'+escapeHtml(r.id+"｜"+r.name)+'</b></label><div class="batch-resident-fields"><label>個別實際時間（不同時填）<input type="time" name="time-'+i+'" /></label>'+kind.rowKeys.map(k=>category==="io"&&k==="water"?batchControl(category,k,"batch-"+i+"-"+k).replace("飲水量（mL）","不同飲水量（mL；有差異才填）"):batchControl(category,k,"batch-"+i+"-"+k)).join("")+'</div></article>').join("");
  invalidateBatch();
}
function readBatchInput(data=new FormData(byId("batchForm"))){
  const category=String(data.get("category")||""),kind=batchKinds[category];
  const rows=state.residents.filter(r=>r.active!==false).flatMap((r,i)=>data.get("include-"+i)===r.id?[{residentId:r.id,time:String(data.get("time-"+i)||""),values:Object.fromEntries((kind?.rowKeys||[]).map(k=>[k,String(data.get("batch-"+i+"-"+k)||((category==="activity"&&k==="duration")?data.get("shared-duration"):"")||"").trim()]))}]:[]);
  return {date:String(data.get("date")||""),category,time:String(data.get("time")||""),shared:String(data.get("shared")||"").trim(),rows};
}
function prepareBatch(input){
  if(!rolePermissions().create||!state.signedIn)throw Error("目前角色無法新增紀錄。");
  const {category,date,time,shared,rows}=input,kind=Object.hasOwn(batchKinds,category)?batchKinds[category]:null;
  if(!kind||!CareCore.validDate(date)||date>todayKey()||!CareCore.validTime(time))throw Error("請確認照護日期、類型與實際共同時間。");
  if(!shared||shared.length>240)throw Error("請填寫共同紀錄欄位。");
  if(category==="io"&&(!/^\d+(?:\.\d+)?$/.test(shared)||!Number.isFinite(Number(shared))||Number(shared)<0))throw Error("共同飲水量須為實際確認的非負數值。");
  const opts=categoryMeta[category].fields.find(f=>f[0]===kind.shared)[5];if(opts&&!opts.includes(shared))throw Error("共同欄位選項不正確。");
  if(!Array.isArray(rows)||!rows.length||rows.length>state.residents.length)throw Error("請逐位勾選實際有照護紀錄的長者。");
  const seen=new Set(),added=[],sources=[];
  for(const row of rows){
    if(seen.has(row.residentId)||!state.residents.some(r=>r.id===row.residentId&&r.active!==false))throw Error("長者選擇無效或重複。");
    seen.add(row.residentId);
    const actualTime=row.time||time;if(!CareCore.validTime(actualTime))throw Error("請確認 "+row.residentId+" 的實際時間。");
    const values={[kind.shared]:shared};
    let note="";
    for(const key of kind.rowKeys){
      const field=categoryMeta[category].fields.find(f=>f[0]===key),v=String(row.values?.[key]??"").trim();
      if(v.length>240||(v&&field[2]==="select"&&!field[5].includes(v))||(v&&key==="duration"&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1440)))throw Error(row.residentId+" 的 "+field[1]+" 不正確。");
      if(category==="io"&&key==="water"){if(v&&(!/^\d+(?:\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<0))throw Error(row.residentId+" 的飲水量不正確。");if(v)values.water=v;}else if(key==="note")note=v;else values[key]=v;
    }
    const rawEntry={id:uid("RAW"),text:"多人快速登錄｜"+row.residentId+" "+date+" "+actualTime+" "+categoryMeta[category].title+"："+Object.entries(values).filter(([,v])=>v!=="").map(([k,v])=>k+"："+v).join("、")+(note?"；"+note:""),source:"manual",enteredBy:state.currentStaffId,enteredAt:new Date().toISOString(),date};
    sources.push(rawEntry);added.push(extractionRecord({residentId:row.residentId,date,time:actualTime,category,values,note,rawEntry,source:"manual"}));
  }
  const pool=[...state.records,...added];added.forEach(r=>markStatus(r,pool));
  return {added,sources,pool,owner:state.currentStaffId};
}
function commitBatchRecords(input,owner){
  if(owner!==state.currentStaffId)throw Error("登錄身分已變更，請重新核對。");
  const prepared=prepareBatch(input);
  const original={records:state.records,rawSources:state.rawSources};
  state.records=prepared.pool;state.rawSources=[...state.rawSources,...prepared.sources];
  try{saveState();}catch(e){Object.assign(state,original);throw e;}
  return prepared.added;
}
function invalidateBatch(){batchPrepared=null;batchStamp="";byId("batchChecked").checked=false;byId("commitBatch").disabled=true;byId("batchPreviewPanel").hidden=true;}
function openBatchDialog(){
  if(!rolePermissions().create)return;
  if(document.querySelector("#record.view.active")){try{saveStructuredDraft();}catch(e){return;}}
  batchOwner=state.currentStaffId;batchDirty=false;byId("batchDate").value=document.querySelector("#record.view.active")?state.recordDate:todayKey();byId("batchCategory").value="attendance";byId("batchTime").value="";byId("batchStatus").textContent="";renderBatchRows();byId("batchDialog").classList.remove("hidden");
}
function closeBatchDialog(force=false){
  if(!force&&batchDirty&&!confirm("目前多人登錄尚未保存，確定放棄？"))return;
  batchDirty=false;batchOwner=null;invalidateBatch();byId("batchDialog").classList.add("hidden");
}
function renderBatchPreview(event){
  event.preventDefault();invalidateBatch();
  try{
    const input=readBatchInput(),prepared=prepareBatch(input);batchPrepared=prepared;batchStamp=JSON.stringify(input);
    byId("batchPreview").innerHTML='<h4>預覽 '+prepared.added.length+' 筆個別紀錄</h4>'+prepared.added.map(r=>'<div class="batch-preview-row"><b>'+escapeHtml(r.residentId+"｜"+residentById(r.residentId).name+" "+r.time)+'</b><p>'+escapeHtml(summary(r))+'</p><span class="status-chip '+r.status+'">'+statusLabel(r.status)+'</span><small>'+escapeHtml(r.statusReason)+'</small></div>').join("");
    byId("batchPreviewPanel").hidden=false;byId("batchStatus").textContent="核對每位長者的資料；疑似重複或缺漏仍需人工處理。";byId("batchPreviewPanel").scrollIntoView?.({block:"nearest"});
  }catch(e){byId("batchStatus").textContent=String(e.message||e);}
}
function submitBatch(){
  const input=readBatchInput();
  if(!batchPrepared||!byId("batchChecked").checked||JSON.stringify(input)!==batchStamp)return;
  try{const rows=commitBatchRecords(input,batchOwner);closeBatchDialog(true);renderAll();showToast("已保存 "+rows.length+" 筆個別紀錄，全部保留待覆核。");}
  catch(e){byId("batchStatus").textContent=String(e.message||e);}
}

all(".nav-item, .mobile-nav-item").forEach(b=>b.onclick=()=>{if(b.dataset.view==="reports"){setReportScope("individual",true);}else navigate(b.dataset.view);});
all("[data-go]").forEach(b=>b.onclick=()=>{if(b.dataset.go==="reports"){state.reportDate=todayKey();setReportScope("center",true);}else navigate(b.dataset.go);});
byId("logoutButton").onclick=signOut;byId("backupLocal").onclick=exportLocalBackup;byId("backupRecovery").onclick=exportLocalBackup;
byId("residentSearch").oninput=renderResidents;
byId("openResidentForm").onclick=()=>{if(!rolePermissions().manageResidents)return showToast("目前角色沒有新增長者權限。");renderPlanOptions();byId("residentFormPanel").classList.remove("hidden");};
byId("closeResidentForm").onclick=()=>byId("residentFormPanel").classList.add("hidden");byId("residentForm").onsubmit=submitResident;
byId("careRecordForm").onsubmit=submitCareRecord;
byId("careRecordForm").addEventListener("invalid",e=>{const group=e.target.closest?.("[data-entry-group]");if(group)group.open=true;},true);
byId("recordResidentSearch").onchange=e=>{if(!rolePermissions().create)return;saveStructuredDraft();const r=resolveResidentInput(e.target.value);if(!r){byId("recordResidentSearch").setCustomValidity("請選擇唯一、完整的長者姓名或編號。");byId("recordResidentSearch").reportValidity();return;}byId("recordResidentSearch").setCustomValidity("");state.selectedResidentId=r.id;saveState();renderRecordWorkspace();};
byId("recordResidentSearch").oninput=e=>e.target.setCustomValidity("");
byId("recordDate").onchange=e=>{if(!rolePermissions().create)return;saveStructuredDraft();if(!CareCore.validDate(e.target.value)){e.target.value=state.recordDate;showToast("請選擇有效照護日期。");return;}state.recordDate=e.target.value;saveState();renderRecordWorkspace();};
byId("careRecordForm").oninput=e=>{if(!["recordResidentSearch","recordDate"].includes(e.target.id))saveStructuredDraft();};
byId("careRecordForm").onchange=e=>{if(!["recordResidentSearch","recordDate"].includes(e.target.id))saveStructuredDraft();};
byId("openQrScan").onclick=openQrScanner;byId("closeQrScan").onclick=closeQrScanner;byId("startQrCamera").onclick=startQrCamera;byId("qrImage").onchange=scanQrImage;
byId("qrScanForm").onsubmit=e=>{e.preventDefault();if(selectQrResident(byId("qrScanText").value))closeQrScanner();else byId("qrScanStatus").textContent="此 QR 沒有唯一可用的長者配對。";};
window.addEventListener?.("hashchange",applyQrDeepLink);
window.addEventListener?.("afterprint",()=>document.body.classList.remove("print-daily"));
byId("reportPurpose").onchange=e=>{reportPurpose=Object.hasOwn(reportPurposes,e.target.value)?e.target.value:"daily";renderReports();};
byId("reportResident").onchange=e=>{state.reportResidentId=e.target.value;selectedReportVersion=null;saveState();renderReports();};
byId("reportDatePicker").onchange=e=>{if(!CareCore.validDate(e.target.value)){e.target.value=state.reportDate;return;}state.reportDate=e.target.value;selectedReportVersion=null;saveState();renderReports();};
byId("reportVersionSelect").onchange=e=>{selectedReportVersion=e.target.value||null;renderReports();};
all("[data-report]").forEach(b=>b.onclick=()=>setReportScope(b.dataset.report));byId("downloadReport").onclick=downloadReport;byId("printReport").onclick=printDailyReport;byId("finalizeReport").onclick=finalizeCurrentReport;
byId("reviewMine").onchange=e=>{reviewMineOnly=e.target.checked;reviewOpenId=null;renderReviewManagement();};
byId("reviewFilter").onchange=e=>{reviewOpenId=null;state.reviewFilter=e.target.value;saveState();renderReviewManagement();};
byId("reviewResidentFilter").onchange=e=>{reviewOpenId=null;state.reviewResidentFilter=e.target.value;saveState();renderReviewManagement();};
byId("reviewDateMode").onchange=e=>{reviewOpenId=null;state.reviewDate=e.target.value==="date"?todayKey():e.target.value;saveState();renderReviewManagement();};
byId("reviewDatePicker").onchange=e=>{reviewOpenId=null;if(CareCore.validDate(e.target.value)){state.reviewDate=e.target.value;saveState();renderReviewManagement();}};
byId("helpButton").onclick=()=>byId("modalBackdrop").classList.remove("hidden");byId("modalClose").onclick=()=>byId("modalBackdrop").classList.add("hidden");byId("modalBackdrop").onclick=e=>{if(e.target===byId("modalBackdrop"))byId("modalBackdrop").classList.add("hidden");};
byId("openBatch").onclick=openBatchDialog;byId("dashboardBatch").onclick=openBatchDialog;byId("closeBatch").onclick=()=>closeBatchDialog();
byId("batchCategory").onchange=()=>{const hasValues=all("#batchRows input,#batchRows select,#batchShared input,#batchShared select").some(el=>el.type==="checkbox"?el.checked:Boolean(el.value));if(hasValues&&!confirm("切換紀錄類型會清除尚未保存的多人欄位，確定切換？")){byId("batchCategory").value=batchCategoryCurrent;return;}batchDirty=true;renderBatchRows();};byId("batchForm").oninput=()=>{batchDirty=true;invalidateBatch();};byId("batchForm").onchange=()=>{batchDirty=true;invalidateBatch();};
byId("batchForm").onsubmit=renderBatchPreview;byId("batchChecked").onchange=()=>{byId("commitBatch").disabled=!batchPrepared||!byId("batchChecked").checked;};byId("commitBatch").onclick=submitBatch;
byId("openImport").onclick=openImportDialog;byId("openImportReview").onclick=openImportDialog;byId("closeImport").onclick=()=>closeImportDialog();
byId("importFile").onchange=()=>chooseImportFile("gallery","importFile");byId("importCamera").onchange=()=>chooseImportFile("camera","importCamera");byId("importRetake").onchange=()=>chooseImportFile("camera","importRetake");
byId("performOcr").onclick=()=>beginOcr();byId("cancelOcr").onclick=()=>{stopOcr();byId("importStatus").textContent="已停止辨識，照片仍保留。可以重新辨識或人工校正。";};
byId("loadContestExample").onclick=()=>{if((importImageData||byId("importText").value.trim()||byId("importCorrected").value.trim())&&!confirm("載入案例會替換未保存來源，確定繼續？"))return;resetImport();byId("importText").value=CONTEST_TEXT;setImportStep(2);};
byId("importNext").onclick=()=>{if(importBusy)return;if(!CareCore.validDate(byId("importDate").value))return showToast("請選擇原始照護日期。");setImportStep(2);};
byId("importBackSource").onclick=()=>{importGeneration++;setImportBusy(false);stopOcr();setImportStep(1);};byId("importBackText").onclick=()=>{invalidateImport();setImportStep(2);};
byId("previewImport").onclick=renderImportPreview;byId("commitImport").onclick=submitImport;
for(const id of ["importDate","importSource","importText","importCorrected"]){byId(id).oninput=invalidateImport;byId(id).onchange=invalidateImport;}
byId("importChecked").onchange=()=>{byId("commitImport").disabled=!importPrepared||!byId("importChecked").checked;};
byId("openQualityImport").onclick=()=>{if(importPrepared)openQualityDialog(importPrepared.entry,"import");};
byId("closeQuality").onclick=()=>closeQualityDialog();
byId("removeQualityDraft").onclick=()=>{qualityDraft=null;renderQualityImport();};
byId("qualityUseCorrected").onclick=()=>{if(qualityContext?.raw.reviewedText){byId("qualityReference").value=qualityContext.raw.reviewedText;byId("qualityReferenceChecked").checked=false;}};
byId("qualityUseRaw").onclick=()=>{if(qualityContext?.raw.text){byId("qualityReference").value=qualityContext.raw.text;byId("qualityReferenceChecked").checked=false;}};
byId("qualityReference").oninput=()=>{byId("qualityReferenceChecked").checked=false;};
byId("qualityForm").onsubmit=submitQuality;
window.addEventListener?.("message",handleOcrMessage);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(qualityContext){closeQualityDialog();return;}byId("modalBackdrop").classList.add("hidden");closeQrScanner();closeImportDialog();if(batchOwner)closeBatchDialog();}});
renderAll();renderLoginGate();
if(storageReadIssue){byId("storageNotice").hidden=false;byId("storageNotice").textContent=storageReadIssue;byId("loginStorageNotice").hidden=false;byId("loginStorageNotice").textContent=storageReadIssue;byId("backupRecovery").hidden=false;byId("loginOptions").querySelectorAll("button").forEach(b=>b.disabled=true);}
else if(migrationBackup||qrIdsNeedSave){try{saveState();}catch(e){console.error("Migration was not written",e);}}
if(state.signedIn&&!storageReadIssue)applyQrDeepLink();
