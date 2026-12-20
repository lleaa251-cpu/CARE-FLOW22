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
    const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
    const base="http://127.0.0.1:"+server.address().port;
    const persisted=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("care-flow-demo-state-v5")));
    const nav=view=>page.locator('.nav-item[data-view="'+view+'"]').click();
    const role=async id=>{await nav("staff");await page.locator('[data-login="'+id+'"]').click();};
    await page.goto(base);
    await page.locator('[data-login-gate=S01]').click();
    assert.equal(await page.locator("#worklist .worklist-row").count(),3);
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
    await page.locator("[name=include-0]").check();await page.locator("[name=batch-0-duration]").fill("15");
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
    await nav("reports");await page.locator("#reportDatePicker").fill(DATE);
    await page.locator("#reportPurpose").selectOption("activity");assert.match(await page.locator("#dailyReport").innerText(),/團體活動/);
    await page.locator("#reportPurpose").selectOption("handoff");assert.match(await page.locator("#dailyReport").innerText(),/交班/);
    await page.locator("#reportPurpose").selectOption("audit");assert.match(await page.locator("#dailyReport").innerText(),/查核/);
    await page.locator("#reportPurpose").selectOption("daily");assert.match(await page.locator("#dailyReport").innerText(),/14:30/);
    await page.setViewportSize({width:390,height:844});await page.locator("#mobileStaff").click();await page.locator("[data-login=S01]").click();
    await page.locator('.mobile-nav-item[data-view=record]').click();
    await page.locator("[data-entry-group=vital]>summary").click();
    const layout=await page.evaluate(()=>({viewport:innerWidth,doc:document.documentElement.scrollWidth,footer:document.querySelector(".paper-entry-footer").getBoundingClientRect().toJSON()}));
    assert.ok(layout.doc<=layout.viewport+1,JSON.stringify(layout));assert.ok(layout.footer.bottom<=844&&layout.footer.top>=0,JSON.stringify(layout));
    assert.deepEqual(errors,[]);
    console.log("PASS: desktop/mobile layout, preserved record/drafts, multi-resident save, five contest candidates, review permissions, report views");
  }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
