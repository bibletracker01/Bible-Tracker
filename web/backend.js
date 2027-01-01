/* Webová vrstva Bible Trackera: prihlásenie, databáza Supabase, texty prekladov, AI cez vlastný Gemini kľúč.
   index.html je aplikácia; všetko, čo v pôvodnej verzii zabezpečoval Claude a Google Disk, je tu. */
window.SB_CFG={url:'https://zvlfbygqpuatvvejrpwq.supabase.co',key:'sb_publishable_2KIH1Kq5YmMsgp3lmIw5Wg_nRIOQliQ'};

const lsGet=(k,d=null)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const lsDel=(...ks)=>ks.forEach(k=>{try{localStorage.removeItem(k)}catch(e){}});

/* ---------- zlučovanie zmien z viacerých zariadení ---------- */
/* poradie kľúčov v jsonb sa môže líšiť, preto sa porovnáva zoradený zápis */
function btCanon(v){
  if(Array.isArray(v))return '['+v.map(x=>btCanon(x===undefined?null:x)).join(',')+']';
  if(v&&typeof v==='object')return '{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+btCanon(v[k])).join(',')+'}';
  return JSON.stringify(v===undefined?null:v);
}
const btSame=(a,b)=>btCanon(a)===btCanon(b);
/* base = posledný známy stav zo servera, mine = toto zariadenie, theirs = server teraz.
   add: v záznamoch čítania sa čísla (sekundy, počty) z oboch strán sčítajú */
function btMerge(base,mine,theirs,add){
  if(btSame(mine,theirs)||btSame(base,theirs))return mine;
  if(btSame(base,mine))return theirs;
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(obj(mine)&&obj(theirs)){
    const b=obj(base)?base:{},out={};
    for(const k of new Set([...Object.keys(theirs),...Object.keys(mine)])){
      const v=btMerge(b[k],mine[k],theirs[k],add);
      if(v!==undefined)out[k]=v;
    }
    return out;
  }
  if(Array.isArray(mine)&&Array.isArray(theirs)){
    const b=Array.isArray(base)?base:[];
    const ids=[...b,...mine,...theirs].every(x=>obj(x)&&x.id!=null);
    if(ids){
      const by=a=>new Map(a.map(x=>[x.id,x])),B=by(b),M=by(mine),S=by(theirs),out=[];
      for(const id of new Set([...mine,...theirs].map(x=>x.id))){
        const v=btMerge(B.get(id),M.get(id),S.get(id),add);
        if(v!==undefined)out.push(v);
      }
      return out;
    }
    /* polia bez id majú pevné pozície (počty prečítaní kapitol) alebo sú to zoznamy (prečítané kapitoly dňa) */
    if(mine.length===theirs.length&&mine.length===b.length&&[...mine,...theirs,...b].every(x=>typeof x==='number'))
      return mine.map((v,i)=>btMerge(b[i],v,theirs[i],add));
    const count=a=>{const m=new Map();a.forEach(x=>{const k=btCanon(x);m.set(k,(m.get(k)||0)+1)});return m};
    const cb=count(b),cm=count(mine),out=[],drop=new Map();
    for(const [k,n] of cb)drop.set(k,Math.max(0,n-(cm.get(k)||0)));
    for(const x of theirs){const k=btCanon(x),d=drop.get(k)||0;if(d)drop.set(k,d-1);else out.push(x)}
    for(const x of mine){const k=btCanon(x),n=cb.get(k)||0;if(n)cb.set(k,n-1);else out.push(x)}
    return out;
  }
  if(add&&typeof mine==='number'&&typeof theirs==='number')return Math.max(0,theirs+mine-(typeof base==='number'?base:0));
  return mine;
}
const btAdds=id=>id==='reads'||String(id).startsWith('log_');

/* ---------- AI: Gemini s vlastným kľúčom používateľa ---------- */
const btGeminiKey=()=>{try{return localStorage.getItem('bt-gemini-key')||''}catch(e){return ''}};
/* spoločný kľúč na serveri (funkcia gemini): pre ľudí bez vlastného kľúča; počet otázok vidí správca, obsah nie; kľúč do prehliadača nikdy nepríde */
const BT_AI_FN=()=>SB_CFG.url+'/functions/v1/gemini';
let btAiShared=false;
const btAiCheck=()=>fetch(BT_AI_FN()).then(r=>r.ok?r.json():{}).then(d=>{btAiShared=d.on===true}).catch(()=>{btAiShared=false});
/* AI je k dispozícii: vlastný kľúč má vždy prednosť pred spoločným */
const btAiReady=()=>!!btGeminiKey()||btAiShared;
const BT_AI_MSG={
  rate_limited:['Spoločná AI teraz narazila na limit Googlu. Skús to neskôr alebo si v Nastaveniach vlož vlastný kľúč.','Společná AI teď narazila na limit Googlu. Zkus to později nebo si v Nastavení vlož vlastní klíč.','The shared AI has hit a Google limit. Try later or add your own key in Settings.'],
  other:['Spoločná AI teraz neodpovedá. Skús to o chvíľu.','Společná AI teď neodpovídá. Zkus to za chvíli.','The shared AI is not answering right now. Try again shortly.']};
async function btSharedGemini(text){
  const fail=(code,to)=>{const m=BT_AI_MSG[code]||BT_AI_MSG.other,i=typeof li==='function'?li():0;try{toast(m[i])}catch(e){}throw Object.assign(new Error(m[0]),{code:to||'server_error'})};
  let r,d={};
  try{
    const ses=window.SB?(await window.SB.auth.getSession()).data.session:null;
    r=await fetch(BT_AI_FN(),{method:'POST',headers:{'Content-Type':'application/json',...(ses?{Authorization:'Bearer '+ses.access_token}:{})},body:JSON.stringify({prompt:text})});
    d=await r.json();
  }catch(e){return fail('other','network_error')}
  if(!r.ok){if(d.code==='off')btAiShared=false;return fail(d.code,d.code==='rate_limited'?'rate_limited':'server_error')}
  try{return JSON.parse(String(d.text).replace(/^\s*\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}\s*$/,''))}catch(e){return fail('other','invalid_json')}
}
function btGeminiAdapter(){
  const responseCache=new Map();
  return {async limits(){return{webSearch:false}},async json(prompt,opts={}){
    const text=String(prompt||'');
    const cacheKey=text;
    if(opts&&opts.cache&&responseCache.has(cacheKey))return responseCache.get(cacheKey);
    const key=btGeminiKey();
    if(!key){
      if(!btAiShared)await btAiCheck();
      if(!btAiShared)throw Object.assign(new Error('Chýba Gemini API kľúč.'),{code:'not_granted'});
      const result=await btSharedGemini(text);
      if(opts&&opts.cache)responseCache.set(cacheKey,result);
      return result;
    }
    const models=['gemini-3.5-flash-lite','gemini-3.8-flash'];
    let lastError=null,lastCode='api_error';
    for(const model of models){
      let response;
      try{
        response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
          method:'POST',
          headers:{'Content-Type':'application/json','x-goog-api-key':key},
          body:JSON.stringify({
            contents:[{role:'user',parts:[{text}]}],
            generationConfig:{responseMimeType:'application/json',temperature:0.25,maxOutputTokens:8192}
          })
        });
      }catch(e){
        lastError=new Error('Spojenie s Gemini zlyhalo: '+String(e&&e.message||e));
        lastCode='network_error';continue;
      }
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        const message=data?.error?.message||('HTTP '+response.status);
        lastError=new Error(model+' · HTTP '+response.status+' · '+message);
        if(response.status===401||/API_KEY_INVALID|API key not valid|invalid api key/i.test(message)){
          try{localStorage.removeItem('bt-gemini-key')}catch(e){}
          lastCode='invalid_key';break;
        }
        if(response.status===403){lastCode='permission_denied';break}
        if(response.status===429){lastCode='rate_limited';continue}
        if(response.status===404||response.status===503||response.status===500){
          lastCode=response.status===404?'model_unavailable':'server_error';continue;
        }
        lastCode='api_error';break;
      }
      const output=(data?.candidates?.[0]?.content?.parts||[]).map(x=>x.text||'').join('').trim();
      if(!output){
        const why=data?.promptFeedback?.blockReason||data?.candidates?.[0]?.finishReason||'Prázdna odpoveď';
        lastError=new Error(model+' · '+why);lastCode='empty_response';continue;
      }
      const clean=output.replace(/^\s*\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}\s*$/,'').trim();
      try{
        const result=JSON.parse(clean);
        if(opts&&opts.cache)responseCache.set(cacheKey,result);
        return result;
      }catch(e){
        lastError=new Error(model+' nevrátil platný JSON: '+output.slice(0,200));
        lastCode='invalid_json';
      }
    }
    const message=lastError?.message||'Gemini generovanie zlyhalo.';
    window.__btGeminiError=message;
    try{if(typeof toast==='function')toast('Gemini: '+message)}catch(e){}
    throw Object.assign(new Error(message),{code:lastCode});
  }};
}
/* náhrada za rozhranie claude.ai: sťahovanie súboru a AI */
window.claude={use:async function(n){
  if(n==='sample')return btGeminiAdapter();
  if(n==='downloads')return{save:async function(o){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([o.data],{type:'application/json'}));
    a.download=o.filename;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);
  }};
  throw Object.assign(new Error('unavailable'),{code:'unavailable'});
}};

/* ---------- texty prekladov: Supabase, uložené v zariadení (IndexedDB) ---------- */
const btIdb=()=>new Promise((res,rej)=>{
  const r=indexedDB.open('bible-tracker',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('translations',{keyPath:'code'});
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
});
async function btIdbDo(mode,fn){
  const db=await btIdb();
  try{return await new Promise((res,rej)=>{const r=fn(db.transaction('translations',mode).objectStore('translations'));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
  finally{db.close()}
}
async function btBibleRest(code,select){
  const r=await fetch(SB_CFG.url+'/rest/v1/bible_translations?code=eq.'+encodeURIComponent(code)+'&select='+select,{headers:{apikey:SB_CFG.key}});
  if(!r.ok)throw new Error('Preklad '+code.toUpperCase()+' sa nepodarilo načítať (HTTP '+r.status+').');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length!==1)throw new Error('Preklad '+code.toUpperCase()+' v databáze chýba.');
  return rows[0];
}
async function btBibleDownload(code){
  const row=await btBibleRest(code,'translation,payload,updated_at');
  const books=(row.payload?.books||[]).map(b=>({name:b.name,chapters:(b.chapters||[]).map(c=>({chapter:Number(c.number??c.chapter),verses:(c.verses||[]).map(v=>({verse:Number(v.number??v.verse),text:String(v.text??'')}))}))}));
  if(books.length!==66||books.some(b=>!b.name||!b.chapters.length||b.chapters.some(c=>!c.verses.length)))throw new Error('Preklad '+code.toUpperCase()+' je neúplný.');
  const rec={code,updated_at:row.updated_at,translation:row.translation||code.toUpperCase(),books,checked:Date.now()};
  btIdbDo('readwrite',s=>s.put(rec)).catch(()=>{});
  return rec;
}
const BT_BIBLE={};
/* uložený text sa použije hneď; raz za deň sa na pozadí overí, či v databáze nie je novší (použije sa pri ďalšom otvorení) */
function btBible(code){
  return BT_BIBLE[code]||(BT_BIBLE[code]=(async()=>{
    const have=await btIdbDo('readonly',s=>s.get(code)).catch(()=>null);
    if(!have)return btBibleDownload(code);
    if(Date.now()-(have.checked||0)>864e5)(async()=>{
      const m=await btBibleRest(code,'updated_at');
      if(m.updated_at!==have.updated_at)await btBibleDownload(code);
      else await btIdbDo('readwrite',s=>s.put({...have,checked:Date.now()}));
    })().catch(()=>{});
    return have;
  })().catch(e=>{delete BT_BIBLE[code];throw e}));
}

/* ---------- prihlásenie ---------- */
function sbErr(e){
  const m=String((e&&e.message)||e||'');
  if(/invalid login credentials/i.test(m))return 'Nesprávny e-mail alebo heslo.';
  if(/already registered|already been registered/i.test(m))return 'Tento e-mail už má účet – prihlás sa.';
  if(/failed to fetch|networkerror|load failed/i.test(m))return 'Nepodarilo sa pripojiť k službe. Skontroluj internet.';
  if(/email not confirmed/i.test(m))return 'E-mail ešte nie je potvrdený. Skontroluj schránku.';
  if(/password/i.test(m)&&/6/.test(m))return 'Heslo musí mať aspoň 6 znakov.';
  return m||'Niečo sa pokazilo.';
}

function sbAuthScreen(sb){
  return new Promise(function(resolve){
    try{splashHide()}catch(e){}
    try{bootDone()}catch(e){}
    const o=document.createElement('div');o.id='sbauth';
    o.style.cssText='position:fixed;inset:0;z-index:2147483000;overflow:auto;background:var(--bg,#0b0d12);color:var(--fg,#f2f2f7);display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font-family:inherit';
    let mode='in';
    const inp='width:100%;box-sizing:border-box;padding:14px;border-radius:12px;border:1px solid rgba(128,128,128,.4);background:var(--card,#161922);color:inherit;font-size:16px;margin-top:10px';
    const pri='width:100%;padding:14px;border-radius:12px;border:0;font-size:16px;font-weight:700;margin-top:14px;background:var(--acc,#ff9f0a);color:var(--ink,#000)';
    const lnk='background:none;border:0;color:inherit;width:100%;padding:8px;font-size:15px;margin-top:8px';
    function q(s){return o.querySelector(s)}
    function draw(msg,ok){
      o.innerHTML='<div style="width:100%;max-width:380px">'
        +'<h1 style="font-size:26px;margin:0 0 6px">Bible Tracker</h1>'
        +'<p style="margin:0 0 14px;opacity:.7">'+(mode==='in'?'Prihlás sa, aby sa ti synchronizovali dáta a skupiny.':'Vytvor si účet pre synchronizáciu a skupiny.')+'</p>'
        +(mode==='up'?'<input id="sba-n" placeholder="Meno (uvidia ťa ostatní v skupine)" maxlength="30" autocomplete="name" style="'+inp+'">':'')
        +'<input id="sba-e" type="email" placeholder="E-mail" autocomplete="email" style="'+inp+'">'
        +'<input id="sba-p" type="password" placeholder="Heslo (min. 6 znakov)" autocomplete="'+(mode==='in'?'current-password':'new-password')+'" style="'+inp+'">'
        +'<div id="sba-m" style="min-height:20px;margin-top:10px;font-size:14px"></div>'
        +'<button id="sba-go" style="'+pri+'">'+(mode==='in'?'Prihlásiť sa':'Vytvoriť účet')+'</button>'
        +(mode==='in'?'<button id="sba-google" style="'+pri+';margin-top:8px;background:#fff;color:#202124;display:flex;align-items:center;justify-content:center;gap:10px"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48" style="flex:none"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Pokračovať cez Google</span></button>':'')
        +'<button id="sba-sw" style="'+lnk+';opacity:.85;text-decoration:underline">'+(mode==='in'?'Nemám účet – vytvoriť':'Už mám účet – prihlásiť')+'</button>'
        +'<button id="sba-loc" style="'+lnk+';opacity:.55;font-size:14px">Pokračovať bez účtu (len v tomto zariadení, bez skupín)</button>'
        +'</div>';
      const m=q('#sba-m');m.textContent=msg||'';m.style.color=ok?'inherit':'#ff453a';
      q('#sba-sw').onclick=function(){mode=mode==='in'?'up':'in';draw()};
      q('#sba-loc').onclick=function(){try{localStorage.setItem('bt-local','1')}catch(e){}o.remove();resolve(null)};
      q('#sba-go').onclick=go;
      const googleButton=q('#sba-google');
      if(googleButton)googleButton.onclick=async function(){
        if(BT_FRAMED){
          const m=q('#sba-m');m.style.color='inherit';m.textContent='Dokonči prihlásenie v malom okne.';
          const pop=window.open(location.origin+location.pathname+'?embed=auth','bt-embed-auth','width=480,height=640');
          if(!pop){m.style.color='#ff453a';m.textContent='Prehliadač zablokoval okno. Povoľ vyskakovacie okná.';return}
          const got=async e=>{
            if(e.origin!==location.origin||e.source!==pop||!e.data||e.data.type!=='bt-embed-session')return;
            window.removeEventListener('message',got);
            const r=await sb.auth.setSession({access_token:e.data.access_token,refresh_token:e.data.refresh_token});
            if(r.error){m.style.color='#ff453a';m.textContent=sbErr(r.error);return}
            o.remove();resolve(r.data.session);
          };
          window.addEventListener('message',got);return;
        }
        googleButton.disabled=true;const m=q('#sba-m');m.style.color='inherit';m.textContent='Presmerovanie na Google…';
        try{const result=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});if(result.error)throw result.error;}
        catch(error){m.style.color='#ff453a';m.textContent=sbErr(error);googleButton.disabled=false;}
      };
      o.querySelectorAll('input').forEach(function(i){i.onkeydown=function(ev){if(ev.key==='Enter')go()}});
    }
    async function go(){
      const email=q('#sba-e').value.trim(),password=q('#sba-p').value,name=mode==='up'?q('#sba-n').value.trim():'';
      const m=q('#sba-m'),b=q('#sba-go');
      if(!email||password.length<6){m.style.color='#ff453a';m.textContent='Zadaj e-mail a heslo (aspoň 6 znakov).';return}
      b.disabled=true;b.textContent='Chvíľu…';m.textContent='';
      try{
        const r=mode==='up'
          ?await sb.auth.signUp({email:email,password:password,options:{data:{name:name||email.split('@')[0]}}})
          :await sb.auth.signInWithPassword({email:email,password:password});
        if(r.error)throw r.error;
        if(r.data&&r.data.session){o.remove();resolve(r.data.session);return}
        mode='in';draw('Účet je vytvorený. Potvrď e-mail (odkaz v schránke) a potom sa prihlás.',true);return;
      }catch(e){m.style.color='#ff453a';m.textContent=sbErr(e)}
      b.disabled=false;b.textContent=mode==='in'?'Prihlásiť sa':'Vytvoriť účet';
    }
    draw();document.body.appendChild(o);
  });
}

/* Prihlásenie cez Google sa vždy vracia na hlavnú adresu, takže na starej adrese by sa nikdy neuložilo.
   Neprihlásený používateľ sa preto zo starej adresy presunie na hlavnú, kde prihlásenie zostáva. */
const BT_HOME='https://bible-tracker-bible-tracker.vercel.app/',BT_OLD_HOST='bible-tracker-tau-two.vercel.app';
const btMustMove=()=>location.hostname===BT_OLD_HOST&&navigator.onLine&&!lsGet('bt-pending',[]).length;
function btMove(){
  try{splashHide()}catch(e){}
  try{bootDone()}catch(e){}
  const o=document.createElement('div');o.id='btmove';
  o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:var(--bg,#0b0d12);color:var(--fg,#f2f2f7);display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;text-align:center';
  o.innerHTML='<div style="max-width:380px"><h1 style="font-size:26px;margin:0 0 10px">Bible Tracker</h1><p style="margin:0 0 18px;opacity:.75">Aplikácia má novú adresu. Otvor ju a pridaj si ju na plochu odtiaľ, prihlásenie ti potom zostane. Túto starú ikonu môžeš odstrániť.</p>'
    +'<a href="'+BT_HOME+'" style="display:block;padding:14px;border-radius:12px;font-weight:700;background:var(--acc,#ff9f0a);color:var(--ink,#000);text-decoration:none">Otvoriť Bible Tracker</a></div>';
  document.body.appendChild(o);
  location.replace(BT_HOME);
  return new Promise(()=>{});
}

/* ---------- vloženie do LifeOSu ----------
   ?embed=app: celá appka v rámci (bez jazyka a vzhľadu), ?embed=settings: iba začiatok dňa a záloha,
   ?embed=auth: malé okno s Google prihlásením, lebo Google sa v rámci nedá zobraziť. */
const BT_FRAMED=window.parent!==window;
const BT_EMBED=BT_FRAMED?new URLSearchParams(location.search).get('embed'):null;
const BT_POPUP=!BT_FRAMED&&(()=>{try{
  if(window.opener&&new URLSearchParams(location.search).get('embed')==='auth')sessionStorage.setItem('bt-embed-auth','1');
  return sessionStorage.getItem('bt-embed-auth')==='1';
}catch(e){return false}})();
/* okno má vlastné krátkodobé prihlásenie, takže prihlásenie samostatnej appky ostane, ako je;
   výsledok dostane iba rámec z tej istej adresy */
async function btPopupAuth(){
  try{splashHide()}catch(e){}
  try{bootDone()}catch(e){}
  const o=document.createElement('div');
  o.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#0b0d12;color:#f2f2f7;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center';
  o.textContent='Prihlasujem cez Google…';document.body.appendChild(o);
  const sb=window.supabase.createClient(SB_CFG.url,SB_CFG.key,{auth:{storage:sessionStorage,storageKey:'bt-embed',persistSession:true,detectSessionInUrl:true}});
  const {data}=await sb.auth.getSession(),s=data&&data.session;
  if(s&&window.opener){
    window.opener.postMessage({type:'bt-embed-session',access_token:s.access_token,refresh_token:s.refresh_token},location.origin);
    sessionStorage.removeItem('bt-embed');sessionStorage.removeItem('bt-embed-auth');window.close();
  }else if(!s&&!/[#?&](error|code|access_token)=/.test(location.hash+location.search)){
    await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
  }else o.textContent='Prihlásenie sa nepodarilo. Zavri toto okno a skús to znova.';
  return new Promise(()=>{});
}
/* prehliadač v rámci z inej adresy potláča confirm() a prompt(), preto vlastné okienko */
function btAsk(text,value){
  const input=value!==undefined;
  if(!BT_FRAMED)return Promise.resolve(input?window.prompt(text,value):window.confirm(text));
  return new Promise(done=>{
    const d=document.createElement('dialog');
    d.style.cssText='max-width:360px;width:calc(100% - 40px);border:0;border-radius:18px;padding:18px;background:var(--card,#161922);color:var(--fg,#f2f2f7)';
    d.innerHTML='<form method="dialog"><p style="margin:0 0 12px"></p>'+(input?'<input style="width:100%;box-sizing:border-box">':'')
      +'<div style="display:flex;gap:8px;margin-top:12px"><button value="no" style="flex:1">Zrušiť</button><button value="ok" class="pri" style="flex:1">OK</button></div></form>';
    d.querySelector('p').textContent=text;
    const i=d.querySelector('input');if(i)i.value=value;
    d.addEventListener('close',()=>{const ok=d.returnValue==='ok';d.remove();done(input?(ok?i.value:null):ok)});
    document.body.appendChild(d);d.showModal();
  });
}

/* V rámci LifeOSu je úložisko appky na iPade a v Safari len dočasné (cudzia adresa v rámci) a prihlásenie by sa
   po zatvorení stratilo. Preto ho rámec odkladá do LifeOSu. Najprv sa rámcu pošle iba pozdrav bez údajov; ďalej sa
   posiela len tomu, koho adresa sedí s odtlačkom (adresa LifeOSu v tomto verejnom kóde nie je). Inak ostáva
   úložisko appky ako doteraz. */
const BT_HOST_HASH='b54013d5a5ee350a3b17511d5106642c128d3686fa23488f89ea1e8c8a74a3d9';
const btHash=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
function btHostStorage(){
  const wait=new Map();let n=0,host=null,found;
  const hello=new Promise(done=>{found=done;setTimeout(()=>done(null),2000)});
  window.addEventListener('message',async e=>{
    const d=e.data;if(e.source!==window.parent||!d||d.type!=='bt-store-result')return;
    if(!host){if(await btHash(e.origin)!==BT_HOST_HASH)return;host=e.origin;found(host)}
    if(e.origin!==host)return;
    const done=wait.get(d.n);if(done){wait.delete(d.n);done(d)}
  });
  window.parent.postMessage({type:'bt-store',n:0,op:'hello'},'*');
  const ask=async(op,key,value)=>{
    if(!await hello)return null;
    return new Promise(done=>{
      const id=++n,timer=setTimeout(()=>{wait.delete(id);done(null)},2000);
      wait.set(id,d=>{clearTimeout(timer);done(d)});
      window.parent.postMessage({type:'bt-store',n:id,op,key,value},host);
    });
  };
  const own={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},
    set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
  return{
    getItem:async k=>{const r=await ask('get',k);if(r&&r.value!=null)return r.value;const v=own.get(k);if(r&&v!=null)await ask('set',k,v);return v},
    setItem:async(k,v)=>{own.set(k,v);await ask('set',k,v)},
    removeItem:async k=>{own.del(k);await ask('remove',k)}
  };
}

/* vráti {db,id}; null = používateľ chce pokračovať bez účtu.
   Bez internetu sa použije naposledy prihlásený používateľ, aby aplikácia fungovala z údajov v zariadení */
async function sbConnect(){
  if(BT_POPUP)return btPopupAuth();
  const sb=window.supabase.createClient(SB_CFG.url,SB_CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,
    ...(BT_FRAMED?{storage:btHostStorage()}:{})}});
  window.SB=sb;
  sb.auth.onAuthStateChange(function(ev){if(ev==='SIGNED_OUT'&&!window.__sbOut)location.reload()});
  const last=lsGet('bt-user');
  const g=await sb.auth.getSession();
  let session=g.data&&g.data.session;
  if(!session&&last&&(!navigator.onLine||(g.error&&(g.error.name==='AuthRetryableFetchError'||!g.error.status))))
    return{db:sbMakeDB(sb,last.id,last.name),id:last.id};
  if(!session&&localStorage.getItem('bt-local')==='1')return null;
  if(!session&&btMustMove())return btMove();
  if(!session)session=await sbAuthScreen(sb);
  if(!session)return null;
  const name=(session.user.user_metadata&&session.user.user_metadata.name)||'';
  lsSet('bt-user',{id:session.user.id,name});
  return{db:sbMakeDB(sb,session.user.id,name),id:session.user.id};
}
window.sbSignOut=async function(){
  if(lsGet('bt-pending',[]).length&&!await btAsk('Niektoré zmeny ešte nie sú odoslané a odhlásením sa stratia. Odhlásiť sa?'))return;
  window.__sbOut=true;
  try{await remForget()}catch(e){}
  try{await window.SB.auth.signOut({scope:'local'})}catch(e){}
  lsDel('bt-cache','bt-cache-uid','bt-pending','bt-base','bt-user','bt-local');
  location.reload();
};
window.sbSignIn=function(){lsDel('bt-local');location.reload()};

/* ---------- databáza ---------- */
function sbMakeDB(sb,uid,name){
  const ok=r=>{if(r&&r.error)throw r.error;return r?r.data:null};
  async function membersOf(gid){
    const m={};(ok(await sb.from('group_members').select('user_id,name').eq('group_id',gid))||[]).forEach(x=>{m[x.user_id]=x.name||'—'});return m;
  }
  function groupDoc(gid){
    return{
      async get(){
        const g=ok(await sb.from('groups').select('*').eq('id',gid).maybeSingle());
        if(!g)return{exists:false,id:gid,data:()=>undefined};
        const d={name:g.name,code:g.invite_code,exp:g.exp||null,owner:g.owner_id,since:g.since||null,plan:g.plan||null,
          quiz:g.quiz||null,quizLog:g.quiz_log||[],prayers:g.prayers||[],dash:g.dash||[],members:await membersOf(gid)};
        return{exists:true,id:gid,data:()=>d};
      },
      /* zakladateľa pridá medzi členov databáza (trigger), tu sa len doplní jeho meno */
      async create(d){
        ok(await sb.from('groups').insert({id:gid,name:d.name,invite_code:d.code,owner_id:uid}));
        ok(await sb.from('group_members').update({name:d.userName||name||'—'}).eq('group_id',gid).eq('user_id',uid));
      },
      async update(patch){
        const cols={};
        for(const k of ['plan','quiz','prayers','dash','exp','since'])if(k in patch)cols[k]=patch[k]||null;
        for(const k of ['prayers','dash'])if(k in cols)cols[k]=cols[k]||[];
        if('quizLog' in patch)cols.quiz_log=patch.quizLog||[];
        if('name' in patch)ok(await sb.rpc('rename_group',{p_group_id:gid,p_name:patch.name}));
        if(Object.keys(cols).length){
          const r=ok(await sb.from('groups').update(cols).eq('id',gid).select('id'));
          if(!r||!r.length)throw Object.assign(new Error('not saved'),{code:'denied'});
        }
      }
    };
  }
  function summaryDoc(id){
    return{
      async set(d){ok(await sb.from('summaries').upsert({user_id:uid,data:d,updated_at:new Date().toISOString()}))},
      async delete(){ok(await sb.from('summaries').delete().eq('user_id',uid))}
    };
  }
  const row=id=>sb.from('user_docs').select('data').eq('user_id',uid).eq('doc_id',id).maybeSingle();
  return{
    async joinGroup(code,userName){
      const gid=ok(await sb.rpc('join_group',{p_invite_code:code}));
      if(gid)ok(await sb.from('group_members').update({name:userName||name||'—'}).eq('group_id',gid).eq('user_id',uid));
      return gid;
    },
    async leaveGroup(gid){ok(await sb.rpc('leave_group',{p_group_id:gid}))},
    /* súhrny všetkých členov jedným dotazom */
    async summaries(ids){
      const m={};if(!ids.length)return m;
      (ok(await sb.from('summaries').select('user_id,data').in('user_id',ids))||[]).forEach(x=>{m[x.user_id]=x.data});return m;
    },
    doc(path){
      const p=path.split('/');
      if(p[0]==='groups'&&p.length===2)return groupDoc(p[1]);
      if(p[0]==='summaries'&&p[1]===uid)return summaryDoc(uid);
      throw new Error('unsupported path '+path);
    },
    /* osobné dokumenty */
    async loadDocs(){
      const map={};(ok(await sb.from('user_docs').select('doc_id,data').eq('user_id',uid))||[]).forEach(x=>{map[x.doc_id]=x.data});
      if(name&&!map.meta?.userName)map.meta={...(map.meta||{}),userName:name};
      return map;
    },
    /* zápis so zlúčením: vráti stav, ktorý je po zápise na serveri */
    async saveDoc(id,base,mine){
      if(mine===undefined){ok(await sb.from('user_docs').delete().eq('user_id',uid).eq('doc_id',id));return undefined}
      const cur=ok(await row(id)),out=cur?btMerge(base,mine,cur.data,btAdds(id)):mine;
      ok(await sb.from('user_docs').upsert({user_id:uid,doc_id:id,data:out,updated_at:new Date().toISOString()}));
      return out;
    }
  };
}

if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
