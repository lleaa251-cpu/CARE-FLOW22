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

const COMPETITION_DATE="2026-12-19";
const CASES=[
  "09:10 L01 到班，血壓 128/76 mmHg，照服員已記錄。",
  "10:20 L01 參與團體活動 15 分鐘，照服員另寫在活動表。",
  "12:05 L02 午餐約吃八成，紙本與系統均有相同紀錄。",
  "14:30 L01 再次量測，紀錄尚未填入數值。"
];
function importDoc(app,fields){app.context.importArgs={date:COMPETITION_DATE,source:"paper",...fields};return plain(app.run("commitPreparedImport(prepareImport(importArgs))"));}
test("competition four source lines: five candidate events, correct residents and times, no fabricated fields",()=>{
  const app=boot();stage(app,"S01");
  const {entry,records}=importDoc(app,{text:CASES.join("\n")});
  assert.equal(entry.text,CASES.join("\n"));assert.equal(records.length,5);
  assert.equal(app.run("state.rawSources.length"),1);
  const bp=records.find(r=>r.time==="09:10"&&r.category==="vital");
  assert.deepEqual(bp.values,{systolic:"128",diastolic:"76"});assert.equal(bp.residentId,"L01");assert.equal(bp.sourceFragment,CASES[0]);
  assert.ok(records.some(r=>r.category==="attendance"&&r.time==="09:10"&&r.values.event==="入托簽到"));
  const activity=records.find(r=>r.category==="activity");assert.deepEqual(activity.values,{activity:"團體活動",duration:"15"});assert.equal(activity.time,"10:20");
  const meal=records.find(r=>r.category==="meal");assert.equal(meal.residentId,"L02");assert.deepEqual(meal.values,{meal:"午餐",intake:"八成"});assert.match(meal.note,/約略/);
  const missing=records.find(r=>r.time==="14:30");assert.deepEqual(missing.values,{});assert.equal(missing.status,"needs_data");
  assert.ok(records.every(r=>r.status!=="confirmed"));
  assert.notEqual(bp.id,missing.id);assert.equal(Core.possibleDuplicates(missing,records).length,0);
  const reload=boot(Object.fromEntries(app.storage));assert.equal(reload.run("state.records.length"),5);assert.equal(reload.run("state.rawSources[0].text"),CASES.join("\n"));
});
test("competition duplicate paper and system: two source records, confirmed event counted once, both original sources retained",()=>{
  const app=boot();stage(app,"S03");
  const sys=importDoc(app,{text:CASES[2],source:"system"}).records[0];
  app.context.sys=sys.id;
  review(app,sys.id,"confirm",formFor(app,sys.id));
  assert.equal(app.run("recordById(sys).status"),"confirmed");
  const paper=importDoc(app,{text:CASES[2],source:"paper"}).records[0];app.context.paper=paper.id;
  assert.equal(paper.status,"suspected_duplicate");assert.equal(app.run("state.rawSources.length"),2);
  review(app,paper.id,"confirm",formFor(app,paper.id));assert.equal(app.run("recordById(paper).status"),"suspected_duplicate");
  review(app,paper.id,"linked_duplicate",formFor(app,paper.id,"已比對紙本與系統，同一午餐",{canonical:sys.id}));
  assert.equal(app.run("effectiveRecords(state.records).length"),1);
  assert.equal(app.run("state.records.length"),2);assert.equal(app.run("state.rawSources.length"),2);
  assert.equal(app.run("recordById(paper).duplicateOf"),sys.id);
  assert.throws(()=>importDoc(app,{text:CASES[2],source:"paper"}),/相同原始文件已匯入/);
  assert.equal(app.run("state.records.length"),2);
});
test("competition OCR correction preserves original OCR text/image, unrecognized lines stay in review queue",()=>{
  const app=boot();stage(app,"S01");
  const image="data:image/png;base64,AAAA";
  const first="09:10 L01 血壓 12B/76",corrected="09:10 L01 血壓 128/76";
  const {entry,records}=importDoc(app,{text:first,reviewedText:corrected,originalImage:image,method:"ocr",fileName:"demo.png"});
  assert.equal(entry.text,first);assert.equal(entry.reviewedText,corrected);assert.equal(entry.originalImage,image);
  assert.deepEqual(records[0].values,{systolic:"128",diastolic:"76"});assert.equal(records[0].originalText,first);
  const unknown=importDoc(app,{text:"找不到長者的手寫資料"});
  assert.equal(unknown.records.length,0);assert.ok(unknown.entry.extractionWarnings.length);
  app.run('state.currentStaffId="N01";state.reviewDate="all";renderReviewManagement()');
  assert.ok(app.elements.get("rawWarningQueue").innerHTML.includes("找不到長者"));
  assert.ok(app.elements.get("reviewManagement").innerHTML.includes("檢視原始紙本照片"));
});
test("competition conflicting same-minute values cannot be linked; nearby different time is distinct",()=>{
  const app=boot();stage(app);
  const a=create(app),b=create(app,{values:{systolic:"130",diastolic:"78"}});app.context.b=b;
  assert.equal(app.run("recordById(b).status"),"suspected_duplicate");
  review(app,b,"linked_duplicate",formFor(app,b,"試圖關聯",{canonical:a}));
  assert.equal(app.run("recordById(b).duplicateOf"),undefined);
  assert.equal(app.run("recordById(b).status"),"suspected_duplicate");
  const c=create(app,{time:"09:13"});app.context.c=c;
  assert.equal(app.run("recordById(c).status"),"pending");assert.equal(app.run("CareCore.nearbyEvents(recordById(c),state.records).length"),2);
});
test("competition reports reuse activity/handoff/audit without re-entry; pending status visible",()=>{
  const app=boot();stage(app,"S01");importDoc(app,{text:CASES.join("\n")});
  app.run('state.reportDate="2026-12-19";state.reportResidentId="L01";reportPurpose="activity";renderReports()');
  assert.match(app.elements.get("dailyReport").innerHTML,/活動參與紀錄/);assert.match(app.elements.get("dailyReport").innerHTML,/15 分鐘/);
  assert.match(app.run('reportExport().lines.join("\\n")'),/待覆核/);
  app.run('reportPurpose="handoff";renderReports()');
  assert.match(app.elements.get("dailyReport").innerHTML,/14:30/);assert.match(app.elements.get("dailyReport").innerHTML,/待補資料/);
  app.run('reportPurpose="audit";renderReports()');
  assert.match(app.elements.get("dailyReport").innerHTML,/原始紀錄/);assert.match(app.run('reportExport().lines.join("\\n")'),/照服員另寫在活動表/);
  assert.equal(app.run("state.records.length"),5);
});
test("competition only-time entry retained as missing data rather than discarded",()=>{
  const app=boot();stage(app,"S01");
  app.run('state.recordDate="2026-12-19";renderRecordWorkspace()');
  app.context.submit={preventDefault(){},currentTarget:{fields:{date:COMPETITION_DATE,"sheet-vital-count":"1","sheet-vital-0-time":"14:30"}}};
  app.run("submitCareRecord(submit)");
  assert.equal(app.run("state.records.length"),1);assert.equal(app.run("state.records[0].time"),"14:30");assert.equal(app.run("state.records[0].status"),"needs_data");
  assert.equal(app.run("state.records[0].values.systolic"),"");
});
test("competition import rejected for signed-out and director; failed storage is atomic",()=>{
  const app=boot();stage(app,"D01");assert.throws(()=>importDoc(app,{text:CASES[0]}),/不能匯入/);
  app.run('state.currentStaffId="S01"');
  app.storage.set("care-flow-demo-state-v5","other tab");
  assert.throws(()=>importDoc(app,{text:CASES[0]}));
  assert.equal(app.run("state.records.length"),0);assert.equal(app.run("state.rawSources.length"),0);assert.equal(app.storage.get("care-flow-demo-state-v5"),"other tab");
});
test("competition demonstration QR uses fixed seed across devices, preserves old local token, rejects unknown custom resident",()=>{
  const app=boot();stage(app);const fixed=app.run("DEMO_QR_IDS.L01");
  app.run('state.residents[0].qrId="Qold-local-123456789";');
  assert.equal(app.run("publicQrId(state.residents[0])"),fixed);assert.equal(app.run('qrResident("Qold-local-123456789").id'),"L01");
  app.context.fixed=fixed;assert.equal(app.run("qrResident(fixed).id"),"L01");
  app.run('state.residents[0].name="非示範長者"');assert.equal(app.run("qrResident(fixed)"),null);
});
test("competition CSV rows with quoted cells preserve the original and ignore headers",()=>{
  const doc='"時間","長者編號","原始紀錄"\n"09:10","L01","到班，血壓 128/76 mmHg"\n"12:05","L02","午餐約吃八成"';
  const result=Core.parseDocument({date:COMPETITION_DATE,text:doc},residents);
  assert.equal(result.events.length,3);assert.equal(result.warnings.length,0);
  assert.equal(result.events.find(r=>r.category==="meal").sourceFragment,doc.split("\n")[2]);
});

const multiResidentInput={date:DATE,category:"activity",time:"10:20",shared:"團體活動",rows:[{residentId:"L01",time:"",values:{duration:"15",participation:"主動參與"}},{residentId:"L02",time:"10:25",values:{duration:"10",participation:"部分參與"}}]};
test("UX2 worklist shows actual registered/confirmed counts and unknown-date tasks",()=>{
  const app=boot();stage(app,"S01");app.run('residentById("L01").dailyPlan=["vital","meal"];renderAll()');assert.match(app.elements.get("worklist").innerHTML,/0\/2 項已登錄/);
  create(app,{date:app.run("todayKey()")});app.run("renderAll()");assert.match(app.elements.get("worklist").innerHTML,/1\/2 項已登錄・0 項已確認/);
  assert.match(app.elements.get("worklistTasks").innerHTML,/歷史日期待確認/);assert.equal(app.elements.get("dashboardBatch").hidden,false);
});
test("UX2 group sections retain hidden fields and draft values",()=>{
  const app=boot();stage(app,"S01");app.run('entryExpanded=new Set(["meal"]);renderRecordWorkspace()');const markup=app.elements.get("dailyEntryFields").innerHTML;
  assert.match(markup,/data-entry-group="meal" open/);assert.match(markup,/data-entry-group="vital" >/);assert.match(markup,/name="sheet-vital-0-systolic"/);
  setSheet(app,multi);submitSheet(app);assert.equal(app.run('state.records.length'),3);
});
test("UX2 batch activity generates individual times, observations, sources and pending states",()=>{
  const app=boot();stage(app,"S01");app.context.input=multiResidentInput;app.run('state.formDrafts["preserved"]={values:{note:"old draft"}};state.reportHistory["old"]=[{id:"OLD"}];commitBatchRecords(input,"S01")');
  assert.deepEqual(plain(app.run('state.records.map(r=>[r.residentId,r.time,r.values.duration,r.values.participation,r.status])')),[["L01","10:20","15","主動參與","pending"],["L02","10:25","10","部分參與","pending"]]);
  assert.equal(app.run('state.rawSources.length'),2);assert.equal(app.run('state.formDrafts.preserved.values.note'),"old draft");assert.equal(app.run('state.reportHistory.old[0].id'),"OLD");
  assert.equal(app.run('state.records.some(r=>r.residentId==="L03")'),false);
  assert.equal(app.run('state.records[1].originalValues.duration'),"10");
});
test("UX2 meal batch leaves unknown observations missing and never auto-confirms",()=>{
  const app=boot();stage(app,"S01");app.context.input={date:DATE,category:"meal",time:"12:05",shared:"午餐",rows:[{residentId:"L01",values:{intake:"八成"}},{residentId:"L02",values:{}}]};
  app.run('commitBatchRecords(input,"S01")');assert.deepEqual(plain(app.run('state.records.map(r=>[r.values.intake,r.values.swallow,r.status])')),[["八成","","pending"],["","","needs_data"]]);
});
test("UX2 attendance batch checks duplicate candidates without merging and uses no default transport",()=>{
  const app=boot();stage(app,"S01");app.context.input={date:DATE,category:"attendance",time:"09:10",shared:"入托簽到",rows:[{residentId:"L01",values:{transport:"交通車搭乘"}},{residentId:"L02",values:{}}]};
  app.run('commitBatchRecords(input,"S01");commitBatchRecords(input,"S01")');
  assert.equal(app.run('state.records.length'),4);assert.equal(app.run('state.records[2].status'),"suspected_duplicate");assert.equal(app.run('state.records[3].values.transport'),"");
  assert.equal(app.run('state.records.some(r=>r.status==="confirmed")'),false);
});
test("UX2 batch rejects role, stale owner, unknown resident, empty selection and forged fields",()=>{
  const app=boot();stage(app,"S01");app.context.input=multiResidentInput;
  assert.throws(()=>app.run('commitBatchRecords(input,"S02")'),/身分/);
  for(const x of [{...multiResidentInput,category:"vital"},{...multiResidentInput,rows:[]},{...multiResidentInput,rows:[{residentId:"L999",values:{duration:"1"}}]},{...multiResidentInput,rows:[{residentId:"L01",values:{duration:"1500"}}]},{...multiResidentInput,rows:[{residentId:"L01",values:{duration:"10",participation:"假造"}}]}]){app.context.bad=x;assert.throws(()=>app.run('prepareBatch(bad)'));}
  app.run('state.currentStaffId="S03"');assert.throws(()=>app.run('prepareBatch(input)'),/角色/);assert.equal(app.run('state.records.length'),0);
});
test("UX2 batch storage conflict rolls back atomically",()=>{
  const app=boot();stage(app,"S01");app.context.input=multiResidentInput;app.run('saveState()');app.storage.set("care-flow-demo-state-v5","other tab");
  assert.throws(()=>app.run('commitBatchRecords(input,"S01")'));assert.equal(app.run('state.records.length'),0);assert.equal(app.run('state.rawSources.length'),0);assert.equal(app.storage.get("care-flow-demo-state-v5"),"other tab");
});
test("UX2 review list keeps original and permissions inside disclosure, mine filter excludes clinical for admin",()=>{
  const app=boot();stage(app,"S03");create(app);create(app,{category:"meal",time:"12:05",values:{meal:"午餐",intake:"八成"}});
  app.run('state.reviewDate=todayKey();renderReviewManagement()');let html=app.elements.get("reviewManagement").innerHTML;assert.match(html,/<details class="panel review-list-item/);assert.match(html,/原始資料（唯讀保存）/);assert.match(html,/待具備該分類覆核權限/);
  app.run('reviewMineOnly=true;renderReviewManagement()');html=app.elements.get("reviewManagement").innerHTML;assert.doesNotMatch(html,/生命徵象/);assert.match(html,/進食與吞嚥/);
});
test("UX2 import wizard validates five contest candidates and leaves original text untouched",()=>{
  const app=boot();stage(app,"S01");app.run('byId("importDate").value=todayKey();byId("importSource").value="paper";byId("loadContestExample").onclick();');
  assert.equal(app.run('importStep'),2);app.run('renderImportPreview()');assert.equal(app.run('importStep'),3);assert.equal(app.run('importPrepared.records.length'),5);
  assert.equal(app.run('state.records.length'),0);assert.equal(app.run('byId("importText").value'),app.run('CONTEST_TEXT'));app.run('byId("importBackText").onclick()');assert.equal(app.run('importStep'),2);assert.equal(app.run('importPrepared'),null);
});

test("UX3 pending followup preserves record and reaches only assigned staff on the same device",()=>{
 const app=boot();stage(app,"S03");const id=create(app,{staffId:"S01",originalStaffId:"S01",values:{}});app.context.id=id;app.run('recordById(id).staffId="S01";recordById(id).originalStaffId="S01"');app.context.prompt=()=>"請核對原始量測";
 app.run('requestFollowup(id)');assert.equal(app.run('state.followupTasks.length'),1);assert.equal(app.run('recordById(id).status'),"needs_data");assert.equal(app.run('state.followupTasks[0].assignee'),"S01");
 app.run('state.currentStaffId="S01";renderQuickPanel()');assert.match(app.elements.get("personalTasks").innerHTML,/請核對原始量測/);assert.equal(app.elements.get("personalTasks").hidden,false);
 const saved=Object.fromEntries(app.storage);const reopened=boot(saved);assert.equal(reopened.run('state.followupTasks.length'),1);assert.equal(reopened.run('state.records[0].status'),"needs_data");
});
test("UX3 shared activity duration respects per-person override without confirming observations",()=>{
 const app=boot();stage(app,"S01");const form={fields:{category:"activity",date:DATE,time:"10:20",shared:"團體活動","shared-duration":"15","include-0":"L01","include-1":"L02","batch-1-duration":"10"}};app.context.form=form;
 const input=plain(app.run('readBatchInput(new FormData(form))'));assert.deepEqual(input.rows.map(x=>x.values.duration),["15","10"]);app.context.input=input;app.run('commitBatchRecords(input,"S01")');assert.deepEqual(plain(app.run('state.records.map(r=>[r.values.duration,r.values.participation,r.status])')),[['15','','pending'],['10','','pending']]);
});
test("UX3 report distinguishes current unresolved from undated historical records",()=>{
 const app=boot();stage(app,"S03");create(app,{date:null});create(app,{date:app.run('todayKey()')});app.run('renderReports()');const markup=app.elements.get('centerResidentRows').innerHTML;assert.match(markup,/1 筆當日待處理・1 筆歷史日期待確認/);assert.match(app.elements.get('centerStats').innerHTML,/當日待處理紀錄/);
});

test("UX3 attendance records and explicit leave remain separate and auditable",()=>{
 const app=boot();stage(app,"S03");assert.equal(app.run('attendanceLabel("L01")'),"尚未登錄出席");
 assert.equal(app.run('setAttendanceNote("L01",todayKey(),"leave","家屬告知請假")'),true);assert.match(app.run('attendanceLabel("L01")'),/已登記請假/);
 const a=create(app,{category:"attendance",values:{event:"入托簽到"}});app.context.a=a;assert.match(app.run('attendanceLabel("L01")'),/出席待確認.*待核對/);
 review(app,a,"confirm",formFor(app,a));assert.match(app.run('attendanceLabel("L01")'),/已確認在中心.*待核對/);
 assert.equal(app.run('setAttendanceNote("L01",todayKey(),"clear","家屬更正")'),true);assert.equal(app.run('state.attendanceNotes.length'),2);assert.equal(app.run('attendanceLabel("L01")'),"已確認在中心");
 app.run('state.currentStaffId="S01"');assert.equal(app.run('setAttendanceNote("L01",todayKey(),"absent","測試")'),false);
});
test("UX3 sender and designated receiver acknowledge separately without altering records",()=>{
 const app=boot();stage(app,"S01");const id=create(app);app.context.id=id;
 assert.equal(app.run('sendHandoff(todayKey(),"S01","不允許自己接班")'),false);
 assert.equal(app.run('sendHandoff(todayKey(),"S02","下午量測需核對")'),true);
 assert.equal(app.run('acknowledgeHandoff(state.handoffEntries[0].id)'),false);
 app.run('state.currentStaffId="N01"');assert.equal(app.run('acknowledgeHandoff(state.handoffEntries[0].id)'),false);
 app.run('state.currentStaffId="S02"');assert.equal(app.run('acknowledgeHandoff(state.handoffEntries[0].id)'),true);assert.equal(app.run('recordById(id).status'),"pending");
 const reopened=boot(Object.fromEntries(app.storage));assert.equal(reopened.run('state.handoffEntries[0].status'),"acknowledged");
});
test("UX3 explicitly selected batch review rejects missing, duplicate or unauthorized records atomically",()=>{
 const app=boot();stage(app,"N01");const good=create(app),missing=create(app,{time:"14:30",values:{}}),meal=create(app,{category:"meal",values:{meal:"午餐",intake:"八成"},time:"12:05"});app.context.ids=[good,missing,meal];
 assert.equal(app.run('confirmSelectedRecords(ids)'),false);assert.equal(app.run('recordById(ids[0]).status'),"pending");
 const dupe=create(app);app.context.dupe=dupe;assert.equal(app.run('confirmSelectedRecords([ids[0]])'),false);
 app.run('state.records=state.records.filter(r=>r.id!==dupe)');assert.equal(app.run('confirmSelectedRecords([ids[0]])'),true);assert.equal(app.run('recordById(ids[0]).status'),"confirmed");assert.equal(app.run('recordById(ids[1]).status'),"needs_data");assert.equal(app.run('recordById(ids[2]).status'),"pending");
 assert.equal(app.run('recordById(ids[0]).revisionHistory.at(-1).action'),"人工批次覆核");
});
test("UX3 followup answer is retained and does not confirm the source",()=>{
 const app=boot();stage(app,"N01");const id=create(app,{values:{},source:"manual"});app.context.id=id;app.run('recordById(id).originalStaffId="S01"');app.context.prompt=()=>"請核對原始資料";app.run('requestFollowup(id)');
 assert.equal(app.run('respondFollowup(state.followupTasks[0].id,"無權回覆")'),false);app.run('state.currentStaffId="S01"');
 assert.equal(app.run('respondFollowup(state.followupTasks[0].id,"原始紀錄未有數值")'),true);assert.equal(app.run('recordById(id).status'),"needs_data");assert.match(app.run('state.followupTasks[0].response'),/未有數值/);assert.equal(app.run('state.followupTasks[0].status'),"answered");
});

test("UX4 role workspaces use six real role-specific actions, dynamic counts and actual issue rows",()=>{
 const app=boot();stage(app,"S01");
 const id=create(app,{time:"14:30",values:{},source:"manual"});app.context.id=id;
 app.run('state.formDrafts[structuredDraftKey("L02",todayKey(),"io")]={rows:[{time:"11:00",values:{water:"150"}}]};renderAll()');
 assert.match(app.elements.get("roleWelcomeTitle").textContent,/今日照護工作台/);
 assert.match(app.elements.get("roleWelcomeDescription").textContent,/王小安｜照服員/);
 assert.equal((app.elements.get("quickPanel").innerHTML.match(/data-quick="/g)||[]).length,6);
 assert.match(app.elements.get("workspaceStats").innerHTML,/<strong>1<\/strong><span>待補資料/);
 assert.match(app.elements.get("workspacePriorityRows").innerHTML,/L01｜14:30.*缺漏/);
 assert.match(app.elements.get("workspacePriorityRows").innerHTML,/L02｜11:00.*尚未送出/);
 app.run('state.currentStaffId="S03";renderAll()');
 assert.match(app.elements.get("roleWelcomeTitle").textContent,/行政/);
 assert.match(app.elements.get("quickPanel").innerHTML,/出缺席管理/);
 assert.doesNotMatch(app.elements.get("quickPanel").innerHTML,/data-quick="vital"/);
 assert.doesNotMatch(app.elements.get("workspacePriorityRows").innerHTML,/11:00.*尚未送出/);
 app.run('state.currentStaffId="N01";renderAll()');
 assert.match(app.elements.get("roleWelcomeTitle").textContent,/護理/);
 assert.match(app.elements.get("quickPanel").innerHTML,/用藥配合/);
 app.run('state.currentStaffId="D01";renderAll()');
 assert.match(app.elements.get("roleWelcomeTitle").textContent,/中心管理/);
 assert.doesNotMatch(app.elements.get("quickPanel").innerHTML,/data-quick="reviews"/);
 assert.equal((app.elements.get("quickPanel").innerHTML.match(/data-quick="/g)||[]).length,6);
 assert.equal(app.run('recordById(id).status'),"needs_data");
});

test("camera capture fields preserve photo provenance and never auto-confirm OCR",()=>{
 const app=boot();stage(app,"S01");
 assert.match(html,/id="importCamera"[^>]*capture="environment"/);
 assert.match(html,/id="importRetake"[^>]*capture="environment"/);
 const entry=importDoc(app,{text:"09:10 L01 血壓 128/76",source:"paper",originalImage:"data:image/jpeg;base64,AAAA",fileName:"camera.jpg",method:"ocr",captureMode:"camera",imageTransformed:true,originalPhotoBytes:3000000});
 assert.equal(entry.entry.captureMode,"camera");assert.equal(entry.entry.imageTransformed,true);assert.equal(entry.entry.originalPhotoBytes,3000000);assert.equal(entry.records[0].status,"pending");
 assert.match(app.run('sourceAttachmentHtml(state.rawSources[0])'),/非原檔位元組/);
 const reopened=boot(Object.fromEntries(app.storage));assert.equal(reopened.run('state.rawSources[0].captureMode'),"camera");assert.equal(reopened.run('state.records[0].status'),"pending");
});
test("camera photo reading keeps supported originals and rejects invalid or oversized types",async()=>{
 const app=boot();stage(app,"S01");app.context.FileReader=class{readAsDataURL(){this.result="data:image/jpeg;base64,AAAA";this.onload();}};
 app.context.small={type:"image/jpeg",name:"photo.jpg",size:100};
 const result=plain(await app.run('preparePhoto(small)'));assert.deepEqual(result,{data:"data:image/jpeg;base64,AAAA",transformed:false,originalBytes:100});
 await assert.rejects(app.run('preparePhoto({type:"image/jpeg",name:"huge.jpg",size:30*1024*1024})'),/25 MB/);
 await assert.rejects(app.run('preparePhoto({type:"image/svg+xml",name:"picture.svg",size:100})'),/格式不支援/);
});
test("camera asynchronous selection starts OCR automatically but cancel or invalid source does not erase prior photo",async()=>{
 const app=boot();stage(app,"S01");app.run('openImportDialog();byId("importDate").value=todayKey();');
 app.context.FileReader=class{readAsDataURL(){this.result="data:image/jpeg;base64,AAAA";this.onload();}};
 app.run('byId("importCamera").files=[{type:"image/jpeg",name:"camera.jpg",size:100}];let ocrStarts=0;beginOcr=approved=>{if(approved===true)ocrStarts++;}');
 await app.run('chooseImportFile("camera","importCamera")');
 assert.equal(app.run('ocrStarts'),1);assert.equal(app.run('importStep'),2);assert.equal(app.run('importCaptureMode'),"camera");assert.equal(app.run('state.records.length'),0);
 app.run('byId("importRetake").files=[{type:"image/jpeg",name:"huge.jpg",size:30*1024*1024}]');
 await app.run('chooseImportFile("camera","importRetake")');assert.equal(app.run('importImageData'),"data:image/jpeg;base64,AAAA");
 app.run('byId("importRetake").files=[]');await app.run('chooseImportFile("camera","importRetake")');assert.equal(app.run('importImageData'),"data:image/jpeg;base64,AAAA");
});

test("OCR character score counts substitutions insertions deletions and ignores whitespace; no reference is unmeasured",()=>{
  assert.deepEqual(Core.characterQuality("L01 09:10","L01\n09:10"),{reference:8,errors:0});
  assert.deepEqual(Core.characterQuality("128/76","128/78"),{reference:6,errors:1});
  assert.deepEqual(Core.characterQuality("ABXCD","ABCD"),{reference:4,errors:1});
  assert.deepEqual(Core.characterQuality("","ABC"),{reference:3,errors:3});
  assert.equal(Core.characterQuality("ABC",""),null);
  assert.throws(()=>Core.characterQuality("A".repeat(4001),"A"),/4,000/);
});
function qualityInput(app,fields={}){app.context.qualityInputArgs={date:COMPETITION_DATE,source:"paper",method:"ocr",captureMode:"camera",originalImage:"data:image/jpeg;base64,AAAA",text:CASES.join("\n"),...fields};return app.run("prepareImport(qualityInputArgs)");}
function qualityDraftFor(app,prepared,overrides={}){
  app.context.qualityPrepared=prepared;
  return {condition:"normal",reference:prepared.entry.text,referenceChecked:true,decisions:Array(app.run("qualityCandidates(qualityPrepared.entry).fields.length")).fill("correct"),missingIds:"",missingFields:"",warningCheck:"correct",complete:true,...overrides};
}
test("quality audit uses four competition cases, measures 22 original fields and never invents values for repeat measurement",()=>{
  const app=boot();stage(app,"S01");const p=qualityInput(app),draft=qualityDraftFor(app,p);
  assert.equal(draft.decisions.length,22);app.context.qualityDraftTest=draft;
  const result=plain(app.run("commitPreparedImport(qualityPrepared,qualityDraftTest)"));
  assert.equal(result.entry.qualityAudit.counts.fields.correct,22);assert.equal(result.entry.qualityAudit.counts.identity.correct,5);
  assert.equal(result.entry.qualityAudit.characters.errors,0);assert.equal(result.records.length,5);assert.ok(result.records.every(r=>r.status!=="confirmed"));
  assert.deepEqual(result.records.find(r=>r.time==="14:30").values,{});assert.equal(result.records.find(r=>r.time==="14:30").status,"needs_data");
  const reload=boot(Object.fromEntries(app.storage));assert.equal(reload.run("state.rawSources[0].qualityAudit.counts.fields.correct"),22);assert.match(reload.elements.get("qualityMetrics").innerHTML,/100\.0%/);
});
test("quality scores original OCR, counts incorrect extra and missing fields; partial checks rejected",()=>{
  const app=boot();stage(app,"S01");
  const p=qualityInput(app,{text:"09:10 L01 血壓 128/76",reviewedText:"09:10 L01 血壓 128/78"});
  const draft=qualityDraftFor(app,p,{reference:p.entry.reviewedText,decisions:["correct","correct","correct","extra","wrong"],missingIds:"14:30 L02",missingFields:"14:30 時間\n14:30 分類",warningCheck:"wrong"});
  app.context.qualityDraftTest=draft;
  const audit=plain(app.run("buildQualityAudit(qualityPrepared.entry,qualityDraftTest)"));
  assert.equal(audit.fields.find(f=>f.key==="diastolic").value,"76");
  assert.deepEqual(audit.counts.fields,{correct:3,wrong:1,extra:1,missing:3});assert.deepEqual(audit.counts.identity,{correct:1,wrong:0,extra:0,missing:1});
  assert.equal(audit.characters.errors,1);assert.equal(Core.qualityRate(audit.counts.fields),37.5);
  assert.throws(()=>app.run('buildQualityAudit(qualityPrepared.entry,{...qualityDraftTest,decisions:[]})'),/判定/);
  assert.throws(()=>app.run('buildQualityAudit(qualityPrepared.entry,{...qualityDraftTest,referenceChecked:false})'),/逐字/);
  assert.throws(()=>app.run('buildQualityAudit(qualityPrepared.entry,{...qualityDraftTest,complete:false})'),/完成品質/);
  const result=plain(app.run("commitPreparedImport(qualityPrepared,qualityDraftTest)"));
  assert.equal(result.records[0].values.diastolic,"78");assert.equal(result.entry.text,p.entry.text);assert.equal(result.entry.qualityAudit.fields.find(f=>f.key==="diastolic").value,"76");
});
test("failed extraction scored zero, old photos unassessed, text-only imports excluded",()=>{
  const app=boot();stage(app,"S01");
  const p=qualityInput(app,{text:"LO1 09:10 128/76",reviewedText:"L01 09:10 血壓 128/76"});
  const draft=qualityDraftFor(app,p,{reference:p.entry.reviewedText,missingIds:"L01",missingFields:"09:10\n生命徵象\n收縮壓128\n舒張壓76",warningCheck:"correct"});
  assert.equal(draft.decisions.length,0);app.context.qualityDraftTest=draft;
  const a=plain(app.run("buildQualityAudit(qualityPrepared.entry,qualityDraftTest)"));
  assert.equal(Core.qualityRate(a.counts.fields),0);assert.equal(Core.qualityRate(a.counts.identity),0);
  assert.throws(()=>app.run('buildQualityAudit({...qualityPrepared.entry,method:"text"},qualityDraftTest)'),/原圖/);
  const old=importDoc(app,{text:CASES[0],originalImage:"data:image/jpeg;base64,BBBB",method:"ocr"});
  assert.equal(old.entry.qualityAudit,undefined);app.run("renderQualityDashboard()");
  assert.match(app.elements.get("qualityMetrics").innerHTML,/0 \/ 1 份照片已檢測/);assert.match(app.elements.get("qualityMetrics").innerHTML,/尚無資料/);
});
test("quality aggregation is weighted, deduplicates identical photos, and keeps data schema",()=>{
  const app=boot();stage(app,"S01");const p=qualityInput(app,{text:"09:10 L01 血壓 128/76"});
  app.context.qualityDraftTest=qualityDraftFor(app,p,{reference:"",referenceChecked:false,decisions:["correct","correct","correct","correct","wrong"],warningCheck:"na"});
  const result=plain(app.run("commitPreparedImport(qualityPrepared,qualityDraftTest)"));
  app.run('state.qualitySamples=[{...state.rawSources[0],id:"QTEST",qualityOnly:true}];renderQualityDashboard()');
  assert.equal(app.run("qualitySources().length"),1);assert.equal(app.run("state.schemaVersion"),6);assert.equal(app.run("state.records.length"),1);
  const a=Core.qualityAggregate([result.entry.qualityAudit,{...result.entry.qualityAudit,counts:{fields:{correct:1,wrong:0,extra:0,missing:0},identity:{correct:0,wrong:0,extra:0,missing:0}}}]);
  assert.equal(Core.qualityRate(a.fields),100*5/6);assert.equal(a.characters.reference,0);assert.equal(a.warnings.total,0);
  assert.throws(()=>app.run('commitPreparedImport(prepareImport({...qualityPrepared.entry,date:"2026-12-18"}),qualityDraftTest)'),/相同照片/);
});

test("brand and login use text-only identity; no decorative cross logo",()=>{
  assert.doesNotMatch(html,/class="(?:brand-mark|login-logo)"/);
  assert.match(html,/<div class="brand">\s*<div><p>CARE FLOW<\/p><h1>智慧照護紀錄<\/h1>/);
  assert.match(html,/id="loginTitle">登入智慧照護紀錄/);
});

test("home, residents and reports use matching clear vector icons in both navigation layouts",()=>{
  for(const [view,icon] of [["dashboard","home"],["residents","users"],["reports","file-text"]]){
    const buttons=[...html.matchAll(new RegExp('data-view="'+view+'"><span><svg class="nav-icon" data-icon="'+icon+'"','g'))];
    assert.equal(buttons.length,2,view);
  }
  assert.match(html,/data-view="record"><span>＋<\/span><small>新增/);
  assert.match(html,/data-view="handoff"><span>⇄<\/span><small>交班/);
});

test("staff access uses a distinct shield-check icon on desktop and mobile role button",()=>{
  assert.match(html,/data-view="staff"><span><svg class="nav-icon" data-icon="shield-check"/);
  assert.match(html,/id="mobileStaff" data-go="staff"><svg class="nav-icon" data-icon="shield-check"[^>]*>[\s\S]*?<\/svg><span>角色<\/span><\/button>/);
  assert.equal((html.match(/data-icon="shield-check"/g)||[]).length,2);
});
