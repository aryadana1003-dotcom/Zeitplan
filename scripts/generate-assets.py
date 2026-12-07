#!/usr/bin/env python3
"""Buat placeholder ikon & splash Zeitplan (biru elektrik + kuning).

Dipakai sampai gambar Mister Owl asli siap. Butuh Pillow:
    pip install pillow
Jalankan dari root repo:  python3 scripts/generate-assets.py

Lisensi: gambar yang dihasilkan adalah karya asli sederhana (bentuk
geometris + teks) dan ikut berlisensi MIT. Font yang dipakai adalah
DejaVu Sans Bold bila tersedia — font bebas dengan lisensi yang
mengizinkan distribusi ulang (berbasis Bitstream Vera) — atau font
default Pillow (lisensi HPND) bila tidak tersedia.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BLUE = (38, 104, 232)      # #2668E8
YELLOW = (255, 197, 49)    # #FFC531
NAVY = (15, 30, 61)
WHITE = (255, 255, 255)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"
OUT.mkdir(exist_ok=True)


def _font(size: int):
    for name in ("DejaVuSans-Bold.ttf", "arialbd.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def owl_badge(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int):
    """Gambar kepala burung hantu sederhana: lingkaran kuning + kepala biru."""
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=YELLOW)
    draw.ellipse([cx - int(r * 0.82), cy - int(r * 0.82),
                  cx + int(r * 0.82), cy + int(r * 0.82)], fill=BLUE)
    # mata
    for sx in (-1, 1):
        ex = cx + sx * int(r * 0.32)
        draw.ellipse([ex - int(r * 0.20), cy - int(r * 0.12),
                      ex + int(r * 0.20), cy + int(r * 0.28)], fill=WHITE)
        draw.ellipse([ex - int(r * 0.09), cy + int(r * 0.02),
                      ex + int(r * 0.09), cy + int(r * 0.20)], fill=NAVY)
    # paruh
    draw.polygon([(cx - int(r * 0.12), cy + int(r * 0.30)),
                  (cx + int(r * 0.12), cy + int(r * 0.30)),
                  (cx, cy + int(r * 0.48))], fill=(255, 140, 66))


def make_icon(path: Path, size: int):
    img = Image.new("RGB", (size, size), BLUE)
    d = ImageDraw.Draw(img)
    owl_badge(d, size // 2, size // 2, int(size * 0.36))
    img.save(path, "PNG")
    print("tulis", path)


def make_splash(path: Path):
    w, h = 1284, 2778
    img = Image.new("RGB", (w, h), BLUE)
    d = ImageDraw.Draw(img)
    owl_badge(d, w // 2, h // 2 - 180, 260)
    f = _font(140)
    text = "Zeitplan"
    box = d.textbbox((0, 0), text, font=f)
    d.text(((w - (box[2] - box[0])) // 2, h // 2 + 140), text,
           font=f, fill=WHITE)
    img.save(path, "PNG")
    print("tulis", path)


if __name__ == "__main__":
    make_icon(OUT / "icon.png", 1024)
    make_icon(OUT / "adaptive-icon.png", 1024)
    make_icon(OUT / "favicon.png", 256)
    make_splash(OUT / "splash.png")
    print("Selesai. Jangan lupa isi icon/splash di app.json (lihat assets/README.md).")
