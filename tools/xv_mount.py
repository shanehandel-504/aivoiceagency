#!/usr/bin/env python3
# tools/xv_mount.py · Dec 19 2026 · Wave 3
# Dec 20 2026: empty explainer.json slots unmount every player (markers stay, block empty);
# audio and video pause each other both ways.
# Mounts the 30-second studio explainers as plain <video> players on the public
# index,follow pages /watch (AVA cut) and /videos (all 3 cuts). Idempotent:
# the block lives between <!-- XV:PLAYERS --> markers and is replaced in place by
# plain string find, never a regex over HTML that holds <script>.
#   python3 tools/xv_mount.py          dry run
#   python3 tools/xv_mount.py --write  write
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = json.loads((ROOT / "assets/video/explainer.json").read_text(encoding="utf-8"))
B, E = "<!-- XV:PLAYERS -->", "<!-- /XV:PLAYERS -->"

CARD = {
    "ava": ("Hear what your phone can sound like", "How it gets set up for you",
            "The first 10 seconds are a scripted call on our recorded line. Then see how we build your AI phone agent. Made with AI."),
    "aic": ("Hear what your phone can sound like", "How AI Chauffeur gets set up for your fleet",
            "The first 10 seconds are a scripted call on our recorded line. Then see how we build your fleet's AI phone agent. Made with AI."),
    "ai100x": ("Consented Callback \u00b7 Seconds After the Form", "How your AI phone room gets set up",
               "The first 10 seconds are a scripted callback on our recorded line, four seconds after a web form. Then see how we set up your phone room. Made with AI."),
}

CSS = """<style id="xv-css">
.xv-band{background:#FFFFFF;padding:48px 0;border-top:1px solid #E3E3DE}
.xv-w{max-width:1120px;margin:0 auto;padding:0 16px}
.xv-band h2{margin:0 0 8px;font-size:clamp(26px,6vw,36px);line-height:1.12;font-weight:800;letter-spacing:-.03em;color:#090A0D}
.xv-sub{margin:0 0 22px;font-size:16.5px;line-height:1.55;color:#344054;max-width:38em}
.xv-grid{display:grid;gap:18px}
.xv{margin:0;background:#FFFFFF;border:1px solid #E3E3DE;border-radius:14px;padding:14px;min-width:0}
.xv-f{position:relative;aspect-ratio:16/9;background:#090A0D;border-radius:10px;overflow:hidden}
.xv-f video{display:block;width:100%;height:100%;object-fit:contain;background:#090A0D}
.xv-lab{display:inline-block;margin:14px 0 0;font-size:12.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#A82316}
.xv h3{margin:6px 0 4px;font-size:20px;line-height:1.2;font-weight:700;color:#090A0D}
.xv p{margin:0;font-size:15px;line-height:1.5;color:#344054}
@media(max-width:767px){.xv-f{aspect-ratio:9/16;max-width:340px;margin:0 auto}}
@media(min-width:900px){.xv-band{padding:72px 0}.xv-w{padding:0 32px}.xv-grid.xv-3{grid-template-columns:repeat(3,1fr)}.xv-grid.xv-1{max-width:860px}}
</style>"""

JS = """<script>
(function(){var tall=window.matchMedia&&window.matchMedia('(max-width:767px)').matches;
var vs=[].slice.call(document.querySelectorAll('video[data-xv]'));
vs.forEach(function(v){var b=v.getAttribute('data-tall');
if(tall&&b){var s=v.querySelector('source'),t=v.querySelector('track');v.setAttribute('poster',b+'-poster.jpg');if(s)s.setAttribute('src',b+'.mp4');if(t)t.setAttribute('src',b+'.vtt');v.load()}
function cc(){try{var tt=v.textTracks&&v.textTracks[0];if(tt)tt.mode='showing'}catch(e){}}
cc();v.addEventListener('loadedmetadata',cc);
v.addEventListener('play',function(){vs.forEach(function(o){if(o!==v&&!o.paused)o.pause()});[].slice.call(document.querySelectorAll('audio')).forEach(function(a){if(!a.paused)a.pause()})})});
document.addEventListener('play',function(e){var t=e.target;if(t&&t.tagName==='AUDIO'){vs.forEach(function(o){if(!o.paused)o.pause()})}},true);
try{var q=new URLSearchParams(location.search),k=(q.get('xv')||'').replace(/[^a-z0-9]/g,''),at=parseFloat(q.get('t'));
if(k){var v=document.querySelector('video[data-xv="'+k+'"]');if(v){v.scrollIntoView({block:'center'});if(at>0){var go=function(){try{v.currentTime=at}catch(e){}};if(v.readyState>=1)go();else v.addEventListener('loadedmetadata',go)}}}}catch(e){}})();
</script>"""


def fig(brand, page):
    lab, h3, note = CARD[brand]
    base = f"/assets/video/{brand}-explainer-30s"
    return (f'<figure class="xv" id="xv-{brand}">'
            f'<div class="xv-f"><video data-xv="{brand}" data-tall="{base}-9x16" playsinline controls preload="metadata" '
            f'poster="{base}-16x9-poster.jpg" width="1920" height="1080" data-event="play_explainer_{page}_{brand}" '
            f'aria-label="{h3}. 30-second video with captions.">'
            f'<source src="{base}-16x9.mp4" type="video/mp4">'
            f'<track kind="captions" srclang="en" label="English" src="{base}-16x9.vtt" default>'
            f'</video></div>'
            f'<figcaption><span class="xv-lab">{lab}</span><h3>{h3}</h3><p>{note}</p></figcaption></figure>')


def live(brand):
    # Dec 20 2026: a brand mounts only when explainer.json names a real https .mp4 for it; empty slot = no player
    slot = SRC.get(brand) or {}
    u = str(slot.get("mp4Wide") or slot.get("mp4") or "").strip()
    return u.startswith("https://") and ".mp4" in u


def block(page, brands, h2, sub):
    brands = [b for b in brands if live(b)]
    if not brands:
        return f"{B}\n{E}\n"
    cls = "xv-3" if len(brands) > 1 else "xv-1"
    figs = "".join(fig(b, page) for b in brands)
    return (f'{B}\n{CSS}\n<section class="xv-band" id="setup-videos" aria-labelledby="xvh"><div class="xv-w">'
            f'<h2 id="xvh">{h2}</h2><p class="xv-sub">{sub}</p><div class="xv-grid {cls}">{figs}</div></div></section>\n{JS}\n{E}\n')


PAGES = {
    # page: (brands, h2, sub, anchor text the block goes in front of)
    "watch/index.html": (["ava"], "See how it gets set up for you",
                         "One 30-second video. Tap play. Captions are on.",
                         "<!-- ===================== THE THEATER"),
    "videos/index.html": (["ava", "aic", "ai100x"], "Setup videos",
                          "Three 30-second videos. Tap play. Captions are on.",
                          '<section class="bw" aria-labelledby="sh">'),
}


def main():
    write = "--write" in sys.argv
    for rel, (brands, h2, sub, anchor) in PAGES.items():
        p = ROOT / rel
        html = p.read_text(encoding="utf-8")
        want = block(rel.split("/")[0], brands, h2, sub)
        i, j = html.find(B), html.find(E)
        if i != -1 and j != -1:
            j = j + len(E)
            if html[j:j+1] == "\n":
                j += 1
            new = html[:i] + want + html[j:]
        else:
            assert html.count(anchor) == 1, f"{rel}: anchor not unique"
            new = html.replace(anchor, want + anchor, 1)
        print(rel, "in step" if new == html else ("writing" if write else "would write"))
        if write and new != html:
            p.write_text(new, encoding="utf-8")


if __name__ == "__main__":
    main()
