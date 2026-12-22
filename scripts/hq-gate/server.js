// Local mirror of the hosting routes for the /hq/ gate. Mocks every outside call. Never POSTs /api/callback.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const hq=require(ROOT+'/api/_hq/index.js');
process.env.HQ_PASSCODE_HASH=hq.hashFor('246810');
process.env.HQ_RECORDED_LINE='4145550100';
const calls=[];
hq._fetch=async(url,opt)=>{calls.push((opt&&opt.method||'GET')+' '+url);
  if(/hq-approve-send/.test(url))return sender(JSON.parse(opt.body||'{}'));
  if(/api\/callback/.test(url))return{ok:true,status:200,json:async()=>({ok:true,live:true})};
  return{ok:true,status:200,json:async()=>({})};};
hq._cert=async h=>({days:h.includes('100x')?12:71,until:'2027-02-26',trusted:true});
// Seed the LIVE VISITOR feed (memory only, no store token here).
const V=require(ROOT+'/api/_hq/visits.js');
const fakeReq=(ua,city)=>({headers:{'user-agent':ua,'x-vercel-ip-city':city,'x-vercel-ip-country-region':'AZ'}});
const IP='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile',PC='Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
(async()=>{await V.record(null,fakeReq(IP,'Scottsdale'),{e:'enter',id:'seed0000pinn',p:'/for/pinnacle',h:'aivoiceagency.ai',r:'https://www.linkedin.com/',u:{s:'linkedin',m:'dm',c:'friday'}},'a');
  await V.record(null,fakeReq(PC,'Milwaukee'),{e:'enter',id:'seed0000land',p:'/for/landjet',h:'aivoiceagency.ai'},'b');
  await V.record(null,fakeReq(PC,'Milwaukee'),{e:'exit',id:'seed0000land',p:'/for/landjet',s:142},'b');
  await V.record(null,fakeReq(IP,'West Bend'),{e:'enter',id:'seed0000pric',p:'/pricing',h:'aivoiceagency.ai',r:'https://www.google.com/'},'c');})();
// Seed the Inbox feed (memory only, no store token here). The feed key is made fresh on every start and never leaves this process.
// Twelve made-up cards, one for each thing the Inbox must show. The times are set back so the reply windows read 5h, 8h and closed.
const IB=require(ROOT+'/api/_hq/inbox.js');
const FEEDKEY=require('crypto').randomBytes(24).toString('hex');process.env.HQ_FEED_SECRET=FEEDKEY;
const noNet=async()=>{throw new Error('gate: no outside calls')};
const H=3600*1000,THREAD='https://app.gohighlevel.com/v2/location/gate/conversations/conversations/',OK={passed:true,trips:[]};
const card=(o)=>Object.assign({feed:'responder',kind:'staged-reply',stage:'A',version:'2.2',build:'2.2-live-llm',sent:false,needs_shane:false,source:'live-model',guardrail:OK,parts:1},o);
const seeds=(t)=>[
  {at:t-50000,kind:'gmail-draft',route:'SALES_OR_DEMO_INQUIRY',brand:'ava',inbound:'Can we talk this week about the phones at our two shops?',reply:'Thanks for reaching out.\n1. One number, day and night.\n2. $497/month + talk time.\n3. We set it all up.\nhttps://aivoiceagency.ai/book',thread_url:'https://mail.google.com/mail/u/0/#all/gate01',guardrail:OK},
  {at:t-45000,channel:'sms',brand:'ava',route:'answer',why:'price',inbound:'How much is it a month?',reply:'It is $497/month + talk time. Month to month. Want a time for an AVA Discovery Call?',contact_id:'gateContact01'},
  {at:t-40000,form_text:'We run three locations and miss calls at lunch.',ctx_id:'ctx_gate.form:01',brand:'AI100X',route:'book',why:'ready',reply:'Happy to help. Pick a time for your AVA Discovery Call and we will map your phones.'},
  {at:t-35000,channel:'carrier pigeon',brand:'aichauffeur.ai',route:'answer',why:'hours',inbound:'Do you cover airport runs at night?',reply:'Yes. The AI phone agent answers day and night and books the ride.'},
  {at:t-30000,channel:'TYPE_SMS',brand:'ava',route:'escalate',why:'asked for the owner',needs_shane:true,inbound:'Please have the owner call me today.',owner_alert:'Asked for a call back today.',contactId:'gateContact02',ai_paused_until:new Date(t+6*H).toISOString()},
  card({at:t-28000,received_at:t-28000,channel:'FB_DM',brand:'aic',route:'escalate',why:'hot-money',needs_shane:true,hot:true,label:'NEEDS SHANE \u2014 HOT MONEY',contact_name:'Dana Sampleton',contactId:'gateContact03',inbound:'We run 12 cars. Where do I pay the invoice?',reply:'Got it. I flagged this for our founder so it gets a personal answer.\nhttps://aichauffeur.ai/book/',source:'rule',thread_url:THREAD+'gate03'}),
  card({at:t-26000,received_at:t-26000,channel:'sms',brand:'ava',route:'answer',why:'live-model',contact_name:'Sam Placeholder',contactId:'gateContact04',inbound:'Can it book jobs into my calendar?\nAnd do I keep my number?',parts:2,chip:'price',reply:'Yes. It books right into your calendar, and you keep your phone number.\nhttps://aivoiceagency.ai/book',
    call:{asked:'Answering after hours for a plumbing shop',happened:'AVA took the details and offered two times',booking_status:'No time picked yet',at:t-26*H},thread_url:THREAD+'gate04'}),
  card({at:t-24000,received_at:t-24000,channel:'sms',brand:'ava',route:'answer',why:'price',test:true,contact_name:'Test Card',contactId:'',inbound:'ZZ-TEST How much is it?',reply:'It is $497/month + talk time. Month to month.\nhttps://aivoiceagency.ai/book',source:'stand-in'}),
  card({at:t-22000,received_at:t-18.8*H,channel:'IG_DM',brand:'ava',route:'answer',why:'live-model',contact_name:'Riley Mockley',contactId:'gateContact05',inbound:'Saw your post. How does it work with my phone?',reply:'You keep your number and AVA answers it. Want to hear it on a short call?\nhttps://aivoiceagency.ai/book',thread_url:THREAD+'gate05'}),
  card({at:t-20000,received_at:t-1*H,channel:'fb_comment',brand:'aic',route:'answer',why:'live-model',contact_name:'Jo Example',contactId:'gateContact06',comment_id:'gate_c1',inbound:'LIMO',reply:'Thanks for asking. How many cars do you run?\nhttps://aichauffeur.ai/book/',thread_url:THREAD+'gate06'}),
  card({at:t-18000,received_at:t-30*H,channel:'whatsapp',brand:'ai100x',route:'window-closed',why:'whatsapp-over-24h',needs_shane:true,contact_name:'Lee Fictional',contactId:'gateContact07',inbound:'Are you still taking new shops?',reply:null,source:'rule',thread_url:THREAD+'gate07'}),
  card({at:t-16000,received_at:t-40*H,channel:'tiktok_dm',brand:'ava',route:'answer',why:'live-model',contact_name:'<img src=x onerror="window.__xss=1">',contactId:'gateContact08',inbound:'"><script>window.__xss=1</script><a href="javascript:window.__xss=1">tap</a> '+'verylongword'.repeat(14),reply:'Yes, it answers day and night. aivoiceagency.ai/book',thread_url:'javascript:window.__xss=1'})
];
const put=(c)=>IB.ingest(noNet,{headers:{'x-hq-responder-secret':FEEDKEY}},c,'gate');
async function seed(){IB._reset();mode='ok';const t=Date.now();for(const c of seeds(t))await put(c);}
// The stand-in sender: it plays the sender workflow against this same server (claim, then report) and sends nothing anywhere.
// Modes: ok, off (does not answer), fail (claims, then reports a refusal), quiet (answers, then never claims).
let mode='ok';
const own=(op,body)=>fetch('http://127.0.0.1:8765/api/hq?op='+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+FEEDKEY},body:JSON.stringify(body)}).then(async r=>({s:r.status,j:await r.json().catch(()=>({}))}));
async function sender(b){
  if(mode==='off')throw new Error('gate: sender is off');
  const m=mode;if(m!=='quiet')setTimeout(async()=>{const c=await own('responder-claim',{id:b.id,aid:b.aid});if(!c.j.ok)return;
    await own('responder-sent',{id:b.id,aid:b.aid,ok:m!=='fail',standin:!!(c.j.card&&c.j.card.test),reason:m==='fail'?'dnd':'',message_id:m==='fail'?'':'gate-message'});},300);
  return{ok:true,status:200,json:async()=>({ok:true})};
}
seed();
const analytics=require(ROOT+'/api/analytics.js');
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp4':'video/mp4','.m4a':'audio/mp4','.mp3':'audio/mpeg','.svg':'image/svg+xml','.pdf':'application/pdf','.jpg':'image/jpeg','.webp':'image/webp'};
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);
  if(p==='/__calls'){res.end(JSON.stringify(calls));return;}
  if(p==='/__sender'){mode=u.searchParams.get('mode')||'ok';return res.end(mode);}
  if(p==='/__seed'){seed().then(()=>res.end('ok'));return;}
  if(p==='/__card'){put(card({at:Date.now(),received_at:Date.now(),channel:'sms',brand:'ava',route:'answer',why:'price',contact_name:'New Arrival',contactId:'gateContact09',inbound:'Is anyone there?',reply:'Yes. How can we help?'})).then(()=>res.end('ok'));return;}
  if(p==='/api/hq'){req.query=Object.assign({fn:'hq'},Object.fromEntries(u.searchParams));return analytics(req,res);}
  if(p==='/api/domain-check'){const names=(u.searchParams.get('names')||'').split(',').filter(Boolean);res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({ok:true,results:names.map((n,i)=>({name:n,status:i%2?'open':'taken'}))}));}
  if(p.startsWith('/api/')){res.statusCode=404;return res.end('{}');}
  if(p==='/hq'||p.startsWith('/hq/'))res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  if(/^\/site\/[^/.]+\/?$/.test(p)||p==='/site')p='/site/index.html';
  let f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)){res.statusCode=403;return res.end();}
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f)&&fs.existsSync(f+'.html'))f+='.html';
  if(!fs.existsSync(f)){res.statusCode=404;return res.end('nf');}
  const st=fs.statSync(f);res.setHeader('Content-Type',T[path.extname(f)]||'application/octet-stream');res.setHeader('Accept-Ranges','bytes');
  const r=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
  if(r){const a=+r[1],b=r[2]?+r[2]:st.size-1;res.statusCode=206;res.setHeader('Content-Range',`bytes ${a}-${b}/${st.size}`);res.setHeader('Content-Length',b-a+1);return fs.createReadStream(f,{start:a,end:b}).pipe(res);}
  res.setHeader('Content-Length',st.size);fs.createReadStream(f).pipe(res);
}).listen(8765,()=>console.log('up'));
