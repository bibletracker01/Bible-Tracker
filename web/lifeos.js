/* Vzhľad LifeOS pre vloženú appku (?embed=app). LifeOS pošle farby, deň alebo noc, písmo nadpisov a zaoblenie;
   samostatná appka sa tým nemení a uložený vzhľad používateľa ostáva, ako je. */
(()=>{
  if(BT_EMBED!=='app')return;
  const HEX=/^#[0-9a-f]{3}([0-9a-f]{3})?$/i, FONT=/^[\w '",-]{0,80}$/, SIZE=/^\d{1,2}px$/;
  const BASE={dark:{accent:'#ff7a4f',on:'#210c04',p:['#ff7b72','#ff7a4f','#ffc27a','#8ee6b8']},
              light:{accent:'#b5360e',on:'#fff',p:['#b3261e','#b5360e','#8f5200','#176b45']}};
  const clean=x=>{
    const mode=x&&x.mode==='light'?'light':'dark',b=BASE[mode],ok=(v,re,d)=>typeof v==='string'&&re.test(v)?v:d;
    return {mode,accent:ok(x&&x.accent,HEX,b.accent),on:ok(x&&x.on,HEX,b.on),head:ok(x&&x.head,FONT,''),round:ok(x&&x.round,SIZE,''),p:b.p};
  };
  let saved=null;try{saved=JSON.parse(localStorage.getItem('bt-lifeos'))}catch(e){}
  window.btLife=clean(saved);
  const root=document.documentElement;
  const dress=()=>{
    const L=window.btLife;
    root.className=root.className.replace(/\b(look-\S+|premium|lt|dk)\b/g,'').trim();
    root.classList.add('look-life',L.mode==='light'?'lt':'dk');
    for(const [n,v] of [['--acc',L.accent],['--ink',L.on],['--head',L.head],['--r',L.round]])v?root.style.setProperty(n,v):root.style.removeProperty(n);
  };
  dress();
  addEventListener('message',e=>{
    if(e.source!==window.parent||!e.data||e.data.type!=='lifeos-look')return;
    window.btLife=clean(e.data.look);
    try{localStorage.setItem('bt-lifeos',JSON.stringify(window.btLife))}catch(err){}
    dress();
    if(typeof render==='function')try{render()}catch(err){}
  });
  /* pýta sa až po načítaní celej stránky, aby odpoveď mal kto prekresliť */
  addEventListener('load',()=>window.parent.postMessage({type:'lifeos-look?'},'*'));

  const font=document.createElement('link');font.rel='stylesheet';
  font.href='https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=Jost:wght@300;400;500&family=Fraunces:opsz,wght@9..144,500&display=swap';
  const style=document.createElement('style');
  const R='html:root.look-life.look-life';
  style.textContent=`
${R}{--bg:#0a0d14;--card:#121722;--card2:#1e2534;--fg:#eef1f6;--mut:#a3aec0;--soft:color-mix(in srgb,var(--acc) 20%,var(--card));--bad:#ff7b72;--nav:#121722;--sheet:#121722;--line:rgba(201,210,223,.16);--sh1:transparent;--sh2:transparent;--acct:var(--acc);--redt:#ff7b72!important;--yelt:#ffc27a!important;--grnt:#8ee6b8!important;--orat:#ff7a4f!important;color-scheme:dark;background:var(--bg)}
${R}.lt{--bg:#e6e9ed;--card:#f5f6f8;--card2:#dde2e9;--fg:#101a30;--mut:#4d586b;--bad:#b3261e;--nav:#f5f6f8;--sheet:#f5f6f8;--line:rgba(18,30,56,.15);--redt:#b3261e!important;--yelt:#8f5200!important;--grnt:#176b45!important;--orat:#b5360e!important;color-scheme:light}
${R} body{background:var(--bg);color:var(--fg);font-family:'Hanken Grotesk',system-ui,sans-serif}
${R} :is(button,input,select,textarea){font-family:inherit}
${R} svg text{font-family:'Hanken Grotesk',system-ui,sans-serif!important;font-weight:500!important}
${R} :is(h1,h2,.num,.big,.mid,.dh1){font-family:var(--head,Jost,system-ui,sans-serif);font-weight:300;letter-spacing:0}
${R} .bigpct{font-family:var(--head,Jost,system-ui,sans-serif);font-weight:300!important}
${R} :is(.card,.item,.fbtn:not(.on),.gm-tile){border:1px solid var(--line);border-radius:var(--r,24px);box-shadow:none}
${R} :is(.card,.item) :is(.card,.item){border-radius:calc(var(--r,24px)*.7)}
${R} :is(.card,.item){background:var(--card)}
${R} :is(input,select,textarea){border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--fg);box-shadow:none}
${R} option{background:var(--sheet);color:var(--fg)}
${R} dialog{border:1px solid var(--line);background:var(--sheet);color:var(--fg)}
${R} button.icon{border:1px solid var(--line);background:transparent;box-shadow:none}
${R} :is(button.pri,.playpill,.chips button.on,.chips button[aria-pressed=true]){background:var(--acc);color:var(--ink);box-shadow:none}
${R} .bar{height:6px;background:var(--line);box-shadow:none}
${R} .bar i{background:var(--acc)}
${R} svg.chart rect{rx:6px}
${R} svg circle:not([data-ring]){stroke:var(--line)!important;stroke-width:5px}
${R} svg circle[data-ring]{stroke-width:5px}
${R} nav{background:color-mix(in srgb,var(--nav) 88%,transparent);border:1px solid var(--line);box-shadow:none;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
${R} nav button[aria-current=page]{background:var(--line);color:var(--acc)}`;
  document.head.append(font,style);
})();
