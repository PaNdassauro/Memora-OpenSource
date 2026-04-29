from __future__ import annotations

import cv2
import httpx
import numpy as np
from fastapi import HTTPException, status

MAX_BYTES = 25 * 1024 * 1024  # 25 MB safety cap
TIMEOUT_S = 30.0


async def fetch_image(url: str) -> np.ndarray:
    async with httpx.AsyncClient(timeout=TIMEOUT_S, follow_redirects=True) as client:
        resp = await client.get(url)
    if resp.status_code != 200:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            f"failed to fetch image: HTTP {resp.status_code}",
        )
    content = resp.content
    if len(content) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "image too large")

    arr = np.frombuffer(content, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "could not decode image")
    return img
