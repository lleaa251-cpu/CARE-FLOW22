const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Core=require('../care-core.js');
const QR=require('../care-qr.js');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const DATE="2026-12-20",OTHER="2026-12-19",residents=["L01","L02","L03"];
const plain=x=>JSON.parse(JSON.stringify(x));
const raw=(text,date=DATE)=>Core.parseRaw({text,date},residents);
const sample=(id="A",fields={})=>({id,residentId:"L01",date:DATE,time:"09:10",category:"vital",values:{systolic:"128",diastolic:"76"},status:"pending",...fields});
function boot(stored={}){
  const storage=new Map(Object.entries(stored)),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const makeElement=()=>({value:"",innerHTML:"",textContent:"",hidden:false,checked:false,disabled:false,style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},querySelectorAll(){return[]},setCustomValidity(){},reportValidity(){},addEventListener(){},append(){},click(){},remove(){}});
  const elements=new Map(ids.map(id=>[id,makeElement()]));
  const ctx=vm.createContext({CareCore:Core,CareQR:QR,Date,Intl,console,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[],querySelector:()=>null,body:makeElement(),addEventListener(){},createElement:()=>makeElement()},window:{scrollTo(){}},setTimeout:()=>0,clearTimeout(){},confirm:()=>true,prompt:()=>"",FormData:class {constructor(form){this.fields=form.fields||{}}get(k){return this.fields[k]??null}getAll(k){return this.fields[k]||[]}},Blob,URL,URLSearchParams});
  vm.runInContext(source,ctx);
  const run=code=>vm.runInContext(code,ctx);
  return {run,storage,elements,context:ctx};
}
function stage(app,role="N01"){app.run(`state.signedIn=true;state.currentStaffId="${role}";state.records=[];state.rawSources=[];state.reportVersions={};state.reportHistory={};state.reportDate=todayKey();state.selectedResidentId="L01";state.reportResidentId="L01";state.residents[0].dailyPlan=[];state.residents[0].dailyPlans={};`)}
function create(app,fields={}){app.context.createArgs=fields;return app.run(`(()=>{const r=extractionRecord({residentId:"L01",date:todayKey(),time:"09:10",category:"vital",values:{systolic:"128",diastolic:"76"},source:"paper",...createArgs});markStatus(r,state.records);state.records.push(r);return r.id;})()`);}
function formFor(app,id,note="",extra={}){app.context.targetId=id;const fields=plain(app.run(`(()=>{const r=recordById(targetId),f={"field-date":r.date||"","field-time":r.time||"","field-note":r.note||""};Object.entries(r.values).forEach(([k,v])=>f["field-"+k]=v);return f;})()`));return {fields:{...fields,reviewNote:note,...extra}};}
function review(app,id,mode,form){app.context.args=[id,mode,form];return app.run('applyReview(...args)');}
test("syntax + real app initialization against HTML ID contract",()=>{
  const app=boot();assert.equal(app.elements.get("residentCount").textContent,1);assert.equal(app.elements.get("recordCount").textContent,6);assert.ok(app.elements.get("dailyReport").innerHTML.includes("工作草稿"));
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
  for(const m of source.matchAll(/byId\("([^"]+)"\)/g))assert.ok(ids.includes(m[1]),m[1]);
});
test("Chinese and numeric times; two events from same source",()=>{
  const r=raw("L02 早上九點十分量血壓 122/72，十點二十分參加團體活動 15 分鐘");
  assert.deepEqual(r.events.map(x=>[x.time,x.category]),[["09:10","vital"],["10:20","activity"]]);assert.equal(r.events[1].values.activity,"團體活動");assert.equal(r.events[1].values.duration,"15");
  assert.equal(raw("L01 09:10 血壓 128/76，10:20 團體活動 15 分鐘").events.length,2);
});
test("multi-resident input is associated with the correct person",()=>{
  const r=raw("L01 09:10 血壓 128/76，L02 10:20 血壓 122/72");
  assert.deepEqual(r.events.map(x=>[x.residentId,x.values.systolic]),[["L01","128"],["L02","122"]]);
  const unknown=raw("L999 09:10 血壓 128/76，L02 10:20 血壓 122/72");assert.equal(unknown.events.length,1);assert.equal(unknown.events[0].residentId,"L02");assert.ok(unknown.warnings.length);
});
test("unknown time, invalid time, conflicting date never invent time/date",()=>{
  assert.equal(raw("L01 血壓 128/76").events[0].time,null);
  assert.equal(raw("L01 29:78 血壓 128/76").events[0].time,null);
  assert.equal(raw("L01 血壓 128/76，10:20 團體活動 15 分鐘").events[0].time,null);
  assert.equal(raw("2026-12-19 L01 09:10 血壓 128/76").events[0].date,null);
  assert.equal(raw("L01 昨天09:10 血壓 128/76").events[0].date,null);
  assert.equal(raw("L01 09:10 血壓 128/76",OTHER).events[0].date,OTHER);
  assert.equal(Core.validDate("2026-02-30"),false);assert.equal(Core.dateKey(new Date("2026-12-19T18:00Z")),DATE);
});
test("exact meal proportion and optional select controls",()=>{
  const r=raw("L01 12:00 午餐吃兩成，13:00 晚餐吃三成，14:00 點心吃35%");
  assert.deepEqual(r.events.map(x=>x.values.intake),["二成","三成","35%"]);
  const app=boot();const markup=app.run('fieldHtml(categoryMeta.meal.fields[1])');assert.match(markup,/option value="">未選擇／未記錄/);
  assert.equal(app.run('issuesFor({residentId:"L01",date:todayKey(),time:"12:00",category:"meal",values:{meal:"午餐",intake:"35%"}}).length'),0);
});
test("date and time independent in duplicate detection, core values comparison",()=>{
  assert.equal(Core.duplicateCandidates(sample("B"),[sample("A")]).length,1);
  assert.equal(Core.duplicateCandidates(sample("B",{date:OTHER}),[sample("A")]).length,0);
  assert.equal(Core.duplicateCandidates(sample("B",{time:"14:30"}),[sample("A")]).length,0);
  const meal={date:DATE,time:"12:05",category:"meal",residentId:"L02",values:{meal:"午餐",intake:"八成"}};
  assert.ok(Core.equivalent({...meal,id:"B"}, {...meal,id:"A",values:{...meal.values,swallow:"無嗆咳"},note:"來源不同"}));
});
test("again measured missing values and invalid oxygen remain incomplete",()=>{
  const app=boot();stage(app);
  for(const field of [{values:{}},{values:{systolic:"128"}},{values:{oxygen:"150"}},{time:null},{date:null}]){
    const id=create(app,field);review(app,id,"confirm",formFor(app,id));app.context.id=id;assert.equal(app.run('recordById(id).status'),"needs_data");
  }
  const missed=raw("L01 14:30 再次量測，紀錄尚未填入數值。");assert.deepEqual(missed.events[0].values,{});
});
test("duplicate decisions cannot bypass missing data",()=>{
  const app=boot();stage(app);const a=create(app,{values:{}}),b=create(app,{values:{}});
  review(app,b,"keep_separate",formFor(app,b,"來源是不同次量測"));app.context.id=b;assert.equal(app.run('recordById(id).status'),"needs_data");
  review(app,b,"linked_duplicate",formFor(app,b,"原文一致",{canonical:a}));assert.equal(app.run('recordById(id).status'),"needs_data");
});
test("duplicate candidates require an explicit decision and both sources preserved; count once",()=>{
  const app=boot();stage(app,"S03");
  const a=create(app,{category:"meal",values:{meal:"午餐",intake:"八成"},time:"12:05"}),b=create(app,{category:"meal",values:{meal:"午餐",intake:"八成"},time:"12:05"});
  app.context.a=a;app.context.b=b;
  review(app,b,"confirm",formFor(app,b));assert.equal(app.run('recordById(b).status'),"suspected_duplicate");
  review(app,b,"linked_duplicate",formFor(app,b,"已比對兩份紙本來源",{canonical:a}));
  assert.equal(app.run('state.records.length'),2);assert.equal(app.run('recordById(b).duplicateOf'),a);assert.equal(app.run('effectiveRecords(state.records).length'),1);assert.ok(app.run('state.records.every(r=>r.status==="confirmed")'));
  app.run('finalizeCurrentReport()');assert.ok(app.run('buildReportModel(residentById("L01"),todayKey()).currentFinal'));assert.ok(app.run('reportExport().lines.join("\\n").includes("原始來源紀錄：2")'));
});
test("keep distinct confirms only valid record and persists group decision across reload",()=>{
  const app=boot();stage(app);
  const a=create(app),b=create(app);app.context.a=a;app.context.b=b;
  review(app,b,"keep_separate",formFor(app,b,"兩次獨立觀察"));assert.equal(app.run('recordById(b).status'),"confirmed");assert.ok(app.run('recordById(a).duplicateDistinctWith.includes(b)'));
  review(app,a,"confirm",formFor(app,a));assert.equal(app.run('recordById(a).status'),"confirmed");assert.equal(app.run('effectiveRecords(state.records).length'),2);
  const reload=boot(Object.fromEntries(app.storage));assert.equal(reload.run('state.records.filter(r=>r.status==="confirmed").length'),2);
});
test("clinical role restrictions at action level",()=>{
  const app=boot();stage(app,"S03");const v=create(app);app.context.id=v;
  review(app,v,"confirm",formFor(app,v));assert.notEqual(app.run('recordById(id).status'),"confirmed");assert.equal(app.run('rolePermissions().canReviewRecord({category:"medication"})'),false);
  app.run('state.currentStaffId="S01"');review(app,v,"confirm",formFor(app,v));assert.notEqual(app.run('recordById(id).status'),"confirmed");assert.equal(app.run('rolePermissions().manageResidents'),false);
  app.run('state.currentStaffId="N01"');review(app,v,"confirm",formFor(app,v));assert.equal(app.run('recordById(id).status'),"confirmed");app.run('state.signedIn=false');assert.equal(app.run('rolePermissions().create'),false);
});
test("confirmed report freezes plan, keeps old version, and rejects unresolved record",()=>{
  const app=boot();stage(app,"S03");
  const r=create(app,{category:"meal",values:{meal:"午餐",intake:"八成"},time:"12:05"});review(app,r,"confirm",formFor(app,r));
  app.run('residentById("L01").dailyPlans[todayKey()]=["meal"];finalizeCurrentReport();');
  let old=app.run('state.reportVersions["L01:"+todayKey()].id');app.context.old=old;
  assert.ok(app.run('buildReportModel(residentById("L01"),todayKey()).currentFinal'));
  app.run('residentById("L01").dailyPlans[todayKey()]=["meal","io"]');
  assert.equal(app.run('buildReportModel(residentById("L01"),todayKey()).currentFinal'),false);
  assert.equal(app.run('buildReportModel(residentById("L01"),todayKey(),old).historical'),true);
  assert.equal(app.run('buildReportModel(residentById("L01"),todayKey(),old).completeness.io'),"notApplicable");
  app.run('finalizeCurrentReport()');assert.equal(app.run('state.reportVersions["L01:"+todayKey()].id'),old);
  app.run('residentById("L01").dailyPlans[todayKey()]=[];finalizeCurrentReport()');
  assert.equal(app.run('state.reportHistory["L01:"+todayKey()][0].id'),old);
  assert.notEqual(app.run('state.reportVersions["L01:"+todayKey()].id'),old);
});
test("reopen original and preserve review values/history",()=>{
  const app=boot();stage(app);const id=create(app);app.context.id=id;
  review(app,id,"save",formFor(app,id,"核對紙本，調整數值",{"field-systolic":"129"}));
  assert.equal(app.run('recordById(id).originalValues.systolic'),"128");assert.equal(app.run('recordById(id).values.systolic'),"129");
  review(app,id,"confirm",formFor(app,id,"二次核對"));app.run('reopenRecord(recordById(id),"需要重新核對")');
  assert.equal(app.run('recordById(id).originalValues.systolic'),"128");assert.equal(app.run('recordById(id).status'),"pending");assert.ok(app.run('recordById(id).revisionHistory.length>=4'));
});
test("dashboard counts selected day only; center export not personal report",()=>{
  const app=boot();stage(app,"S03");const a=create(app,{category:"attendance",values:{event:"入托簽到"},time:"09:00"});review(app,a,"confirm",formFor(app,a));create(app,{date:OTHER});
  app.run('renderAll()');assert.equal(app.elements.get("recordCount").textContent,1);assert.equal(app.elements.get("residentCount").textContent,1);
  app.run('reportScope="center"');assert.match(app.run('reportExport().name'),/中心總報告/);assert.ok(!app.run('reportExport().lines.join("").includes("收縮壓")'));
});
test("draft identity is staff + care date + resident + category",()=>{
  const app=boot();stage(app,"S01");
  app.run('state.formDrafts[structuredDraftKey()]={values:{systolic:"128"}};const key=structuredDraftKey();state.currentStaffId="S02";');
  assert.equal(app.run('state.formDrafts[structuredDraftKey()]'),undefined);
  app.run('state.currentStaffId="S01";state.recordDate="2026-12-19"');assert.equal(app.run('state.formDrafts[structuredDraftKey()]'),undefined);
  app.run('state.recordDate=todayKey();state.selectedResidentId="L02"');assert.equal(app.run('state.formDrafts[structuredDraftKey()]'),undefined);
  app.run('state.selectedResidentId="L01";state.activeCategory="meal"');assert.equal(app.run('state.formDrafts[structuredDraftKey()]'),undefined);
  app.run('state.activeCategory="vital"');assert.equal(app.run('state.formDrafts[structuredDraftKey()].values.systolic'),"128");
});
test("migration retains original bytes, unknown dates and drafts; flags confirmed missing values",()=>{
  const old=boot().run('clone(initialState)');old.records[0].date=DATE;old.records[1].date=DATE;old.records[1].values={};old.records[1].status="confirmed";old.records[2].date=undefined;old.formDrafts={"L01:vital":{values:{systolic:"123"}},raw:{text:"舊原文"}};old.reportVersions={"L01:2026-12-19":{id:"OLD",snapshot:[old.records[0]]}};
  const bytes=JSON.stringify(old),app=boot({"care-flow-demo-state-v5":bytes});
  assert.equal(app.storage.get("care-flow-demo-pre-phase1-backup"),bytes);
  assert.equal(app.run('state.records.length'),old.records.length);
  assert.equal(app.run('recordById("R02").status'),"needs_data");
  assert.equal(app.run('recordById("R03").date'),null);
  assert.equal(app.run('state.legacyDrafts["L01:vital"].values.systolic'),"123");
  assert.equal(app.run('state.legacyDrafts.raw.text'),"舊原文");
  assert.equal(app.run('state.reportVersions["L01:2026-12-19"].id'),"OLD");
});
test("corrupt or concurrently changed stored data is not silently overwritten",()=>{
  const app=boot({"care-flow-demo-state-v5":"{malformed"});
  assert.match(app.run('storageReadIssue'),/無法安全載入/);assert.throws(()=>app.run('saveState()'));assert.equal(app.storage.get("care-flow-demo-state-v5"),"{malformed");
  const fresh=boot();fresh.storage.set("care-flow-demo-state-v5","other tab");assert.throws(()=>fresh.run('saveState()'));assert.equal(fresh.storage.get("care-flow-demo-state-v5"),"other tab");
});
test("ambiguous mixed subjects and unhandled clinical fields remain for source review",()=>{
  assert.equal(raw("L01 與 L02 09:10 血壓 128/76").events.length,0);
  const r=raw("L01 09:10 血壓 128/76，10:20 喝水 150 mL");
  assert.equal(r.events.length,1);assert.ok(r.warnings.some(w=>w.includes("尚未擷取")));
  assert.equal(raw("民國115年12月19日 L01 09:10 血壓 128/76").events[0].date,null);
});
test("linking a source cannot silently drop a supplemental measurement",()=>{
  const app=boot();stage(app);
  const a=create(app),b=create(app,{values:{systolic:"128",diastolic:"76",pulse:"72"}});app.context.a=a;app.context.b=b;
  review(app,b,"linked_duplicate",formFor(app,b,"核對來源",{canonical:a}));
  assert.notEqual(app.run('recordById(b).status'),"confirmed");
  review(app,a,"linked_duplicate",formFor(app,a,"更完整來源為主要",{canonical:b}));
  assert.equal(app.run('recordById(a).duplicateOf'),b);assert.equal(app.run('effectiveRecords(state.records)[0].values.pulse'),"72");
});
test("correcting resident requires reason and original resident remains unchanged",()=>{
  const app=boot();stage(app);const id=create(app);app.context.id=id;
  review(app,id,"save",formFor(app,id,"",{"field-resident":"L02"}));assert.equal(app.run('recordById(id).residentId'),"L01");
  review(app,id,"save",formFor(app,id,"核對紙本身分",{"field-resident":"L02"}));assert.equal(app.run('recordById(id).residentId'),"L02");assert.equal(app.run('recordById(id).originalResidentId'),"L01");
});
test("legacy rounded intake is flagged, not silently replaced",()=>{
  const old=plain(boot().run('clone(initialState)'));old.records=[{id:"OLD",residentId:"L01",staffId:"S01",date:DATE,time:"12:00",category:"meal",values:{meal:"午餐",intake:"五成"},originalValues:{meal:"午餐",intake:"五成"},source:"paper",sourceId:"RAW-OLD",status:"confirmed",revisionHistory:[]}];old.rawSources=[{id:"RAW-OLD",source:"paper",text:"L01 12:00 午餐吃三成",date:DATE,enteredBy:"S01"}];const app=boot({"care-flow-demo-state-v5":JSON.stringify(old)});
  assert.equal(app.run('recordById("OLD").status'),"needs_data");assert.equal(app.run('recordById("OLD").values.intake'),"五成");assert.equal(app.run('recordById("OLD").originalValues.intake'),"五成");assert.ok(app.run('state.rawSources[0].extractionWarnings.length'));
});


test("paper entry displays all categories and multiple vital rows, without raw entry",()=>{
  const app=boot();stage(app,"S01");app.run("renderRecordWorkspace()");
  assert.doesNotMatch(html,/原始文字快速輸入|id="rawCaptureForm"|id="loadChallengeCases"/);
  assert.match(html,/搜尋或選擇長者/);
  const sheet=app.elements.get("dailyEntryFields").innerHTML;
  assert.equal((sheet.match(/class="paper-section-title"/g)||[]).length,6);
  assert.equal((sheet.match(/name="sheet-vital-\d+-systolic"/g)||[]).length,3);
  for(const k of ["attendance","vital","meal","io","activity","medication","safety"])assert.match(sheet,new RegExp("sheet-"+k+"-count"));
  assert.match(app.elements.get("entryQr").innerHTML,/<svg/);
});
test("new sheet reads old per-category drafts without losing values or isolation",()=>{
  const app=boot();stage(app,"S01");
  app.run('state.recordDate=todayKey();state.formDrafts[structuredDraftKey("L01",todayKey(),"vital")]={values:{systolic:"128"},time:"09:10"};state.formDrafts[structuredDraftKey("L01",todayKey(),"meal")]={rows:[{time:"12:05",values:{meal:"午餐",intake:"八成"}},{time:"15:05",values:{meal:"點心"}}]};renderRecordWorkspace()');
  const sheet=app.elements.get("dailyEntryFields").innerHTML;
  assert.match(sheet,/value="128"/);assert.match(sheet,/value="09:10"/);assert.match(sheet,/value="八成" selected/);assert.match(sheet,/value="15:05"/);
  assert.equal(app.run('sheetRows("vital","L02")[0].values.systolic'),undefined);
  assert.equal(app.run('sheetRows("vital","L01","2025-01-01")[0].values.systolic'),undefined);
});
function setSheet(app,fields){
  app.run('state.recordDate=todayKey();renderRecordWorkspace()');
  const form=app.elements.get("careRecordForm");form.fields={date:app.run("todayKey()"),...fields};app.context.submitForm=form;
}
function submitSheet(app){app.run('submitCareRecord({preventDefault(){},currentTarget:submitForm})');}
const multi={"sheet-vital-count":"3","sheet-vital-0-time":"09:10","sheet-vital-0-systolic":"120","sheet-vital-0-diastolic":"70","sheet-vital-1-time":"14:30","sheet-vital-1-systolic":"125","sheet-vital-1-diastolic":"75","sheet-meal-count":"2","sheet-meal-0-time":"12:00","sheet-meal-0-meal":"午餐","sheet-meal-0-intake":"八成"};
test("single batch saves multiple actual times/categories, skips blank rows, preserves raw sources/drafts",()=>{
  const app=boot();stage(app,"S01");
  app.run('state.rawSources=[{id:"OLDRAW",text:"old source",source:"paper",date:todayKey(),enteredBy:"S01"}];state.formDrafts["S01:raw"]={text:"unsent"};state.legacyDrafts.raw={text:"legacy"}');
  setSheet(app,multi);submitSheet(app);
  assert.equal(app.run("state.records.length"),3);assert.equal(app.run("state.rawSources.length"),4);
  assert.deepEqual(plain(app.run("state.records.map(r=>[r.category,r.time,r.status])")), [["vital","09:10","pending"],["vital","14:30","pending"],["meal","12:00","pending"]]);
  assert.equal(app.run("state.rawSources[0].text"),"old source");assert.equal(app.run('state.formDrafts["S01:raw"].text'),"unsent");assert.equal(app.run("state.legacyDrafts.raw.text"),"legacy");
});
test("incomplete timestamp rejects the entire batch",()=>{
  const app=boot();stage(app,"S01");setSheet(app,{...multi,"sheet-vital-1-time":""});submitSheet(app);
  assert.equal(app.run("state.records.length"),0);assert.equal(app.run("state.rawSources.length"),0);
});
test("duplicate sources in one submission flagged, different times not merged",()=>{
  const app=boot();stage(app,"S01");create(app,{time:"09:10",values:{systolic:"120",diastolic:"70"}});setSheet(app,multi);submitSheet(app);
  assert.equal(app.run("state.records[1].status"),"suspected_duplicate");
  assert.equal(app.run("state.records[2].status"),"pending");
});
test("batch write failure rolls back data and does not overwrite another tab",()=>{
  const app=boot();stage(app,"S01");setSheet(app,multi);app.storage.set("care-flow-demo-state-v5","other tab");submitSheet(app);
  assert.equal(app.run("state.records.length"),0);assert.equal(app.run("state.rawSources.length"),0);assert.equal(app.storage.get("care-flow-demo-state-v5"),"other tab");
});
test("report paper shows actual measurements, draft status, QR and no fabricated values",()=>{
  const app=boot();stage(app,"S01");setSheet(app,multi);submitSheet(app);app.run("renderReports()");
  const report=app.elements.get("dailyReport").innerHTML;assert.match(report,/每日照護紀錄表/);assert.match(report,/工作草稿/);assert.match(report,/120 \/ 70/);assert.match(report,/125 \/ 75/);assert.match(report,/八成/);assert.match(report,/<svg/);assert.match(report,/來源：RAW/);
  assert.match(report,/尚未正式確認/);assert.match(report,/—/);
});
test("QR tokens are stable, opaque, validated, unknown and duplicate tokens do not select",()=>{
  const app=boot();stage(app,"S01");const id=app.run("state.residents[0].qrId");app.run("saveState()");
  const again=boot(Object.fromEntries(app.storage));assert.equal(again.run("state.residents[0].qrId"),id);
  assert.equal(again.run('qrResident(qrPayload(state.residents[0].qrId)).id'),"L01");
  assert.match(again.run('qrPayload(state.residents[0].qrId)'),/#qr=Q/);
  assert.doesNotMatch(again.run('qrPayload(state.residents[0].qrId)'),/L01|王OO/);
  assert.equal(again.run('qrResident("https://example.com/#qr="+state.residents[0].qrId)'),null);
  assert.equal(again.run('qrResident("Qunknown123456789")'),null);
  assert.equal(again.run('qrResident(qrPayload(state.residents[0].qrId)+"&qr="+state.residents[1].qrId)'),null);
  assert.equal(again.run('selectQrResident(state.residents[1].qrId)'),true);
  assert.equal(again.run('state.selectedResidentId'),"L02");
  assert.equal(again.run('state.residents[1].qrId=state.residents[0].qrId;qrResident(state.residents[0].qrId)'),null);
});
test("QR migration adds persistent identifiers without changing original records",()=>{
  const app=boot();app.run("saveState()");const old=JSON.parse(app.storage.get("care-flow-demo-state-v5"));old.residents.forEach(r=>delete r.qrId);const migrated=boot({"care-flow-demo-state-v5":JSON.stringify(old)});
  const saved=JSON.parse(migrated.storage.get("care-flow-demo-state-v5"));assert.deepEqual(saved.records,old.records);assert.equal(new Set(saved.residents.map(r=>r.qrId)).size,old.residents.length);
  assert.equal(saved.residents[0].qrId,boot(Object.fromEntries(migrated.storage)).run("state.residents[0].qrId"));
});
