"""Reproduce native static Inter assets from the licensed, installed web font.

Tooling only: pip install fonttools brotli. No runtime font download is used.
Run from the repository root after npm ci.
"""
from pathlib import Path
import shutil
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

source = Path("node_modules/@fontsource-variable/inter")
output = Path("apps/mobile/assets/fonts")
output.mkdir(exist_ok=True)
for weight, name in [(400, "Regular"), (500, "Medium"), (600, "SemiBold"), (700, "Bold"), (800, "ExtraBold")]:
    font = TTFont(source / "files/inter-latin-wght-normal.woff2")
    axes = {axis.axisTag: weight if axis.axisTag == "wght" else axis.defaultValue for axis in font["fvar"].axes}
    font = instantiateVariableFont(font, axes, inplace=True)
    font.flavor = None
    font.save(output / f"Inter-{name}.ttf")
shutil.copy(source / "LICENSE", output / "OFL.txt")
