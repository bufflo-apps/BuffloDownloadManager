#!/usr/bin/env python3
"""BuffloDownloadManager v6 icon: navy->teal rounded square, big white
down arrow into a tray, progress bar below. Geometric only - no
face/horns/ears-like shapes (Bufflo: old icon looked like a cow)."""
from PIL import Image, ImageDraw
import pathlib
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
# vertical gradient navy -> teal, clipped to rounded square
grad = Image.new("RGBA", (S, S))
top, bot = (13, 42, 92), (0, 150, 150)
for y in range(S):
    t = y / (S - 1)
    c = tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
    ImageDraw.Draw(grad).line([(0, y), (S, y)], fill=c)
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([24, 24, S - 24, S - 24], radius=210, fill=255)
img.paste(grad, (0, 0), mask)
d = ImageDraw.Draw(img)
d.rounded_rectangle([24, 24, S - 24, S - 24], radius=210, outline=(6, 24, 48, 255), width=26)
W = (255, 255, 255, 255)
# big down arrow: shaft + head
d.rounded_rectangle([S//2 - 92, 150, S//2 + 92, 520], radius=36, fill=W)
d.polygon([(S//2 - 238, 470), (S//2 + 238, 470), (S//2, 700)], fill=W)
# tray: U shape under the arrow (bottom bar + two side posts)
d.rounded_rectangle([212, 742, 812, 814], radius=36, fill=W)
d.rounded_rectangle([212, 652, 268, 778], radius=28, fill=W)
d.rounded_rectangle([756, 652, 812, 778], radius=28, fill=W)
# progress bar: track + filled part (asymmetric, reads as progress)
d.rounded_rectangle([252, 856, 772, 902], radius=23, fill=(255, 255, 255, 90))
d.rounded_rectangle([252, 856, 590, 902], radius=23, fill=(255, 193, 7, 255))
out = pathlib.Path(__file__).resolve().parent.parent / "src-tauri" / "icons"
for size in (512, 256, 128, 32):
    img.resize((size, size), Image.LANCZOS).save(out / f"{size}x{size}.png")
print("icons written to", out)
