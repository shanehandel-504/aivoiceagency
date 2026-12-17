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
  for(const t of ['pulse','videos','calls','builder','closer']){
    await p.locator(`#tabbar [data-tab="${t}"]`).click();await p.waitForTimeout(1800);
    const m=await p.evaluate((t)=>{const v=document.getElementById('v-'+t);const de=document.documentElement;
      const over=[];document.querySelectorAll('#app *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.right>innerWidth+1||r.left<-1)){const sc=e.closest('.reel,.vgrid');if(!sc)over.push((e.className||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))}});
      const small=[];v.querySelectorAll('a,button,summary,input,select').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.height&&r.height<44)small.push((e.textContent||e.className).trim().slice(0,24)+':'+Math.round(r.height))});
      return{docW:de.scrollWidth,winW:innerWidth,viewScrollW:v.scrollWidth,viewClientW:v.clientWidth,kids:v.querySelectorAll('*').length,over:over.slice(0,8),small:small.slice(0,8),text:v.innerText.length}},t);
    m.contrast=await p.evaluate(CONTRAST);r.tabs[t]=m;
    await p.screenshot({path:`${OUT}/hq-${name}-${t}.png`});
  }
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
  r.errors=errs;
  for(const a of ['/hq/manifest.webmanifest','/hq/icon-180.png','/hq/icon-192.png','/hq/icon-512.png','/hq/icon-512-maskable.png','/hq/hq-app.css','/hq/hq-app.js','/hq/sw.js']){const x=await ctx.request.get(BASE+a);(r.assets=r.assets||{})[a]=x.status()}
  await ctx.close();
}
await b.close();console.log(JSON.stringify(res,null,1));})().catch(e=>{console.error('GATE CRASH',e);process.exit(1)});
