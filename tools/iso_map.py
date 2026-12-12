#!/usr/bin/env python3
"""Isometric 3D vector map, shared by tools/motion_block.py and tools/live_check.py.

100% original SVG. A flat 400 x 250 street plan is tilted into an isometric
slab with a matrix transform, then small white buildings are extruded on top.
Routes, pins and zones are drawn in plan coordinates inside an overlay group
that uses the same matrix, so any route lands on the 3D streets by itself.

  ground(cls)     -> transformed ground group (slab, blocks, parks, water, streets)
  buildings(cls)  -> extruded buildings in screen space, back to front
  MATRIX          -> the SVG transform to use for overlay groups
  project(u, v)   -> screen point in the 400 x 250 viewBox for a plan point
"""
import random

# plan (u, v) -> screen (x, y):  x = A*u + C*v + E,  y = B*u + D*v + F
K = 0.74
A, B, C, D = 0.866 * K, 0.5 * K, -0.866 * K, 0.5 * K
E, F = 0.866 * K * 250 - 2, 6
MATRIX = 'matrix(%.4f %.4f %.4f %.4f %.2f %.2f)' % (A, B, C, D, E, F)


def project(u, v):
    return A * u + C * v + E, B * u + D * v + F


def _pt(u, v, lift=0.0):
    x, y = project(u, v)
    return '%.1f,%.1f' % (x, y - lift)


VX = [40, 80, 120, 160, 200, 240, 280, 320, 360]
HY = [30, 60, 90, 120, 150, 180, 210]
MAJOR_V = [140, 300]
MAJOR_H = [105]
PARK = (250, 150, 70, 52)          # u, v, w, h
WATER_V = 222                      # river band below this line


def _blocks():
    """Block cells between streets that can hold a building."""
    us = [0] + VX + [400]
    vs = [0] + HY + [250]
    out = []
    for i in range(len(us) - 1):
        for j in range(len(vs) - 1):
            u0, u1, v0, v1 = us[i], us[i + 1], vs[j], vs[j + 1]
            if v1 > WATER_V:
                continue
            pu, pv, pw, ph = PARK
            if u0 < pu + pw and u1 > pu and v0 < pv + ph and v1 > pv:
                continue
            out.append((u0, v0, u1 - u0, v1 - v0))
    return out


def ground(p):
    """p = class prefix, e.g. 'mx' or 'lq'."""
    pu, pv, pw, ph = PARK
    corners = [(0, 0), (400, 0), (400, 250), (0, 250)]
    top = ' '.join(_pt(u, v) for u, v in corners)
    # slab edges: the two faces toward the viewer
    s = 9
    right = ' '.join([_pt(400, 0), _pt(400, 250), _pt(400, 250, -s), _pt(400, 0, -s)])
    left = ' '.join([_pt(0, 250), _pt(400, 250), _pt(400, 250, -s), _pt(0, 250, -s)])
    minor_v = ''.join('M%d 0V250' % x for x in VX if x not in MAJOR_V)
    minor_h = ''.join('M0 %dH400' % y for y in HY if y not in MAJOR_H)
    major = ''.join('M%d 0V250' % x for x in MAJOR_V) + ''.join('M0 %dH400' % y for y in MAJOR_H)
    return (
        f'<polygon class="{p}-slab-r" points="{right}"/>'
        f'<polygon class="{p}-slab-l" points="{left}"/>'
        f'<polygon class="{p}-slab" points="{top}"/>'
        f'<g transform="{MATRIX}">'
        f'<path class="{p}-park" d="M{pu} {pv}h{pw}v{ph}h-{pw}z"/>'
        f'<path class="{p}-water" d="M0 {WATER_V+6}c70-10 120 8 190-2s130-14 210-4V250H0z"/>'
        f'<path class="{p}-st s" d="{minor_v}{minor_h}"/>'
        f'<path class="{p}-st m" d="{major}"/>'
        f'<path class="{p}-st b" d="M-10 248C80 196 160 180 230 124S350 42 410 22"/>'
        '</g>'
    )


def buildings(p, seed=7, avoid=()):
    """Extruded blocks. avoid = list of (u, v) plan points to keep clear (pins)."""
    rnd = random.Random(seed)
    out = []
    for (u0, v0, w, h) in _blocks():
        # one or two buildings per block, inset from the streets
        parts = [(u0 + 6, v0 + 5, w - 12, h - 10)]
        if w >= 40 and rnd.random() < .45:
            half = (w - 14) / 2
            parts = [(u0 + 6, v0 + 5, half, h - 10), (u0 + 8 + half, v0 + 5, half, h - 10)]
        for (bu, bv, bw, bh) in parts:
            if any(bu - 16 < au < bu + bw + 16 and bv - 16 < av < bv + bh + 16 for au, av in avoid):
                continue
            hgt = rnd.choice([4, 6, 8, 10, 12, 15]) if rnd.random() > .12 else 20
            out.append((bu + bv, bu, bv, bw, bh, hgt))
    out.sort()
    svg = []
    for _, u, v, w, h, z in out:
        top = ' '.join([_pt(u, v, z), _pt(u + w, v, z), _pt(u + w, v + h, z), _pt(u, v + h, z)])
        rf = ' '.join([_pt(u + w, v), _pt(u + w, v + h), _pt(u + w, v + h, z), _pt(u + w, v, z)])
        lf = ' '.join([_pt(u, v + h), _pt(u + w, v + h), _pt(u + w, v + h, z), _pt(u, v + h, z)])
        svg.append(f'<polygon class="{p}-bl" points="{lf}"/><polygon class="{p}-br" points="{rf}"/><polygon class="{p}-bt" points="{top}"/>')
    return f'<g class="{p}-city" aria-hidden="true">' + ''.join(svg) + '</g>'


def css(p):
    return (
        f'.{p}-slab{{fill:#ECECE6}}.{p}-slab-r{{fill:#CFCFC7}}.{p}-slab-l{{fill:#DDDDD6}}'
        f'.{p}-park{{fill:#DCEBD8}}.{p}-water{{fill:#D3E4EF}}'
        f'.{p}-st{{fill:none;stroke:#FFFFFF;stroke-linecap:square}}'
        f'.{p}-st.s{{stroke-width:3}}.{p}-st.m{{stroke-width:6}}.{p}-st.b{{stroke:#F7F7F2;stroke-width:9}}'
        f'.{p}-bt{{fill:#FFFFFF;stroke:#0A0A0F;stroke-opacity:.16;stroke-width:.5;stroke-linejoin:round}}'
        f'.{p}-bl{{fill:#E4E4DD;stroke:#0A0A0F;stroke-opacity:.12;stroke-width:.5;stroke-linejoin:round}}'
        f'.{p}-br{{fill:#CBCBC3;stroke:#0A0A0F;stroke-opacity:.12;stroke-width:.5;stroke-linejoin:round}}'
    )


# Shared tag placement script: puts each label on its plan point, then keeps
# the whole label inside the map box (no clipped text at any width).
PLACE_JS = r"""function isoPlace(box,g,el,u,v,lift){if(!box||!g||!el||!g.getScreenCTM)return;var m=g.getScreenCTM();if(!m)return;var s=g.ownerSVGElement.createSVGPoint();s.x=u;s.y=v;var p=s.matrixTransform(m),b=box.getBoundingClientRect();
  var x=p.x-b.left,y=p.y-b.top-(lift||0),w=el.offsetWidth,h=el.offsetHeight,pad=8;
  var dn=el.classList.contains('dn');x=Math.max(w/2+pad,Math.min(b.width-w/2-pad,x));y=dn?Math.max(pad,Math.min(b.height-h-pad,y)):Math.max(h+pad,Math.min(b.height-pad,y));el.style.left=x+'px';el.style.top=y+'px'}"""
