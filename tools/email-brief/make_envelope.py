"""Builds envelope.gif: our own opening-envelope mark, CIRCULANT colors.
Drawn at 4x and scaled down so edges stay smooth. Output 520x240 (shown at 260x120, retina)."""
import math
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 520, 240, 4
BG = (10, 10, 15)
PANEL = (18, 18, 26)
PANEL2 = (24, 24, 34)
CYAN = (0, 212, 255)
BLUE = (61, 123, 255)
INK = (238, 240, 244)
DIM = (138, 147, 166)

def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)

def frame(p_flap, p_letter, p_glow):
    w, h = W * S, H * S
    im = Image.new("RGB", (w, h), BG)

    # soft glow behind envelope
    if False:
        g = Image.new("RGB", (w, h), BG)
        gd = ImageDraw.Draw(g)
        r = int(150 * S * (0.6 + 0.4 * p_glow))
        cx, cy = w // 2, int(h * 0.58)
        col = tuple(int(BG[i] + (CYAN[i] - BG[i]) * 0.22 * p_glow) for i in range(3))
        gd.ellipse([cx - r * 1.6, cy - r * 0.7, cx + r * 1.6, cy + r * 0.7], fill=col)
        g = g.filter(ImageFilter.GaussianBlur(60 * S))
        im = g

    d = ImageDraw.Draw(im)
    ew, eh = 200 * S, 120 * S
    ex0 = (w - ew) // 2
    ey0 = int(h * 0.36)
    ex1, ey1 = ex0 + ew, ey0 + eh
    lw = 3 * S

    # back of envelope (inside)
    d.rectangle([ex0, ey0, ex1, ey1], fill=PANEL2)

    # flap: apex moves from inside-down to outside-up
    apex_down = ey0 + int(eh * 0.55)
    apex_up = ey0 - int(eh * 0.55)
    ay = int(apex_down + (apex_up - apex_down) * ease(p_flap))
    flap_open = ay < ey0
    flap = [(ex0, ey0), (ex1, ey0), (w // 2, ay)]
    if flap_open:
        d.polygon(flap, fill=PANEL, outline=None)
        d.line([flap[0], flap[2], flap[1]], fill=CYAN, width=lw, joint="curve")

    # letter rising
    lh = 100 * S
    lwid = 136 * S
    lx0 = (w - lwid) // 2
    rise = int(80 * S * ease(p_letter))
    ly0 = ey0 + 14 * S - rise
    show_letter = p_flap > 0.6
    if show_letter: d.rectangle([lx0, ly0, lx0 + lwid, ly0 + lh], fill=INK)
    # letter lines: cyan bar (AVA), blue bar (AIC), grey lines
    bx = lx0 + 16 * S
    if show_letter: d.rectangle([bx, ly0 + 16 * S, bx + 72 * S, ly0 + 24 * S], fill=CYAN)
    if show_letter: d.rectangle([bx, ly0 + 34 * S, bx + 100 * S, ly0 + 39 * S], fill=(196, 201, 212))
    if show_letter: d.rectangle([bx, ly0 + 46 * S, bx + 86 * S, ly0 + 51 * S], fill=(196, 201, 212))
    if show_letter: d.rectangle([bx, ly0 + 62 * S, bx + 70 * S, ly0 + 70 * S], fill=BLUE)
    if show_letter: d.rectangle([bx, ly0 + 80 * S, bx + 96 * S, ly0 + 85 * S], fill=(196, 201, 212))

    # front pocket of envelope (covers lower letter)
    pocket = [(ex0, ey0 + int(eh * 0.42)), (w // 2, ey0 + int(eh * 0.74)),
              (ex1, ey0 + int(eh * 0.42)), (ex1, ey1), (ex0, ey1)]
    d.polygon(pocket, fill=PANEL)
    d.line([(ex0, ey0 + int(eh * 0.42)), (w // 2, ey0 + int(eh * 0.74)),
            (ex1, ey0 + int(eh * 0.42))], fill=(40, 44, 58), width=2 * S)
    d.rectangle([ex0, ey0, ex1, ey1], outline=CYAN, width=lw)

    if not flap_open:
        d.polygon(flap, fill=PANEL)
        d.line([flap[0], flap[2], flap[1]], fill=CYAN, width=lw, joint="curve")

    # small check dot when letter is up
    if p_letter > 0.85:
        a = (p_letter - 0.85) / 0.15
        r = int(13 * S * ease(a))
        cx, cy = ex1 - 6 * S, ey0 + 6 * S - 0
        cy = ly0 + 4 * S
        cx = lx0 + lwid - 4 * S
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(46, 230, 168))
        if a > 0.6:
            d.line([(cx - 6 * S, cy), (cx - 2 * S, cy + 5 * S), (cx + 7 * S, cy - 6 * S)],
                   fill=BG, width=3 * S, joint="curve")

    return im.resize((W, H), Image.LANCZOS)

frames, durs = [], []
# 0: closed (first frame = what Outlook shows: still a clean closed envelope)
frames.append(frame(0, 0, 0.3)); durs.append(500)
n_flap, n_letter = 7, 9
for i in range(1, n_flap + 1):
    frames.append(frame(i / n_flap, 0, 0.3 + 0.3 * i / n_flap)); durs.append(50)
for i in range(1, n_letter + 1):
    frames.append(frame(1, i / n_letter, 0.6 + 0.4 * i / n_letter)); durs.append(55)
frames.append(frame(1, 1, 1)); durs.append(4000)

sw = Image.new("RGB",(W,H+8),BG); sw.paste(frames[-1],(0,0))
ImageDraw.Draw(sw).rectangle([0,H,40,H+8],fill=BLUE); ImageDraw.Draw(sw).rectangle([40,H,80,H+8],fill=CYAN)
ref = sw.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
pp = ref.getpalette(); i0 = ref.getpixel((5,5)); pp[i0*3:i0*3+3] = list(BG); ref.putpalette(pp)
pal = [f.quantize(palette=ref, dither=Image.Dither.NONE) for f in frames]
for f in pal:
    q = f.getpalette(); k = f.getpixel((5, 5)); q[k*3:k*3+3] = list(BG); f.putpalette(q)
pal[0].save("envelope.gif", save_all=True, append_images=pal[1:], duration=durs,
            optimize=False, disposal=1)
frames[-1].save("envelope_last.png")
print("frames", len(frames))
