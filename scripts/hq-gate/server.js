// Local mirror of the hosting routes for the /hq/ gate. Mocks every outside call. Never POSTs /api/callback.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','..');
const hq=require(ROOT+'/api/_hq/index.js');
process.env.HQ_PASSCODE_HASH=hq.hashFor('246810');
process.env.HQ_RECORDED_LINE='4145550100';
const calls=[];
hq._fetch=async(url,opt)=>{calls.push((opt&&opt.method||'GET')+' '+url);
  if(/api\/callback/.test(url))return{ok:true,status:200,json:async()=>({ok:true,live:true})};
  return{ok:true,status:200,json:async()=>({})};};
// The full board is private data, so the gate serves a made-up one (HQ_BOARD_FIXTURE=<file> tests a private copy by hand).
require(ROOT+'/api/_hq/board.js').get=async()=>({ok:true,at:'',html:process.env.HQ_BOARD_FIXTURE?fs.readFileSync(process.env.HQ_BOARD_FIXTURE,'utf8'):require('./board-fixture.js')});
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
// Five cards: a text reply, a site form in the router's own field names, a card whose sender named no known channel,
// an escalated card that carries a running 24-hour AI pause, and a Gmail draft. Nothing here sends anything.
const IB=require(ROOT+'/api/_hq/inbox.js');
const FEEDKEY=require('crypto').randomBytes(24).toString('hex');process.env.HQ_FEED_SECRET=FEEDKEY;
const noNet=async()=>{throw new Error('gate: no outside calls')};
(async()=>{const rq={headers:{'x-hq-responder-secret':FEEDKEY}},t=Date.now();
  for(const c of [
    {at:t-50000,kind:'gmail-draft',route:'SALES_OR_DEMO_INQUIRY',brand:'ava',inbound:'Can we talk this week about the phones at our two shops?',reply:'Thanks for reaching out. Here is the link to pick a time for your AVA Discovery Call.'},
    {at:t-40000,channel:'sms',brand:'ava',route:'answer',why:'price',inbound:'How much is it a month?',reply:'It is $497/month + talk time. Month to month. Want a time for an AVA Discovery Call?',contact_id:'gateContact01'},
    {at:t-30000,form_text:'We run three locations and miss calls at lunch.',ctx_id:'ctx_gate.form:01',brand:'AI100X',route:'book',why:'ready',reply:'Happy to help. Pick a time for your AVA Discovery Call and we will map your phones.'},
    {at:t-20000,channel:'carrier pigeon',brand:'aichauffeur.ai',route:'answer',why:'hours',inbound:'Do you cover airport runs at night?',reply:'Yes. The AI phone agent answers day and night and books the ride.'},
    {at:t-10000,channel:'TYPE_SMS',brand:'ava',route:'escalate',why:'asked for the owner',needs_shane:true,inbound:'Please have the owner call me today.',owner_alert:'Asked for a call back today.',contactId:'gateContact02',ai_paused_until:new Date(t+6*3600*1000).toISOString()}
  ])await IB.ingest(noNet,rq,c,'gate');})();
const analytics=require(ROOT+'/api/analytics.js');
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.mp4':'video/mp4','.m4a':'audio/mp4','.mp3':'audio/mpeg','.svg':'image/svg+xml','.pdf':'application/pdf','.jpg':'image/jpeg','.webp':'image/webp'};
http.createServer((req,res)=>{
  const u=new URL(req.url,'http://x');let p=decodeURIComponent(u.pathname);
  if(p==='/__calls'){res.end(JSON.stringify(calls));return;}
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
