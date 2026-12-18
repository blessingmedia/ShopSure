from hashlib import file_digest
from io import BytesIO

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps, UnidentifiedImageError

MODEL_ID = "clip-vit-b32-onnx-q8-583fd111"
MODEL_SHA256 = "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299"
DIMENSIONS = 512
SIZE = 224
MAX_PIXELS = 12_000_000
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)
Image.MAX_IMAGE_PIXELS = MAX_PIXELS


class InvalidPhoto(ValueError):
    pass


def pixels_for_clip(data):
    try:
        with Image.open(BytesIO(data), formats=("JPEG", "PNG", "WEBP")) as image:
            width, height = image.size
            if (
                width * height > MAX_PIXELS
                or min(width, height) < 24
                or max(width, height) > 8 * min(width, height)
                or getattr(image, "n_frames", 1) != 1
            ):
                raise InvalidPhoto
            corrected = ImageOps.exif_transpose(image).convert("RGB")
            cropped = ImageOps.fit(
                corrected, (SIZE, SIZE), method=Image.Resampling.BICUBIC
            )
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError):
        raise InvalidPhoto from None
    pixels = np.asarray(cropped, dtype=np.float32) / 255.0
    normalized = (pixels - MEAN) / STD
    return np.ascontiguousarray(normalized.transpose(2, 0, 1)[None, ...])


class ClipEncoder:
    def __init__(self, path, threads=2):
        with open(path, "rb") as source:
            if file_digest(source, "sha256").hexdigest() != MODEL_SHA256:
                raise RuntimeError("Unexpected CLIP model checksum")
        options = ort.SessionOptions()
        options.intra_op_num_threads = threads
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(
            path, sess_options=options, providers=["CPUExecutionProvider"]
        )
        outputs = {output.name for output in self.session.get_outputs()}
        if "image_embeds" not in outputs:
            raise RuntimeError("CLIP image embeddings output is missing")

    def encode(self, data):
        vector = self.session.run(
            ["image_embeds"], {"pixel_values": pixels_for_clip(data)}
        )[0].reshape(-1)
        size = float(np.linalg.norm(vector))
        if len(vector) != DIMENSIONS or not np.isfinite(size) or size < 1e-8:
            raise RuntimeError("Invalid CLIP embedding")
        return (vector / size).tolist()
