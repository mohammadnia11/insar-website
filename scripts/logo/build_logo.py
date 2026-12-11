#!/usr/bin/env python3
"""Logo system generator.

The mark is a drop / cypress silhouette drawn as nested "fringe" contours,
the way an interferogram or a velocity map draws a subsidence bowl.
Colours run from lapis (outer) through turquoise and saffron to a
pomegranate centre: the colours of Persian tilework, which are also the
colours of a ground-motion map.

Needs: pip install uharfbuzz fonttools, and npm install (fonts come from node_modules).

Run:  python3 scripts/logo/build_logo.py --final
      writes public/brand/*.svg, public/favicon.svg, src/data/logo.json (inline use)
      and brand/logo-sheet.html (one-page overview of the logo system).
      --preview and --preview2 write the earlier option sheets into brand/.
"""
from __future__ import annotations

import io
import os
import sys
from dataclasses import dataclass

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
NM = os.path.join(ROOT, "node_modules")

# ---------------------------------------------------------------- palette
LAPIS = "#1F3C98"
TURQ = "#0FA3A0"
SAFFRON = "#F2A516"
POMEGRANATE = "#D3263A"
INK = "#0C1424"
PAPER = "#FFFFFF"

# ---------------------------------------------------------------- mark geometry
# Outer contour: cubic segments, x right / y down, roughly in a 100 x 116 box.
TIP = (61.0, 3.0)
OUTER = [
    # (c1, c2, end)
    ((71.0, 24.0), (86.0, 49.0), (86.0, 76.0)),
    ((86.0, 95.9), (69.9, 112.0), (50.0, 112.0)),
    ((30.1, 112.0), (14.0, 95.9), (14.0, 76.0)),
    ((14.0, 47.0), (45.0, 22.0), TIP),
]
FOCUS = (50.0, 80.0)


# Tilted boteh (bent cypress): bulb low-left, tip curling to the upper right.
BOTEH_TIP = (88.0, 8.0)
BOTEH = [
    ((80.0, 22.0), (75.0, 40.0), (75.0, 60.0)),
    ((75.0, 78.2), (60.2, 93.0), (42.0, 93.0)),
    ((23.8, 93.0), (9.0, 78.2), (9.0, 60.0)),
    ((9.0, 30.0), (48.0, 2.0), BOTEH_TIP),
]
BOTEH_FOCUS = (40.0, 63.0)


def scaled(seg_list, start, s, focus=FOCUS):
    fx, fy = focus

    def p(pt):
        return (fx + (pt[0] - fx) * s, fy + (pt[1] - fy) * s)

    return p(start), [(p(a), p(b), p(c)) for a, b, c in seg_list]


def path_d(start, segs, nd=2):
    f = lambda v: f"{v:.{nd}f}".rstrip("0").rstrip(".")
    d = [f"M{f(start[0])} {f(start[1])}"]
    for a, b, c in segs:
        d.append(f"C{f(a[0])} {f(a[1])} {f(b[0])} {f(b[1])} {f(c[0])} {f(c[1])}")
    d.append("Z")
    return "".join(d)


LEVELS = [1.0, 0.73, 0.47, 0.235]
RING_COLOURS = [LAPIS, TURQ, SAFFRON, POMEGRANATE]


def mark_bands(levels=LEVELS, colours=RING_COLOURS, gap=None, shape=None):
    """Filled nested bands. Each band is its shape minus the next shape grown by
    `gap` (scale units) so the gaps are transparent on any background."""
    segs, tip, foc = shape or (OUTER, TIP, FOCUS)
    out = []
    for i, s in enumerate(levels):
        st, sg = scaled(segs, tip, s, foc)
        d = path_d(st, sg)
        if i + 1 < len(levels):
            s2 = levels[i + 1] + (gap if gap is not None else 0.055)
            st2, sg2 = scaled(segs, tip, s2, foc)
            d += path_d(st2, sg2)
        out.append((d, colours[i]))
    return out


def mark_rings(levels=LEVELS, colours=RING_COLOURS, width=5.0, dot=None):
    out = []
    for i, s in enumerate(levels[:-1] if dot else levels):
        st, sg = scaled(OUTER, TIP, s)
        out.append((path_d(st, sg), colours[i], width))
    return out


def svg_mark_bands(colours=RING_COLOURS, size=None, title="SARV", gap=None, extra=""):
    bands = mark_bands(colours=colours, gap=gap)
    paths = "".join(
        f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in bands
    )
    w = f' width="{size}" height="{size * 116 / 100:.0f}"' if size else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 0 80 116"{w} role="img" aria-label="{title}">'
        f"{extra}{paths}</svg>"
    )


def svg_mark_rings(colours=RING_COLOURS, width=5.0, size=None):
    rings = mark_rings(colours=colours, width=width)
    paths = "".join(
        f'<path fill="none" stroke="{c}" stroke-width="{w}" d="{d}"/>'
        for d, c, w in rings[:-1]
    )
    d, c, _ = rings[-1]
    paths += f'<path fill="{c}" d="{d}"/>'
    w = f' width="{size}" height="{size * 116 / 100:.0f}"' if size else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 -2 84 120"{w}>{paths}</svg>'


# ---------------------------------------------------------------- type → outlines
def ttf_bytes(path):
    f = TTFont(path)
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    return b.getvalue()


@dataclass
class Outline:
    d: str
    width: float  # advance in output units
    bounds: tuple  # xmin, ymin, xmax, ymax in output units (y down)


def text_outline(font_path, text, size, variations=None, tracking=0.0, features=None):
    """Shape `text` with HarfBuzz and return an SVG path at font-size `size`
    (output units), baseline at y=0, starting at x=0. tracking is in em."""
    data = ttf_bytes(font_path)
    face = hb.Face(hb.Blob(data))
    font = hb.Font(face)
    upem = face.upem
    if variations:
        font.set_variations(variations)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, features or {"kern": True, "liga": True})
    scale = size / upem
    svg = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    bp = BoundsPen(None)
    x = 0.0
    infos, poss = buf.glyph_infos, buf.glyph_positions
    rtl = buf.direction == "rtl"
    n = len(infos)
    for i, (inf, pos) in enumerate(zip(infos, poss)):
        gx = x + pos.x_offset * scale
        gy = pos.y_offset * scale
        t = (scale, 0, 0, -scale, gx, -gy)
        font.draw_glyph_with_pen(inf.codepoint, TransformPen(svg, t))
        font.draw_glyph_with_pen(inf.codepoint, TransformPen(bp, t))
        x += pos.x_advance * scale
        if i < n - 1:
            x += tracking * size
    return Outline(svg.getCommands(), x, bp.bounds)


ARCHIVO = os.path.join(NM, "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2")
VAZIR = os.path.join(NM, "@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2")
KUFI = os.path.join(NM, "@fontsource-variable/noto-kufi-arabic/files/noto-kufi-arabic-arabic-wght-normal.woff2")
REEM = os.path.join(NM, "@fontsource/reem-kufi/files/reem-kufi-arabic-700-normal.woff2")


def preview():
    """Write an HTML sheet comparing mark and wordmark options."""
    marks = {
        "bands gap .055": svg_mark_bands(),
        "bands gap .035": svg_mark_bands(gap=0.035),
        "bands gap .08": svg_mark_bands(gap=0.08),
        "rings w5": svg_mark_rings(width=5),
        "rings w7": svg_mark_rings(width=7),
        "mono bands": svg_mark_bands(colours=[INK] * 4),
    }
    words = []
    for wd, wg, tr in [(125, 700, 0.04), (125, 600, 0.08), (112, 800, 0.03), (100, 750, 0.02)]:
        o = text_outline(ARCHIVO, "SARV", 100, {"wdth": wd, "wght": wg}, tracking=tr)
        words.append((f"Archivo wdth{wd} wght{wg} tr{tr}", o))
    for label, path, var in [
        ("Vazirmatn 800", VAZIR, {"wght": 800}),
        ("Vazirmatn 600", VAZIR, {"wght": 600}),
        ("Noto Kufi 700", KUFI, {"wght": 700}),
        ("Reem Kufi 700", REEM, None),
    ]:
        if os.path.exists(path):
            o = text_outline(path, "سرو", 100, var)
            words.append((label, o))
    cells = []
    for name, svg in marks.items():
        sizes = "".join(
            f'<div style="width:{s}px">{svg.replace("<svg ", f"<svg width={s} ")}</div>' for s in (180, 64, 32, 16)
        )
        cells.append(f'<div class="row"><b>{name}</b><div class="l">{sizes}</div><div class="d">{sizes}</div></div>')
    wcells = []
    for name, o in words:
        x0, y0, x1, y1 = o.bounds
        pad = 8
        vb = f"{x0 - pad:.1f} {y0 - pad:.1f} {x1 - x0 + 2 * pad:.1f} {y1 - y0 + 2 * pad:.1f}"
        svg = f'<svg viewBox="{vb}" height="70"><path d="{o.d}" fill="currentColor"/></svg>'
        wcells.append(f'<div class="row"><b>{name}</b><div class="l">{svg}</div><div class="d">{svg}</div></div>')
    html = f"""<!doctype html><meta charset=utf-8><style>
body{{font:14px system-ui;margin:20px}} .row{{display:grid;grid-template-columns:180px 1fr 1fr;gap:12px;align-items:center;margin-bottom:10px}}
.l,.d{{display:flex;gap:18px;align-items:flex-end;padding:16px;border-radius:8px}} .l{{background:#fff;border:1px solid #ddd;color:{INK}}} .d{{background:{INK};color:#fff}}
</style><h3>Marks</h3>{''.join(cells)}<h3>Wordmarks</h3>{''.join(wcells)}"""
    out = os.path.join(ROOT, "brand", "logo-options.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as fh:
        fh.write(html)
    print(out)


if __name__ == "__main__":
    if "--preview" in sys.argv:
        preview()


# ---------------------------------------------------------------- iteration 2 helpers
def bands_svg(shape, levels, colours, gap=0.055, vb="0 0 100 100", size=None):
    bands = mark_bands(levels=levels, colours=colours, gap=gap, shape=shape)
    paths = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in bands)
    w = f' width="{size}"' if size else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{w}>{paths}</svg>'


def rings_svg(shape, levels, colours, width, vb="0 0 100 100", core=True):
    segs, tip, foc = shape
    parts = []
    for i, s in enumerate(levels):
        st, sg = scaled(segs, tip, s, foc)
        d = path_d(st, sg)
        if core and i == len(levels) - 1:
            parts.append(f'<path fill="{colours[i]}" d="{d}"/>')
        else:
            parts.append(f'<path fill="none" stroke="{colours[i]}" stroke-width="{width}" stroke-linejoin="round" d="{d}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{"".join(parts)}</svg>'


def fringe_disc_svg(n=7, colours=None):
    import math
    colours = colours or [LAPIS, TURQ, SAFFRON, POMEGRANATE]
    parts = ['<defs><clipPath id="c"><circle cx="50" cy="50" r="46"/></clipPath></defs><g clip-path="url(#c)">']
    parts.append(f'<rect width="100" height="100" fill="{colours[0]}"/>')
    # bowl centred low-left; fringe radius grows non-linearly (dense mid-radius)
    cx, cy = 40, 58
    for k in range(n, 0, -1):
        r = 70 * (k / n) ** 0.85
        parts.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{r:.2f}" ry="{r*0.82:.2f}" fill="{colours[k % len(colours)]}"/>')
    parts.append('</g>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{"".join(parts)}</svg>'


def wordmark(text_left="S", flip_a=True, wd=125, wg=700, tracking=0.05, size=100):
    """SARV with the A drawn as a vertically mirrored V (beam above, bowl below)."""
    data = ttf_bytes(ARCHIVO)
    face = hb.Face(hb.Blob(data)); font = hb.Font(face); font.set_variations({"wdth": wd, "wght": wg})
    upem = face.upem; sc = size / upem
    cap = 0
    ext = font.get_glyph_extents(font.get_nominal_glyph(ord("H")))
    cap = ext.y_bearing * sc
    svg = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    bp = BoundsPen(None)
    x = 0.0
    letters = "SARV"
    for i, ch in enumerate(letters):
        g = font.get_nominal_glyph(ord("V" if (ch == "A" and flip_a) else ch))
        adv = font.get_glyph_h_advance(g) * sc
        if ch == "A" and flip_a:
            # mirror vertically about half cap height: y' = cap - y (in output, y down)
            t = (sc, 0, 0, sc, x, -cap)
        else:
            t = (sc, 0, 0, -sc, x, 0)
        for pen in (svg, bp):
            font.draw_glyph_with_pen(g, TransformPen(pen, t))
        x += adv + (tracking * size if i < len(letters) - 1 else 0)
    return Outline(svg.getCommands(), x, bp.bounds)


def preview2():
    B = (BOTEH, BOTEH_TIP, BOTEH_FOCUS)
    marks = {
        "boteh 4 bands": bands_svg(B, [1, .74, .49, .26], [LAPIS, TURQ, SAFFRON, POMEGRANATE]),
        "boteh 3 bands": bands_svg(B, [1, .68, .34], [LAPIS, TURQ, POMEGRANATE], gap=.06),
        "boteh rings 5": rings_svg(B, [1, .8, .6, .4, .2], [LAPIS, LAPIS, TURQ, TURQ, POMEGRANATE], 3.6),
        "boteh rings grad": rings_svg(B, [1, .8, .6, .4, .2], [LAPIS, TURQ, "#7FB069", SAFFRON, POMEGRANATE], 4.2),
        "fringe disc": fringe_disc_svg(),
        "boteh lapis+dot": bands_svg(B, [1, .7, .4], [LAPIS, TURQ, POMEGRANATE], gap=.08),
    }
    cells = []
    for name, svg in marks.items():
        sizes = "".join(f'<div style="width:{s}px">{svg.replace("<svg ", f"<svg width={s} ", 1)}</div>' for s in (170, 64, 32, 16))
        cells.append(f'<div class="row"><b>{name}</b><div class="l">{sizes}</div><div class="d">{sizes}</div></div>')
    words = [("SARV", wordmark(flip_a=False)), ("SΛRV flipped V", wordmark(flip_a=True)), ("SΛRV 600 tr.08", wordmark(flip_a=True, wg=600, tracking=.08))]
    for label, path, var in [("Noto Kufi 700", KUFI, {"wght": 700}), ("Noto Kufi 800", KUFI, {"wght": 800}), ("Vazirmatn 800", VAZIR, {"wght": 800})]:
        words.append((label, text_outline(path, "سرو", 100, var)))
    wcells = []
    for name, o in words:
        x0, y0, x1, y1 = o.bounds; pad = 8
        vb = f"{x0-pad:.1f} {y0-pad:.1f} {x1-x0+2*pad:.1f} {y1-y0+2*pad:.1f}"
        svg = f'<svg viewBox="{vb}" height="64"><path d="{o.d}" fill="currentColor"/></svg>'
        wcells.append(f'<div class="row"><b>{name}</b><div class="l">{svg}</div><div class="d">{svg}</div></div>')
    # lockups
    lock = []
    wm = wordmark(flip_a=True)
    x0, y0, x1, y1 = wm.bounds
    for name, m in [("boteh 4 bands", marks["boteh 4 bands"]), ("boteh rings grad", marks["boteh rings grad"]), ("fringe disc", marks["fringe disc"])]:
        inner = re.sub(r'^<svg[^>]*>|</svg>$', '', m)
        h = y1 - y0
        svg = (f'<svg viewBox="-4 {y0-30:.1f} {x1+150:.1f} {h+60:.1f}" height="80" xmlns="http://www.w3.org/2000/svg">'
               f'<g transform="translate(0 {y0-24:.1f}) scale({(h+48)/100:.3f})">{inner}</g>'
               f'<path transform="translate({(h+48)*0.95+18:.1f} 0)" d="{wm.d}" fill="currentColor"/></svg>')
        lock.append(f'<div class="row"><b>{name}</b><div class="l">{svg}</div><div class="d">{svg}</div></div>')
    html = f"""<!doctype html><meta charset=utf-8><style>
body{{font:14px system-ui;margin:20px}} .row{{display:grid;grid-template-columns:150px 1fr 1fr;gap:12px;align-items:center;margin-bottom:10px}}
.l,.d{{display:flex;gap:18px;align-items:flex-end;padding:16px;border-radius:8px}} .l{{background:#fff;border:1px solid #ddd;color:{INK}}} .d{{background:{INK};color:#fff}}
</style><h3>Marks</h3>{''.join(cells)}<h3>Wordmarks</h3>{''.join(wcells)}<h3>Lockups</h3>{''.join(lock)}"""
    out = os.path.join(ROOT, "brand", "logo-options-2.html")
    open(out, "w").write(html); print(out)


import re
if __name__ == "__main__" and "--preview2" in sys.argv:
    preview2()


# ================================================================ FINAL ASSETS
LAPIS_ON_DARK = "#4C74E8"
MARK_LEVELS = [1, .74, .49, .26]
MARK_LEVELS_SMALL = [1, .66, .32]


def sample_bounds(shape, steps=400):
    segs, tip, foc = shape
    pts = []
    p0 = tip
    for a, b, c in segs:
        for i in range(steps + 1):
            t = i / steps
            mt = 1 - t
            x = mt**3 * p0[0] + 3 * mt * mt * t * a[0] + 3 * mt * t * t * b[0] + t**3 * c[0]
            y = mt**3 * p0[1] + 3 * mt * mt * t * a[1] + 3 * mt * t * t * b[1] + t**3 * c[1]
            pts.append((x, y))
        p0 = c
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def mark_paths(small=False, dark=False, mono=None):
    B = (BOTEH, BOTEH_TIP, BOTEH_FOCUS)
    levels = MARK_LEVELS_SMALL if small else MARK_LEVELS
    cols = [LAPIS_ON_DARK if dark else LAPIS, TURQ, POMEGRANATE] if small else [LAPIS_ON_DARK if dark else LAPIS, TURQ, SAFFRON, POMEGRANATE]
    if mono:
        cols = [mono] * len(levels)
    return mark_bands(levels=levels, colours=cols, gap=0.06 if small else 0.055, shape=B)


def mark_svg(small=False, dark=False, mono=None, pad=4, title="SARV"):
    x0, y0, x1, y1 = sample_bounds((BOTEH, BOTEH_TIP, BOTEH_FOCUS))
    w, h = x1 - x0, y1 - y0
    side = max(w, h) + 2 * pad
    vx = x0 - (side - w) / 2
    vy = y0 - (side - h) / 2
    paths = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in mark_paths(small, dark, mono))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.2f} {vy:.2f} {side:.2f} {side:.2f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{paths}</svg>')


def lockup(script="latin", dark=False, mono=None):
    """Horizontal lockup. Returns (svg, viewbox dims)."""
    ink = mono or ("#FFFFFF" if dark else INK)
    if script == "latin":
        wm = wordmark(flip_a=True, wd=125, wg=700, tracking=0.05, size=100)
    else:
        wm = text_outline(KUFI, "سرو", 100, {"wght": 700})
    # cap height reference = 'H' at size 100 in Archivo wdth125/wght700
    data = ttf_bytes(ARCHIVO); face = hb.Face(hb.Blob(data)); f = hb.Font(face); f.set_variations({"wdth": 125, "wght": 700})
    cap = f.get_glyph_extents(f.get_nominal_glyph(ord("H"))).y_bearing * 100 / face.upem
    bx0, by0, bx1, by1 = sample_bounds((BOTEH, BOTEH_TIP, BOTEH_FOCUS))
    mh = cap * 1.42                      # mark height
    k = mh / (by1 - by0)
    mw = (bx1 - bx0) * k
    base_drop = cap * 0.13               # bulb sits a little below the baseline
    mty = base_drop - mh                 # top of mark in output coords (baseline y=0)
    gap = cap * 0.42
    paths = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in mark_paths(False, dark, mono))
    g_mark = f'<g transform="translate({-bx0 * k:.2f} {mty - by0 * k:.2f}) scale({k:.4f})">{paths}</g>'
    wx0, wy0, wx1, wy1 = wm.bounds
    if script == "latin":
        tx = mw + gap - wx0
        g_word = f'<path transform="translate({tx:.2f} 0)" fill="{ink}" d="{wm.d}"/>'
        width = tx + wx1 + 2
    else:
        # RTL: wordmark first (left), mark at the reading start (right)
        tx = -wx0
        g_word = f'<path transform="translate({tx:.2f} 0)" fill="{ink}" d="{wm.d}"/>'
        mx = (wx1 - wx0) + gap
        g_mark = f'<g transform="translate({mx - bx0 * k:.2f} {mty - by0 * k:.2f}) scale({k:.4f})">{paths}</g>'
        width = mx + mw + 2
    top = min(mty, wy0) - 2
    bottom = max(base_drop, wy1) + 2
    vb = f"-2 {top:.2f} {width + 2:.2f} {bottom - top:.2f}"
    label = "SARV" if script == "latin" else "سرو"
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{label}"><title>{label}</title>'
           f'{g_mark}{g_word}</svg>')
    return svg, (width + 2, bottom - top)


def stacked(dark=False):
    ink = "#FFFFFF" if dark else INK
    wm = wordmark(flip_a=True, wd=125, wg=700, tracking=0.05, size=100)
    fa = text_outline(KUFI, "سرو", 84, {"wght": 700})
    bx0, by0, bx1, by1 = sample_bounds((BOTEH, BOTEH_TIP, BOTEH_FOCUS))
    W = wm.bounds[2] - wm.bounds[0]
    mh = 290.0
    k = mh / (by1 - by0)
    mw = (bx1 - bx0) * k
    paths = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in mark_paths(False, dark))
    mx = (W - mw) / 2
    g_mark = f'<g transform="translate({mx - bx0 * k:.2f} {-by0 * k:.2f}) scale({k:.4f})">{paths}</g>'
    y_word = mh + 40 - wm.bounds[1]
    g_word = f'<path transform="translate({-wm.bounds[0]:.2f} {y_word:.2f})" fill="{ink}" d="{wm.d}"/>'
    fw = fa.bounds[2] - fa.bounds[0]
    y_fa = y_word + wm.bounds[3] + 34 - fa.bounds[1]
    g_fa = f'<path transform="translate({(W - fw) / 2 - fa.bounds[0]:.2f} {y_fa:.2f})" fill="{ink}" d="{fa.d}"/>'
    H = y_fa + fa.bounds[3] + 4
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 {W + 40:.2f} {H + 40:.2f}" role="img" aria-label="SARV سرو">'
            f'<title>SARV</title>{g_mark}{g_word}{g_fa}</svg>')


def build_final():
    import json
    pub = os.path.join(ROOT, "public", "brand")
    os.makedirs(pub, exist_ok=True)
    files = {
        "sarv-mark.svg": mark_svg(),
        "sarv-mark-on-dark.svg": mark_svg(dark=True),
        "sarv-mark-small.svg": mark_svg(small=True),
        "sarv-mark-ink.svg": mark_svg(mono=INK),
        "sarv-mark-white.svg": mark_svg(mono="#FFFFFF"),
        "sarv-logo.svg": lockup("latin")[0],
        "sarv-logo-on-dark.svg": lockup("latin", dark=True)[0],
        "sarv-logo-fa.svg": lockup("fa")[0],
        "sarv-logo-fa-on-dark.svg": lockup("fa", dark=True)[0],
        "sarv-logo-ink.svg": lockup("latin", mono=INK)[0],
        "sarv-logo-white.svg": lockup("latin", mono="#FFFFFF")[0],
        "sarv-stacked.svg": stacked(),
        "sarv-stacked-on-dark.svg": stacked(dark=True),
    }
    for name, svg in files.items():
        with open(os.path.join(pub, name), "w") as fh:
            fh.write(svg)
    with open(os.path.join(ROOT, "public", "favicon.svg"), "w") as fh:
        fh.write(mark_svg(small=True, pad=2))
    # data for the inline Astro component
    x0, y0, x1, y1 = sample_bounds((BOTEH, BOTEH_TIP, BOTEH_FOCUS))
    wm = wordmark(flip_a=True, wd=125, wg=700, tracking=0.05, size=100)
    fa = text_outline(KUFI, "سرو", 100, {"wght": 700})
    data = {
        "mark": {"bounds": [x0, y0, x1, y1], "bands": [d for d, _ in mark_paths()], "small": [d for d, _ in mark_paths(small=True)]},
        "wordmark": {"d": wm.d, "bounds": list(wm.bounds)},
        "wordmarkFa": {"d": fa.d, "bounds": list(fa.bounds)},
        "lockupLatin": lockup("latin")[0],
        "lockupFa": lockup("fa")[0],
    }
    os.makedirs(os.path.join(ROOT, "src", "data"), exist_ok=True)
    with open(os.path.join(ROOT, "src", "data", "logo.json"), "w") as fh:
        json.dump(data, fh)
    # contact sheet
    cells = "".join(
        f'<figure class="{"d" if "dark" in n or "white" in n else "l"}">{s}<figcaption>{n}</figcaption></figure>'
        for n, s in files.items()
    )
    html = f"""<!doctype html><meta charset=utf-8><style>body{{font:13px system-ui;margin:24px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}}
figure{{margin:0;padding:28px;border-radius:10px;display:grid;gap:12px;place-items:center}} figure svg{{height:110px;max-width:100%}}
.l{{background:#fff;border:1px solid #ddd}} .d{{background:{INK};color:#fff}}</style>{cells}"""
    with open(os.path.join(ROOT, "brand", "logo-sheet.html"), "w") as fh:
        fh.write(html)
    print("wrote", len(files), "files")


if __name__ == "__main__" and "--final" in sys.argv:
    build_final()
