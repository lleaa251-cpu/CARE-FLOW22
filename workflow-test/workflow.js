/* Day-care workflow experiment. Reuses the production app's validated records, drafts,
   review permissions, and source history; all persistence uses the test app's own key. */
(() => {
  "use strict";
  const E = escapeHtml;
  const stages = [
    {time:"07:30–09:00", name:"晨間接送", items:["attendance","safety"]},
    {time:"09:00–10:00", name:"量測・早茶", items:["vital","io","medication"]},
    {time:"10:00–11:30", name:"上午活動", items:["activity","io","safety"]},
    {time:"11:30–14:00", name:"午餐・午休", items:["meal","medication","activity"], focus:"集中補登上午草稿"},
    {time:"14:00–16:00", name:"下午照護", items:["io","meal","activity","vital"]},
    {time:"16:00–17:30", name:"返家・交班", items:["attendance","safety"], focus:"補登、報告與交班"}
  ];
  function stageNow(){
    const t=currentTime();
    return t<"09:00"?0:t<"10:00"?1:t<"11:30"?2:t<"14:00"?3:t<"16:00"?4:5;
  }
  let activeStage=stageNow(), quickCategory="io", quickPerson="", quickOwner=null, quickDirty=false;
  const people=()=>state.residents.filter(r=>r.active!==false);
  const quickDialog=byId("workflowQuick"), quickForm=byId("workflowQuickForm");
  const quickPresets={
    "io-water":["100","150","200","250","300"],
    "io-urine":["有排尿","1 次，淡黃","尿量不明"],
    "io-stool":["排便正常","成形","稀便","尚未排便"],
    "activity-activity":["健康操","團體認知訓練","手作","卡拉 OK","散步","午休"],
    "safety-skin":["未見明顯紅腫","皮膚紅腫","新傷口"],
    "vital-temperature":[], "activity-duration":["10","15","20","30"]
  };
  const preferredOptions=(category,key,opts)=>opts||quickPresets[category+"-"+key]||[];
  function renderQuickPeople(){
    byId("workflowPeople").innerHTML=people().map((r,i)=>
      '<button type="button" class="workflow-person" data-wf-person="'+E(r.id)+'" aria-pressed="'+(r.id===quickPerson)+'"><span class="workflow-avatar">'+E(r.name.slice(0,1))+'</span><span><b>'+E(r.name)+'</b><small>'+E(r.id)+'</small></span></button>'
    ).join("");
    all("[data-wf-person]").forEach(b=>b.onclick=()=>{
      if(b.dataset.wfPerson===quickPerson)return;
      if(quickDirty&&!confirm("切換長者會清除尚未暫存的內容，確定切換？"))return;
      quickPerson=b.dataset.wfPerson;quickDirty=false;byId("workflowNote").value="";
      renderQuickPeople();renderQuickFields();
    });
  }
  function renderQuickCategories(){
    byId("workflowCategories").innerHTML=Object.entries(categoryMeta).map(([k,m])=>
      '<button type="button" class="workflow-cat" data-wf-cat="'+k+'" aria-pressed="'+(k===quickCategory)+'">'+E(m.title)+'</button>'
    ).join("");
    all("[data-wf-cat]").forEach(b=>b.onclick=()=>{
      if(b.dataset.wfCat===quickCategory)return;
      if(quickDirty&&!confirm("切換項目會清除尚未暫存的內容，確定切換？"))return;
      quickCategory=b.dataset.wfCat;quickDirty=false;byId("workflowNote").value="";
      renderQuickCategories();renderQuickFields();
    });
  }
  function renderQuickFields(){
    const resident=residentById(quickPerson), date=byId("workflowDate").value;
    const fields=categoryMeta[quickCategory].fields.filter(f=>f[0]!=="note");
    const plan=resident&&planFor(resident,date).includes(quickCategory);
    byId("workflowFields").innerHTML='<div class="workflow-field-title"><b>'+E(categoryMeta[quickCategory].title)+'</b><small>'+ (plan?"當日照護計畫":"非當日計畫，仍可依實際情況記錄")+'</small></div>'+
      fields.map(([key,label,type,placeholder,,options])=>{
        const choices=preferredOptions(quickCategory,key,options);
        const id="wf-"+key;
        if(type==="select"){
          return '<fieldset class="workflow-option-field"><legend>'+E(label)+'</legend><input type="hidden" name="'+key+'" id="'+id+'" /><div class="workflow-options">'+choices.map(v=>'<button type="button" data-wf-value="'+E(v)+'" data-wf-field="'+key+'" aria-pressed="false">'+E(v)+'</button>').join("")+'</div></fieldset>';
        }
        const control='<input id="'+id+'" name="'+key+'" type="'+(type==="number"?"number":"text")+'" '+(type==="number"?'min="0" step="any" inputmode="decimal"'+(key==="oxygen"?' max="100"':key==="duration"?' max="1440"':""):'maxlength="240"')+' placeholder="'+E(placeholder||"依實際情況填寫")+'" />';
        return '<label class="workflow-label">'+E(label)+control+'</label>'+(choices.length?'<div class="workflow-options compact">'+choices.map(v=>'<button type="button" data-wf-field="'+key+'" data-wf-value="'+E(v)+'">'+E(v)+(key==="water"?" mL":key==="duration"?" 分鐘":"")+'</button>').join("")+'</div>':"");
      }).join("");
    all("[data-wf-field]").forEach(b=>b.onclick=()=>{
      const input=byId("wf-"+b.dataset.wfField),value=b.dataset.wfValue;
      if(input.type==="hidden"&&input.value===value)input.value="";else input.value=value;
      all('[data-wf-field="'+b.dataset.wfField+'"]').forEach(other=>other.setAttribute("aria-pressed",String(other.dataset.wfValue===input.value)));
      quickDirty=true;byId("workflowQuickStatus").textContent="";
    });
    byId("workflowQuickStatus").textContent=resident?.notice?"照護注意事項："+resident.notice:"";
  }
  function openQuick(category="io", residentId=state.selectedResidentId){
    if(!rolePermissions().create||!people().length)return;
    if(document.querySelector("#record.view.active")){try{saveStructuredDraft();}catch(e){return;}}
    quickPerson=people().some(r=>r.id===residentId)?residentId:people()[0].id;
    quickCategory=Object.hasOwn(categoryMeta,category)?category:"io";quickOwner=state.currentStaffId;quickDirty=false;
    byId("workflowDate").value=todayKey();byId("workflowDate").max=todayKey();byId("workflowTime").value=currentTime();byId("workflowNote").value="";
    renderQuickPeople();renderQuickCategories();renderQuickFields();
    quickDialog.showModal();
  }
  function closeQuick(force=false){
    if(!force&&quickDirty&&!confirm("尚有未暫存內容，確定關閉？"))return;
    quickDirty=false;quickOwner=null;quickDialog.close();
  }
  byId("workflowClose").onclick=()=>closeQuick();
  quickDialog.addEventListener("cancel",ev=>{ev.preventDefault();closeQuick();});
  quickForm.addEventListener("input",()=>{quickDirty=true;});
  byId("workflowDate").addEventListener("change",()=>{
    // Keep field values; date/time and identity remain independently visible for confirmation.
    if(byId("workflowDate").value!==todayKey())byId("workflowTime").value="";
  });
  function quickSubmit(event){
    event.preventDefault();
    if(!rolePermissions().create||quickOwner!==state.currentStaffId||!people().some(r=>r.id===quickPerson))return;
    const date=byId("workflowDate").value,time=byId("workflowTime").value, data=new FormData(quickForm);
    if(!CareCore.validDate(date)||date>todayKey()||!CareCore.validTime(time))return byId("workflowQuickStatus").textContent="請確認正確的實際照護日期與時間。";
    const values=Object.fromEntries(categoryMeta[quickCategory].fields.map(([k])=>[k,k==="note"?byId("workflowNote").value.trim():String(data.get(k)||"").trim()]));
    if(!Object.values(values).some(Boolean))return byId("workflowQuickStatus").textContent="請至少填入實際觀察到的內容或備註。";
    const key=structuredDraftKey(quickPerson,date,quickCategory), rows=sheetRows(quickCategory,quickPerson,date);
    const blank=rows.findIndex(r=>!sheetRowFilled(r));
    if(blank>=0)rows[blank]={time,values};else if(rows.length<100)rows.push({time,values});else return byId("workflowQuickStatus").textContent="草稿已達上限，請先至集中補登處理。";
    const previous=state.formDrafts;
    state.formDrafts={...previous,[key]:{...previous[key],rows,updatedAt:new Date().toISOString()}};
    try{saveState();}catch(e){state.formDrafts=previous;byId("workflowQuickStatus").textContent="未能儲存，請保留畫面並檢查本機資料。";return;}
    const label=residentById(quickPerson).name+"｜"+categoryMeta[quickCategory].title;
    quickDirty=false;
    renderAll();
    if(event.submitter?.value==="next"){
      const list=people(), i=list.findIndex(r=>r.id===quickPerson);quickPerson=list[(i+1)%list.length].id;
      byId("workflowNote").value="";byId("workflowTime").value=date===todayKey()?currentTime():"";
      renderQuickPeople();renderQuickFields();
      byId("workflowQuickStatus").textContent="已暫存 "+label+"，請確認下一位長者與實際時間。";
    }else{closeQuick(true);}
    showToast("已暫存 "+label+"；尚未送覆核。");
  }
  quickForm.onsubmit=quickSubmit;
  function renderDraftCenter(){
    const el=byId("workflowDrafts");
    el.hidden=!rolePermissions().create;if(el.hidden)return;
    const items=draftItemsForCurrentStaff(), groups=new Map();
    for(const d of items){const k=d.resident+"|"+d.date;if(!groups.has(k))groups.set(k,{id:d.resident,date:d.date,items:[]});groups.get(k).items.push(d);}
    const count=items.reduce((n,x)=>n+x.count,0);
    el.innerHTML='<div class="workflow-section-head"><div><h4>集中補登</h4><p>午休或離園後，依長者與日期核對草稿。</p></div><span class="workflow-count">'+count+' 筆草稿</span></div>'+
      (groups.size?[...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).map(g=>{
        const r=residentById(g.id);
        const rows=g.items.flatMap(d=>sheetRows(d.category,d.resident,d.date).filter(sheetRowFilled).map(row=>{
          const {note="",...values}=row.values;
          const candidate={id:"preview",residentId:d.resident,date:d.date,time:row.time,category:d.category,values,note};
          const missing=issuesFor(candidate);
          return '<li><span>'+E(row.time||"時間待填")+'　'+E(categoryMeta[d.category].title)+'｜'+E(summary(candidate))+'</span>'+(missing.length?'<small class="workflow-warn">'+E(missing.join("；"))+'</small>':'<small>待人工核對</small>')+'</li>';
        }));
        return '<article class="workflow-draft-card"><div><b>'+E(g.id+"｜"+r.name)+'</b><small>'+E(g.date===todayKey()?"今天":g.date)+'・'+rows.length+' 筆</small></div><ul>'+rows.join("")+'</ul><button class="secondary-button" type="button" data-wf-draft="'+E(g.id)+'" data-wf-date="'+E(g.date)+'" data-wf-group="'+E(g.items[0].category)+'">開啟完整表單補登</button></article>';
      }).join(""):'<p class="workflow-empty">目前沒有未送出的草稿。</p>');
    all("[data-wf-draft]").forEach(b=>b.onclick=()=>openResidentRecord(b.dataset.wfDraft,b.dataset.wfGroup,b.dataset.wfDate));
  }
  function renderWorkflow(){
    const panel=byId("workflowPanel");panel.hidden=!rolePermissions().create;if(panel.hidden)return;
    const residents=people(), planned=residents.flatMap(r=>planFor(r).map(k=>categoryStatus(r.id,k))), checked=planned.filter(s=>s==="confirmed").length, missing=planned.filter(s=>s==="missing").length;
    const stage=stages[activeStage];
    panel.innerHTML='<div class="workflow-section-head"><div><h4>今日照護節奏</h4><p>依日照作息切換工作入口；時間為示範安排。</p></div><span class="workflow-count">'+checked+'/'+planned.length+' 項已核對</span></div>'+
      '<div class="workflow-stage-list" aria-label="照護時段">'+stages.map((s,i)=>'<button type="button" data-wf-stage="'+i+'" aria-pressed="'+(i===activeStage)+'"><small>'+s.time+'</small><b>'+s.name+'</b></button>').join("")+'</div>'+
      '<div class="workflow-stage-detail"><div><b>'+E(stage.name)+'</b><p>'+E(stage.focus||"先記錄實際觀察，稍後可回到草稿補齊。")+'</p></div><span>'+missing+' 項計畫尚未登錄</span></div>'+
      '<div class="workflow-stage-actions">'+stage.items.map(k=>'<button type="button" class="secondary-button" data-wf-start="'+k+'">'+workspaceIcon(k)+E(categoryMeta[k].title)+'</button>').join("")+'</div>'+
      '<div class="workflow-main-actions"><button type="button" id="workflowStartQuick" class="primary-button">＋ 快速暫存</button><button type="button" id="workflowBatch" class="secondary-button">多人批量登錄</button><button type="button" id="workflowShowDrafts" class="secondary-button">查看待補登草稿</button></div>'+
      '<small class="workflow-note">以上為已登錄與核對狀態，不代表實際照護工作是否完成。</small>';
    all("[data-wf-stage]").forEach(b=>b.onclick=()=>{activeStage=Number(b.dataset.wfStage);renderWorkflow();});
    all("[data-wf-start]").forEach(b=>b.onclick=()=>openQuick(b.dataset.wfStart));
    byId("workflowStartQuick").onclick=()=>openQuick(stage.items[0]);
    byId("workflowBatch").onclick=()=>openBatchDialog();
    byId("workflowShowDrafts").onclick=()=>byId("workflowDrafts").scrollIntoView({behavior:"smooth",block:"start"});
    // Existing quick buttons now open the lightweight touch-friendly dialog rather than the entire sheet.
    all("[data-quick]").forEach(b=>{if(categoryMeta[b.dataset.quick])b.onclick=()=>openQuick(b.dataset.quick,byId("quickResidentSelect")?.value||state.selectedResidentId);});
  }

  // A mass action is deliberately gated on explicit confirmation of actual individual observations.
  const batchSelection=()=>all("#batchRows .batch-person input");
  function syncBatchActions(){
    const activity=byId("batchCategory").value==="activity";
    byId("workflowApplyParticipation").hidden=!activity;byId("workflowParticipationLabel").hidden=!activity;byId("workflowParticipation").value="";
  }
  const baseBatchRows=renderBatchRows;
  renderBatchRows=function(){baseBatchRows();syncBatchActions();};
  byId("workflowSelectAll").onclick=()=>{
    if(!rolePermissions().create||!confirm("請確認清單中的每位長者確實有本次照護紀錄，才可全選。個別差異請修改；不適用者取消勾選。"))return;
    batchSelection().forEach(el=>el.checked=true);batchDirty=true;invalidateBatch();
  };
  byId("workflowClearAll").onclick=()=>{batchSelection().forEach(el=>el.checked=false);batchDirty=true;invalidateBatch();};
  byId("workflowApplyParticipation").onclick=()=>{
    if(!rolePermissions().create||byId("batchCategory").value!=="activity")return;
    const selected=batchSelection().filter(el=>el.checked);
    if(!selected.length)return showToast("請先選取已確認的長者。");
    const value=byId("workflowParticipation").value;
    const options=categoryMeta.activity.fields.find(f=>f[0]==="participation")[5];
    if(!options.includes(value))return showToast("請選擇共同參與度。");
    if(!confirm("將「"+value+"」套用於 "+selected.length+" 位已勾選長者？請逐位覆核並修正例外。"))return;
    selected.forEach(el=>{const input=el.closest(".batch-row").querySelector('[name$="-participation"]');if(input)input.value=value;});
    batchDirty=true;invalidateBatch();
  };
  
  // Family draft deliberately uses only confirmed, effective observations and omits internal clinical/raw-source details.
  function familyRows(model){
    const approved=model.effective.filter(r=>r.status==="confirmed"&&!issuesFor(r).length).sort(timeSort);
    const rows=[];
    for(const r of approved){
      const v=r.values||{}, time=displayTime(r.time);
      if(r.category==="activity"){
        const parts=[v.activity?"今天參與的活動："+v.activity:"",v.participation?"參與情形："+v.participation:"",v.duration?"紀錄時間："+v.duration+" 分鐘":"",v.emotion?"觀察到的情緒："+v.emotion:""].filter(Boolean);
        if(parts.length)rows.push([time,"活動與心情",parts.join("；")]);
      }
      if(r.category==="meal"){
        const parts=[v.meal&&v.intake?v.meal+"攝取約 "+v.intake:"",v.swallow&&v.swallow!=="未記錄"?"吞嚥觀察："+v.swallow:""].filter(Boolean);
        if(parts.length)rows.push([time,"用餐情況",parts.join("；")]);
      }
      if(r.category==="io"&&v.water!==undefined&&v.water!==""&&Number.isFinite(Number(v.water)))rows.push([time,"飲水紀錄","本次已記錄飲水 "+v.water+" mL"]);
      if(r.category==="attendance"&&v.event)rows.push([time,"出席情況",v.event]);
    }
    return rows;
  }
  reportPurposes.family="家屬聯絡簿草稿";
  const oldPurposeRows=purposeRows,oldPurposeHtml=purposeReportHtml;
  purposeRows=function(model,purpose){
    if(purpose!=="family")return oldPurposeRows(model,purpose);
    const rows=familyRows(model);
    return [["使用限制","規則式摘要示範，尚非正式家屬通知，須人工核對。"],...rows,...(!rows.length?[["近況","當日尚無可整理的已覆核生活紀錄。"]]:[]),["提醒","仍需人工確認未覆核、未登錄或需說明的事項；未列出的資料不代表無異常。"]];
  };
  purposeReportHtml=function(model,date,purpose){
    if(purpose!=="family")return oldPurposeHtml(model,date,purpose);
    const rows=familyRows(model);
    return '<div class="workflow-family"><header class="paper-title"><p>CARE FLOW</p><h3>家屬聯絡簿草稿</h3><span>規則式摘要示範（未串接生成式 AI）</span></header>'+
      '<div class="workflow-family-intro"><b>'+E(model.identity.name)+' 家屬您好：</b><p>以下整理 '+E(formatDate(date))+' 已人工核對的生活紀錄，供照護人員確認後使用。</p></div>'+
      (rows.length?rows.map(([time,category,detail])=>'<article><span>'+E(time)+'</span><div><h4>'+E(category)+'</h4><p>'+E(detail)+'</p></div></article>').join(""):'<p class="workflow-empty">當日尚無可整理的已覆核生活紀錄。</p>')+
      '<p class="workflow-family-warning">內部提醒：仍有 '+model.eligibility.unresolved.length+' 筆當日待處理、'+model.eligibility.missing.length+' 項計畫尚未登錄。未列出的資料不代表無異常。請由機構人員補充必要提醒並核對對外內容，此草稿不會自動傳送。</p></div>';
  };

  byId("workflowHandoff").onclick=()=>{
    if(!state.signedIn)return;
    const date=byId("handoffDate").value;
    if(!CareCore.validDate(date))return showToast("請先確認交班日期。");
    const note=byId("handoffNote");
    if(note.value.trim()&&!confirm("以最新紀錄整理交班草稿，取代目前未送出的文字？"))return;
    const records=orderedRecords(date), unresolved=records.filter(r=>r.status!=="confirmed"), approved=effectiveRecords(records).filter(r=>r.status==="confirmed");
    const lines=["【"+date+" 交班草稿｜規則式整理，待人工核對】","待處理 "+unresolved.length+" 筆／已覆核 "+approved.length+" 筆"];
    const details=[...unresolved.map(r=>"待處理｜"+r.residentId+" "+displayTime(r.time)+" "+categoryMeta[r.category].title+"："+statusLabel(r.status)+"；"+(r.statusReason||"")+ "；"+summary(r)),
      ...people().flatMap(r=>{const m=planFor(r,date).filter(k=>categoryStatus(r.id,k,date)==="missing");return m.length?[r.id+" 尚未登錄："+m.map(k=>categoryMeta[k].title).join("、")]:[];}),
      ...approved.filter(r=>["safety","medication","vital"].includes(r.category)).map(r=>"已覆核｜"+r.residentId+" "+displayTime(r.time)+" "+summary(r))];
    let remainder=0;
    for(const line of details){if(lines.join("\n").length+line.length<820)lines.push(line);else remainder++;}
    if(remainder)lines.push("另有 "+remainder+" 項，請進入照護日報和待處理清單核對。");
    if(!details.length)lines.push("目前沒有可列出的待處理或重點紀錄；請確認實際情況。");
    lines.push("尚未登錄不代表未照護；請補充實際口頭交班與已完成的處理。");
    note.value=lines.join("\n");note.focus();showToast("已整理交班文字草稿，尚未送出。");
  };

  // Keep the original render pipeline and permissions; refresh the added sections after every app update.
  const baseRenderAll=renderAll;
  renderAll=function(){baseRenderAll();renderWorkflow();renderDraftCenter();};
  // App binds logout before the extension runs; update that handler so a modal cannot survive role change.
  const baseSignOut=signOut;
  signOut=function(){if(quickDialog.open)closeQuick(true);baseSignOut();};
  byId("logoutButton").onclick=signOut;
  renderAll();
})();
