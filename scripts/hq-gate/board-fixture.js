// Made-up Command Board for the /hq/ gate (Dec 22 2026). The real board is private data and is never in the repo.
// Same markup the owner app reads: #p-videos figures, #p-outreach and #p-onboarding cards.
const fs=require('fs'),path=require('path');
const media=fs.readdirSync(path.join(__dirname,'..','..','command-board','media')).filter(f=>/\.mp4$/.test(f));
const vids=media.map((f,i)=>`<figure class="vid tall"${/^wybi-/.test(f)?' data-draft="1"':''}><video src="/command-board/media/${f}" preload="none" playsinline></video><figcaption><b>Gate cut ${i+1}</b><span>Made-up line ${i+1}</span></figcaption><button type="button" data-oq="cap-${i}">Copy Caption</button><p id="cap-${i}">Made-up caption ${i+1}</p></figure>`).join('');
const auds=fs.readdirSync(path.join(__dirname,'..','..','audio','calls')).filter(f=>/\.m4a$/.test(f)).slice(0,3)
  .map((f,i)=>`<figure class="aud"><figcaption><b>Gate call ${i+1}</b><span>Made-up call</span></figcaption><audio preload="none"><source src="/audio/calls/${f}" type="audio/mp4"></audio></figure>`).join('');
const card=(id,t)=>`<article class="oq-card"><header><span class="oq-badge">Gate</span><h3>${t}</h3></header><p class="oq-row"><b>To</b> <span>gate@example.com</span></p><pre id="${id}">Made-up words for ${t}.</pre><div class="oq-btns"><button type="button" data-oq="${id}">Copy</button></div></article>`;
module.exports='<!DOCTYPE html><html><body><h1>Gate board</h1><section id="p-videos">'+vids+auds+'</section><section id="p-outreach">'+card('g1','Example Plumbing')+card('g2','Example Dental')+'</section><section id="p-onboarding">'+card('g3','Example scope')+'</section></body></html>';
