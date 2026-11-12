"""Preserve supplied replacements and encode real, pixel-identical WebP files."""
import hashlib
import io
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / "public" / "assets"
replacements = ["supplied-ivory-coord", "supplied-ochre-set", "supplied-slate-set"]
for stem in replacements:
    target = assets / f"{stem}.webp"
    original = root / "assets-source" / f"{stem}.png"
    with Image.open(target) as image:
        if image.format == "PNG":
            if not original.exists():
                original.write_bytes(target.read_bytes())
            encoded = io.BytesIO()
            image.save(encoded, format="WEBP", lossless=True, method=6)
            with Image.open(io.BytesIO(encoded.getvalue())) as decoded:
                assert image.convert("RGBA").tobytes() == decoded.convert("RGBA").tobytes()
            if len(encoded.getvalue()) < target.stat().st_size:
                target.write_bytes(encoded.getvalue())
                print(f"{stem}: preserved PNG; pixel-identical WebP {target.stat().st_size} bytes")

manifest_path = root / "src" / "data" / "imageManifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8-sig"))
for product in manifest:
    if Path(product["primary"]).stem in replacements:
        product["source"] = "Existing high-resolution project replacement; original source attribution unverified"
    for record in product["files"]:
        file = assets / record["file"]
        with Image.open(file) as image:
            record.update(width=image.width, height=image.height, format=image.format)
        record.update(bytes=file.stat().st_size, fingerprint=hashlib.sha256(file.read_bytes()).hexdigest()[:12])
manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
