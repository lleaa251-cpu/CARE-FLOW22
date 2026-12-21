const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const context=vm.createContext({
  CareCore:require(require('node:path').resolve(__dirname,"../../care-core.js")),CareQR:{},console,crypto:require('node:crypto').webcrypto,
  localStorage:{getItem(){return null},setItem(){}},document:{getElementById(){return {}},querySelectorAll(){return []}},window:{},setTimeout,clearTimeout
});
const app=fs.readFileSync(require('node:path').resolve(__dirname,'../app.js'),'utf8').split('all(".nav-item, .mobile-nav-item").forEach(b=>b.onclick=')[0];
vm.runInContext(app,context);
const result=vm.runInContext(`
state.signedIn=true;
const prepared=prepareBatch({category:"io",date:todayKey(),time:"11:05",shared:"200",rows:[{residentId:"L01",time:"",values:{water:"",note:""}},{residentId:"L02",time:"11:06",values:{water:"100",note:""}}]});
JSON.stringify(prepared.added.map(r=>({residentId:r.residentId,time:r.time,water:r.values.water,status:r.status,staffId:r.staffId})))
`,context);
const rows=JSON.parse(result);
assert.deepEqual(rows,[{residentId:"L01",time:"11:05",water:"200",status:"pending",staffId:"S01"},{residentId:"L02",time:"11:06",water:"100",status:"pending",staffId:"S01"}]);
assert.throws(()=>vm.runInContext(`prepareBatch({category:"io",date:todayKey(),time:"11:05",shared:"-10",rows:[{residentId:"L01",values:{}}]})`,context),/非負數值/);
assert.throws(()=>vm.runInContext(`prepareBatch({category:"io",date:todayKey(),time:"11:05",shared:"200",rows:[{residentId:"L01",values:{water:"-10"}}]})`,context),/飲水量不正確/);
assert.throws(()=>vm.runInContext(`prepareBatch({category:"io",date:todayKey(),time:"11:05",shared:"200",rows:[]})`,context),/逐位勾選/);
assert.equal(vm.runInContext('STORAGE_KEY',context),'care-flow-workflow-test-state-v1');
const wf=fs.readFileSync(require('node:path').resolve(__dirname,'../workflow.js'),'utf8');
const family=wf.slice(wf.indexOf('  function familyRows'),wf.indexOf('  reportPurposes.family'));
vm.runInContext(family,context);
const out=JSON.parse(vm.runInContext(`JSON.stringify(familyRows(buildReportModel(state.residents[0],todayKey())))`,context));
assert.ok(out.some(x=>x[2].includes("團體認知訓練")));assert.ok(!out.some(x=>x[2].includes("128")));
console.log('PASS: batch exact per-resident water, unselected excluded, validation, role/storage separation and filtered family summary');
