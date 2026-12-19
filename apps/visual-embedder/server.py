import asyncio
from contextlib import asynccontextmanager
from hmac import compare_digest
import os
import re

from fastapi import FastAPI, HTTPException, Request
from starlette.concurrency import run_in_threadpool

from encoder import ClipEncoder, InvalidPhoto, MODEL_ID

MAX_BYTES = 1024 * 1024


@asynccontextmanager
async def lifespan(app):
    token = os.environ.get("VISUAL_EMBEDDER_TOKEN", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{32,}", token):
        raise RuntimeError("Configure a private visual embedder token")
    app.state.token = ("Bearer " + token).encode()
    app.state.encoder = ClipEncoder(
        os.environ.get("CLIP_MODEL_PATH", "/model/vision_model_quantized.onnx")
    )
    app.state.lock = asyncio.Lock()
    yield


app = FastAPI(
    lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None
)


@app.get("/health")
def health():
    return {"model": MODEL_ID}


@app.post("/embed")
async def embed(request: Request):
    if not compare_digest(
        request.headers.get("authorization", "").encode(), app.state.token
    ):
        raise HTTPException(status_code=401)
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(status_code=415)
    if app.state.lock.locked():
        raise HTTPException(status_code=429, headers={"Retry-After": "3"})
    async with app.state.lock:
        data = bytearray()
        try:
            async with asyncio.timeout(3):
                async for chunk in request.stream():
                    if len(data) + len(chunk) > MAX_BYTES:
                        raise HTTPException(status_code=413)
                    data.extend(chunk)
        except TimeoutError:
            raise HTTPException(status_code=408) from None
        try:
            vector = await run_in_threadpool(app.state.encoder.encode, data)
        except InvalidPhoto:
            raise HTTPException(status_code=422) from None
    return {"model": MODEL_ID, "embedding": vector}
