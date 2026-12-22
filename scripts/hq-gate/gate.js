const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:8765', PIN=process.env.PIN||'246810', OUT=process.env.OUT||__dirname+'/shots';
require('fs').mkdirSync(OUT,{recursive:true});
const CONTRAST=`(()=>{function lum(c){const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function parse(s){const m=/rgba?\\(([^)]+)\\)/.exec(s);if(!m)return null;const p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return{c:p.slice(0,3),a:p.length>3?p[3]:1}}
function bg(el){let e=el;while(e){const cs=getComputedStyle(e);const p=parse(cs.backgroundColor);if(p&&p.a>0.99)return p.c;if(p&&p.a>0.01)return null;if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;e=e.parentElement}return[9,10,13]}
const out=[];let min=99,n=0;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;while(t=w.nextNode()){if(!t.nodeValue.trim())continue;const el=t.parentElement;if(!el||el.closest('[hidden]'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<.99)continue;const r=el.getBoundingClientRect();if(r.width<1||r.height<1)continue;const f=parse(cs.color);const b=bg(el);if(!f||!b){out.push({t:t.nodeValue.trim().slice(0,30),why:'bg?'});continue}const L1=lum(f.c),L2=lum(b);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);n++;if(cr<min)min=cr;if(cr<6.2)out.push({t:t.nodeValue.trim().slice(0,30),cr:+cr.toFixed(2),fg:cs.color,bg:b.join(','),cls:el.className})}
return{min:+min.toFixed(2),n,bad:out.slice(0,12)}})()`;
/* ---- Inbox v2.2 (Dec 21 2026): the send button, the undo and the list, on the made-up cards of server.js only ----
   These checks tap Approve & Send, so they run only against the local gate server (it answers /__seed and its stand-in sender
   sends nothing). Against any other address they are skipped. Each check opens its own page with fresh cards and a stopped clock. */
async function inboxGate(b){
  const R={},bad=[];const local=/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE);
  const seeded=local&&await fetch(BASE+'/__seed').then(async r=>r.ok&&await r.text()==='ok').catch(()=>false);
  if(!seeded)return{skipped:'not the local gate server',bad};
  const hook=async()=>(await(await fetch(BASE+'/__calls')).json()).filter(c=>/hq-approve-send/.test(c)).length;
  const HIDE=(v)=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))};
  for(const [name,vp,mob] of [['360',{width:360,height:800},true],['390',{width:390,height:844},true],['1440',{width:1440,height:900},false]]){
    const r=R[name]={};
    const say=(k,pass,got)=>{r[k]=pass?'ok':'FAIL '+JSON.stringify(got);if(!pass)bad.push(name+' '+k)};
    const run=async(title,fn,opt={})=>{
      await fetch(BASE+'/__seed');if(opt.sender)await fetch(BASE+'/__sender?mode='+opt.sender);
      const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob,reducedMotion:opt.still?'reduce':'no-preference'});
      const q=await ctx.newPage(),errs=[],sent=[],reviews=[];let feeds=0;
      q.on('console',m=>{if(m.type()==='error'&&!(opt.net&&/Failed to load resource/.test(m.text())))errs.push(m.text())});q.on('pageerror',e=>errs.push('PAGEERR '+e.message));
      q.on('request',x=>{const u=x.url();if(u.includes('op=responder-feed'))feeds++;if(u.includes('op=responder-approve'))sent.push((x.postDataJSON()||{}).id);if(u.includes('op=responder-review'))reviews.push(x.postDataJSON())});
      await q.clock.install();await q.goto(BASE+'/hq/',{waitUntil:'networkidle'});
      for(const d of PIN)await q.locator(`#pad [data-k="${d}"]`).click();
      await q.waitForSelector('#app:not([hidden])',{timeout:8000});await q.locator('#tabbar [data-tab="inbox"]').click();await q.waitForSelector('.ibcard');await q.waitForTimeout(300);
      await q.clock.pauseAt(new Date(Date.now()+1000));await q.waitForTimeout(150);
      const T={q,sent,reviews,feeds:()=>feeds,go:async(ms)=>{await q.clock.runFor(ms);await q.waitForTimeout(300)},real:(ms)=>q.waitForTimeout(ms),
        card:(t)=>q.locator('#v-inbox .ibcard',{hasText:t}),tap:async(l)=>mob?l.tap():l.click(),shot:(n)=>q.screenshot({path:`${OUT}/inbox-${name}-${n}.png`}),
        face:async(c)=>c.evaluate(e=>{const g=e.querySelector('.ibgo'),l=e.querySelector('.ibline');return{btn:g&&!g.hidden?g.innerText.replace(/\s+/g,' ').trim():'',line:l&&!l.hidden?l.textContent:''}}),
        contrast:async(k)=>{const c=await q.evaluate(CONTRAST);say(k+' contrast 6.2',c.min>=6.2&&!c.bad.length,c)}};
      try{await fn(T);say(title+' · no page errors',!errs.length,errs)}catch(e){say(title+' · ran',false,String(e.message).slice(0,300))}
      await ctx.close();};

    await run('list',async({q,card,go,tap,shot,contrast,feeds})=>{
      const m=await q.evaluate(()=>{const v=document.getElementById('v-inbox'),t=(e)=>e.innerText.replace(/\s+/g,' ').trim(),A=(s,r)=>[...(r||v).querySelectorAll(s)];
        A('details').forEach(d=>d.closest('[hidden]')||(d.open=false));
        const shown=A('a,button,summary').map(e=>[e,e.getBoundingClientRect()]).filter(x=>x[1].width&&x[1].height);
        return{pills:A('.ibpill').map(t),pillH:Math.min(...A('.ibpill').map(e=>e.getBoundingClientRect().height)),pressed:A('.ibpill[aria-pressed="true"]').map(t),
          first:v.querySelector('.ibcard h3').textContent,firstHot:t(v.querySelector('.ibcard .ibhot')),hots:A('.ibhot').length,mode:t(document.getElementById('ib-mode')),
          meterTitle:t(document.querySelector('#ib-meter h3')),meters:A('[role="meter"] p').map(t),marks:A('.ibcard').every(c=>c.querySelector('.ibch svg')&&c.querySelector('.ibch').textContent),
          small:shown.filter(x=>x[1].height<44||x[1].width<44).map(x=>t(x[0])),cut:A('.btn,.ibpill,.ibch,.ibwhen,.pill,.ibchip').filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(t),
          wide:[document.documentElement.scrollWidth-innerWidth,v.scrollWidth-v.clientWidth],off:A('*').filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.closest('.ibsr')&&(r.right>innerWidth+1||r.left<-1)}).length,
          xss:[window.__xss===undefined,A('.ibcard img,.ibcard script,.ibcard iframe').length,A('a').filter(a=>!/^https:\/\//.test(a.href)||a.rel.indexOf('noopener')<0).length]}});
      const P=['All','SMS','IG DM','FB','WhatsApp','TikTok','Form','Gmail'];
      say('8 pills in order with counts',m.pills.length===8&&m.pills.every((t,i)=>new RegExp('^'+P[i]+' \\d+$').test(t))&&m.pills.join('|')==='All 12|SMS 4|IG DM 1|FB 2|WhatsApp 1|TikTok 1|Form 1|Gmail 1',m.pills);
      say('one pill pressed, pills 48px',m.pressed.length===1&&m.pressed[0]==='All 12'&&m.pillH>=48,[m.pressed,m.pillH]);
      say('hot card first',m.first==='Dana Sampleton'&&m.firstHot==='NEEDS SHANE \u2014 HOT MONEY'&&m.hots===1,[m.first,m.firstHot,m.hots]);
      say('mode pill',m.mode==='STAGE LOCK ON \u00b7 0 AUTO-SENDS',m.mode);
      say('meter',m.meterTitle==='Stage-B Graduation Meter'&&m.meters.join('|')===P.slice(1).map(p=>p+' 0/10 clean approvals').join('|'),[m.meterTitle,m.meters]);
      say('channel mark and name on every card',m.marks,0);say('targets 44px',!m.small.length,m.small);say('no cut words',!m.cut.length,m.cut);
      say('no sideways scroll',m.wide.every(x=>x<=0)&&!m.off,[m.wide,m.off]);say('card words stay plain text',m.xss[0]&&!m.xss[1]&&!m.xss[2],m.xss);
      const btns=(t)=>card(t).evaluate(e=>[...e.querySelectorAll('a,button')].filter(x=>x.getBoundingClientRect().height).map(x=>x.innerText.replace(/\s+/g,' ').trim()));
      const eq=async(k,t,want)=>{const g=await btns(t);say(k,g.join('|')===want.join('|'),g)};
      await eq('sendable card buttons','Sam Placeholder',['Approve & Send','Copy Reply','Open Thread','Not right','Mark reviewed']);
      await eq('test card buttons','Test Card',['Approve & Send (test, goes nowhere)','Copy Reply','Not right','Mark reviewed']);
      await eq('Gmail card buttons','two shops',['Open Gmail Draft','Sent as drafted','Copy Reply','Not right','Mark reviewed']);
      await eq('no contact: no send button','three locations',['Copy Reply','Not right','Mark reviewed']);
      await eq('window closed: no send button','Lee Fictional',['Open Thread','Mark reviewed']);
      await eq('comment: no send button','Jo Example',['Copy Reply','Open Thread','Not right','Mark reviewed']);
      await eq('a script link never becomes a button','onerror',['Approve & Send','Copy Reply','Not right','Mark reviewed']);
      const words=async(t)=>(await card(t).innerText()).replace(/\s+/g,' ');
      say('window words',/Reply window closes in 5h 1\dm/.test(await words('Riley Mockley'))&&(await words('Lee Fictional')).includes('Window closed. Wait for them to write again.'),[await words('Riley Mockley'),await words('Lee Fictional')]);
      const w=await words('Sam Placeholder');say('source, chip, message count, guard',['Live AI draft','Tapped on the site: price','2 MESSAGES','Guardrail 0/0 pass'].every(x=>w.includes(x))&&(await words('Dana Sampleton')).includes('House rule')&&(await words('Test Card')).includes('Stand-in draft'),w);
      const d=card('Sam Placeholder').locator('details');say('last call starts closed',!(await d.evaluate(e=>e.open)),1);
      await shot('top');await tap(d.locator('summary'));say('last call opens',/Asked.*What happened.*Booking/s.test(await d.innerText()),await d.innerText());
      await tap(q.locator('#ib-p-sms'));await contrast('list');
      const f0=feeds();await go(30000);const heads=await q.evaluate(()=>[document.querySelector('.ibpill[aria-pressed="true"]').id,document.querySelectorAll('#ib-cols .ibcard').length,document.querySelector('.ibcall').open,(document.getElementById('ib-hint').hidden?'':document.getElementById('ib-hint').textContent)]);
      say('filter and open box stay through a poll',feeds()===f0+1&&heads[0]==='ib-p-sms'&&heads[1]===4&&heads[2]===true&&/^1 hot money/.test(heads[3]),[feeds()-f0,heads]);
      await tap(q.locator('#ib-hint'));say('hot hint shows all again',await q.locator('#ib-p-all').getAttribute('aria-pressed')==='true',0);
      const H=await q.evaluate(()=>document.getElementById('v-inbox').scrollHeight+(innerWidth<900?140:70));await q.setViewportSize({width:vp.width,height:H});await shot('full');});

    await run('undo',async({q,card,go,tap,face,sent,shot,contrast})=>{const c=card('Sam Placeholder'),g=c.locator('.ibgo');
      await tap(g);await go(200);const a=await face(c);await go(1000);const b2=await face(c);await g.scrollIntoViewIfNeeded();await contrast('countdown');await shot('countdown');
      say('tap starts 4 and counts down',a.btn==='Sending in 4\u2026 Undo'&&b2.btn==='Sending in 3\u2026 Undo',[a,b2]);
      await tap(g);await go(100);const c2=await face(c);await go(12000);say('undo sends nothing',c2.btn==='Approve & Send'&&!sent.length&&(await face(c)).btn==='Approve & Send',[c2,sent]);
      await tap(g);await go(1000);await tap(g);await go(150);await tap(g);await go(12000);say('double tap on undo stays stopped',!sent.length&&(await face(c)).btn==='Approve & Send',[sent,await face(c)]);});

    await run('send',async({q,card,go,real,tap,face,sent,shot,contrast})=>{const c=card('Sam Placeholder'),g=c.locator('.ibgo'),id=await c.getAttribute('data-id'),h0=await hook();
      await tap(g);await go(3700);const before=sent.length;await go(500);const busy=await face(c);
      say('4 seconds, then one approve with this card id',before===0&&sent.length===1&&sent[0]===id,[before,sent]);say('shows Sending',busy.btn==='Sending\u2026'&&await g.getAttribute('aria-disabled')==='true',busy);
      await g.evaluate(e=>e.click());await go(900);await g.evaluate(e=>e.click());await real(500);await go(2500);const done=await face(c);await c.scrollIntoViewIfNeeded();await contrast('sent');await shot('sent');
      say('then Sent and the time',done.btn===''&&/^Sent \d{1,2}:\d\d/.test(done.line),done);await go(65000);
      say('one tap, one call, one send',sent.length===1&&await hook()===h0+1,[sent,await hook()-h0]);say('sent card stays in view on this visit',await c.count()===1&&!(await c.evaluate(e=>!!e.closest('#ib-rev'))),0);
      const sms=await q.locator('[role="meter"] p').first().innerText();say('meter counts the clean send',sms==='SMS 1/10 clean approvals',sms);
      await q.locator('#tabbar [data-tab="pulse"]').click();await q.locator('#tabbar [data-tab="inbox"]').click();await real(300);say('next visit it is under Reviewed',await c.evaluate(e=>!!e.closest('#ib-rev')),0);
      await tap(q.locator('#ib-rev > summary'));await real(100);await contrast('reviewed');await q.locator('#ib-rev > summary').scrollIntoViewIfNeeded();await q.evaluate(()=>document.querySelector('#ib-rev').scrollIntoView());await shot('reviewed');
      await tap(c.locator('[data-act="wrong"]'));await real(500);const w=await c.innerText(),m0=await q.locator('[role="meter"] p').first().innerText();say('a sent card can still be marked Not right',/You marked it not right/.test(w)&&/Sent \d/.test(w)&&m0==='SMS 0/10 clean approvals'&&sent.length===1,[w,m0]);});

    await run('poll while counting',async({q,card,go,real,tap,face,sent,feeds,shot})=>{const c=card('Riley Mockley'),g=c.locator('.ibgo'),id=await c.getAttribute('data-id');
      await tap(card('Sam Placeholder').locator('summary'));await go(27500);await g.scrollIntoViewIfNeeded();await fetch(BASE+'/__card');const f0=feeds();
      await tap(g);await g.focus();await q.evaluate(()=>{window.__g=document.activeElement;window.__y=window.__g.getBoundingClientRect().top});await go(1000);const a=await face(c),n0=feeds()-f0;await go(1500);await real(200);
      const s=await q.evaluate(()=>({same:document.activeElement===window.__g&&window.__g.isConnected,open:[...document.querySelectorAll('.ibcall')].every(d=>d.open),fresh:/New Arrival/.test(document.getElementById('ib-cols').textContent),moved:Math.round(Math.abs(window.__g.getBoundingClientRect().top-window.__y))})),z=await face(c);
      say('a poll keeps the countdown',feeds()-f0===1&&n0<=1&&/^Sending in [34]\u2026 Undo$/.test(a.btn)&&/^Sending in 2\u2026 Undo$/.test(z.btn)&&s.fresh,[feeds()-f0,a,z,s]);
      say('a poll keeps the focus, the open box and the place',s.same&&s.open&&s.moved<=2,s);await shot('poll');
      await go(1800);await go(40000);say('still one approve after the poll',sent.length===1&&sent[0]===id,sent);});

    await run('double tap',async({card,go,tap,face,sent})=>{const c=card('Dana Sampleton'),g=c.locator('.ibgo');await tap(g);await tap(g);await go(100);const a=await face(c);await go(200);await tap(g);await go(100);const z=await face(c);await go(5000);await go(40000);
      say('double tap is one call',/^Sending in 4/.test(a.btn)&&/^Sending in 4/.test(z.btn)&&sent.length===1,[a,z,sent]);});

    await run('two cards',async({card,go,tap,face,sent})=>{const a=card('Sam Placeholder'),z=card('Dana Sampleton'),id=await z.getAttribute('data-id');await tap(a.locator('.ibgo'));await go(1000);await tap(z.locator('.ibgo'));await go(1000);await tap(a.locator('.ibgo'));await go(9000);
      say('two countdowns: undo on one does not touch the other',sent.length===1&&sent[0]===id&&(await face(a)).btn==='Approve & Send',[sent,await face(a)]);});

    await run('hidden page',async({q,card,go,tap,face,sent,shot,contrast})=>{const c=card('Sam Placeholder'),g=c.locator('.ibgo');await tap(g);await go(1500);await q.evaluate(HIDE,true);await go(10000);await q.evaluate(HIDE,false);await go(10000);const f=await face(c);
      await g.scrollIntoViewIfNeeded();await contrast('stopped');await shot('stopped');say('a hidden page cancels',!sent.length&&f.btn==='Approve & Send'&&f.line==='Not sent: you left this screen. Tap again to send it.',[sent,f]);
      await tap(g);await go(1500);await q.locator('#tabbar [data-tab="pulse"]').click();await go(10000);await q.locator('#tabbar [data-tab="inbox"]').click();await go(200);say('leaving the tab cancels',!sent.length&&(await face(c)).btn==='Approve & Send',[sent,await face(c)]);
      await tap(g);await go(1500);await q.clock.fastForward(60000);await go(300);say('a phone that slept never sends late',!sent.length,[sent,await face(c)]);
      await go(1000);await tap(g);await go(1500);await q.locator('#lock-btn').click();await go(10000);say('locking cancels',!sent.length&&await q.locator('#lock').isVisible(),sent);});

    await run('sender off',async({card,go,tap,face,sent,shot,contrast})=>{const c=card('Sam Placeholder');await tap(c.locator('.ibgo'));await go(4300);await go(300);const f=await face(c);await c.locator('.ibgo').scrollIntoViewIfNeeded();await contrast('not sent');await shot('not-sent');
      say('sender off: plain reason, button back',f.btn==='Approve & Send'&&f.line==='Not sent: the sender is off. Nothing went out.'&&sent.length===1,[f,sent]);await go(61000);say('and it never tries again alone',sent.length===1&&(await face(c)).btn==='Approve & Send',[sent,await face(c)]);},{sender:'off',net:true});

    await run('sender quiet',async({card,go,real,tap,face,sent})=>{const c=card('Sam Placeholder');await tap(c.locator('.ibgo'));await go(4300);await go(61000);const f=await face(c);say('nobody picked it up yet: stays Sending, one call',f.btn==='Sending\u2026'&&sent.length===1,[f,sent]);
      await tap(c.locator('[data-act="wrong"]'));await real(500);const w=await c.evaluate(e=>[!!e.closest('#ib-rev'),/Sending|Sent \d/.test(e.textContent)]);say('Not right takes it back',w[0]&&!w[1]&&sent.length===1,[w,sent]);},{sender:'quiet'});

    await run('send refused',async({card,go,real,tap,face,sent})=>{const c=card('Sam Placeholder');await tap(c.locator('.ibgo'));await go(4300);await real(600);await go(2600);const f=await face(c);
      say('refused: plain reason, no send button',f.btn===''&&f.line==='Not sent: they turned messages off. Do not write to them.'&&sent.length===1,[f,sent]);},{sender:'fail'});

    await run('connection drops',async({q,card,go,tap,face,sent,shot,contrast})=>{const c=card('Sam Placeholder');await q.route('**/api/hq?op=responder-approve*',x=>x.abort());await tap(c.locator('.ibgo'));await go(4300);await go(300);const f=await face(c);await c.locator('.ibline').scrollIntoViewIfNeeded();await contrast('unsure');await shot('unsure');
      say('dropped line: not sure, no send button',f.btn===''&&f.line==='Not sure it went. Check the thread first.'&&sent.length===1,[f,sent]);await go(5000);say('and no second call',sent.length===1,sent);},{net:true});

    await run('draft changed',async({q,card,go,tap,face,sent})=>{const c=card('Sam Placeholder'),id=await c.getAttribute('data-id');await go(27500);
      await q.route('**/api/hq?op=responder-feed*',async x=>{const a=await x.fetch(),j=await a.json();j.items.forEach(i=>{if(i.id===id)i.reply='A new draft came in.'});await x.fulfill({response:a,json:j})});
      await tap(c.locator('.ibgo'));await go(2500);await go(8000);const f=await face(c);say('a changed draft stops the countdown',!sent.length&&f.line==='Not sent: the card changed. Read it again first.',[sent,f]);});

    await run('test card and marks',async({q,card,go,real,tap,face,sent,reviews})=>{const c=card('Test Card');await tap(c.locator('.ibgo'));await go(4300);await real(600);await go(2600);const f=await face(c);say('test card goes nowhere',/^Sent \d{1,2}:\d\d.*\(test, went nowhere\)$/.test(f.line)&&sent.length===1,[f,sent]);
      await tap(card('two shops').locator('[data-act="byhand"]'));await real(400);await tap(card('Riley Mockley').locator('[data-act="wrong"]'));await real(400);await go(100);
      const m=await q.locator('[role="meter"] p').allInnerTexts();say('Sent as drafted and Not right reach the server',reviews.map(x=>x.action).join()==='sent-by-hand,not-right'&&m[6]==='Gmail 1/10 clean approvals'&&m[0]==='SMS 0/10 clean approvals',[reviews.map(x=>x.action),m]);
      say('both cards moved to Reviewed',await q.evaluate(()=>/Riley Mockley/.test(document.getElementById('ib-rev').textContent)&&/two shops/.test(document.getElementById('ib-rev').textContent)),0);});

    await run('reduced motion',async({q,card,go,tap,face})=>{const c=card('Sam Placeholder');await tap(c.locator('.ibgo'));await go(1200);const bar=await c.locator('.ibgo i').evaluate(e=>getComputedStyle(e).display);say('reduced motion: numbers only, no bar',bar==='none'&&/^Sending in 3/.test((await face(c)).btn),bar);},{still:true});
  }
  await fetch(BASE+'/__seed');
  return Object.assign(R,{bad});
}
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
res.inboxV22=await inboxGate(b);
await b.close();console.log(JSON.stringify(res,null,1));if(res.inboxV22.bad.length)console.error('GATE FAIL · Inbox v2.2 · '+res.inboxV22.bad.join(' | '));
if(fail)console.error('GATE FAIL · Inbox poll');if(fail||res.inboxV22.bad.length)process.exit(1);})().catch(e=>{console.error('GATE CRASH',e);process.exit(1)});
