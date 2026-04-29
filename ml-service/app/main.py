from __future__ import annotations

import logging
import os

from fastapi import Depends, FastAPI
from pydantic import BaseModel, Field

from .auth import require_bearer
from .image import fetch_image
from .models import MODEL_PACK, analyze_image, get_analyzer

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("memora-ml")

app = FastAPI(title="Memora ML", version="0.1.0")


class AnalyzeRequest(BaseModel):
    asset_id: str
    image_url: str
    min_score: float = Field(default=0.7, ge=0.0, le=1.0)


class Face(BaseModel):
    bbox: list[float]
    score: float
    embedding: list[float]


class AnalyzeResponse(BaseModel):
    asset_id: str
    faces: list[Face]


@app.on_event("startup")
def _warmup() -> None:
    if os.getenv("ML_WARMUP", "1") == "1":
        log.info("warming up model pack=%s", MODEL_PACK)
        get_analyzer()
        log.info("model ready")


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True, "model": MODEL_PACK}


@app.post("/analyze", response_model=AnalyzeResponse, dependencies=[Depends(require_bearer)])
async def analyze(req: AnalyzeRequest) -> AnalyzeResponse:
    img = await fetch_image(req.image_url)
    faces = analyze_image(img, min_score=req.min_score)
    log.info("asset=%s faces=%d", req.asset_id, len(faces))
    return AnalyzeResponse(asset_id=req.asset_id, faces=[Face(**f) for f in faces])
