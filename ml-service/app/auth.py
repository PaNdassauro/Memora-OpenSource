from __future__ import annotations

import hmac
import os

from fastapi import Header, HTTPException, status

ML_SERVICE_TOKEN = os.getenv("ML_SERVICE_TOKEN", "")


def require_bearer(authorization: str | None = Header(default=None)) -> None:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "ML_SERVICE_TOKEN not configured",
        )
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "missing bearer token")
    provided = authorization.removeprefix("Bearer ").strip()
    if not hmac.compare_digest(provided, ML_SERVICE_TOKEN):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid token")
