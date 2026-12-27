(function(root){
'use strict';
const KEY='ella-word-lab/ai-v1',config=root.WORDLAB_CONFIG||{};
let settings={url:config.aiUrl||'',code:'',shareContext:false};
function validUrl(value){
 const u=new URL(String(value).trim());
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!u.hostname.endsWith('.workers.dev'))throw Error('Use your HTTPS Cloudflare workers.dev address.');
 if(u.pathname!=='/'&&u.pathname!=='')throw Error('Enter the Worker base address, without /generate.');
 return u.origin;
}
try{const old=JSON.parse(localStorage.getItem(KEY)||'null');if(old){settings={url:old.url?validUrl(old.url):'',code:typeof old.code==='string'?old.code:'',shareContext:old.shareContext===true}}}catch{}
function save(url,code,shareContext=false){url=String(url||'').trim();code=String(code||'').trim();if(!url)throw Error('Enter your AI Worker address.');url=validUrl(url);if(!code&&url===settings.url&&settings.code)code=settings.code;if(!/^[A-Za-z0-9_-]{24,128}$/.test(code))throw Error('Enter the private AI access code (24–128 letters, digits, - or _).');const next={url,code,shareContext:!!shareContext};localStorage.setItem(KEY,JSON.stringify(next));settings=next;}
function clear(){localStorage.removeItem(KEY);settings={url:config.aiUrl||'',code:'',shareContext:false};}
async function call(path,data){
 if(!AI.enabled)throw Error('AI is not configured. Open Settings to connect.');
 if(root.location?.protocol==='file:')throw Error('AI is available from the published HTTPS app, not the local HTML preview.');
 let response;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),85000);
 try{response=await fetch(validUrl(settings.url)+path,{method:'POST',headers:{Authorization:'Bearer '+settings.code,'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});}catch(e){throw Error('AI connection unavailable. Check internet and Worker address.');}finally{clearTimeout(timer)}
 let result;try{result=await response.json()}catch{throw Error('AI service did not return a valid response.')}
 if(!response.ok)throw Error(typeof result?.error==='string'?result.error:'AI service error ('+response.status+').');
 return result;
}
const AI={get url(){return settings.url},get hasCode(){return !!settings.code},get shareContext(){return settings.shareContext},get enabled(){try{return !!settings.code&&!!validUrl(settings.url)}catch{return false}},save,clear,test:()=>call('/status',{}),generate:(word,context)=>call('/generate',{word,context:settings.shareContext?String(context||'').slice(0,500):''})};
root.WordLabAI=AI;
})(globalThis);
