/* Pure helpers shared by the browser and Node regression tests. No network or storage. */
(function (root, factory) {
  const core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.CareCore = core;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const TZ = "Asia/Taipei";
  const UNKNOWN = new Set(["", "未記錄", "未觀察", "未提供", "辨識不清", "不明", "不適用"]);
  const text = value => String(value ?? "").normalize("NFKC").trim();
  const known = value => !UNKNOWN.has(text(value));
  const dateKey = (now = new Date()) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map(x => [x.type, x.value]));
    return p.year + "-" + p.month + "-" + p.day;
  };
  const clockTime = (now = new Date()) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(Date.parse(value + "T00:00:00Z")) && new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;
  const validTime = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || "");
  const valueFor = (values, key) => text(values?.[key]);
  const has = (values, key) => known(valueFor(values, key));
  const numerical = { systolic: [0, Infinity], diastolic: [0, Infinity], pulse: [0, Infinity], temperature: [0, Infinity], oxygen: [0, 100], glucose: [0, Infinity], water: [0, Infinity], duration: [0, 1440] };
  const minimum = {
    vital: v => ["systolic", "diastolic", "pulse", "temperature", "oxygen", "glucose"].some(k => has(v, k)) && has(v, "systolic") === has(v, "diastolic"),
    io: v => ["water", "urine", "stool", "diaper"].some(k => has(v, k)),
    meal: v => has(v, "meal") && has(v, "intake"),
    attendance: v => has(v, "event"),
    medication: v => has(v, "compliance") && valueFor(v, "compliance") !== "待護理確認",
    activity: v => ["activity", "duration", "participation", "emotion"].some(k => has(v, k)),
    safety: v => ["skin", "gait", "event", "action"].some(k => has(v, k))
  };
  function validation(record, meta) {
    const issues = [], v = record.values || {};
    if (!record.residentId) issues.push("長者尚未確認");
    if (!validDate(record.date)) issues.push("照護日期未確認");
    if (!validTime(record.time)) issues.push("照護時間未確認或格式不正確");
    if (!minimum[record.category]?.(v)) issues.push(record.category === "vital" ? "生命徵象數值缺漏（血壓須成對）" : "必要照護欄位尚未登錄");
    for (const [key, label, type, , , options] of meta?.[record.category]?.fields || []) {
      const value = valueFor(v, key);
      if (!known(value)) continue;
      if (type === "number") {
        const limits = numerical[key] || [0, Infinity], n = Number(value);
        if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(n) || n < limits[0] || n > limits[1]) issues.push(label + "：數值格式或範圍不合理");
      } else if (type === "select" && !options.includes(value) && !(key==="intake" && /^(?:100|[0-9]{1,2})%$/.test(value))) issues.push(label + "：請確認選項");
    }
    return issues;
  }
  const coreKeys = { vital: ["systolic", "diastolic", "pulse", "temperature", "oxygen", "glucose"], io: ["water", "urine", "stool", "diaper"], meal: ["meal", "intake"], attendance: ["event"], medication: ["compliance", "reason", "reaction"], activity: ["activity", "duration"], safety: ["skin", "gait", "event", "action"] };
  function equivalent(a, b) {
    if (!a || !b || a.id === b.id || a.residentId !== b.residentId || a.category !== b.category || a.date !== b.date || a.time !== b.time || !validDate(a.date) || !validTime(a.time)) return false;
    const keys = coreKeys[a.category] || [];
    let overlap = 0;
    for (const key of keys) {
      const x = valueFor(a.values, key), y = valueFor(b.values, key);
      if (known(x) && known(y)) {
        if (key === "activity" && [x,y].every(v => v.includes("團體") && v.includes("活動"))) { overlap++; continue; }
        if (x !== y && !(numerical[key] && Number.isFinite(Number(x)) && Number(x) === Number(y))) return false;
        overlap++;
      }
    }
    if (a.category === "meal") return has(a.values,"meal") && has(b.values,"meal") && has(a.values,"intake") && has(b.values,"intake") && overlap === 2;
    if (a.category === "vital" && overlap === 0) return false;
    return overlap > 0;
  }
  const duplicateCandidates = (candidate, pool) => pool.filter(r => equivalent(candidate, r));
  // Candidates include conflicting same-minute values, but never silently merge.
  const sameMoment = (a,b) => a && b && a.id!==b.id && a.residentId===b.residentId && a.category===b.category && a.date===b.date && validDate(a.date) && a.time===b.time && validTime(a.time);
  const possibleDuplicates = (record,pool) => pool.filter(r=>sameMoment(record,r));
  function nearbyEvents(record,pool) {
    if(!validDate(record.date)||!validTime(record.time))return [];
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    return pool.filter(r=>r.id!==record.id&&r.residentId===record.residentId&&r.category===record.category&&r.date===record.date&&validTime(r.time)&&Math.abs(minutes(r.time)-minutes(record.time))>0&&Math.abs(minutes(r.time)-minutes(record.time))<=5);
  }
  function primaryContains(primary, source) {
    return Object.entries(source.values||{}).every(([key,value])=>!known(value)||(
      known(primary.values?.[key])&&(text(primary.values[key])===text(value)||(numerical[key]&&Number.isFinite(Number(value))&&Number(primary.values[key])===Number(value)))
    ));
  }
  const numberValue = input => {
    const s = text(input);
    if (/^\d+$/.test(s)) return Number(s);
    const map = { 零:0,〇:0,一:1,二:2,兩:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9 };
    if (s in map) return map[s];
    const m = s.match(/^([一二三四五六七八九兩])?十([一二三四五六七八九])?$/);
    return m ? (m[1] ? map[m[1]] : 1) * 10 + (m[2] ? map[m[2]] : 0) : NaN;
  };
  function normalizeTime(hour, minute, prefix = "") {
    let h = numberValue(hour), m = minute === "半" ? 30 : numberValue(minute || "0");
    if (prefix && (h < 1 || h > 12)) return null;
    if (/下午|晚上|中午/.test(prefix) && h < 12) h += 12;
    if (/凌晨|上午|早上/.test(prefix) && h === 12) h = 0;
    if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
    const t = String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
    return validTime(t) ? t : null;
  }
  function timeAt(s, offset) {
    // A missing or invalid time is unknown; never borrow a later timestamp or the import clock.
    const times = [...s.matchAll(/(凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2}|[零〇一二三四五六七八九十兩]{1,3})(?:\s*[點点]\s*(半|\d{1,2}|[零〇一二三四五六七八九十兩]{1,3})?\s*(?:分)?|\s*[:：]\s*(\d{1,2}))/g)];
    const prior = times.filter(m => m.index <= offset).pop();
    return prior ? normalizeTime(prior[2], prior[3] || prior[4], prior[1]) : null;
  }
  function parseRaw(entry, residentIds) {
    const raw = String(entry.text || ""), s = raw.normalize("NFKC"), ids = [...s.matchAll(/\b(L\d+)\b/gi)];
    const events = [], warnings = [];
    if (!validDate(entry.date)) warnings.push("未確認原始照護日期");
    if (!ids.length) return {events, warnings:[...warnings,"未找到長者編號，必須人工配對"]};
    if(ids.slice(1).some(m=>!/[;,。\n]\s*$/.test(s.slice(0,m.index)))) return {events,warnings:[...warnings,"多位長者的分段不明確，請依長者分段後人工核對"]};
    const prefix=s.slice(0,ids[0].index).trim();
    if (prefix.replace(/^[\s，,。；;]+|[\s，,。；;]+$/g,"")) warnings.push("首位長者編號前的文字未自動歸戶，請核對原文");
    const dateConflict=content=>{
      const explicit=[...content.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)].map(m=>[Number(m[1]),m[2],m[3]]);
      for(const m of content.matchAll(/(民國\s*)?(\d{2,4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]/g))explicit.push([Number(m[2])+(m[1]?1911:0),m[3],m[4]]);
      return explicit.some(([y,m,d])=>{const key=String(y).padStart(4,"0")+"-"+m.padStart(2,"0")+"-"+d.padStart(2,"0");return !validDate(key)||key!==entry.date;})||/昨日|昨天|前天|隔日|翌日/.test(content);
    };
    for (let i=0;i<ids.length;i++) {
      const residentId = ids[i][1].toUpperCase(), start = ids[i].index + ids[i][0].length;
      const end = ids[i+1]?.index ?? s.length, segment = s.slice(start,end);
      if (!residentIds.includes(residentId)) { warnings.push("未知長者編號 " + residentId + "，該段未歸戶"); continue; }
      let date = validDate(entry.date) ? entry.date : null;
      if (dateConflict(prefix)||dateConflict(segment)) { date=null; warnings.push(residentId + " 原文日期可能與選定日期不同，請人工確認"); }
      const before = events.length;
      const add = (m,category,values,note="") => events.push({residentId,date,time:timeAt(segment,m.timeOffset??m.index),category,values,note,sourceFragment:segment.slice(m.index,m.index+m[0].length),sourceOffset:start+m.index});
      for (const m of segment.matchAll(/(?:量(?:測)?血壓|血壓)[^,。;\n]{0,18}?(\d{2,3})\s*\/\s*(\d{2,3})/g)) add(m,"vital",{systolic:m[1],diastolic:m[2]});
      for (const m of segment.matchAll(/(?:參加|參與)?\s*([^,。;\n\d:]{0,20}?活動)\s*(?:約|共)?\s*(\d+)\s*分鐘/g)) {
        const name=m[1].trim().replace(/^(?:(?:凌晨|早上|上午|中午|下午|晚上)?\s*[零〇一二三四五六七八九十兩]{1,3}點(?:半|[零〇一二三四五六七八九十兩]{1,3}(?:分)?)?\s*)?/,"").replace(/^(?:參加|參與)\s*/,"");
        // Include the matched leading time when finding the timestamp, but not in the activity name.
        add({...m,timeOffset:m.index+Math.max(0,m[0].indexOf(name))},"activity",{activity:name,duration:m[2]});
      }
      for (const m of segment.matchAll(/(早餐|午餐|點心|晚餐)[^,。;\n]{0,16}?(全數|未進食|十成|[一二兩三四五六七八九]成(?![一二三四五六七八九兩\d])|\d{1,3}\s*%)/g)) {
        // Retain exact proportion (only normalize synonymous notation without rounding).
        const intake=m[2]==="兩成"?"二成":m[2]==="十成"?"全數":m[2].replace(/\s/g,"");
        add(m,"meal",{meal:m[1],intake});
      }
      for (const m of segment.matchAll(/(?:到班|到托|簽到)/g)) add(m,"attendance",{event:"入托簽到"});
      for (const m of segment.matchAll(/(?:再次量測|再(?:次)?量測|再次量血壓)/g)) {
        const t=timeAt(segment,m.index);
        if (!events.slice(before).some(r=>r.category==="vital"&&r.time===t&&t!==null)) add(m,"vital",{},"原始文字記載再次量測，數值未記錄。");
      }
      if (events.length===before) warnings.push(residentId+" 此段沒有可辨識的事件，原文仍已保留");
      else if(/飲水|喝水|排尿|排便|尿布|服藥|用藥|體溫|血氧|血糖|脈搏|皮膚|跌倒|嗆咳|簽退|離托/.test(segment)) warnings.push(residentId+" 原文可能含尚未擷取的其他照護欄位，請核對並補登");

    }
    return {events,warnings};
  }
  // Preserve each exact original line, even when normalizing a timestamp-first table for parsing.
  function parseDocument(entry,residentIds) {
    const events=[],warnings=[];
    const lines=String(entry.reviewedText??entry.text??"").split(/\r?\n/);
    for(let i=0;i<lines.length;i++){
      const original=lines[i];if(!original.trim())continue;
      let normalized=original.normalize("NFKC").replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,"$1");
      if(!/\bL\d+\b/i.test(normalized)&&/^(?:時間|模擬原始紀錄|照護日期|長者編號)[\s,，|、\t]*(?:模擬原始紀錄|原始紀錄|內容|長者編號)?\s*$/.test(normalized.trim()))continue;
      // Common exported table CSV: time, resident ID, description, with optional quoted cells.
      normalized=normalized.replace(/^\s*"?(\d{1,2}\s*:\s*\d{1,2})"?\s*[,|]\s*"?(L\d+)"?\s*[,|]\s*"?(.*?)"?\s*$/i,(_,time,id,body)=>time+" "+id+" "+body.replace(/""/g,'"'));
      if(!/\bL\d+\b/i.test(normalized)&&/^["\s]*(?:時間|照護時間)["\s,|]+(?:長者編號["\s,|]+)?(?:原始紀錄|模擬原始紀錄|內容|紀錄)["\s]*$/.test(normalized.trim()))continue;
      normalized=normalized.replace(/^\s*(\d{1,2}\s*:\s*\d{1,2})[\s,，|、;；\t]+(L\d+)\b/i,(_,time,id)=>id.toUpperCase()+" "+time.replace(/\s/g,"")+" ");
      const result=parseRaw({...entry,text:normalized},residentIds);
      for(const e of result.events){
        // The source line is not replaced by the normalized parsing copy.
        e.sourceFragment=original;e.sourceLine=i+1;e.sourceOffset=null;
        if(e.category==="meal"&&/(約|大約|大概)/.test(original))e.note="原文為約略攝取量，非精確測量。";
        events.push(e);
      }
      if(result.warnings.length)warnings.push(...result.warnings.map(w=>"第 "+(i+1)+" 行："+w));
    }
    if(!events.length)warnings.push("尚無可擷取事件，需人工配對或補登；原文保留。");
    return {events,warnings:[...new Set(warnings)]};
  }
  function effectiveRecords(records) {
    const byId = new Map(records.map(r => [r.id,r]));
    return records.filter(r => {
      const canonical = byId.get(r.duplicateOf);
      // Only hide a linked source after both records have been confirmed, and never hide the only valid event.
      return !(r.status === "confirmed" && canonical?.status === "confirmed" && !canonical.duplicateOf && equivalent(r,canonical) && primaryContains(canonical,r));
    });
  }
  function actualAttendance(records) {
    const attended = new Set(), last = new Map();
    for (const r of records.filter(x=>x.status==="confirmed"&&x.category==="attendance").sort((a,b)=>String(a.time).localeCompare(String(b.time)))) {
      if (r.values?.event==="入托簽到") { attended.add(r.residentId);last.set(r.residentId,true); }
      else if (r.values?.event==="離托簽退") { attended.add(r.residentId);last.set(r.residentId,false); }
    }
    return {attended:attended.size,inCenter:[...last.values()].filter(Boolean).length};
  }
  // OCR quality: exact character edit distance on NFC text, excluding whitespace.
  // Bound the work; never silently truncate a reference or claim an unmeasured score.
  function characterQuality(raw,reference){
    const chars=s=>Array.from(String(s??"").normalize("NFC").replace(/\s/gu,""));
    const expected=chars(reference),actual=chars(raw);
    if(!expected.length)return null;
    if(expected.length>4000||actual.length>4000)throw Error("文字比對最多 4,000 個非空白字元，請以較小文件檢測，或略過文字準確率。");
    let prev=Uint32Array.from({length:actual.length+1},(_,i)=>i),next=new Uint32Array(actual.length+1);
    for(let i=1;i<=expected.length;i++){
      next[0]=i;
      for(let j=1;j<=actual.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(expected[i-1]===actual[j-1]?0:1));
      [prev,next]=[next,prev];
    }
    return {reference:expected.length,errors:prev[actual.length]};
  }
  function qualityCounts(fields,decisions,missingIds,missingFields){
    if(!Array.isArray(fields)||!Array.isArray(decisions)||fields.length!==decisions.length||decisions.some(v=>!["correct","wrong","extra"].includes(v)))throw Error("請完成每個擷取欄位的人工判定。");
    if(!Array.isArray(missingIds)||!Array.isArray(missingFields))throw Error("漏擷取資料格式不正確。");
    const bucket=()=>({correct:0,wrong:0,extra:0,missing:0});
    const all=bucket(),identity=bucket();
    fields.forEach((field,i)=>{all[decisions[i]]++;if(field.key==="residentId")identity[decisions[i]]++;});
    all.missing=missingIds.length+missingFields.length;identity.missing=missingIds.length;
    return {fields:all,identity};
  }
  const qualityTotal=b=>b.correct+b.wrong+b.extra+b.missing;
  const qualityRate=b=>qualityTotal(b)?100*b.correct/qualityTotal(b):null;
  function qualityAggregate(audits){
    const aggregate={samples:0,fields:{correct:0,wrong:0,extra:0,missing:0},identity:{correct:0,wrong:0,extra:0,missing:0},characters:{reference:0,errors:0,samples:0},warnings:{correct:0,total:0}};
    for(const a of audits){
      if(!a||a.version!==1||!a.counts||!["correct","wrong","na"].includes(a.warningCheck))continue;
      const buckets=[a.counts.fields,a.counts.identity];
      if(buckets.some(b=>!b||["correct","wrong","extra","missing"].some(k=>!Number.isSafeInteger(b[k])||b[k]<0)))continue;
      aggregate.samples++;
      ["fields","identity"].forEach(k=>Object.keys(aggregate[k]).forEach(n=>aggregate[k][n]+=a.counts[k][n]));
      const c=a.characters;
      if(c&&Number.isSafeInteger(c.reference)&&c.reference>0&&Number.isSafeInteger(c.errors)&&c.errors>=0){aggregate.characters.reference+=c.reference;aggregate.characters.errors+=c.errors;aggregate.characters.samples++;}
      if(a.warningCheck!=="na"){aggregate.warnings.total++;if(a.warningCheck==="correct")aggregate.warnings.correct++;}
    }
    return aggregate;
  }
  return {characterQuality,qualityCounts,qualityTotal,qualityRate,qualityAggregate,TZ, text, known, dateKey, clockTime, validDate,validTime,validation,equivalent,duplicateCandidates,possibleDuplicates,nearbyEvents,primaryContains,parseRaw,parseDocument,normalizeTime,timeAt,effectiveRecords,actualAttendance};
});
