/* Doplnky aplikácie: obrázky na zdieľanie, obnovenie série, čítanie nahlas, diktovanie, opakovanie veršov,
   pripomienka, náhľady vzhľadov a karta skupiny. Funkcie používajú pomôcky z index.html (t, ic, esc, show, docs…). */

/* ---------- vzhľady ---------- */
/* kľúč, názov, farby náhľadu [pozadie, karta, text, obrys] pre tmavé a svetlé prevedenie */
const LOOKS=[
  ['soft','Soft',['#1c1d21','#2c2e35','#f4f4f6'],['#e9ecf2','#f4f6fa','#1d2230']],
  ['classic','Klasický',['#000','#1c1c1e','#f2f2f7'],['#f4f4f6','#ffffff','#111114']],
  ['paper','Papier',['#241d15','#33291e','#f3e9d8'],['#f5efe2','#fffdf6','#2d2318']],
  ['forest','Les',['#0c1a13','#16291f','#e9f3ec'],['#eef5ef','#ffffff','#14261b']],
  ['pastel','Pastel',['#1f1a2e','#2a2440','#f3e9ff'],['#fdf1f6','#ffffff','#4a3550']],
  ['comic','Komiks',['#1b1440','#2a2160','#fffbe8'],['#bfe6ff','#ffffff','#141414']],
  ['glass','Sklo',['linear-gradient(135deg,#7a2ff0,#111534 45%,#0aa5c9)','rgba(255,255,255,.18)','#f5f6ff'],['linear-gradient(135deg,#c9b2ff,#e9eefc 45%,#9fe4f5)','rgba(255,255,255,.75)','#1c2145']],
  ['notebook','Zošit',['repeating-linear-gradient(#20382f 0 9px,#3a5449 9px 10px)','#28443a','#f4f6ee'],['repeating-linear-gradient(#fdfcf5 0 9px,#c9d9ee 9px 10px)','#fffef9','#1d3370']],
  ['stained','Vitráž',['linear-gradient(120deg,#5b1f3a,#0c0b14 50%,#1f3a6b)','#191726','#f8f1df'],['linear-gradient(120deg,#e7b9b0,#ebe3d0 50%,#b5c6e6)','#fbf6ea','#2a2036']],
  ['blueprint','Výkres',['repeating-linear-gradient(90deg,transparent 0 9px,rgba(255,255,255,.14) 9px 10px),repeating-linear-gradient(#0f3f86 0 9px,#2a5698 9px 10px)','#12478f','#f1f7ff'],['repeating-linear-gradient(90deg,transparent 0 9px,rgba(18,63,134,.14) 9px 10px),repeating-linear-gradient(#f4f8fd 0 9px,#d5e1f2 9px 10px)','#ffffff','#123f86']]
];
/* odstránené vzhľady: kto ich mal zvolené, prejde na Soft (Mramor bol svetlý, tak ostane svetlý) */
function lookFix(m){
  if(!m.look||LOOKS.some(x=>x[0]===m.look))return m;
  if(m.look==='marble'&&!m.mode)m.mode='light';
  m.look='soft';return m;
}
function lookPicker(m){
  const cur=m.look||'soft';
  return `<div class="lookpv">${LOOKS.map(([k,name,dk,lt])=>{
    const light=(m.mode||(LIGHTLOOKS.includes(k)?'light':'dark'))==='light',[bg,card,fg]=light?lt:dk;
    return `<button class="${cur===k?'on':''}" data-a="look" data-v="${k}" aria-pressed="${cur===k}" aria-label="${name}"><span class="pv pv-${k}" style="background:${bg};--pc:${card};--pf:${fg}" aria-hidden="true"><i class="pv-t"></i><i class="pv-r"></i><i class="pv-c"><b></b><b></b></i><i class="pv-b"></i></span><span class="pv-n">${name}</span></button>`}).join('')}</div>`;
}
/* tmavší odtieň zvolenej farby pre text na svetlom pozadí (pomer kontrastu aspoň 4,6 : 1) */
const cxRgb=h=>{h=String(h).trim().replace('#','');if(h.length===3)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0)};
const cxLum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const cxRatio=(a,b)=>{const x=cxLum(a),y=cxLum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
function cxDark(hex,bg,min=4.6){let c=cxRgb(hex);const b=cxRgb(bg);for(let i=0;i<60&&cxRatio(c,b)<min;i++)c=c.map(v=>v*.95);return '#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('')}
let cxKey='',cxBg='',cxMin=4.6;
/* ľubovoľná farba ako čitateľný text v práve zvolenom vzhľade */
const inkCol=c=>cxBg?cxDark(c,cxBg,cxMin):c;
function accText(root,color,light,look){
  const k=[color,light,look].join();if(k===cxKey)return;cxKey=k;
  const st=root.style;cxBg='';
  if(!light){for(const [n,c] of [['--acct',color],['--redt','#ff453a'],['--yelt','#ffd60a'],['--grnt','#30d158'],['--orat','#ff8c1a']])st.setProperty(n,c);return}
  const cs=getComputedStyle(root),bg=['--card2','--bg','--card','--soft'].map(n=>cs.getPropertyValue(n).trim()).filter(x=>/^#[0-9a-f]{3,6}$/i.test(x)).sort((a,b)=>cxLum(cxRgb(a))-cxLum(cxRgb(b)))[0]||'#eceef2';
  /* vitráž má farebné sklá, text na nich potrebuje väčší rozdiel */
  cxBg=bg;cxMin=look==='stained'?6.4:4.6;
  for(const [n,c] of [['--acct',color],['--redt','#ff453a'],['--yelt','#e0a800'],['--grnt','#30d158'],['--orat','#ff8c1a']])st.setProperty(n,inkCol(c));
}

/* ---------- séria: obnovenie raz za mesiac ---------- */
const FIX_MAX=3;
const fixDays=()=>new Set(Object.values(docs.meta?.fix||{}).flat());
/* ponuka: predchádzajúca séria aspoň 2 dni, vynechané najviac 3 dni, tento mesiac ešte bez obnovenia */
function streakOffer(){
  const m=meta(),mo=day().slice(0,7);if(m.streaks===false||m.fix?.[mo])return null;
  const {on}=streaks(),fx=fixDays(),has=i=>on.has(day(i))||fx.has(day(i));
  let i=on.has(day())?0:-1,fresh=0;while(has(i)){if(on.has(day(i)))fresh++;i--}
  const gap=[];while(gap.length<=FIX_MAX&&!has(i)){gap.push(day(i));i--}
  if(gap.length>FIX_MAX||fresh>3)return null;
  let old=0;while(has(i)){if(on.has(day(i)))old++;i--}
  if(old<2||m.fixNo===gap[0])return null;
  return {gap,old,total:old+fresh};
}
function streakCard(){
  const o=streakOffer();if(!o)return '';
  return `<section class="card fixcard" style="margin-top:10px"><div class="row" style="gap:12px;align-items:center">${acc('flame')}<div class="grow"><b>Séria sa prerušila</b><div class="mut small">${xlt('Bola dlhá')} ${o.old} ${pl('day',o.old)}. ${xlt('Raz za mesiac ju môžeš obnoviť.')}</div></div></div><div class="row" style="gap:8px;margin-top:10px"><button data-x="fixno" data-v="${o.gap[0]}" style="flex:1">Teraz nie</button><button class="pri" data-x="fixyes" style="flex:1">Obnoviť sériu</button></div></section>`;
}

/* ---------- obrázky na zdieľanie ---------- */
const VPHOTOS=16;
const vPhoto=n=>'img/verse/'+pad(((n%VPHOTOS)+VPHOTOS)%VPHOTOS+1)+'.webp';
const vDayNo=()=>Math.round(parse(day()).getTime()/864e5);
const cImgs={};
function cImg(src){return cImgs[src]||(cImgs[src]=new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>{delete cImgs[src];no(new Error('image'))};i.src=src}))}
function cCover(x,img,w,h){const k=Math.max(w/img.width,h/img.height),iw=img.width*k,ih=img.height*k;x.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih)}
function cWrap(x,text,max){const out=[];let l='';for(const w of text.split(/\s+/)){const n=l?l+' '+w:w;if(l&&x.measureText(n).width>max){out.push(l);l=w}else l=n}if(l)out.push(l);return out}
/* najväčšie písmo, pri ktorom sa text zmestí na šírku aj výšku */
function cFit(x,text,font,max,maxH,from,to,lh){for(let s=from;;s-=2){x.font=font(s);const L=cWrap(x,text,max);if(s<=to||(L.length*s*lh<=maxH&&L.every(l=>x.measureText(l).width<=max)))return {s,L}}}
const cFonts=()=>Promise.all(['italic 400 60px "Playfair Display"','700 60px Play'].map(f=>document.fonts.load(f,'Aáľščťžý').catch(()=>{}))).catch(()=>{});
const cBlob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.92));
async function verseCanvas(photo,ref,txt,tr,square){
  const w=1080,h=square?1080:1920,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  const [img]=await Promise.all([cImg(vPhoto(photo)),cFonts()]);
  cCover(x,img,w,h);
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,.16)');g.addColorStop(.5,'rgba(0,0,0,.4)');g.addColorStop(1,'rgba(0,0,0,.5)');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#fff';x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=22;x.shadowOffsetY=3;
  const f=s=>`italic 400 ${s}px "Playfair Display",Georgia,serif`,{s,L}=cFit(x,'„'+txt+'“',f,w-190,h*.56,square?82:92,40,1.32);
  const block=L.length*s*1.32+130;let y=(h-block)/2+s;
  x.font=f(s);for(const l of L){x.fillText(l,w/2,y);y+=s*1.32}
  x.shadowBlur=8;x.fillStyle=PICK[meta().color]||COLORS.orange;x.fillRect(w/2-46,y-s*.4,92,6);
  x.fillStyle='#fff';x.font='700 40px Play,Arial,sans-serif';x.fillText(ref+(tr?'  ·  '+tr.toUpperCase():''),w/2,y+s*.1+56);
  x.globalAlpha=.8;x.font='400 28px Play,Arial,sans-serif';x.fillText('Bible Tracker',w/2,h-(square?46:110));x.globalAlpha=1;
  return c;
}
/* súhrn roka z denníka čítania */
function yearStats(yr){
  const days=allDays().filter(([d])=>d.startsWith(yr)),on=days.filter(([,x])=>total(x)>0||x.ch.length).map(([d])=>d).sort();
  const fx=fixDays(),by={};let chapters=0,sec=0;const months=Array(12).fill(0);
  days.forEach(([d,x])=>{chapters+=x.ch.length;sec+=total(x);months[+d.slice(5,7)-1]+=x.ch.length;x.ch.forEach(([i])=>{by[i]=(by[i]||0)+1})});
  let best=0,run=0,last=null;
  for(const d of [...new Set([...on,...[...fx].filter(d=>d.startsWith(yr))])].sort()){const next=last&&Math.round((parse(d)-parse(last))/864e5)===1;run=next?run:0;if(on.includes(d))run++;best=Math.max(best,run);last=d}
  const fav=Object.entries(by).sort((a,b)=>b[1]-a[1])[0];
  return {yr,days:on.length,chapters,sec,months,best,books:bibleCompletions(true).filter(([d])=>d.startsWith(yr)).length,
    fav:fav?[bn(+fav[0]),fav[1]]:null,verses:memAll().filter(x=>x.done&&x.doneAt&&String(new Date(x.doneAt).getFullYear())===yr).length,lit:doneBooks().filter(b=>(b.d||'').startsWith(yr)).length};
}
async function yearCanvas(S){
  const w=1080,h=1350,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),A=PICK[meta().color]||COLORS.orange;
  const [img]=await Promise.all([cImg(vPhoto(5)),cFonts()]);cCover(x,img,w,h);
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(6,10,20,.45)');g.addColorStop(.45,'rgba(6,10,20,.72)');g.addColorStop(1,'rgba(6,10,20,.9)');x.fillStyle=g;x.fillRect(0,0,w,h);
  const P=70,T=s=>xlt(s),pf=s=>`italic 400 ${s}px "Playfair Display",Georgia,serif`,sf=(s,b)=>`${b?700:400} ${s}px Play,Arial,sans-serif`;
  x.textAlign='left';x.fillStyle='#fff';x.font=pf(58);x.fillText(T('Môj rok s Bibliou'),P,130);
  x.font=sf(190,1);x.fillStyle=A;x.fillText(S.yr,P-8,305);
  const tiles=[[nf(S.chapters),pl('chapter',S.chapters)],[nf(S.days),T('dní s Bibliou')],...(meta().noTime?[]:[[fmt(S.sec),T('času s Bohom')]]),[nf(S.best),T('dní v rade najviac')],[nf(S.books),T('celých kníh Biblie')],[nf(S.verses),T('naučených veršov')],...(meta().noTime?[[nf(S.lit),T('duchovných kníh')]]:[])];
  const gw=(w-2*P-2*24)/3,gh=170;
  tiles.slice(0,6).forEach(([v,l],i)=>{const X=P+(i%3)*(gw+24),Y=365+Math.floor(i/3)*(gh+24);x.fillStyle='rgba(255,255,255,.12)';x.beginPath();x.roundRect(X,Y,gw,gh,28);x.fill();x.fillStyle='#fff';let s=64;do{x.font=sf(s,1);s-=2}while(x.measureText(v).width>gw-44);x.fillText(v,X+22,Y+88);x.globalAlpha=.85;s=27;do{x.font=sf(s);s--}while(x.measureText(l).width>gw-40);x.fillText(l,X+22,Y+134);x.globalAlpha=1});
  let Y=365+2*(gh+24)+50;
  if(S.fav){x.fillStyle='#fff';x.globalAlpha=.85;x.font=sf(28);x.fillText(T('Najčítanejšia kniha'),P,Y);x.globalAlpha=1;let s=62;do{x.font=pf(s);s-=2}while(x.measureText(S.fav[0]).width>w-2*P-260);x.fillText(S.fav[0],P,Y+68);x.font=sf(32,1);x.fillStyle=A;x.textAlign='right';x.fillText(nf(S.fav[1])+' '+pl('chapter',S.fav[1]),w-P,Y+66);x.textAlign='left'}
  Y+=125;const bw=(w-2*P)/12,mx=Math.max(1,...S.months),bh=190;x.fillStyle='#fff';x.globalAlpha=.85;x.font=sf(28);x.fillText(T('Prečítané kapitoly po mesiacoch'),P,Y);x.globalAlpha=1;
  S.months.forEach((n,i)=>{const H=Math.max(6,n/mx*(bh-50)),X=P+i*bw+6,B=Y+bh+10;x.fillStyle=n?A:'rgba(255,255,255,.22)';x.beginPath();x.roundRect(X,B-H,bw-12,H,8);x.fill();x.fillStyle='#fff';x.globalAlpha=.8;x.font=sf(24);x.textAlign='center';x.fillText(String(i+1),X+(bw-12)/2,B+34);x.globalAlpha=1;if(n){x.font=sf(22,1);x.fillText(nf(n),X+(bw-12)/2,B-H-10)}});
  x.textAlign='center';x.globalAlpha=.8;x.font=sf(28);x.fillText('Bible Tracker',w/2,h-36);x.globalAlpha=1;
  return c;
}
let shBlob=null,shUrl='',shName='',shSeq=0;
const shCan=()=>{try{return !!navigator.canShare&&navigator.canShare({files:[new File([new Blob(['x'],{type:'image/jpeg'})],'a.jpg',{type:'image/jpeg'})]})}catch(e){return false}};
/* okno s náhľadom obrázka; tlačidlá sú živé až po jeho nakreslení */
function shShow(title,extra){
  show(top_(title,'share')+`<div class="shbox"><div class="shprev" role="status"><span class="thinkdots"><i></i><i></i><i></i></span></div>${extra||''}<div class="row" style="gap:8px;margin-top:12px"><button data-x="shsave" disabled style="flex:1">Stiahnuť</button>${shCan()?'<button class="pri" data-x="shsend" disabled style="flex:1">Zdieľať</button>':''}</div></div>`);
}
async function shDraw(make,name,alt){
  const n=++shSeq;shBlob=null;
  try{
    const b=await cBlob(await make());if(n!==shSeq||!b)return;
    shBlob=b;shName=name;URL.revokeObjectURL(shUrl);shUrl=URL.createObjectURL(b);
    const p=sheet.querySelector('.shprev');if(!p)return;p.innerHTML='';const i=new Image();i.src=shUrl;i.alt=alt;p.append(i);
    sheet.querySelectorAll('[data-x="shsave"],[data-x="shsend"]').forEach(b=>b.disabled=false);
  }catch(e){console.error(e);const p=sheet.querySelector('.shprev');if(n===shSeq&&p)p.textContent=xlt('Obrázok sa nepodarilo pripraviť. Skontroluj internet.')}
}
function vodShare(){
  const V=dailyVerse();if(!V.txt)return;
  const s=ui.vsh||(ui.vsh={n:vDayNo(),sq:false});
  shShow('Verš dňa',`<div class="chips eq" style="margin-top:12px">${[[0,'Na výšku'],[1,'Štvorec']].map(([v,l])=>`<button class="${+s.sq===v?'on':''}" data-x="vsq" data-v="${v}" aria-pressed="${+s.sq===v}">${l}</button>`).join('')}</div><button data-x="vnext" style="width:100%;margin-top:8px">Iná fotografia</button>`);
  shDraw(()=>verseCanvas(s.n,V.ref,V.txt,V.tr,s.sq),'vers-'+day()+'.jpg',V.ref+': '+V.txt);
}
function yearShare(yr){
  const S=yearStats(yr);if(!S.days)return toast(xlt('V tomto roku zatiaľ nie je žiadne čítanie.'));
  shShow('Môj rok s Bibliou');shDraw(()=>yearCanvas(S),'bible-tracker-'+yr+'.jpg','Bible Tracker '+yr);
}
const yearBtn=()=>`<button class="card tap yrbtn" data-x="year" data-v="${ui.month.slice(0,4)}">${acc('share')}<span class="grow"><b>Môj rok s Bibliou</b><br><span class="mut small">${L3(`Obrázok roka ${ui.month.slice(0,4)} na uloženie a zdieľanie`,`Obrázek roku ${ui.month.slice(0,4)} k uložení a sdílení`,`A picture of ${ui.month.slice(0,4)} to save and share`)}</span></span>${ic('right')}</button>`;

/* ---------- čítanie kapitoly nahlas ---------- */
const TTS=window.speechSynthesis;let tts=null;
const ttsLang=()=>['cep','bkr','b21','csp'].includes(trFor(curSide()))?'cs':'sk';
function ttsVoice(lang){
  const L=TTS?TTS.getVoices():[],of=l=>L.filter(v=>v.lang.toLowerCase().replace('_','-').startsWith(l)).sort((a,b)=>/natural|premium|enhanced|google/i.test(b.name)-/natural|premium|enhanced|google/i.test(a.name))[0];
  return of(lang)||null;
}
function ttsMark(){let st=document.getElementById('ttsmark');if(!st){st=document.createElement('style');st.id='ttsmark';document.head.append(st)}
  st.textContent=tts?`#sheet [data-rtext]:has(sup[data-v="${tts.vi}"]){background:color-mix(in srgb,var(--acc) 24%,transparent);border-radius:8px;box-shadow:0 0 0 4px color-mix(in srgb,var(--acc) 24%,transparent)}`:''}
function ttsBar(){
  sheet.querySelector('.ttsbar')?.remove();if(!tts||!sheet.open)return;
  const d=document.createElement('div');d.className='ttsbar';const r=Number(meta().ttsRate)||1;
  d.innerHTML=xl(`<button class="icon" data-x="ttsgo" data-v="-1" aria-label="Predošlý verš">${ic('left')}</button><button class="icon on" data-x="ttspause" aria-label="${tts.pause?'Pokračovať v čítaní':'Pozastaviť čítanie'}">${ic(tts.pause?'play':'pause')}</button><button class="icon" data-x="ttsgo" data-v="1" aria-label="Ďalší verš">${ic('right')}</button><button data-x="ttsrate" aria-label="Rýchlosť čítania">${String(r).replace('.',meta().lang==='en'?'.':',')}×</button><button class="icon" data-x="ttsoff" aria-label="Vypnúť čítanie nahlas">${ic('x')}</button>`);
  sheet.append(d);
}
function ttsScroll(){const el=sheet.querySelector(`[data-rtext] sup[data-v="${tts?.vi}"]`)?.closest('[data-rtext]');if(!el)return;const r=el.getBoundingClientRect();if(r.top<120||r.bottom>innerHeight-130)el.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function ttsSay(){
  if(!tts)return;const T=tts,c=rohData().books[T.bi]?.chapters[T.ci],v=c?.verses[T.vi];
  if(!v)return ttsStop();
  const id=++T.seq,u=new SpeechSynthesisUtterance(v.text.replace(/[\[\]*]/g,''));T.u=u;
  if(T.voice)u.voice=T.voice;u.lang=T.voice?.lang||(T.lang==='cs'?'cs-CZ':'sk-SK');u.rate=Number(meta().ttsRate)||1;
  const live=()=>tts===T&&T.seq===id&&!T.pause;
  u.onend=()=>{if(live()){T.vi++;ttsMark();if(T.vi>=c.verses.length)ttsStop();else{ttsScroll();ttsSay()}}};
  u.onerror=e=>{if(live()&&!/interrupted|canceled/.test(e.error||'')){ttsStop();ttsMsg('Čítanie nahlas sa nepodarilo spustiť. Skontroluj, či má zariadenie nainštalovaný slovenský hlas.')}};
  TTS.cancel();TTS.speak(u);
}
function ttsMsg(s){ui.rNote=xlt(s);if(ui.rS&&sheet.open)rohSheet(ui.rS.bi,ui.rS.ci,true);setTimeout(()=>{ui.rNote=''},0)}
async function ttsStart(){
  if(!TTS)return ttsMsg('Tento prehliadač nevie čítať nahlas.');
  const lang=ttsLang();
  if(!TTS.getVoices().length)await new Promise(r=>{const f=()=>r();TTS.addEventListener?.('voiceschanged',f,{once:true});setTimeout(f,600)});
  if(!sheet.open||!ui.rS)return;
  const voice=ttsVoice(lang)||ttsVoice(lang==='sk'?'cs':'sk');
  if(!voice&&TTS.getVoices().length)return ttsMsg('V tomto zariadení chýba slovenský hlas. Pridáš ho v nastaveniach zariadenia pri prevode textu na reč.');
  const sel=rohVerses();tts={bi:ui.rS.bi,ci:ui.rS.ci,vi:sel.length?sel[0]:0,lang,voice,pause:false,seq:0};
  ttsMark();ttsBar();ttsScroll();ttsSay();
}
function ttsStop(){if(!tts)return;tts=null;try{TTS.cancel()}catch(e){}ttsMark();sheet.querySelector('.ttsbar')?.remove()}
/* po prekreslení čítačky: iná kapitola čítanie zastaví, tá istá si lištu nechá */
function ttsKeep(){if(!tts)return;if(!ui.rS||ui.rS.bi!==tts.bi||ui.rS.ci!==tts.ci||ttsLang()!==tts.lang)return ttsStop();ttsBar()}
const ttsBtn=()=>TTS?`<button type="button" data-x="tts" aria-label="Čítať kapitolu nahlas" class="ttsbtn">${ic('speaker')}</button>`:'';

/* ---------- diktovanie ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let mic=null,micBlk='';
/* cieľ: „#id“ poľa alebo „blk:kniha:kapitola“ pre poznámky ku kapitole */
const micBtn=target=>SR?`<button type="button" class="icon micbtn${mic&&mic.target===target?' on':''}" data-x="mic" data-v="${target}" aria-label="Diktovať" aria-pressed="${!!(mic&&mic.target===target)}">${ic('mic')}</button>`:'';
function micEl(target){
  if(!target.startsWith('blk:')){const rich=document.getElementById('nhtml');return target==='#ntext'&&rich?rich:document.querySelector(target)}
  return document.querySelector(`[data-blk="${micBlk}"]`)||document.querySelector('[data-blk]');
}
function micPut(text){
  text=text.trim();if(!mic||!text)return;const el=micEl(mic.target);if(!el)return;
  if(el.isContentEditable){
    const box=el.querySelector('.own-note')||el,cur=box.innerText;box.append(document.createTextNode((cur&&!/\s$/.test(cur)?' ':'')+(/(^|[.!?…]\s*)$/.test(cur.trimEnd())?text[0].toLocaleUpperCase()+text.slice(1):text)));
  }else{
    const v=el.value,a=mic.pos==null?v.length:Math.min(mic.pos,v.length),pre=v.slice(0,a),ins=(pre&&!/\s$/.test(pre)?' ':'')+(/(^|[.!?…\n•]\s*)$/.test(pre.trimEnd())?text[0].toLocaleUpperCase()+text.slice(1):text)+(/^[\p{L}\p{N}]/u.test(v.slice(a))?' ':'');
    const max=el.maxLength>0?el.maxLength:1e9;el.value=(pre+ins+v.slice(a)).slice(0,max);mic.pos=Math.min(a+ins.trimEnd().length,max);
  }
  el.dispatchEvent(new Event('input',{bubbles:true}));
}
function micBar(){
  document.querySelectorAll('.micbtn').forEach(b=>{const on=!!mic&&b.dataset.v===mic.target;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  let d=sheet.querySelector('.micbar');if(!mic){d?.remove();return}
  if(!d){d=document.createElement('div');d.className='micbar';d.setAttribute('role','status');sheet.append(d)}
  d.innerHTML=`<i></i><span></span><button data-x="micoff">${L3('Hotovo','Hotovo','Done')}</button>`;d.querySelector('span').textContent=mic.err||mic.tmp||xlt('Počúvam, hovor…');
}
function micStop(){if(!mic)return;const M=mic;if(M.tmp){micPut(M.tmp);M.tmp=''}mic=null;M.off=true;try{M.r.abort()}catch(e){}micBar()}
function micStart(target){
  if(mic){const same=mic.target===target;micStop();if(same)return}
  if(target.startsWith('blk:')&&!document.querySelector('[data-blk]')){const [,bi,ci]=target.split(':').map(Number),id=uid();blkSave(bi,ci,[{id,t:'',h:''},...blkList(bi,ci)]);notesSheet(bi,ci,true,true);micBlk=id}
  const el=micEl(target);if(!el)return;
  const r=new SR(),M=mic={r,target,tmp:'',err:'',off:false,pos:el.selectionStart!=null&&document.activeElement===el?el.selectionStart:null,fails:0};
  r.lang=LOC[meta().lang];r.continuous=true;r.interimResults=true;
  r.onresult=e=>{if(mic!==M)return;M.fails=0;let tmp='';for(let i=e.resultIndex;i<e.results.length;i++){const x=e.results[i];if(x.isFinal){M.tmp='';micPut(x[0].transcript)}else tmp+=x[0].transcript}M.tmp=tmp;micBar()};
  r.onerror=e=>{if(mic!==M||/no-speech|aborted/.test(e.error))return;M.off=true;M.err=xlt(/not-allowed|service-not-allowed/.test(e.error)?'Povoľ mikrofón v nastaveniach prehliadača.':e.error==='network'?'Diktovanie potrebuje internet.':e.error==='audio-capture'?'Nenašiel sa mikrofón.':'Diktovanie sa nepodarilo spustiť.');micBar();setTimeout(()=>{if(mic===M){mic=null;micBar()}},4000)};
  /* prehliadač po chvíli ticha počúvanie ukončí; kým ho človek nevypne, spustí sa znova */
  r.onend=()=>{if(mic!==M||M.off)return;if(M.tmp){micPut(M.tmp);M.tmp=''}if(++M.fails>8)return micStop();setTimeout(()=>{if(mic===M&&!M.off)try{r.start()}catch(e){micStop()}},250)};
  try{r.start()}catch(e){mic=null;return}micBar();
}
document.addEventListener('focusin',e=>{if(e.target.dataset?.blk)micBlk=e.target.dataset.blk});
document.addEventListener('selectionchange',()=>{const el=document.activeElement;if(mic&&el&&el===micEl(mic.target)&&el.selectionStart!=null)mic.pos=el.selectionStart});
/* rozpoznaný, ešte nepotvrdený text sa pred uložením alebo zatvorením zapíše */
document.addEventListener('click',e=>{if(mic&&e.target.closest?.('[data-a="nsave"],[data-a="qnsave"],[data-a="rback"],[data-a="nback"],[data-a="close"],[data-a="ndel"]'))micStop()},true);

/* ---------- opakovanie naučených veršov ---------- */
const REV_DAYS=[1,3,7,14,30,60,120];
const revDue=it=>it.rv?.due||(()=>{const d=parse(it.doneAt?dayOf(it.doneAt):day(-1));d.setDate(d.getDate()+1);return iso(d)})();
const memDue=()=>memAll().filter(x=>x.done&&revDue(x)<=day()).sort((a,b)=>revDue(a).localeCompare(revDue(b)));
const revSet=(it,n,days)=>{it.rv={n,due:day(days),last:day()}};
function revRate(v){
  const R=ui.memRev,it=R&&memFind(R.ids[R.i]);if(!it)return;const n=Math.min(REV_DAYS.length-1,+it.rv?.n||0);
  if(v==='no')revSet(it,0,1);else if(v==='hard')revSet(it,n,Math.max(1,Math.ceil(REV_DAYS[n]/2)));else{const k=Math.min(REV_DAYS.length-1,n+1);revSet(it,k,REV_DAYS[k])}
  R.i++;R.open=false;if(R.i>=R.ids.length){ui.memRev=null;save('memo');toast(xlt('Na dnes máš zopakované ✓'));return}
  save('memo');
}
function revStart(){const L=memDue();if(!L.length)return false;ui.memRun=null;ui.memRev={ids:L.map(x=>x.id),i:0,open:false};ui.view='memo';render();scrollTo(0,0);return true}
/* prvé vykreslenie beží skôr, než sa načíta časť s veršami: banner sa doplní hneď po načítaní stránky */
document.addEventListener('DOMContentLoaded',()=>{if(ready)render()});
const revBanner=home=>{if(!ready||document.readyState==='loading')return '';const n=memDue().length;if(!n)return '';return `<button class="card tap revban" data-x="rev" style="margin-top:${home?10:0}px">${acc('repeat')}<span class="grow"><b>${xlt('Verše na zopakovanie')}: ${n}</b><br><span class="mut small">Naučené verše sa vracajú v čoraz dlhších odstupoch.</span></span>${ic('right')}</button>`};
function memRevHTML(){
  const R=ui.memRev,it=memFind(R.ids[R.i]);if(!it){ui.memRev=null;return memListHTML()}
  const n=Math.min(REV_DAYS.length-1,+it.rv?.n||0),lab=d=>d+' '+pl('day',d);
  return `<section class="card mem-card revc"><div class="row between"><span class="mut small">${R.i+1} / ${R.ids.length}</span><span class="mut small">${esc(memTrAbbr(it.tr))}</span></div><div class="revref">${esc(memRefOf(it))}</div>${R.open?`<div class="mem-txt big">„${esc(it.text)}“</div><p class="mut small" style="text-align:center">Ako to išlo?</p><div class="revbtns"><button data-x="rate" data-v="no"><b>${L3('Neviem','Nevím','No')}</b><span class="mut small">${lab(1)}</span></button><button data-x="rate" data-v="hard"><b>S chybami</b><span class="mut small">${lab(Math.max(1,Math.ceil(REV_DAYS[n]/2)))}</span></button><button class="pri" data-x="rate" data-v="yes"><b>${L3('Viem','Vím','Yes')}</b><span class="small">${lab(REV_DAYS[Math.min(REV_DAYS.length-1,n+1)])}</span></button></div>`:`<p class="mut" style="text-align:center;margin:18px 0">Povedz verš naspamäť, potom si ho ukáž.</p><button class="pri" data-x="revopen" style="width:100%">Ukázať verš</button>`}</section>`;
}

/* ---------- pripomienka na čítanie (nastavuje sa pre každé zariadenie zvlášť) ---------- */
const REM_FN=()=>SB_CFG.url+'/functions/v1/reading-reminder';
const remGet=()=>({on:false,time:'20:00',push:false,...lsGet('bt-rem',{})});
const remSet=p=>{const r={...remGet(),...p};lsSet('bt-rem',r);return r};
const readToday=()=>{const x=dayData(day());return x.ch.length>0||total(x)>0};
const remIos=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const remHome=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function remHTML(){
  const r=remGet(),can='Notification' in window&&'serviceWorker' in navigator,den=can&&Notification.permission==='denied';
  const info=!can?(remIos()&&!remHome()?'Na iPhone a iPade pripomienka funguje, len keď máš appku na ploche: v Safari ťukni na Zdieľať a potom Pridať na plochu.':'Tento prehliadač upozornenia nepodporuje.')
    :den?'Upozornenia sú v prehliadači zakázané. Povoľ ich pre túto stránku v jeho nastaveniach.'
    :r.on&&r.push?'Pripomienka príde aj pri zatvorenej appke, ale len keď v ten deň ešte nemáš zapísané čítanie.'
    :r.on?(DB?'Pripomienka teraz príde, len keď je appka otvorená. Spojenie so serverom sa nepodarilo, skús ju vypnúť a zapnúť.':'Bez účtu príde pripomienka, len keď je appka otvorená. Po prihlásení príde aj pri zatvorenej.')
    :'V zvolenom čase príde upozornenie, ale len keď v ten deň ešte nemáš zapísané čítanie.';
  return `<div class="card"><button class="toggle" role="switch" aria-checked="${r.on&&can&&!den}" data-x="rem" ${can&&!den?'':'disabled'}><span class="grow">Pripomenúť čítanie</span><i></i></button>${r.on&&can&&!den?`<p class="mut small" style="margin:12px 4px 4px" id="remtl">Čas pripomienky</p><input id="remt" aria-labelledby="remtl" type="time" value="${esc(r.time)}">`:''}<p class="mut small" style="margin:10px 4px 0">${info}</p></div>`;
}
const remKey=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(b,c=>c.charCodeAt(0))};
/* jedno prihlásenie zariadenia na upozornenia, spoločné pre pripomienku a pre správcu AI */
async function pushSub(){
  const res=await fetch(REM_FN());if(!res.ok)throw new Error('server '+res.status);
  const {key}=await res.json(),reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  /* staré prihlásenie s iným kľúčom by server nevedel použiť */
  if(sub?.options?.applicationServerKey&&String(new Uint8Array(sub.options.applicationServerKey))!==String(remKey(key))){await sub.unsubscribe();sub=null}
  return (sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:remKey(key)})).toJSON();
}
async function pushDrop(table){
  const s=await (await navigator.serviceWorker.ready).pushManager.getSubscription();if(!s)return;
  await window.SB.from(table).delete().eq('endpoint',s.endpoint);
  if(!remGet().push&&!lsGet('bt-ai-alert'))await s.unsubscribe();
}
/* zápis zariadenia na server; keď sa nepodarí, ostane len miestna pripomienka */
async function remPush(){
  const r=remGet();if(!r.on||!DB||!window.SB||!('PushManager' in window)){remSet({push:false});return}
  try{
    const j=await pushSub();
    const {error}=await window.SB.from('reading_reminders').upsert({endpoint:j.endpoint,user_id:UID,p256dh:j.keys.p256dh,auth:j.keys.auth,at_time:r.time,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,day_start:dayStartH(),lang:meta().lang},{onConflict:'user_id,endpoint'});
    if(error)throw error;remSet({push:true});
  }catch(e){remSet({push:false})}
}
/* pri odhlásení server zariadenie zabudne, nastavenie času tu ostane */
const remForget=async()=>{const on=remGet().on;await aiAlertOff();await remOff();remSet({on})};
async function remOff(){
  const was=remGet().push;remSet({on:false,push:false});if(!was)return;
  try{await pushDrop('reading_reminders')}catch(e){console.error(e)}
}
let remTried=false;
async function remTick(){
  const r=remGet();if(r.on&&ready&&!remTried&&Notification.permission==='granted'){remTried=true;remPush()}
  if(!r.on||r.push||!ready||Notification.permission!=='granted')return;
  const n=new Date(),now=pad(n.getHours())+':'+pad(n.getMinutes()),d=iso(n);if(now<r.time||r.last===d||readToday())return;
  /* po otvorení appky neskôr večer už nevyrušuje: len do hodiny od zvoleného času */
  const [h,m]=r.time.split(':').map(Number);remSet({last:d});if(n.getHours()*60+n.getMinutes()-(h*60+m)>60)return;
  const T=xlt('Čas na Bibliu'),b=xlt('Dnes ešte nemáš zapísané čítanie. Stačí aj jedna kapitola.');
  try{(await navigator.serviceWorker.ready).showNotification(T,{body:b,icon:'icons/icon-192.png',tag:'bt-remind'})}catch(e){toast(b)}
}
if('Notification' in window)setInterval(()=>{try{remTick()}catch(e){}},20000);

/* ---------- skupina ---------- */
const GCOL=['#ff8a1f','#2f9bff','#2fbf71','#b36bff','#ff5a8a','#00b8a9','#e0a800','#8d6e63','#5c6bc0','#26a69a'];
function gMembers(gv){
  return (gv.rows||[]).map((r,i)=>{
    const me=r.id===UID,s=me?{...(r.sum||{}),...mySummary(null)}:r.sum,sr=r.sum?.stats,today=day();
    const live=me||(sr?sr.date===today:!!s?.updated&&dayOf(s.updated)===today);
    const goal=+(me?meta().goal:sr?.goal||s?.goal)||30,min=!live?0:me?Math.round(total(dayData(today))/60):sr?+sr.dmin||0:s.ringMin||0;
    return {id:r.id,me,s,sr,name:(me&&meta().userName||s?.name||r.name||'—').trim(),col:GCOL[i%GCOL.length],live,goal,min,read:!live?'':me?refText(dayData(today).ch):String(sr?.today||''),seen:s?.updated||0};
  });
}
const gIni=n=>esc([...n.replace(/[^\p{L}\p{N} ]/gu,'').trim()].slice(0,1).join('').toUpperCase()||'?');
function gAva(p,size=48){const r=21,c=2*Math.PI*r,q=Math.min(1,p.min/p.goal);return `<span class="gav" style="width:${size}px;height:${size}px;--mc:${p.col}"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="${r}" class="gav-t"/>${q>0?`<circle cx="24" cy="24" r="${r}" class="gav-p" stroke-dasharray="${c*q} ${c}" transform="rotate(-90 24 24)"/>`:''}</svg><b>${gIni(p.name)}</b></span>`}
/* posledných 14 dní pre skupinu: {dátum:[minúty, kapitoly]}, len dni s čítaním */
const G_DAYS=14;
const gRecent=()=>{const o={};for(let i=0;i<G_DAYS;i++){const d=day(-i),x=dayData(d),m=Math.round(total(x)/60),c=x.ch.length;if(m||c)o[d]=[m,c]}return o};
const gDays=p=>{const d=p.me?gRecent():p.s?.days;return d&&typeof d==='object'?d:null};
const gAt=(D,d)=>{const x=D?.[d];return Array.isArray(x)?[+x[0]||0,+x[1]||0]:[0,0]};
const gUnit=()=>meta().noTime?1:0;
const gVal=(n,u)=>u?L3(`${n} kap.`,`${n} kap.`,`${n} ch.`):fmt(n*60);
const gWd=d=>parse(d).toLocaleDateString(['sk','cs','en'][li()],{weekday:'short'}).replace('.','');
const gFlame=n=>n>1?`<span class="gflame small" title="${L3('Dní po sebe','Dní v řadě','Days in a row')}">${ic('flame')}${n}</span>`:'';
const gStreak=p=>p.me?streaks().cur:+p.s?.streak||0;
/* celá skupina za týždeň od pondelka do nedele: kto čítal v ktorý deň a koľko */
function gWeek(P){
  const u=gUnit(),back=ui.gwk?7:0,mon=-((parse(day()).getDay()+6)%7)-back,D=[...Array(7)].map((_,i)=>day(mon+i)),M=P.map(p=>({p,d:gDays(p)})),has=M.filter(m=>m.d);if(!has.length)return '';
  const sumD=D.map(d=>sum(has,m=>gAt(m.d,d)[u])),tot=k=>sum(has,m=>sum(D,d=>gAt(m.d,d)[k])),mx=Math.max(1,...has.flatMap(m=>D.map(d=>gAt(m.d,d)[u]))),bi=sumD.indexOf(Math.max(...sumD));
  const cell=(n,d)=>`<td${n?` style="--q:${Math.round(14+n/mx*42)}%"`:` class="z${d>day()?' fut':''}"`}>${n||(d>day()?'':'·')}</td>`;
  return `<section class="card gcard"><div class="gwk"><h3>${back?L3('Minulý týždeň','Minulý týden','Last week'):L3('Tento týždeň','Tento týden','This week')}</h3><button data-x="gwk">${back?L3('Tento týždeň','Tento týden','This week'):L3('Minulý týždeň','Minulý týden','Last week')}</button></div>
  <div class="gtiles">${u?`<div class="gtile"><b>${sumD.filter(Boolean).length} / 7</b><span>${L3('dní s čítaním','dní se čtením','days with reading')}</span></div>`:`<div class="gtile"><b>${fmt(tot(0)*60)}</b><span>${L3('čítali ste spolu','četli jste spolu','read together')}</span></div>`}<div class="gtile"><b>${tot(1)}</b><span>${L3('kapitol spolu','kapitol spolu','chapters together')}</span></div><div class="gtile"><b>${sumD[bi]?gWd(D[bi]):'—'}</b><span>${L3('najsilnejší deň','nejsilnější den','strongest day')}</span></div></div>
  <table class="gheat"><thead><tr><th></th>${D.map(d=>`<th scope="col" class="${d===day()?'now':''}">${gWd(d)}</th>`).join('')}</tr></thead>
  <tbody>${M.map(({p,d})=>`<tr><th scope="row">${esc(p.name)}</th>${d?D.map(x=>cell(gAt(d,x)[u],x)).join(''):`<td class="no" colspan="7">${L3('Ukáže sa po otvorení novej verzie.','Ukáže se po otevření nové verze.','Shows after opening the new version.')}</td>`}</tr>`).join('')}</tbody>
  ${has.length>1?`<tfoot><tr><th scope="row">${L3('Spolu','Spolu','Total')}</th>${sumD.map(n=>`<td>${n||'·'}</td>`).join('')}</tr></tfoot>`:''}</table><p class="mut small" style="margin:6px 0 0">${u?L3('Čísla sú kapitoly za deň.','Čísla jsou kapitoly za den.','Numbers are chapters per day.'):L3('Čísla sú minúty za deň.','Čísla jsou minuty za den.','Numbers are minutes per day.')}</p></section>`;
}
/* stĺpce jedného človeka za 14 dní; ťuknutie na deň ukáže presné číslo */
function gCols(p){
  const D=gDays(p);if(!D)return '';
  const u=gUnit(),L=[...Array(G_DAYS)].map((_,i)=>day(i-G_DAYS+1)),V_=L.map(d=>gAt(D,d)),mx=Math.max(1,...V_.map(x=>x[u]),u?0:p.goal*1.15),n=V_.filter(x=>x[0]||x[1]).length,tip=(d,x)=>`${fd(d)}: ${u?'':fmt(x[0]*60)+', '}${gVal(x[1],1)}`;
  const avg=gVal(Math.round(sum(V_,x=>x[u])/G_DAYS*(u?10:1))/(u?10:1),u);
  return `<div class="gcols" role="group" aria-label="${L3('Posledných 14 dní','Posledních 14 dní','Last 14 days')}">${L.map((d,i)=>`<button type="button" class="${i===G_DAYS-1?'now':''}" data-x="gcol" data-v="${esc(tip(d,V_[i]))}" aria-label="${esc(tip(d,V_[i]))}" title="${esc(tip(d,V_[i]))}"><i style="height:${V_[i][u]?Math.max(4,V_[i][u]/mx*100):0}%"></i></button>`).join('')}${u?'':`<u style="bottom:${p.goal/mx*100}%"></u>`}</div>
  <div class="gcap"><span class="gtip">${L3(`14 dní, čítanie v ${n}`,`14 dní, čtení v ${n}`,`14 days, read on ${n}`)}</span><span>${L3('priemer','průměr','average')} ${avg}${u?'':`, <span style="white-space:nowrap">${L3('cieľ','cíl','goal')} ${p.goal} min</span>`}</span></div>`;
}
const gDonut=(l,v,col)=>{const r=35,c=2*Math.PI*r,q=Math.max(0,Math.min(1,(+v||0)/100));return `<div><span style="--dc:${col}"><svg viewBox="0 0 78 78" aria-hidden="true"><circle cx="39" cy="39" r="${r}"/>${q?`<circle cx="39" cy="39" r="${r}" stroke-dasharray="${Math.max(1,c*q)} ${c}" transform="rotate(-90 39 39)"/>`:''}</svg><b>${v==null?'—':pctText(+v)}</b></span>${l}</div>`};
const gTile=(v,l)=>`<div class="gtile"><b>${v}</b><span>${l}</span></div>`;
function gHead(gid,gv,P,ids){
  const n=P.filter(p=>p.min>0||p.read).length;
  return `${ids.length>1?`<div class="chips gsw">${ids.map(g=>`<button class="${g===gid?'on':''}" data-a="gsel" data-gid="${g}" aria-pressed="${g===gid}">${esc(ui.gvs?.[g]?.name||'…')}</button>`).join('')}</div>`:''}
  <section class="card ghero"><div class="row between" style="gap:8px;align-items:flex-start"><h2 class="grow gname">${esc(gv.name)}</h2><button class="icon" data-a="grename" data-gid="${gid}" aria-label="${t('grpRename')}">${ic('pencil')}</button><button class="icon${ui.gBusy?' flash':''}" data-a="gref" aria-label="${t('grpRefresh')}">${ic('refresh')}</button></div>
  <div class="row gsum"><span class="gstack">${P.slice(0,6).map(p=>`<i style="background:${p.col}">${gIni(p.name)}</i>`).join('')}${P.length>6?`<i class="more">+${P.length-6}</i>`:''}</span><span class="grow"><b>${L3(`Dnes čítalo ${n} z ${P.length}`,`Dnes četlo ${n} z ${P.length}`,`${n} of ${P.length} read today`)}</b></span></div>
  <div class="gcode"><span class="mut small">Kód na pozvanie</span><b>${esc(gv.code)}</b><button class="small" data-a="gcopy" data-v="${esc(gv.code)}">${t('copy')}</button></div></section>`;
}
function gMember(p,gid){
  const s=p.s,open=ui.gmOpen?.[p.id],sub=!s?'Zatiaľ bez údajov':p.min>0||p.read?(meta().noTime?'Dnes čítané':L3(`Dnes ${p.min} z ${p.goal} min`,`Dnes ${p.min} z ${p.goal} min`,`Today ${p.min} of ${p.goal} min`)):'Dnes zatiaľ bez čítania';
  const plans=(()=>{try{return Object.entries(JSON.parse(p.sr?.plans||'{}'))}catch(e){return []}})(),noT=meta().noTime;
  return `<section class="card gmem" style="--mc:${p.col}"><div class="row" style="gap:12px;align-items:center">${gAva(p,54)}<div class="grow" style="min-width:0"><div class="gmn">${esc(p.name)}${p.me?` <span class="tag">${t('grpYou')}</span>`:''}</div><div class="small ${p.min>0||p.read?'gyes':'mut'}">${sub}</div></div>${meta().streaks!==false?gFlame(gStreak(p)):''}</div>
  ${p.read?`<div class="gread small">${esc(p.read)}</div>`:''}
  ${s?`${gCols(p)}${noT?'':`<div class="gtiles">${gTile(fmt(s.week),t('sWeek'))}${gTile(fmt(s.month),t('sMonth'))}${gTile(fmt(s.year),t('sYear'))}</div>`}
  <div class="gdon">${gDonut('Celá Biblia',s.bible,'var(--acc)')}${gDonut('Starý zákon',s.ot,'#ff6a5e')}${gDonut('Nový zákon',s.nt,'#e0a800')}</div>
  <button class="gmore" data-x="gmore" data-v="${p.id}" aria-expanded="${!!open}">${open?L3('Menej','Méně','Less'):L3('Viac','Více','More')} ${ic(open?'down':'right')}</button>
  ${open?`<div class="gtiles two" style="margin-top:4px">${gTile(s.fav?esc(s.fav)+(s.favN?` (${s.favN})`:''):'—','Obľúbená kniha')}${gTile(s.favCh?esc(s.favCh)+(s.favChN?` (${s.favChN}×)`:''):'—','Obľúbená kapitola')}${gTile((s.rounds||0)+'×','Celá Biblia prečítaná')}${gTile(s.booksYear??0,'Knihy Biblie tento rok')}${gTile(s.lit??0,t('sLit'))}${plans.map(([n,x])=>gTile(`${+x.hotovo||0} / ${+x.spolu||0}`,esc(n))).join('')}</div>`:''}`:''}</section>`;
}
const gWhen=d=>d&&/^\d{4}-\d\d-\d\d$/.test(d)?(d===day()?L3('Dnes','Dnes','Today'):fd(d)):'';
function gPosts(gid,P,list,kind){
  const pr=kind==='pray',by=Object.fromEntries(P.map(p=>[p.id,p])),in_=(pr?'gpr-':'gda-')+gid;
  return `<section class="card gfeed"><div class="row gadd"><input id="${in_}" maxlength="600" placeholder="${pr?'Za čo sa máme modliť?':'Napíš skupine…'}" aria-label="${pr?'Pridať modlitbu':'Napísať na nástenku'}" class="grpin"><button class="pri" data-a="${pr?'gpray':'gdash'}" data-gid="${gid}">${L3('Pridať','Přidat','Add')}</button></div>
  ${list.length?[...list].reverse().map(x=>{const p=by[x.by]||{name:x.name||'—',col:'#8e8e93'};return `<div class="gpost"><span class="gdot" style="background:${p.col}">${gIni(x.name||p.name)}</span><div class="grow" style="min-width:0"><div class="small"><b>${esc(x.name||p.name)}</b> <span class="mut">${gWhen(x.d)}</span></div><div class="gtext">${esc(x.text)}</div></div>${x.by===UID?`<button class="icon" data-a="${pr?'gprayDel':'gdashDel'}" data-gid="${gid}" data-v="${esc(x.id)}" aria-label="${t('del')}">${ic('trash')}</button>`:''}</div>`}).join(''):`<p class="mut gempty">${pr?'Zatiaľ tu nie je žiadna modlitba.':'Na nástenke zatiaľ nič nie je.'}</p>`}</section>`;
}
/* ty a priemer ostatných */
function gVersus(P){
  const me=P.find(p=>p.me),O=P.filter(p=>!p.me&&p.s);if(!me?.s||!O.length)return '';
  const M=[...(meta().noTime?[]:[[t('sWeek'),'week',fmt],[t('sMonth'),'month',fmt],[t('sYear'),'year',fmt]]),[L3('Prečítané z Biblie','Přečteno z Bible','Read from the Bible'),'bible',pctText]];
  const other=O.length>1?L3('Priemer','Průměr','Average'):esc(O[0].name);
  return `<section class="card gcard"><h3>${O.length>1?L3('Ty a priemer ostatných','Ty a průměr ostatních','You and the average of others'):L3('Ty a','Ty a','You and')+' '+other}</h3><div class="gvs">${M.map(([l,k,f])=>{
    const a=+me.s[k]||0,b=sum(O,p=>+p.s[k]||0)/O.length,mx=Math.max(a,b)||1,df=Math.abs(a-b),same=f(a)===f(b);
    return `<div><div class="row between"><b>${l}</b><span class="small mut">${same?L3('rovnako','stejně','the same'):(a>b?'+ ':'− ')+f(df)}</span></div><div class="gvb"><span>${L3('Ty','Ty','You')}</span><div><i style="width:${a/mx*100}%"></i></div><b>${f(a)}</b><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${other}</span><div><i class="oth" style="width:${b/mx*100}%"></i></div><b>${f(b)}</b></div></div>`}).join('')}</div></section>`;
}
/* všetky čísla pokope, hviezdička patrí najvyššiemu v stĺpci */
function gTable(P){
  const C=[...(meta().noTime?[]:[[t('sWeek'),p=>p.s?.week,fmt],[t('sMonth'),p=>p.s?.month,fmt],[t('sYear'),p=>p.s?.year,fmt]]),...(meta().streaks===false?[]:[[L3('Séria','Série','Streak'),p=>p.me?gStreak(p):p.s?.streak,v=>v]]),[L3('Biblia','Bible','Bible'),p=>p.s?.bible,pctText],[t('otAb'),p=>p.s?.ot,pctText],[t('ntAb'),p=>p.s?.nt,pctText],[L3('Prečítaná','Přečtena','Times read'),p=>p.s?.rounds,v=>v+'×']];
  const top=C.map(([,g])=>Math.max(0,...P.map(p=>+g(p)||0)));
  return `<section class="card gcard"><h3>${L3('Všetko v tabuľke','Vše v tabulce','Everything in a table')}</h3><div class="gtabw" tabindex="0" role="region" aria-label="${L3('Tabuľka členov','Tabulka členů','Members table')}"><table><thead><tr><th scope="col">${L3('Meno','Jméno','Name')}</th>${C.map(c=>`<th scope="col">${c[0]}</th>`).join('')}</tr></thead><tbody>${P.map(p=>`<tr><th scope="row">${esc(p.name)}</th>${C.map(([,g,f],i)=>{const v=g(p);return `<td class="${P.length>1&&v&&+v===top[i]?'top':''}">${v==null?'—':f(v)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
function gCompare(gid,gv,P){
  const noT=meta().noTime,cov=p=>gv.since?(p.me?sinceCover(gv.since).bible:p.s?.covs?.[gid]?.since===gv.since?p.s.covs[gid].cov.bible:null):null;
  const M=[...(noT?[]:[['week',L3('Týždeň','Týden','Week'),p=>p.s?.week,fmt],['month',L3('Mesiac','Měsíc','Month'),p=>p.s?.month,fmt],['year',L3('Rok','Rok','Year'),p=>p.s?.year,fmt]]),['bible',L3('Biblia','Bible','Bible'),p=>p.s?.bible,pctText,100],['ot',t('otAb'),p=>p.s?.ot,pctText,100],['nt',t('ntAb'),p=>p.s?.nt,pctText,100],['since',L3('Od dátumu','Od data','Since a date'),cov,pctText,100]];
  const k=M.some(m=>m[0]===ui.gcmp)?ui.gcmp:M[0][0],[,,get,f,top]=M.find(m=>m[0]===k);
  const R=P.map(p=>({p,v:get(p)})).sort((a,b)=>(b.v??-1)-(a.v??-1)),mx=top?Math.max(...R.map(r=>r.v||0),.0001):Math.max(1,...R.map(r=>r.v||0));
  return gVersus(P)+`<section class="card gcard"><h3 style="margin-bottom:12px">${L3('Poradie','Pořadí','Ranking')}</h3><div class="chips gmet">${M.map(m=>`<button class="${m[0]===k?'on':''}" data-x="gcmp" data-v="${m[0]}" aria-pressed="${m[0]===k}">${m[1]}</button>`).join('')}</div>
  ${k==='since'?`<div style="margin-top:10px"><label for="gsince-${gid}">Prečítané z Biblie od dátumu (platí pre celú skupinu)</label><input id="gsince-${gid}" data-gid="${gid}" type="date" max="${day()}" value="${esc(gv.since||'')}">${gv.since?`<button class="small" style="margin-top:8px" data-a="gsinceclear" data-gid="${gid}">${t('grpClearDate')}</button>`:''}</div>`:''}
  ${k==='since'&&!gv.since?`<p class="mut gempty">${t('grpPickDate')}</p>`:`<div class="grank">${R.map(({p,v},i)=>`<div class="grow1"><span class="gpos">${v?i+1:'·'}</span>${gAva({...p,min:0},38)}<div class="grow" style="min-width:0"><div class="row between"><b class="gmn2">${esc(p.name)}${p.me?` <span class="tag">${t('grpYou')}</span>`:''}</b><b class="gval">${v==null?'—':f(v)}</b></div><i class="gline"><em style="width:${v?Math.max(3,v/mx*100):0}%;background:${p.col}"></em></i></div></div>`).join('')}</div>`}</section>`+gTable(P);
}
function groupBody(gid,ids){
  const gv=ui.gvs?.[gid];
  if(!gv)return `<div class="card mut">${t('grpLoading')}</div>`;
  if(gv.failed)return `<div class="card mut">${L3('Skupinu sa nepodarilo načítať. Skontroluj internet.','Skupinu se nepodařilo načíst. Zkontroluj internet.','The group could not be loaded. Check your connection.')}</div><button class="pri" data-a="gref" style="width:100%;margin-top:10px">${L3('Skúsiť znova','Zkusit znovu','Try again')}</button>`;
  if(gv.missing)return `<div class="card mut">${t('grpGone')}</div><button class="del" data-a="gleave" data-gid="${gid}" style="width:100%">${t('grpLeave')}</button>`;
  const P=gMembers(gv).sort((a,b)=>b.me-a.me||b.min/b.goal-a.min/a.goal||a.name.localeCompare(b.name)),pr=ui.gplans?.[gid]?.prayers||[],da=ui.gplans?.[gid]?.dash||[],tab=ui.gtab||'over';
  const tabs=[['over','groups',L3('Členovia','Členové','Members'),0],['pray','p',L3('Modlitby','Modlitby','Prayers'),pr.length],['dash','lines',L3('Nástenka','Nástěnka','Board'),da.length],['cmp','stats',L3('Porovnanie','Porovnání','Compare'),0]];
  const hasPlan=planOf(gid).items?.length;
  return gHead(gid,gv,P,ids)+`<div class="gtabs" role="tablist">${tabs.map(([k,i,l,n])=>`<button role="tab" class="${tab===k?'on':''}" data-x="gtab" data-v="${k}" aria-selected="${tab===k}">${ic(i)}<span>${l}</span>${n?`<em>${n}</em>`:''}</button>`).join('')}</div>`
    +(tab==='pray'?gPosts(gid,P,pr,'pray'):tab==='dash'?gPosts(gid,P,da,'dash'):tab==='cmp'?gCompare(gid,gv,P)
    :`${hasPlan?groupPlanBox(gid,gv):`<button class="card tap gplan" data-a="gpnew" data-g="${gid}" data-gid="${gid}">${acc('b')}<span class="grow"><b>Spoločný plán čítania</b><br><span class="mut small">Čítajte v skupine rovnaké kapitoly.</span></span>${ic('plus')}</button>`}${gWeek(P)}<div class="gmems">${P.map(p=>gMember(p,gid)).join('')}</div><button class="gleave" data-a="gleave" data-gid="${gid}">${t('grpLeave')}</button>`);
}

/* ---------- AI: cez čí kľúč to práve ide ---------- */
const aiStatus=()=>`<div class="card" style="margin-bottom:10px"><b>${btGeminiKey()?'AI ide cez tvoj vlastný kľúč':btAiShared?'AI ide cez spoločný kľúč aplikácie':'AI zatiaľ nemá kľúč'}</b><p class="mut small" style="margin:6px 0 0">${btGeminiKey()?'Spoločný kľúč sa nepoužíva. Keď svoj kľúč odstrániš, použije sa spoločný, ak je zapnutý.':btAiShared?'Biblický text alebo otázka idú cez server do Google Gemini. Správca appky vidí tvoje meno a počet otázok, nie ich obsah. Ak si nižšie vložíš vlastný kľúč, použije sa ten tvoj a správca nevidí nič.':'Vlož si nižšie vlastný kľúč.'}</p></div>`;

/* ---------- spotreba spoločnej AI: vidí ju len správca (server ostatným vráti null) ---------- */
let aiUse=null;
async function aiUseLoad(){
  if(!DB||!window.SB)return;
  try{const {data,error}=await window.SB.rpc('ai_overview');if(error)throw error;if(!data&&!aiUse)return;aiUse=data;render()}catch(e){console.warn(e)}
}
const aiPct=()=>Math.round(aiUse.d1/aiUse.limit*100);
const aiBanner=()=>aiUse&&(aiUse.d1*10>=aiUse.limit*7||aiUse.refused)?`<button class="card tap revban" data-x="aiopen" style="margin-top:10px">${acc('star')}<span class="grow"><b>${xlt('Spoločná AI')}: ${aiPct()} %</b><br><span class="mut small">${aiUse.refused?xlt('Google dnes už odmietol otázku pre svoj limit.'):`${aiUse.d1} / ${aiUse.limit} ${xlt('otázok dnes')}`}</span></span>${ic('right')}</button>`:'';
function aiUseHTML(){
  const u=aiUse,p=aiPct(),A=u.anon,can='Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window,on=!!lsGet('bt-ai-alert')&&can&&Notification.permission==='granted';
  const when=d=>d?new Date(d).toLocaleString(['sk','cs','en'][li()],{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  const row=(n,sub,x)=>`<tr><th scope="row"><span>${n}</span><br><span class="mut small">${sub}</span></th><td>${x.d1}</td><td>${x.d7}</td><td>${x.d30}</td></tr>`;
  const rows=u.people.map(x=>row(esc(x.name||xlt('Bez mena'))+(x.me?` (${xlt('ty')})`:''),when(x.last),x)).join('')+(A.d30?row(xlt('Ľudia bez účtu'),`${xlt('zariadenia')}: ${A.devices}, ${xlt('najviac dnes z jedného')}: ${A.top1}`,A):'');
  return `<div class="card"><div class="row between"><b>Dnes</b><b>${p} %</b></div><div class="bar" style="margin:10px 0" role="img" aria-label="${p} %"><i style="width:${Math.min(100,p)}%${p>=70?';background:var(--redt,#ff453a)':''}"></i></div><p class="mut small" style="margin:0">${u.d1} / ${u.limit} ${xlt('otázok dnes')}. ${xlt('Počítadlo sa vynuluje')} ${when(u.resets)}, ${xlt('tak ako u Googlu')}.</p>${u.refused?`<p class="small" style="margin:8px 0 0"><b>Google dnes už odmietol otázku pre svoj limit.</b></p>`:''}</div>
  <div class="card aiuse" style="margin-top:10px">${rows?`<table><thead><tr><th scope="col">Kto</th><th scope="col">Dnes</th><th scope="col">7 dní</th><th scope="col">30 dní</th></tr></thead><tbody>${rows}</tbody></table>`:'<p class="mut" style="margin:0">Zatiaľ sa nikto nič nepýtal.</p>'}<p class="mut small" style="margin:10px 0 0">Vidíš len počty, obsah otázok sa neukladá. Kto má vlastný kľúč, tu nie je.</p></div>
  <div class="card" style="margin-top:10px"><button class="toggle" role="switch" aria-checked="${on}" data-x="aialert" ${can&&Notification.permission!=='denied'?'':'disabled'}><span class="grow">Upozorniť ma pri 70 %</span><i></i></button><p class="mut small" style="margin:8px 4px 0">${can?'Príde na toto zariadenie aj pri zatvorenej appke, pri 70 % a pri 100 %, každé najviac raz za deň.':remIos()&&!remHome()?'Na iPhone a iPade upozornenie funguje, len keď máš appku na ploche.':'Tento prehliadač upozornenia nepodporuje.'}</p><p style="margin:14px 4px 6px" id="ailiml">Denná hranica, z ktorej sa počíta 70 %</p><input id="ailim" aria-labelledby="ailiml" type="number" inputmode="numeric" min="1" max="1000000" value="${u.limit}"><p class="mut small" style="margin:8px 4px 0">Ľudí neobmedzuje, slúži len na upozornenie. Skutočný limit kľúča ukazuje <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noopener">Google AI Studio</a>.</p></div>`;
}
async function aiAlertOn(){
  if((Notification.permission==='granted'?'granted':await Notification.requestPermission())!=='granted')return render();
  try{const j=await pushSub(),{error}=await window.SB.from('ai_alert_devices').upsert({user_id:UID,endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth},{onConflict:'user_id,endpoint'});if(error)throw error;lsSet('bt-ai-alert',true)}
  catch(e){console.warn(e);toast(xlt('Upozornenie sa nepodarilo zapnúť. Skús to znova.'))}
  render();
}
async function aiAlertOff(){if(!lsGet('bt-ai-alert'))return;lsDel('bt-ai-alert');try{await pushDrop('ai_alert_devices')}catch(e){console.warn(e)}}

/* ---------- kliknutia ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest?.('[data-x]');if(!b||b.disabled)return;const a=b.dataset.x,v=b.dataset.v;
  if(a==='fixyes'){const o=streakOffer();if(!o)return render();const mo=day().slice(0,7);undoable(['meta'],()=>setMeta({fix:{...(docs.meta?.fix||{}),[mo]:o.gap}}),xlt('Séria je obnovená')+' ✓')}
  else if(a==='fixno')setMeta({fixNo:v});
  else if(a==='vshare'){ui.vsh=null;vodShare()}
  else if(a==='vsq'){ui.vsh.sq=v==='1';vodShare()}
  else if(a==='vnext'){ui.vsh.n++;vodShare()}
  else if(a==='year')yearShare(v);
  else if(a==='shsave'){if(!shBlob)return;const l=document.createElement('a');l.href=shUrl;l.download=shName;document.body.append(l);l.click();l.remove()}
  else if(a==='shsend'){if(!shBlob)return;try{await navigator.share({files:[new File([shBlob],shName,{type:'image/jpeg'})]})}catch(err){if(err.name!=='AbortError')console.error(err)}}
  else if(a==='tts'){if(tts)ttsStop();else ttsStart()}
  else if(a==='ttsoff')ttsStop();
  else if(a==='ttspause'&&tts){tts.pause=!tts.pause;if(tts.pause){tts.seq++;TTS.cancel()}else ttsSay();ttsBar()}
  else if(a==='ttsgo'&&tts){const n=rohData().books[tts.bi].chapters[tts.ci].verses.length;tts.vi=Math.max(0,Math.min(n-1,tts.vi+ +v));ttsMark();ttsScroll();if(!tts.pause)ttsSay()}
  else if(a==='ttsrate'&&tts){const R=[.8,1,1.2,1.5],k=R[(R.indexOf(Number(meta().ttsRate)||1)+1)%R.length];setMeta({ttsRate:k});if(!tts.pause)ttsSay();ttsBar()}
  else if(a==='mic')micStart(v);
  else if(a==='micoff')micStop();
  else if(a==='rev')revStart();
  else if(a==='revopen'){ui.memRev.open=true;render()}
  else if(a==='rate')revRate(v);
  else if(a==='rem'){
    if(remGet().on){await remOff();return render()}
    const p=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    if(p==='granted'){remSet({on:true,last:''});render();await remPush()}render();
  }
  else if(a==='aiopen'){ui.view='set';ui.sec='aiuse';render();aiUseLoad()}
  else if(a==='aialert'){if(lsGet('bt-ai-alert')){await aiAlertOff();render()}else await aiAlertOn()}
  else if(a==='gtab'){ui.gtab=v;render()}
  else if(a==='gwk'){ui.gwk=!ui.gwk;render()}
  else if(a==='gcol'){const c=b.parentNode;c.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));b.classList.add('on');c.nextElementSibling.querySelector('.gtip').textContent=v}
  else if(a==='gmore'){ui.gmOpen={...(ui.gmOpen||{}),[v]:!ui.gmOpen?.[v]};render()}
  else if(a==='gcmp'){ui.gcmp=v;render()}
});
document.addEventListener('change',async e=>{if(e.target.id==='remt'&&e.target.value){remSet({time:e.target.value,last:''});await remPush()}
  if(e.target.id==='ailim'){const n=Math.round(Number(e.target.value));if(!(n>=1&&n<=1e6))return render();const {error}=await window.SB.rpc('set_ai_day_limit',{p_limit:n});toast(xlt(error?'Uloženie zlyhalo.':'Uložené'));aiUseLoad()}});

/* ---------- české a anglické znenie nových textov ---------- */
const L3=(...x)=>x[li()];
const XL_NEW={"Pripomienka teraz príde, len keď je appka otvorená. Spojenie so serverom sa nepodarilo, skús ju vypnúť a zapnúť.":["Připomínka teď přijde, jen když je aplikace otevřená. Spojení se serverem se nepodařilo, zkus ji vypnout a zapnout.","For now the reminder comes only while the app is open. The server could not be reached, try turning it off and on."],
"Bez účtu príde pripomienka, len keď je appka otvorená. Po prihlásení príde aj pri zatvorenej.":["Bez účtu přijde připomínka, jen když je aplikace otevřená. Po přihlášení přijde i při zavřené.","Without an account the reminder comes only while the app is open. Sign in to get it with the app closed."],
"Spotreba spoločnej AI":["Spotřeba společné AI","Shared AI usage"],
"Spoločná AI":["Společná AI","Shared AI"],
"Google dnes už odmietol otázku pre svoj limit.":["Google dnes už odmítl otázku kvůli svému limitu.","Google has already refused a request today because of its limit."],
"otázok dnes":["otázek dnes","requests today"],
"Bez mena":["Beze jména","No name"],
"ty":["ty","you"],
"Ľudia bez účtu":["Lidé bez účtu","People without an account"],
"zariadenia":["zařízení","devices"],
"najviac dnes z jedného":["nejvíc dnes z jednoho","most today from one"],
"Počítadlo sa vynuluje":["Počítadlo se vynuluje","The counter resets"],
"tak ako u Googlu":["stejně jako u Googlu","same as at Google"],
"Kto":["Kdo","Who"],
"7 dní":["7 dní","7 days"],
"30 dní":["30 dní","30 days"],
"Zatiaľ sa nikto nič nepýtal.":["Zatím se nikdo na nic neptal.","Nobody has asked anything yet."],
"Vidíš len počty, obsah otázok sa neukladá. Kto má vlastný kľúč, tu nie je.":["Vidíš jen počty, obsah otázek se neukládá. Kdo má vlastní klíč, tu není.","You see only counts, the content is not stored. People with their own key are not here."],
"Upozorniť ma pri 70 %":["Upozornit mě při 70 %","Alert me at 70 %"],
"Príde na toto zariadenie aj pri zatvorenej appke, pri 70 % a pri 100 %, každé najviac raz za deň.":["Přijde na toto zařízení i při zavřené aplikaci, při 70 % a při 100 %, každé nejvýš jednou za den.","It comes to this device even with the app closed, at 70 % and at 100 %, each at most once a day."],
"Na iPhone a iPade upozornenie funguje, len keď máš appku na ploche.":["Na iPhonu a iPadu upozornění funguje, jen když máš aplikaci na ploše.","On iPhone and iPad the alert works only when the app is on the Home Screen."],
"Denná hranica, z ktorej sa počíta 70 %":["Denní hranice, ze které se počítá 70 %","Daily limit the 70 % is counted from"],
"Ľudí neobmedzuje, slúži len na upozornenie. Skutočný limit kľúča ukazuje":["Lidi neomezuje, slouží jen k upozornění. Skutečný limit klíče ukazuje","It does not restrict anyone, it is only for the alert. The key's real limit is shown in"],
"Upozornenie sa nepodarilo zapnúť. Skús to znova.":["Upozornění se nepodařilo zapnout. Zkus to znovu.","The alert could not be turned on. Try again."],
"Uloženie zlyhalo.":["Uložení selhalo.","Saving failed."],
"AI ide cez tvoj vlastný kľúč":["AI jde přes tvůj vlastní klíč","AI uses your own key"],
"AI ide cez spoločný kľúč aplikácie":["AI jde přes společný klíč aplikace","AI uses the app's shared key"],
"AI zatiaľ nemá kľúč":["AI zatím nemá klíč","AI has no key yet"],
"Spoločný kľúč sa nepoužíva. Keď svoj kľúč odstrániš, použije sa spoločný, ak je zapnutý.":["Společný klíč se nepoužívá. Když svůj klíč odstraníš, použije se společný, pokud je zapnutý.","The shared key is not used. If you remove yours, the shared one is used when it is on."],
"Biblický text alebo otázka idú cez server do Google Gemini. Správca appky vidí tvoje meno a počet otázok, nie ich obsah. Ak si nižšie vložíš vlastný kľúč, použije sa ten tvoj a správca nevidí nič.":["Biblický text nebo otázka jdou přes server do Google Gemini. Správce aplikace vidí tvoje jméno a počet otázek, ne jejich obsah. Pokud si níže vložíš vlastní klíč, použije se ten tvůj a správce nevidí nic.","Bible text or your question goes through the server to Google Gemini. The app's administrator sees your name and the number of requests, not their content. If you add your own key below, yours is used and the administrator sees nothing."],
"Vlož si nižšie vlastný kľúč.":["Vlož si níže vlastní klíč.","Add your own key below."],
"Séria sa prerušila":["Série se přerušila","Your streak was broken"],
"Bola dlhá":["Trvala","It lasted"],
"Raz za mesiac ju môžeš obnoviť.":["Jednou za měsíc ji můžeš obnovit.","You can restore it once a month."],
"Teraz nie":["Teď ne","Not now"],
"Obnoviť sériu":["Obnovit sérii","Restore streak"],
"Séria je obnovená":["Série je obnovena","Streak restored"],
"Uložiť alebo zdieľať verš ako obrázok":["Uložit nebo sdílet verš jako obrázek","Save or share the verse as a picture"],
"Na výšku":["Na výšku","Portrait"],
"Štvorec":["Čtverec","Square"],
"Iná fotografia":["Jiná fotografie","Another photo"],
"Stiahnuť":["Stáhnout","Download"],
"Zdieľať":["Sdílet","Share"],
"Obrázok sa nepodarilo pripraviť. Skontroluj internet.":["Obrázek se nepodařilo připravit. Zkontroluj internet.","The picture could not be made. Check your internet."],
"Môj rok s Bibliou":["Můj rok s Biblí","My year with the Bible"],
"V tomto roku zatiaľ nie je žiadne čítanie.":["V tomto roce zatím není žádné čtení.","No reading in this year yet."],
"dní s Bibliou":["dní s Biblí","days with the Bible"],
"času s Bohom":["času s Bohem","time with God"],
"dní v rade najviac":["dní v řadě nejvíc","longest streak in days"],
"celých kníh Biblie":["celých knih Bible","whole Bible books"],
"naučených veršov":["naučených veršů","verses learned"],
"duchovných kníh":["duchovních knih","spiritual books"],
"Najčítanejšia kniha":["Nejčtenější kniha","Most read book"],
"Prečítané kapitoly po mesiacoch":["Přečtené kapitoly po měsících","Chapters read by month"],
"Čítať kapitolu nahlas":["Číst kapitolu nahlas","Read the chapter aloud"],
"Predošlý verš":["Předchozí verš","Previous verse"],
"Ďalší verš":["Další verš","Next verse"],
"Pokračovať v čítaní":["Pokračovat ve čtení","Continue reading"],
"Pozastaviť čítanie":["Pozastavit čtení","Pause reading"],
"Rýchlosť čítania":["Rychlost čtení","Reading speed"],
"Vypnúť čítanie nahlas":["Vypnout čtení nahlas","Stop reading aloud"],
"Čítanie nahlas sa nepodarilo spustiť. Skontroluj, či má zariadenie nainštalovaný slovenský hlas.":["Čtení nahlas se nepodařilo spustit. Zkontroluj, zda má zařízení nainstalovaný český hlas.","Reading aloud could not start. Check that a Slovak voice is installed on the device."],
"Tento prehliadač nevie čítať nahlas.":["Tento prohlížeč neumí číst nahlas.","This browser cannot read aloud."],
"V tomto zariadení chýba slovenský hlas. Pridáš ho v nastaveniach zariadenia pri prevode textu na reč.":["V tomto zařízení chybí slovenský hlas. Přidáš ho v nastavení zařízení u převodu textu na řeč.","This device has no Slovak voice. Add one in the device settings under text to speech."],
"Diktovať":["Diktovat","Dictate"],
"Počúvam, hovor…":["Poslouchám, mluv…","Listening, speak…"],
"Povoľ mikrofón v nastaveniach prehliadača.":["Povol mikrofon v nastavení prohlížeče.","Allow the microphone in the browser settings."],
"Diktovanie potrebuje internet.":["Diktování potřebuje internet.","Dictation needs internet."],
"Nenašiel sa mikrofón.":["Nenašel se mikrofon.","No microphone found."],
"Diktovanie sa nepodarilo spustiť.":["Diktování se nepodařilo spustit.","Dictation could not start."],
"Verše na zopakovanie":["Verše k zopakování","Verses to review"],
"Naučené verše sa vracajú v čoraz dlhších odstupoch.":["Naučené verše se vracejí ve stále delších odstupech.","Learned verses come back at growing intervals."],
"Ako to išlo?":["Jak to šlo?","How did it go?"],
"S chybami":["S chybami","With mistakes"],
"Povedz verš naspamäť, potom si ho ukáž.":["Řekni verš zpaměti, potom si ho ukaž.","Say the verse from memory, then show it."],
"Ukázať verš":["Ukázat verš","Show the verse"],
"Na dnes máš zopakované ✓":["Na dnešek máš zopakováno ✓","Done for today ✓"],
"zopakovať":["zopakovat","review"],
"Pripomienka na čítanie":["Připomínka čtení","Reading reminder"],
"Pripomenúť čítanie":["Připomenout čtení","Remind me to read"],
"Čas pripomienky":["Čas připomínky","Reminder time"],
"Čas na Bibliu":["Čas na Bibli","Time for the Bible"],
"Dnes ešte nemáš zapísané čítanie. Stačí aj jedna kapitola.":["Dnes ještě nemáš zapsané čtení. Stačí i jedna kapitola.","No reading logged today yet. Even one chapter is enough."],
"Na iPhone a iPade pripomienka funguje, len keď máš appku na ploche: v Safari ťukni na Zdieľať a potom Pridať na plochu.":["Na iPhonu a iPadu připomínka funguje, jen když máš aplikaci na ploše: v Safari klepni na Sdílet a potom Přidat na plochu.","On iPhone and iPad the reminder works only when the app is on the home screen: in Safari tap Share, then Add to Home Screen."],
"Tento prehliadač upozornenia nepodporuje.":["Tento prohlížeč upozornění nepodporuje.","This browser does not support notifications."],
"Upozornenia sú v prehliadači zakázané. Povoľ ich pre túto stránku v jeho nastaveniach.":["Upozornění jsou v prohlížeči zakázaná. Povol je pro tuto stránku v jeho nastavení.","Notifications are blocked in the browser. Allow them for this page in its settings."],
"Pripomienka príde aj pri zatvorenej appke, ale len keď v ten deň ešte nemáš zapísané čítanie.":["Připomínka přijde i při zavřené aplikaci, ale jen když v ten den ještě nemáš zapsané čtení.","The reminder comes even when the app is closed, but only if no reading is logged that day."],
"V zvolenom čase príde upozornenie, ale len keď v ten deň ešte nemáš zapísané čítanie.":["Ve zvolený čas přijde upozornění, ale jen když v ten den ještě nemáš zapsané čtení.","A notification comes at the chosen time, but only if no reading is logged that day."],
"Kód na pozvanie":["Kód k pozvání","Invite code"],
"Zatiaľ bez údajov":["Zatím bez údajů","No data yet"],
"Dnes čítané":["Dnes čteno","Read today"],
"Dnes zatiaľ bez čítania":["Dnes zatím bez čtení","No reading yet today"],
"Celá Biblia prečítaná":["Celá Bible přečtena","Whole Bible read"],
"Obľúbená kniha":["Oblíbená kniha","Favourite book"],
"Obľúbená kapitola":["Oblíbená kapitola","Favourite chapter"],
"Knihy Biblie tento rok":["Knihy Bible tento rok","Bible books this year"],
"Za čo sa máme modliť?":["Za co se máme modlit?","What shall we pray for?"],
"Napíš skupine…":["Napiš skupině…","Write to the group…"],
"Pridať modlitbu":["Přidat modlitbu","Add a prayer"],
"Napísať na nástenku":["Napsat na nástěnku","Write on the board"],
"Zatiaľ tu nie je žiadna modlitba.":["Zatím tu není žádná modlitba.","No prayers yet."],
"Na nástenke zatiaľ nič nie je.":["Na nástěnce zatím nic není.","Nothing on the board yet."],
"Prečítané z Biblie od dátumu (platí pre celú skupinu)":["Přečteno z Bible od data (platí pro celou skupinu)","Read from the Bible since a date (for the whole group)"],
"Spoločný plán čítania":["Společný plán čtení","Shared reading plan"],
"Čítajte v skupine rovnaké kapitoly.":["Čtěte ve skupině stejné kapitoly.","Read the same chapters as a group."]};
