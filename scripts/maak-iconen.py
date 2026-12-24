"""Tekent de app-iconen. Eenmalig: python3 scripts/maak-iconen.py"""
from PIL import Image, ImageDraw

GROOT = 2048
beeld = Image.new("RGB", (GROOT, GROOT), "#ff5a3c")
pen = ImageDraw.Draw(beeld)
MX, MY = 1240, 1240


def cirkel(straal, kleur, lijn=None):
    pen.ellipse((MX - straal, MY - straal, MX + straal, MY + straal), fill=kleur, outline=lijn, width=14)


cirkel(1010, "#0a1640")
for straal in (900, 790, 680, 570):
    cirkel(straal, "#0a1640", "#2b3f86")
cirkel(430, "#f7b5c8")
cirkel(64, "#0a1640")

for maat in (180, 192, 512):
    beeld.resize((maat, maat), Image.LANCZOS).save(f"public/icoon-{maat}.png")
