const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8765', PIN=process.env.PIN||'246810', OUT=process.env.OUT||__dirname+'/shots';
require('fs').mkdirSync(OUT,{recursive:true});
const CONTRAST=`(()=>{function lum(c){const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function parse(s){const m=/rgba?\\(([^)]+)\\)/.exec(s);if(!m)return null;const p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return{c:p.slice(0,3),a:p.length>3?p[3]:1}}
function bg(el){let e=el;while(e){const cs=getComputedStyle(e);const p=parse(cs.backgroundColor);if(p&&p.a>0.99)return p.c;if(p&&p.a>0.01)return null;if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;e=e.parentElement}return[9,10,13]}
const out=[];let min=99,n=0;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode()){if(!t.nodeValue.trim())continue;const el=t.parentElement;if(!el||el.closest('[hidden]'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<.99)continue;const r=el.getBoundingClientRect();if(r.width<1||r.height<1)continue;const f=parse(cs.color);const b=bg(el);if(!f||!b){out.push({t:t.nodeValue.trim().slice(0,30),why:'bg?'});continue}const L1=lum(f.c),L2=lum(b);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);n++;if(cr<min)min=cr;if(cr<6.2)out.push({t:t.nodeValue.trim().slice(0,30),cr:+cr.toFixed(2),fg:cs.color,bg:b.join(','),cls:el.className})}
return{min:+min.toFixed(2),n,bad:out.slice(0,12)}})()`;
(async()=>{const b=await chromium.launch();const res={};let fail=0;
for(const [name,vp,mob] of [['390',{width:390,height:844},true],['1440',{width:1440,height:900},false]]){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const p=await ctx.newPage();const errs=[];
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
  const r=res[name]={};
  const resp=await p.goto(BASE+'/hq/',{waitUntil:'networkidle'});
  r.status=resp.status();r.robots=resp.headers()['x-robots-tag'];
  r.lockVisible=await p.locator('#lock').isVisible();r.appHidden=!(await p.locator('#app').isVisible());
  r.blankViews=await p.evaluate(()=>[...document.querySelectorAll('#views section')].every(s=>!s.children.length));
  r.lockContrast=await p.evaluate(CONTRAST);
  await p.screenshot({path:`${OUT}/hq-${name}-lock.png`});
  // wrong pin
  for(const d of '111111')await p.locator(`#pad [data-k="${d}"]`).click();
  await p.waitForTimeout(1500);r.wrongMsg=await p.locator('#lock-msg').innerText();r.stillLocked=await p.locator('#lock').isVisible();
  for(const d of PIN)await p.locator(`#pad [data-k="${d}"]`).click();
  await p.waitForSelector('#app:not([hidden])',{timeout:8000});await p.waitForTimeout(1500);
  r.tabs={};
  for(const t of ['pulse','inbox','videos','calls','builder','closer']){
    await p.locator(`#tabbar [data-tab="${t}"]`).click();await p.waitForTimeout(1800);
    const m=await p.evaluate((t)=>{const v=document.getElementById('v-'+t);const de=document.documentElement;
      const over=[];document.querySelectorAll('#app *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.right>innerWidth+1||r.left<-1)){const sc=e.closest('.reel,.vgrid');if(!sc)over.push((e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))}});
      const small=[];v.querySelectorAll('a,button,summary,input,select').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.height&&r.height<44)small.push((e.textContent||e.className).trim().slice(0,24)+':'+Math.round(r.height))});
      return{docW:de.scrollWidth,winW:innerWidth,viewScrollW:v.scrollWidth,viewClientW:v.clientWidth,kids:v.querySelectorAll('*').length,over:over.slice(0,8),small:small.slice(0,8),text:v.innerText.length}},t);
    m.contrast=await p.evaluate(CONTRAST);r.tabs[t]=m;
    await p.screenshot({path:`${OUT}/hq-${name}-${t}.png`});
  }
  // Inbox (BOX-008): the seeded cards, the running AI pause chip, the plain "unknown channel" card and the tab badge
  await p.locator('#tabbar [data-tab="inbox"]').click();await p.waitForTimeout(700);
  r.inbox=await p.evaluate(()=>({cards:document.querySelectorAll('#v-inbox .ibcard').length,heads:[...document.querySelectorAll('#v-inbox .ibcard h3')].map(x=>x.textContent),
    needs:document.querySelectorAll('#v-inbox .ibcard.needs').length,paused:[...document.querySelectorAll('#v-inbox .ibcard .pill.warn')].map(x=>x.textContent),
    unknownLines:[...document.querySelectorAll('#v-inbox .ibcard p.sub')].filter(x=>/did not name the channel/.test(x.textContent)).length,
    badge:(document.getElementById('tab-inbox-n')||{}).textContent,mode:(document.getElementById('ib-mode')||{}).textContent}));
  // builder flow
  await p.locator('#tabbar [data-tab="builder"]').click();
  await p.locator('#lb-say').fill('Apex Roofing in Phoenix');await p.locator('#lb-go').click();await p.waitForTimeout(1200);
  r.builder=await p.evaluate(()=>({url:(document.querySelector('#lb-url')||{}).textContent,doms:(document.querySelector('#lb-dom')||{}).textContent,sms:(document.querySelector('#lb-share')||{}).href}));
  await p.screenshot({path:`${OUT}/hq-${name}-builder-built.png`});
  // closer: open first accordion + copy
  await p.locator('#tabbar [data-tab="closer"]').click();await p.waitForTimeout(500);
  const acc=p.locator('#v-closer details.acc');r.closerCards=await acc.count();
  if(r.closerCards){await acc.first().locator('summary').click();await p.waitForTimeout(300);await p.screenshot({path:`${OUT}/hq-${name}-closer-open.png`});}
  // videos: counts
  await p.locator('#tabbar [data-tab="videos"]').click();await p.waitForTimeout(800);
  r.videos=await p.evaluate(()=>({slides:document.querySelectorAll('#v-videos .slide').length,first:(document.querySelector('#v-videos .slide h3')||{}).textContent,staged:[...document.querySelectorAll('#v-videos .slide .pill')].map(x=>x.textContent).slice(0,6)}));
  if(mob){await p.locator('#v-videos .seg button',{hasText:'Grid'}).click();await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/hq-${name}-videos-grid.png`});
    r.gridOver=await p.evaluate(()=>{const g=document.querySelector('#v-videos .vgrid');return{sw:g.scrollWidth,cw:g.clientWidth,cells:g.children.length,firstH:Math.round(g.children[0].getBoundingClientRect().height)}});
    await p.locator('#v-videos .vcell').nth(3).click();await p.waitForTimeout(900);await p.screenshot({path:`${OUT}/hq-${name}-videos-slide4.png`});
    await p.locator('#v-videos .slide-btns .btn-pri').nth(3).click().catch(()=>{});}
  await p.locator('#tabbar [data-tab="calls"]').click();await p.waitForTimeout(600);
  await p.locator('#v-calls .pl-btn').first().scrollIntoViewIfNeeded();await p.locator('#v-calls .pl-btn').first().click();await p.waitForTimeout(1500);
  r.player=await p.evaluate(()=>{const a=document.querySelector('#v-calls audio');const pl=a.closest('.player');return{paused:a.paused,t:+a.currentTime.toFixed(2),btn:pl.querySelector('.pl-btn').textContent,time:pl.querySelector('.pl-time').textContent,native:document.querySelectorAll('#v-calls audio[controls]').length}});
  await p.screenshot({path:`${OUT}/hq-${name}-calls-player.png`});await p.locator('#v-calls .pl-btn').first().click();
  r.calls=await p.evaluate(()=>({audios:document.querySelectorAll('#v-calls audio').length,tels:[...document.querySelectorAll('#v-calls a[href^="tel:"]')].map(a=>a.getAttribute('href'))}));
  // reload -> remembered
  await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(1200);r.remembered=await p.locator('#app').isVisible();
  // lock
  await p.locator('#lock-btn').click();await p.waitForTimeout(400);
  r.locked=await p.locator('#lock').isVisible();r.blankAfterLock=await p.evaluate(()=>[...document.querySelectorAll('#views section')].every(s=>!s.children.length)&&!localStorage.getItem('avahq.t')&&!sessionStorage.getItem('avahq.t'));
  // Inbox poll (BOX-008): one 30-second read on every tab, none while the page is hidden, never two timers. Own page, stopped clock.
  {const c2=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});const q=await c2.newPage();let feeds=0;
    q.on('console',m=>{if(m.type()==='error')errs.push('POLL '+m.text())});q.on('pageerror',e=>errs.push('POLL PAGEERR '+e.message));
    q.on('request',x=>{if(x.url().includes('op=responder-feed'))feeds++});
    await q.clock.install();
    await q.goto(BASE+'/hq/',{waitUntil:'networkidle'});
    for(const d of PIN)await q.locator(`#pad [data-k="${d}"]`).click();
    await q.waitForSelector('#app:not([hidden])',{timeout:8000});await q.waitForTimeout(800);
    await q.clock.pauseAt(new Date(Date.now()+1000));
    const step=async(ms)=>{const n=feeds;if(ms)await q.clock.runFor(ms);await q.waitForTimeout(250);return feeds-n};
    const tab=async(t)=>{const n=feeds;await q.locator(`#tabbar [data-tab="${t}"]`).click();await q.waitForTimeout(250);return feeds-n};
    const hide=async(v)=>{const n=feeds;await q.evaluate((v)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))},v);await q.waitForTimeout(250);return feeds-n};
    const P=r.poll={atUnlock:feeds};                       // 1 · the first read
    P.pulse30=await step(30000);                           // 1 · Pulse keeps the poll
    P.openCloser=await tab('closer');P.closer30=await step(30000);   // 0 then 1
    let sw=0;for(const t of ['pulse','videos','calls','builder','closer','pulse','builder'])sw+=await tab(t);
    P.tabSwitches=sw;P.afterSwitch60=await step(60000);    // 0 then 2 · still one timer
    P.onHide=await hide(true);P.hidden120=await step(120000);        // 0 then 0 · quiet while hidden
    P.onShow=await hide(false);P.shown60=await step(60000);          // 1 then 2 · back with one timer
    P.openInbox=await tab('inbox');P.inbox30=await step(30000);      // 1 (a fresh read on open) then 1
    await q.locator('#lock-btn').click();await q.waitForTimeout(250);P.locked60=await step(60000);   // 0 · locked means no reads
    const want={atUnlock:1,pulse30:1,openCloser:0,closer30:1,tabSwitches:0,afterSwitch60:2,onHide:0,hidden120:0,onShow:1,shown60:2,openInbox:1,inbox30:1,locked60:0};
    P.pass=Object.keys(want).every(k=>P[k]===want[k]);if(!P.pass){P.want=want;fail++;}
    await c2.close();}
  r.errors=errs;
  for(const a of ['/hq/manifest.webmanifest','/hq/icon-180.png','/hq/icon-192.png','/hq/icon-512.png','/hq/icon-512-maskable.png','/hq/hq-app.css','/hq/hq-app.js','/hq/sw.js']){const x=await ctx.request.get(BASE+a);(r.assets=r.assets||{})[a]=x.status()}
  await ctx.close();
}
await b.close();console.log(JSON.stringify(res,null,1));if(fail){console.error('GATE FAIL · Inbox poll');process.exit(1);}})().catch(e=>{console.error('GATE CRASH',e);process.exit(1)});
