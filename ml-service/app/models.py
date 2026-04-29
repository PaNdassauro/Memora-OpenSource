from __future__ import annotations

import os
from functools import lru_cache

import numpy as np
from insightface.app import FaceAnalysis

MODEL_PACK = os.getenv("ML_MODEL_PACK", "buffalo_l")
DET_SIZE = int(os.getenv("ML_DET_SIZE", "640"))
PROVIDERS_ENV = os.getenv("ML_PROVIDERS", "CPUExecutionProvider")


@lru_cache(maxsize=1)
def get_analyzer() -> FaceAnalysis:
    providers = [p.strip() for p in PROVIDERS_ENV.split(",") if p.strip()]
    app = FaceAnalysis(name=MODEL_PACK, providers=providers)
    app.prepare(ctx_id=0, det_size=(DET_SIZE, DET_SIZE))
    return app


def analyze_image(image_bgr: np.ndarray, min_score: float) -> list[dict]:
    app = get_analyzer()
    faces = app.get(image_bgr)
    h, w = image_bgr.shape[:2]
    out: list[dict] = []
    for f in faces:
        score = float(getattr(f, "det_score", 0.0))
        if score < min_score:
            continue
        x1, y1, x2, y2 = [float(v) for v in f.bbox]
        # Normalize bbox to [0,1] (relative to image dims) for storage stability.
        bbox = [max(0.0, x1) / w, max(0.0, y1) / h, (x2 - x1) / w, (y2 - y1) / h]
        embedding = f.normed_embedding.astype(np.float32).tolist()
        out.append({"bbox": bbox, "score": score, "embedding": embedding})
    return out
