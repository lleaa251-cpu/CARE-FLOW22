// Optional real-browser acceptance test. Uses an isolated localhost origin and fake data.
// npm install --no-save playwright ; npx playwright install chromium
// node tests/browser-ux.cjs  (CHROME_PATH may point to a system Chrome executable)
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname,".."), DATE="2026-12-19";
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://localhost").pathname;
  const f=path.resolve(root,"."+ (pathname==="/" ? "/index.html" : pathname));
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
  res.setHeader("Content-Type",{".js":"text/javascript",".css":"text/css",".html":"text/html"}[path.extname(f)]||"application/octet-stream");
  res.end(fs.readFileSync(f));
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:["--no-sandbox"]});
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    await page.route("https://fonts.googleapis.com/**",r=>r.abort());
    const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.type()==="prompt"?d.accept("請核對原始資料"):d.accept());
    const base="http://127.0.0.1:"+server.address().port;
    const persisted=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("care-flow-demo-state-v5")));
    const nav=view=>page.locator('.nav-item[data-view="'+view+'"]').click();
    const role=async id=>{await nav("staff");await page.locator('[data-login="'+id+'"]').click();};
    await page.goto(base);
    await page.locator('[data-login-gate=S01]').click();
    assert.equal(await page.locator("#worklist .worklist-row").count(),3);
    const workspace=page.locator(".daily-workspace");
    assert.equal(await workspace.locator(".workspace-stat").count(),3);
    assert.equal(await workspace.locator(".workspace-action").count(),6);
    assert.equal(await workspace.locator(".workspace-action svg").count(),6);
    assert.match(await page.locator("#roleWelcomeTitle").innerText(),/今日照護工作台/);
    assert.match(await page.locator("#workspacePriorityRows").innerText(),/L01.*14:30.*缺漏/);
    assert.equal(await page.locator("#attendanceDisclosure").getAttribute("open"),null);
    assert.equal(await page.locator("#progressDisclosure").getAttribute("open"),null);
    await page.locator("#quickResidentSelect").selectOption("L02");
    await page.locator('[data-quick=vital]').click();
    assert.equal(await page.locator("#recordResident").inputValue(),"L02");
    assert.ok(await page.locator("[data-entry-group=vital]").evaluate(e=>e.open));
    await role("S03");
    assert.match(await page.locator("#roleWelcomeTitle").innerText(),/行政/);
    assert.equal(await workspace.locator(".workspace-action").count(),6);
    assert.equal(await workspace.locator("[data-quick=vital]").count(),0);
    await page.locator('[data-quick=attendanceManage]').click();
    assert.ok(await page.locator("#attendanceDisclosure").evaluate(e=>e.open));
    await role("N01");assert.match(await page.locator("#roleWelcomeTitle").innerText(),/護理/);
    assert.equal(await workspace.locator("[data-quick=medication]").count(),1);
    await role("D01");assert.match(await page.locator("#roleWelcomeTitle").innerText(),/中心管理/);
    assert.equal(await workspace.locator(".workspace-action").count(),6);
    assert.equal(await workspace.locator("[data-quick=reviews]").count(),0);
    await role("S01");
    await page.locator("#quickResidentSelect").selectOption("L01");
    await page.locator('[data-quick=vital]').click();
    await nav("dashboard");
    // Switch away and back before testing normal sidebar entry (no draft).
    await role("S02");await role("S01");
    const initial=await persisted();
    await nav("record");
    assert.equal(await page.locator(".entry-section").count(),6);
    assert.equal(await page.locator(".entry-section[open]").count(),0);
    await page.locator("#recordDate").fill(DATE);
    await page.locator("[data-entry-group=vital]>summary").click();
    await page.locator("[name=sheet-vital-0-time]").fill("09:10");
    await page.locator("[name=sheet-vital-0-systolic]").fill("128");
    await page.locator("[name=sheet-vital-0-diastolic]").fill("76");
    await page.locator("[data-entry-group=vital]>summary").click();
    assert.equal(await page.locator("[name=sheet-vital-0-systolic]").inputValue(),"128");
    await nav("dashboard");await nav("record");
    assert.equal(await page.locator("[name=sheet-vital-0-systolic]").inputValue(),"128");
    await page.locator("#careRecordForm button[type=submit]").click();
    assert.ok((await persisted()).records.some(r=>r.date===DATE&&r.category==="vital"&&r.values.systolic==="128"));
    await page.locator("#openBatch").click();
    await page.locator("#batchCategory").selectOption("activity");
    await page.locator("#batchTime").fill("10:20");await page.locator("[name=shared]").fill("團體活動");
    await page.locator("[name=shared-duration]").fill("15");await page.locator("[name=include-0]").check();
    await page.locator("[name=include-1]").check();await page.locator("[name=batch-1-duration]").fill("10");
    await page.locator("[name=time-1]").fill("10:25");
    await page.locator("#previewBatch").click();assert.equal(await page.locator(".batch-preview-row").count(),2);
    await page.locator("#batchChecked").check();await page.locator("#commitBatch").click();
    let state=await persisted();
    const activities=state.records.filter(r=>r.date===DATE&&r.category==="activity");
    assert.deepEqual(activities.map(r=>[r.residentId,r.time,r.values.duration,r.status]),[["L01","10:20","15","pending"],["L02","10:25","10","pending"]]);
    await page.locator("#openImport").click();assert.equal(await page.locator("#importStep1").isVisible(),true);
    await page.locator("#loadContestExample").click();assert.equal(await page.locator("#importStep2").isVisible(),true);
    await page.locator("#previewImport").click();assert.equal(await page.locator("#importStep3").isVisible(),true);
    assert.equal(await page.locator("#importPreview tbody tr").count(),5);
    assert.match(await page.locator("#importPreview").innerText(),/待補資料/);
    await page.locator("#importChecked").check();await page.locator("#commitImport").click();
    state=await persisted();assert.equal(state.records.filter(r=>r.date===DATE).length,8);
    assert.ok(state.records.some(r=>r.date===DATE&&r.time==="14:30"&&r.status==="needs_data"&&!r.values.systolic));
    assert.ok(initial.records.every(r=>state.records.some(x=>x.id===r.id&&JSON.stringify(x.originalValues)===JSON.stringify(r.originalValues))));
    await role("S03");await nav("reviews");await page.locator("#reviewDatePicker").fill(DATE);
    assert.equal(await page.locator(".review-list-item").count(),8);
    await page.locator("#reviewMine").check();
    assert.equal(await page.locator(".review-list-item").count(),5);
    await page.locator("#reviewMine").uncheck();
    await page.locator(".review-list-item").first().locator("summary").first().click();
    assert.ok(await page.locator(".review-list-item[open] .original-record").isVisible());
    await page.locator(".review-list-item[open] [data-follow-request]").click();
    assert.ok((await persisted()).followupTasks.some(t=>t.status==="open"));
    await page.locator(".review-list-item[open] summary").first().click();
    const eligible=page.locator(".review-list-item").filter({has:page.locator("[data-batch-review]")}).first();
    assert.ok(await eligible.count());await eligible.locator("summary").first().click();
    const selected=await eligible.locator("[data-batch-review]").getAttribute("data-batch-review");await eligible.locator("[data-batch-review]").check();
    await page.locator("#batchReview").click();assert.equal((await persisted()).records.find(r=>r.id===selected).status,"confirmed");
    await nav("dashboard");await page.locator("[data-quick=attendanceManage]").click();await page.locator('[data-attend-note=L03][data-attend-status=leave]').click();assert.match(await page.locator("#attendanceRows").innerText(),/已登記請假|待核對/);
    await role("S01");await nav("handoff");await page.locator("#handoffDate").fill(DATE);
    await page.locator("#handoffReceiver").selectOption("S02");await page.locator("#handoffNote").fill("下午量測未有數值，交班查核");
    await page.locator("#handoffForm button[type=submit]").click();assert.match(await page.locator("#handoffHistory").innerText(),/待接班確認/);
    await role("S02");await nav("handoff");await page.locator("#handoffDate").fill(DATE);await page.locator("[data-ack-handoff]").click();assert.match(await page.locator("#handoffHistory").innerText(),/接班已確認/);
    assert.ok((await persisted()).records.some(r=>r.date===DATE&&r.time==="14:30"&&r.status==="needs_data"));
    await role("S03");await nav("reports");await page.locator("#reportDatePicker").fill(DATE);
    await page.locator("#reportPurpose").selectOption("activity");assert.match(await page.locator("#dailyReport").innerText(),/團體活動/);
    await page.locator("#reportPurpose").selectOption("handoff");assert.match(await page.locator("#dailyReport").innerText(),/交班/);
    await page.locator("#reportPurpose").selectOption("audit");assert.match(await page.locator("#dailyReport").innerText(),/查核/);
    await page.locator("#reportPurpose").selectOption("daily");assert.match(await page.locator("#dailyReport").innerText(),/14:30/);
    await page.setViewportSize({width:390,height:844});await page.locator("#mobileStaff").click();await page.locator("[data-login=S01]").click();
    assert.equal(await page.locator(".daily-workspace .workspace-action").count(),6);
    const workbenchLayout=await page.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,columns:getComputedStyle(document.querySelector(".workspace-quick .quick-grid")).gridTemplateColumns.split(" ").length,card:document.querySelector(".daily-workspace").getBoundingClientRect().toJSON()}));
    assert.ok(workbenchLayout.doc<=workbenchLayout.width+1,JSON.stringify(workbenchLayout));assert.equal(workbenchLayout.columns,3);assert.ok(workbenchLayout.card.width<=390);
    await page.locator('.mobile-nav-item[data-view=record]').click();
    await page.locator("[data-entry-group=vital]>summary").click();
    await page.locator(".paper-entry-footer").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
    const layout=await page.evaluate(()=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,footer:document.querySelector(".paper-entry-footer").getBoundingClientRect().toJSON(),position:getComputedStyle(document.querySelector(".paper-entry-footer")).position,nav:document.querySelector(".mobile-bottom-nav").getBoundingClientRect().top}));
    assert.ok(layout.doc<=layout.viewport+1,JSON.stringify(layout));assert.equal(layout.position,"static");assert.ok(layout.footer.bottom<=layout.nav+1&&layout.footer.top>=0,JSON.stringify(layout));
    assert.deepEqual(errors,[]);
    const cameraPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await cameraPage.route("https://fonts.googleapis.com/**",r=>r.abort());
    await cameraPage.goto(base);await cameraPage.locator("[data-login-gate=S01]").click();
    await cameraPage.locator('.mobile-nav-item[data-view=record]').click();
    await cameraPage.locator("#openImport").click();
    assert.equal(await cameraPage.locator("#importCamera").getAttribute("capture"),"environment");
    assert.equal(await cameraPage.locator("#captureHelp").isVisible(),true);
    const measured=await cameraPage.evaluate(()=>({width:innerWidth,doc:document.documentElement.scrollWidth,button:document.querySelector(".capture-primary").getBoundingClientRect().toJSON()}));
    assert.ok(measured.doc<=measured.width+1,JSON.stringify(measured));assert.ok(measured.button.width>200);
    const imageBase64=await cameraPage.evaluate(()=>{
      const canvas=document.createElement("canvas");canvas.width=1400;canvas.height=1100;
      const ctx=canvas.getContext("2d"), pixels=ctx.createImageData(1400,1100);let rand=123456;
      for(let i=0;i<pixels.data.length;i+=4){rand=(Math.imul(rand,1664525)+1013904223)>>>0;pixels.data[i]=rand&255;pixels.data[i+1]=(rand>>>8)&255;pixels.data[i+2]=(rand>>>16)&255;pixels.data[i+3]=255;}
      ctx.putImageData(pixels,0,0);ctx.fillStyle="white";ctx.fillRect(50,50,1300,250);ctx.fillStyle="black";ctx.font="64px Arial";ctx.fillText("L01 09:10 128/76",90,170);return canvas.toDataURL("image/png").split(",")[1];
    });
    const buffer=Buffer.from(imageBase64,"base64");assert.ok(buffer.length>1000000);
    // The deterministic fixture tests the camera -> OCR messaging -> review workflow without CDN availability.
    const fixture="<!doctype html><meta charset=\"utf-8\"><script>addEventListener('message',e=>{if(e.data.channel==='care-flow-ocr')parent.postMessage({channel:e.data.channel,token:e.data.token,type:'done',data:'09:10 L01 血壓 128/76'},'*')})</script>";
    await cameraPage.route("**/ocr-worker.html?*",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:fixture}));
    await cameraPage.locator("#importDate").fill("2026-12-18");
    await cameraPage.locator("#importCamera").setInputFiles({name:"phone-photo.png",mimeType:"image/png",buffer});
    await cameraPage.waitForFunction(()=>document.querySelector("#importText").value.includes("128/76"));
    assert.ok(await cameraPage.locator("#importImage").isVisible());
    const sourcePhoto=await cameraPage.locator("#importImage").getAttribute("src");assert.match(sourcePhoto,/^data:image\/jpeg;base64,/);assert.ok(sourcePhoto.length<1500000);
    assert.match(await cameraPage.locator("#importImageInfo").innerText(),/縮圖/);
    await cameraPage.locator("#importCorrected").fill("09:10 L01 血壓 128/78");
    await cameraPage.locator("#previewImport").click();
    try{await cameraPage.locator("#importStep3").waitFor({state:"visible",timeout:5000});}
    catch(e){console.log("CAMERA PREVIEW DIAGNOSTIC",await cameraPage.evaluate(()=>({status:document.querySelector("#importStatus").textContent,date:document.querySelector("#importDate").value,source:document.querySelector("#importSource").value,text:document.querySelector("#importText").value,corrected:document.querySelector("#importCorrected").value,disabled:document.querySelector("#previewImport").disabled,step:[1,2,3].map(i=>document.querySelector("#importStep"+i).hidden)})));throw e;}
    assert.equal(await cameraPage.locator("#importPreview tbody tr").count(),1,await cameraPage.locator("#importPreview").innerText());
    assert.match(await cameraPage.locator("#importPreview").innerText(),/128.*78/);
    await cameraPage.setViewportSize({width:320,height:568});
    await cameraPage.locator("#openQualityImport").click();
    assert.match(await cameraPage.locator("#qualityRawText").innerText(),/128\/76/);
    assert.ok(await cameraPage.locator("#qualityFields").innerText().then(t=>t.includes("76")));
    const qa=await cameraPage.evaluate(()=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,dialog:document.querySelector(".quality-dialog").getBoundingClientRect().width}));
    assert.ok(qa.doc<=qa.viewport+1&&qa.dialog<=qa.viewport,JSON.stringify(qa));
    await cameraPage.locator("#qualityCondition").selectOption("table");
    await cameraPage.locator("#qualityUseCorrected").click();await cameraPage.locator("#qualityReferenceChecked").check();
    const qfields=cameraPage.locator("#qualityFields select");assert.equal(await qfields.count(),5);
    for(let i=0;i<5;i++)await qfields.nth(i).selectOption(i===4?"wrong":"correct");
    await cameraPage.locator("#qualityMissingFields").fill("L01 脈搏 72");await cameraPage.locator("#qualityWarningCheck").selectOption("wrong");
    await cameraPage.locator("#qualityComplete").check();await cameraPage.locator("#saveQuality").click();
    assert.ok(await cameraPage.locator("#qualityDialog").isHidden());assert.match(await cameraPage.locator("#qualityImportSummary").innerText(),/66.7%/);
    await cameraPage.setViewportSize({width:390,height:844});
    await cameraPage.locator("#importChecked").check();await cameraPage.locator("#commitImport").click();
    const cameraSaved=await cameraPage.evaluate(()=>JSON.parse(localStorage.getItem("care-flow-demo-state-v5")));
    assert.ok(cameraSaved.rawSources.some(e=>e.captureMode==="camera"&&e.originalImage===sourcePhoto&&e.imageTransformed===true&&e.method==="ocr"));
    assert.ok(cameraSaved.records.some(r=>r.date==="2026-12-18"&&r.status==="pending"&&r.values.systolic==="128"&&r.values.diastolic==="78"));
    const draftAudit=cameraSaved.rawSources.find(e=>e.captureMode==="camera").qualityAudit;
    assert.equal(draftAudit.counts.fields.correct,4);assert.equal(draftAudit.counts.fields.wrong,1);assert.equal(draftAudit.counts.fields.missing,1);assert.equal(draftAudit.characters.errors,1);
    const makePhoto=async (color)=>Buffer.from(await cameraPage.evaluate(color=>{const c=document.createElement("canvas");c.width=400;c.height=250;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,400,250);return c.toDataURL("image/png").split(",")[1]},color),"base64");
    await cameraPage.locator("#openImport").click();await cameraPage.locator("#importDate").fill("2026-12-17");
    await cameraPage.locator("#importCamera").setInputFiles({name:"older.png",mimeType:"image/png",buffer:await makePhoto("#eeeeee")});
    await cameraPage.waitForFunction(()=>document.querySelector("#importText").value.includes("128/76"));
    await cameraPage.locator("#previewImport").click();await cameraPage.locator("#importChecked").check();await cameraPage.locator("#commitImport").click();
    await cameraPage.locator('.mobile-nav-item[data-view=dashboard]').click();await cameraPage.locator("#qualityDisclosure>summary").click();
    assert.match(await cameraPage.locator("#qualityMetrics").innerText(),/1 \/ 2 份照片已檢測/);
    await cameraPage.locator("[data-quality-source]").click();
    async function fillAudit(page){
      await page.locator("#qualityCondition").selectOption("normal");
      const fields=page.locator("#qualityFields select");
      for(let i=0;i<await fields.count();i++)await fields.nth(i).selectOption("correct");
      await page.locator("#qualityWarningCheck").selectOption("correct");await page.locator("#qualityComplete").check();
    }
    await fillAudit(cameraPage);await cameraPage.locator("#saveQuality").click();assert.match(await cameraPage.locator("#qualityMetrics").innerText(),/2 \/ 2 份照片已檢測/);
    let beforeQualityOnly=await cameraPage.evaluate(()=>JSON.parse(localStorage.getItem("care-flow-demo-state-v5")));
    await cameraPage.locator('.mobile-nav-item[data-view=record]').click();await cameraPage.locator("#openImport").click();
    await cameraPage.locator("#importCamera").setInputFiles({name:"quality-only.png",mimeType:"image/png",buffer:await makePhoto("#dddddd")});
    await cameraPage.waitForFunction(()=>document.querySelector("#importText").value.includes("128/76"));
    await cameraPage.locator("#previewImport").click();await cameraPage.locator("#openQualityImport").click();await fillAudit(cameraPage);
    await cameraPage.locator("#saveQualityOnly").click();
    assert.match(await cameraPage.locator("#qualityMetrics").innerText(),/3 \/ 3 份照片已檢測/);
    const afterQualityOnly=await cameraPage.evaluate(()=>JSON.parse(localStorage.getItem("care-flow-demo-state-v5")));
    assert.deepEqual(afterQualityOnly.records,beforeQualityOnly.records);
    assert.equal(afterQualityOnly.rawSources.length,beforeQualityOnly.rawSources.length);
    assert.equal(afterQualityOnly.qualitySamples.length,1);
    await cameraPage.reload();await cameraPage.locator("#qualityDisclosure>summary").click();assert.match(await cameraPage.locator("#qualityMetrics").innerText(),/3 \/ 3 份照片已檢測/);
    console.log("PASS: OCR quality audit, uncorrected baseline, missing-field penalty, historic photo audit, quality-only mode and reload persistence");
    await cameraPage.close();
    // Responsive layout acceptance: multiple phone and tablet sizes (including landscape).
    const sizes=[[320,568],[360,800],[390,844],[430,932],[600,800],[667,375],[768,1024],[900,1200]];
    const rp=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await rp.route("https://fonts.googleapis.com/**",r=>r.abort());
    rp.on("dialog",d=>d.accept());
    await rp.goto(base);
    const verify=async (name,scope=".view.active")=>{
      const measured=await rp.evaluate(({scope})=>{
        const root=document.querySelector(scope);
        const bounds=root.getBoundingClientRect();
        const doc=document.documentElement;
        const offenders=[...root.querySelectorAll("button:not([hidden]),input:not([type=hidden]):not([type=file]),select,textarea,.panel,.paper-table,.workspace-action,.capture-action")].filter(el=>{
          const r=el.getBoundingClientRect(),style=getComputedStyle(el);
          if(!r.width||!r.height||style.visibility==="hidden"||!el.getClientRects().length)return false;
          return r.left < -1 || r.right > innerWidth+1 || (r.width>bounds.width+1);
        }).map(el=>({tag:el.tagName,id:el.id,cls:String(el.className).slice(0,80),right:Math.round(el.getBoundingClientRect().right)})).slice(0,12);
        return {width:innerWidth,doc:doc.scrollWidth,rootWidth:bounds.width,offenders};
      },{scope});
      assert.equal(measured.width,rp.viewportSize().width,name+" viewport must not zoom out");
      assert.ok(measured.doc<=measured.width+1&&measured.rootWidth<=measured.width+1&&measured.offenders.length===0,name+" "+JSON.stringify(measured));
    };
    const mobileNav=view=>rp.locator('.mobile-nav-item[data-view="'+view+'"]').click();
    for(const [width,height] of sizes){
      await rp.setViewportSize({width,height});await rp.reload();
      if(await rp.locator("#loginGate").isVisible())await rp.locator("[data-login-gate=S01]").click();
      else {await rp.locator("#mobileStaff").click();if(await rp.locator("[data-login=S01]").count())await rp.locator("[data-login=S01]").click();await mobileNav("dashboard");}
      const tag=width+"x"+height;
      await verify(tag+" dashboard");
      await rp.locator("#qualityDisclosure>summary").click();await verify(tag+" quality dashboard");
      await rp.locator("#attendanceDisclosure>summary").click();await rp.locator("#progressDisclosure>summary").click();await rp.locator("#statisticsDisclosure>summary").click();await verify(tag+" expanded dashboard");
      await mobileNav("residents");await verify(tag+" residents");
      await mobileNav("record");await rp.locator("#toggleEntrySections").click();await verify(tag+" expanded entry");
      await rp.locator("#openQrScan").click();await verify(tag+" QR dialog","#qrScanner .qr-dialog");await rp.locator("#closeQrScan").click();
      await rp.locator("#openBatch").click();await rp.locator("[name=include-0]").check();await verify(tag+" batch dialog","#batchDialog .qr-dialog");await rp.locator("#closeBatch").click();
      await rp.locator("#openImport").click();await verify(tag+" import source","#importDialog .qr-dialog");
      await rp.locator("#loadContestExample").click();await verify(tag+" import correction","#importDialog .qr-dialog");
      await rp.locator("#previewImport").click();assert.ok(await rp.locator("#importStep3").isVisible());await verify(tag+" import preview","#importDialog .qr-dialog");await rp.locator("#closeImport").click();
      await mobileNav("reports");await rp.locator("#reportDatePicker").fill("2026-12-21");await verify(tag+" daily report");
      await rp.locator("#reportPurpose").selectOption("audit");await verify(tag+" audit report");
      await rp.locator("[data-report=center]").click();await verify(tag+" center report");
      await mobileNav("handoff");await verify(tag+" handoff");
      await rp.locator("#mobileStaff").click();await verify(tag+" staff");
      await rp.locator("[data-login=S03]").click();await mobileNav("reviews");await verify(tag+" reviews");
      if(await rp.locator(".review-list-item").count()){
        await rp.locator(".review-list-item").first().locator("summary").first().click();await verify(tag+" review details");
      }
      console.log("PASS: responsive "+tag+" all navigation pages, expanded forms and three import steps");
    }
    await rp.close();
    if(process.env.LIVE_OCR==="1"){
      const live=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      await live.route("https://fonts.googleapis.com/**",r=>r.abort());
      live.on("console",m=>{if(m.type()==="error")console.log("OCR browser:",m.text().slice(0,350))});
      live.on("requestfailed",req=>{if(req.url().includes("jsdelivr"))console.log("OCR network:",req.failure()?.errorText,req.url())});
      await live.goto(base);await live.locator("[data-login-gate=S01]").click();await live.locator('.mobile-nav-item[data-view=record]').click();await live.locator("#openImport").click();
      const clean=await live.evaluate(()=>{const c=document.createElement("canvas");c.width=1300;c.height=350;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.fillStyle="#000";x.font="80px Arial";x.fillText("L01 09:10 128/76 mmHg",45,170);return c.toDataURL("image/png").split(",")[1]});
      await live.locator("#importCamera").setInputFiles({name:"printed-test.png",mimeType:"image/png",buffer:Buffer.from(clean,"base64")});
      try{
        await live.waitForFunction(()=>/辨識完成|未辨識出文字|OCR 無法完成|逾時/.test(document.querySelector("#importStatus").textContent),null,{timeout:190000});
        const status=await live.locator("#importStatus").innerText(),recognized=await live.locator("#importText").inputValue();
        console.log("LIVE OCR RESULT:",status,recognized.trim().slice(0,150));
        assert.match(recognized.replace(/\s/g,""),/128\/76/);
        console.log("PASS: real browser OCR recognized printed blood pressure 128/76");
      }finally{await live.close();}
    }
    console.log("PASS: native camera control, mobile camera layout, oversized photo compression, simulated OCR messaging, manual review and photo provenance");
    console.log("PASS: four role workbenches, 3-column mobile layout, desktop/mobile layout, preserved record/drafts, multi-resident save, five contest candidates, review permissions, report views");
  }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
