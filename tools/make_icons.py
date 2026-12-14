#!/usr/bin/env python3
"""產生原創遊戲圖示：日輪（帝國）與星環（共和）交疊的紋章。"""
import math
import os
import sys

try:
    import cairocffi as cairo
except ImportError:
    try:
        import cairo
    except ImportError:
        sys.exit("need cairocffi: pip install cairocffi --break-system-packages")

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def draw(size, path, bg=True):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    c = cairo.Context(surf)
    s = size / 512.0

    # 背景
    if bg:
        g = cairo.LinearGradient(0, 0, size * 0.5, size)
        g.add_color_stop_rgb(0, 0.055, 0.078, 0.125)
        g.add_color_stop_rgb(0.6, 0.035, 0.055, 0.094)
        g.add_color_stop_rgb(1, 0.020, 0.031, 0.055)
        c.set_source(g)
        c.rectangle(0, 0, size, size)
        c.fill()

        # 星點
        import random
        random.seed(20790312)
        for _ in range(int(90 * s * s) + 40):
            x, y = random.random() * size, random.random() * size
            r = random.random() * 1.6 * s + 0.4 * s
            a = 0.18 + random.random() * 0.5
            c.set_source_rgba(1, 1, 1, a)
            c.arc(x, y, r, 0, math.tau)
            c.fill()

    cx, cy = size / 2, size / 2

    # 共和：星環（傾斜橢圓環）
    c.save()
    c.translate(cx, cy)
    c.rotate(-0.42)
    c.scale(1.0, 0.38)
    c.set_source_rgb(0.306, 0.620, 0.812)
    c.set_line_width(17 * s / 0.38 * 0.38)
    c.arc(0, 0, 186 * s, 0, math.tau)
    c.stroke()
    c.restore()

    # 帝國：日輪
    c.set_source_rgb(0.851, 0.643, 0.255)
    c.set_line_width(19 * s)
    c.arc(cx, cy, 108 * s, 0, math.tau)
    c.stroke()

    for i in range(12):
        a = math.tau / 12 * i + math.pi / 24
        c.set_line_width(13 * s)
        c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(cx + math.cos(a) * 136 * s, cy + math.sin(a) * 136 * s)
        c.line_to(cx + math.cos(a) * 170 * s, cy + math.sin(a) * 170 * s)
        c.stroke()

    # 中央核心
    rg = cairo.RadialGradient(cx, cy, 0, cx, cy, 72 * s)
    rg.add_color_stop_rgb(0, 0.980, 0.925, 0.753)
    rg.add_color_stop_rgb(0.55, 0.851, 0.643, 0.255)
    rg.add_color_stop_rgba(1, 0.851, 0.643, 0.255, 0)
    c.set_source(rg)
    c.arc(cx, cy, 72 * s, 0, math.tau)
    c.fill()

    surf.write_to_png(path)
    print('wrote', path, size)


if __name__ == '__main__':
    draw(192, os.path.join(OUT, 'icon-192.png'))
    draw(512, os.path.join(OUT, 'icon-512.png'))
    # Android mipmap
    android = os.path.join(OUT, 'android', 'app', 'src', 'main', 'res')
    for name, sz in [('mipmap-mdpi', 48), ('mipmap-hdpi', 72), ('mipmap-xhdpi', 96),
                     ('mipmap-xxhdpi', 144), ('mipmap-xxxhdpi', 192)]:
        d = os.path.join(android, name)
        os.makedirs(d, exist_ok=True)
        draw(sz, os.path.join(d, 'ic_launcher.png'))
