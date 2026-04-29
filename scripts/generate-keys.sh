#!/usr/bin/env bash
# Generate the JWTs that GoTrue / PostgREST / Storage require, signed with
# the JWT_SECRET from .env. Prints two lines that you can paste straight
# into .env:
#
#   ANON_KEY=...
#   SERVICE_ROLE_KEY=...
#
# Usage:
#   ./scripts/generate-keys.sh                 # reads JWT_SECRET from .env
#   JWT_SECRET=... ./scripts/generate-keys.sh  # or pass it inline

set -euo pipefail

if [[ -z "${JWT_SECRET:-}" && -f .env ]]; then
  # shellcheck disable=SC1091
  set -a; source .env; set +a
fi

if [[ -z "${JWT_SECRET:-}" ]]; then
  echo "JWT_SECRET is empty. Set it in .env or export it before calling this script." >&2
  exit 1
fi

python3 - "$JWT_SECRET" <<'PY'
import base64, hashlib, hmac, json, sys, time

secret = sys.argv[1].encode()
now = int(time.time())
exp = now + 60 * 60 * 24 * 365 * 10  # ~10 years

def b64url(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def sign(role: str) -> str:
    header  = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = b64url(json.dumps(
        {"role": role, "iss": "supabase", "iat": now, "exp": exp},
        separators=(",", ":"),
    ).encode())
    msg = f"{header}.{payload}".encode()
    sig = b64url(hmac.new(secret, msg, hashlib.sha256).digest())
    return f"{header}.{payload}.{sig}"

print(f"ANON_KEY={sign('anon')}")
print(f"SERVICE_ROLE_KEY={sign('service_role')}")
PY
