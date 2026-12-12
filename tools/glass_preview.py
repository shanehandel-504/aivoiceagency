import sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import iso_map as m

def route(pts):
    d = 'M%d %d' % pts[0] + ''.join(' L%d %d' % p for p in pts[1:])
    return d

def pin(u, v, label, sub, cls):
    x, y = m.project(u, v)
    w = max(len(label), len(sub)) * 6.1 + 18
    w = min(w, 170)
    bx = max(4, min(400 - w - 4, x - w / 2))
    by = y - 52
    return (f'<g class="gm-pin {cls}"><circle cx="{x:.1f}" cy="{y:.1f}" r="6" class="gm-dot"/>'
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11" class="gm-ring"/>'
            f'<line x1="{x:.1f}" y1="{y-6:.1f}" x2="{x:.1f}" y2="{by+34:.1f}" class="gm-stem"/>'
            f'<rect x="{bx:.1f}" y="{by:.1f}" width="{w:.1f}" height="34" rx="9" class="gm-tag"/>'
            f'<text x="{bx+9:.1f}" y="{by+14:.1f}" class="gm-t1">{label}</text>'
            f'<text x="{bx+9:.1f}" y="{by+27:.1f}" class="gm-t2">{sub}</text></g>')

ava_r = [(60, 45), (140, 45), (140, 105), (300, 105), (300, 180), (330, 180)]
aic_r = [(40, 190), (140, 190), (140, 105), (300, 105), (300, 40), (340, 40)]
svg = ('<svg class="gm" viewBox="0 -10 400 260" role="img" aria-label="3D street map of the Scottsdale service area with the trip route">'
       + m.ground('gm') + m.buildings('gm', seed=11, avoid=ava_r + aic_r)
       + f'<g transform="{m.MATRIX}"><path class="gm-route b-ava" d="{route(ava_r)}"/><path class="gm-route b-aic" d="{route(aic_r)}"/></g>'
       + pin(60, 45, 'Your Shop', 'Start', 'b-ava') + pin(330, 180, 'Scottsdale', 'Service Area', 'b-ava')
       + pin(40, 190, 'PHX Sky Harbor', 'Airport pickup', 'b-aic') + pin(340, 40, 'Scottsdale, AZ', 'Drop-off', 'b-aic')
       + '</svg>')
tpl = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'glass_preview_tpl.html')).read()
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'preview-glass', 'index.html'), 'w').write(tpl.replace('<!--MAP-->', svg))
print(len(svg))
