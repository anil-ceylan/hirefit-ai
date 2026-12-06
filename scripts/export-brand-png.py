"""Deterministic raster exports of the existing approved SVG; no logo generation.

Run with Python + Pillow (operator tooling only; no application dependency).
Only the existing M/L/Z polygon geometry is accepted. The source SVG is untouched.
"""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "public" / "brand"


def render(source, size):
    tree = ET.parse(source).getroot()
    view = [float(v) for v in tree.attrib["viewBox"].split()]
    assert view[:2] == [0, 0]
    path = tree.find("{http://www.w3.org/2000/svg}path")
    data = path.attrib["d"]
    assert not re.search(r"[^MLZ0-9. ,\-]", data)
    contours = re.findall(r"M([^M]+)Z", data)
    assert len(contours) == 7
    scale = 4
    canvas = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    factor = size * scale * .9 / max(view[2:])
    dx = (size * scale - view[2] * factor) / 2
    dy = (size * scale - view[3] * factor) / 2
    for contour in contours:
        values = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", contour)]
        assert len(values) % 2 == 0
        points = [(values[i] * factor + dx, values[i+1] * factor + dy)
                  for i in range(0, len(values), 2)]
        draw.polygon(points, fill=tree.attrib["fill"])
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    for variant in ("gold", "ivory", "dark"):
        render(BRAND / f"phoenix-{variant}.svg", 1024).save(BRAND / f"phoenix-{variant}.png")
    for size in (16, 32, 180):
        render(BRAND / "phoenix-gold.svg", size).save(BRAND / f"phoenix-{size}.png")
    print("Exported six transparent PNGs from unchanged seven-contour SVG geometry.")
