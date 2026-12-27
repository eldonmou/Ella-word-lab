/* Ella's Word Lab — original offline-first vocabulary engine. */
(function(root){
'use strict';
const DAY=864e5, MIN=6e4, MODES=['recognition','recall','context','blank'], LIMIT=10;
const clean=(s,n=500)=>String(s??'').trim().slice(0,n);
const norm=s=>clean(s,100).toLowerCase().normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ');
const wordOK=s=>/^[a-z][a-z' -]{0,69}$/i.test(norm(s))&&/[a-z]$/i.test(norm(s));
const uuid=()=>root.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=root.crypto?.getRandomValues?.(new Uint8Array(1))[0]%16||Math.floor(Math.random()*16);return(c==='x'?r:(r&3|8)).toString(16)});
const isUUID=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const uniq=(a,f=x=>x)=>[...new Map(a.map(x=>[f(x),x])).values()];
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function list(x,n=8,max=600){return uniq((Array.isArray(x)?x:[]).map(s=>clean(s,max)).filter(Boolean),s=>s.toLowerCase()).slice(0,n)}
function blank(q){if(!q||typeof q!=='object')return null;let sentence=clean(q.sentence,350);if(!/____/.test(sentence)||(sentence.match(/____+/g)||[]).length!==1)return null;let options=uniq((Array.isArray(q.options)?q.options:[]).filter(x=>x&&typeof x.correct==='boolean').map(x=>({text:clean(x.text,70),correct:x.correct,reason:clean(x.reason,250)})).filter(x=>x.text),x=>norm(x.text)).slice(0,8);if(options.length<3||!options.some(x=>x.correct)||!options.some(x=>!x.correct))return null;return {sentence,options,explanation:clean(q.explanation,600)}}
function makeSense(s={}){
 let definition=clean(s.definition,500);if(!definition)return null;
 return {id:isUUID(s.id)?s.id:uuid(),pos:clean(s.pos,36)||'word',definition,zh:clean(s.zh,160),examples:list(s.examples,6,400),distractors:list(s.distractors,5,500).filter(x=>norm(x)!==norm(definition)),blanks:(Array.isArray(s.blanks)?s.blanks:[]).map(blank).filter(Boolean).slice(0,4)};
}
function makeWord(w={}){
 let key=norm(w.word||w.key);if(!wordOK(key))return null;
 const contexts=uniq((Array.isArray(w.contexts)?w.contexts:[]).map(x=>({text:clean(x?.text,500),source:clean(x?.source,100)})).filter(x=>x.text||x.source),x=>norm(x.text)+'|'+norm(x.source)).slice(-15);
 let senses=uniq((Array.isArray(w.senses)?w.senses:[]).map(makeSense).filter(Boolean),s=>s.id).slice(0,LIMIT);
 return {key,word:key,phonetic:clean(w.phonetic,90),contexts,senses,created:Number.isFinite(w.created)?w.created:Date.now(),source:clean(w.source,60)||'Personal',attribution:clean(w.attribution,1200)};
}
function event(type,fields={},now=Date.now()){return {id:uuid(),type,at:now,...fields}}
function sanitize(e){
 if(!e||!isUUID(e.id)||!Number.isFinite(e.at)||e.at<0||e.at>Date.now()+DAY*365*10)return null;
 let b={id:e.id,type:e.type,at:e.at};
 if(e.type==='entry'){let w=makeWord(e.word);if(!w)return null;return {...b,word:w}}
 if(e.type==='status'&&wordOK(e.key)&&['active','mastered','deleted'].includes(e.status))return {...b,key:norm(e.key),status:e.status};
 if(e.type==='review'&&wordOK(e.key)&&isUUID(e.sense)&&MODES.includes(e.mode)&&['correct','assisted','wrong'].includes(e.result))return {...b,key:norm(e.key),sense:e.sense,mode:e.mode,result:e.result,hint:!!e.hint,seconds:Math.max(0,Math.min(600,Number(e.seconds)||0)),day:/^\d{4}-\d\d-\d\d$/.test(e.day||'')?e.day:day(e.at)};
 if(e.type==='settings')return {...b,target:Math.max(5,Math.min(60,Math.round(Number(e.target)||15))),newLimit:Math.max(0,Math.min(20,Math.round(Number.isFinite(Number(e.newLimit))?Number(e.newLimit):5)))};
 return null
}
function merge(...logs){const m=new Map();for(const a of logs)for(const e of a||[]){let v=sanitize(e);if(v&&!m.has(v.id))m.set(v.id,v)}return [...m.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))}
const day=t=>{let d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function defaultProg(){return {attempts:0,correct:0,streak:0,due:0,seen:0,last:0,modeCounts:{},wrong:0,assisted:0}}
function calcProgress(attempts){const p=defaultProg();for(let e of attempts){p.attempts++;p.seen=e.at;p.last=e.at;if(e.result==='correct'){p.correct++;p.streak++;p.modeCounts[e.mode]=(p.modeCounts[e.mode]||0)+1;p.due=e.at+[1,3,7,14,30,60][Math.min(5,p.streak-1)]*DAY}else{p.streak=0;p[e.result]++;p.due=e.at+10*MIN}}return p}
function derive(log){const entries=new Map(),statuses=new Map(),reviews=new Map(),attempts=[],settings={target:15,newLimit:5};const cleanLog=merge(log);for(let e of cleanLog){if(e.type==='entry')entries.set(e.word.key,e.word);if(e.type==='status')statuses.set(e.key,e.status);if(e.type==='settings'){settings.target=e.target;settings.newLimit=e.newLimit}if(e.type==='review'){let k=e.key+'|'+e.sense;let a=reviews.get(k)||[];a.push(e);reviews.set(k,a);attempts.push(e)}}const records=[...entries.values()].map(w=>({...w,status:statuses.get(w.key)||'active',senses:w.senses.map(s=>({...s,progress:calcProgress(reviews.get(w.key+'|'+s.id)||[])}))}));return {records,words:records.filter(w=>w.status!=='deleted'),attempts,settings,events:cleanLog}}
function altDefinitions(w,s,words,context=false){let valid=new Set((context?[s]:w.senses).map(x=>norm(x.definition)));return uniq([...s.distractors,...(context?w.senses.filter(x=>x.id!==s.id).map(x=>x.definition):[]),...words.filter(x=>x.key!==w.key).flatMap(x=>x.senses.map(v=>v.definition))].filter(x=>!valid.has(norm(x))),norm)}
function availableModes(w,s,words){const modes=[...(altDefinitions(w,s,words).length?['recognition']:[]),'recall'];if(s.examples.length&&altDefinitions(w,s,words,true).length>=1)modes.push('context');if(s.blanks.length)modes.push('blank');return modes}
function mastery(w,s,words){return s.progress.streak>=3&&availableModes(w,s,words).every(m=>(s.progress.modeCounts[m]||0)>0)}
function wordMastered(w,words){return w.status==='mastered'||(w.senses.length>0&&w.senses.every(s=>mastery(w,s,words)))}
function chooseMode(w,s,words){let modes=availableModes(w,s,words),p=s.progress;if(p.attempts===0)return modes[0];let missing=modes.find(m=>!p.modeCounts[m]);if(missing)return missing;return modes[p.attempts%modes.length]}
function getDue(state,now=Date.now()){return state.words.filter(w=>w.status==='active').flatMap(w=>w.senses.filter(s=>s.progress.due<=now).map(s=>({key:w.key,sense:s.id,mode:chooseMode(w,s,state.words),fresh:!s.progress.attempts,due:s.progress.due,failed:s.progress.wrong+s.progress.assisted}))).sort((a,b)=>Number(a.fresh)-Number(b.fresh)||b.failed-a.failed||a.due-b.due||a.key.localeCompare(b.key))}
function dailyQueue(state,now=Date.now(),extra=false){const due=getDue(state,now),today=state.attempts.filter(e=>e.day===day(now));let fresh=0,remaining=extra?state.settings.target:Math.max(0,state.settings.target-today.length);let firstDays=new Map();for(let e of state.attempts){let k=e.key+'|'+e.sense;if(!firstDays.has(k))firstDays.set(k,e.day)}let newToday=[...firstDays.values()].filter(d=>d===day(now)).length;
 return due.filter(x=>!x.fresh||fresh++<Math.max(0,state.settings.newLimit-newToday)).slice(0,remaining)}
function question(w,s,mode,words){if(mode==='recall')return {mode,ask:s.definition,answer:w.word,pos:s.pos};if(mode==='blank'&&s.blanks.length){let b=s.blanks[s.progress.attempts%s.blanks.length];return {mode,ask:b.sentence,options:shuffle(b.options.map(o=>({...o}))),explanation:b.explanation}}
 if(mode==='context'&&s.examples.length){return {mode,ask:s.examples[s.progress.attempts%s.examples.length],options:shuffle([{text:s.definition,correct:true},...shuffle(altDefinitions(w,s,words,true)).slice(0,3).map(text=>({text,correct:false}))])}}
 let wrong=shuffle(altDefinitions(w,s,words)).slice(0,3);return {mode:'recognition',ask:w.word,options:wrong.length?shuffle([{text:s.definition,correct:true},...wrong.map(text=>({text,correct:false}))]):[],self:!wrong.length};
}
function correctAnswer(q,answer){if(q.mode==='recall')return norm(answer)===norm(q.answer);if(q.self)return null;let set=new Set(Array.isArray(answer)?answer:[answer]);return q.options.every((o,i)=>set.has(i)===o.correct)&&set.size===q.options.filter(o=>o.correct).length}
function fromDictionary(word,data){if(!Array.isArray(data))return null;let senses=[],attributions=[];let phonetic='';for(let d of data){phonetic||=clean(d.phonetic||d.phonetics?.find(x=>x.text)?.text,90);attributions.push(...(d.sourceUrls||[]));if(d.license?.name)attributions.push(d.license.name+' '+(d.license.url||''));for(let m of d.meanings||[]){for(let def of m.definitions||[]){if(def.definition&&!senses.some(x=>norm(x.definition)===norm(def.definition)))senses.push({pos:m.partOfSpeech,definition:def.definition,examples:def.example?[def.example]:[],zh:'',distractors:[],blanks:[]});if(senses.length>=6)break}if(senses.length>=6)break}if(senses.length>=6)break}
 return makeWord({word,senses,phonetic,source:'Free Dictionary API',attribution:['Free Dictionary API (dictionaryapi.dev)',...uniq(attributions)].join(' · ')})
}
function maskWord(s,word){let x=String(word||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return x?String(s||'').replace(new RegExp('\\b'+x+'\\b','gi'),'_____'):String(s||'')}
root.WordLab={DAY,MIN,MODES,clean,norm,wordOK,uuid,isUUID,uniq,shuffle,makeSense,makeWord,event,sanitize,merge,derive,day,mastery,wordMastered,availableModes,getDue,dailyQueue,question,correctAnswer,fromDictionary,maskWord};
if(typeof module!=='undefined')module.exports=root.WordLab;
})(globalThis);
