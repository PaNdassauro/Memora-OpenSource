#!/usr/bin/env bash
# One-shot bootstrap for a fresh Memora install.
# Generates secrets, creates .env, and starts the whole stack.
#
# Usage:
#   ./scripts/bootstrap.sh          # generate .env + boot
#   ./scripts/bootstrap.sh secrets  # only generate .env (no docker)

set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo "[bootstrap] creating .env"
  cp .env.example .env
fi

# Only fill in placeholders that still hold their default values, so re-running
# bootstrap doesn't clobber custom secrets.
maybe_replace() {
  local key="$1" default_pattern="$2" new_value="$3"
  if grep -qE "^${key}=${default_pattern}$" .env; then
    # Use a temp file to avoid sed delimiter issues with secret values.
    awk -v k="${key}" -v v="${new_value}" \
      'BEGIN{FS=OFS="="} $1==k{$0=k"="v} 1' .env > .env.tmp && mv .env.tmp .env
    echo "[bootstrap] set ${key}"
  fi
}

maybe_replace JWT_SECRET        "replace-me-with-a-long-random-base64-string-at-least-32-bytes" "$(openssl rand -base64 48 | tr -d '\n')"
maybe_replace POSTGRES_PASSWORD "please-change-me-postgres"                                     "$(openssl rand -hex 16)"
maybe_replace ML_SERVICE_TOKEN  ""                                                              "$(openssl rand -hex 32)"

# Generate ANON_KEY / SERVICE_ROLE_KEY from JWT_SECRET if they're blank.
if grep -qE "^ANON_KEY=$" .env || grep -qE "^SERVICE_ROLE_KEY=$" .env; then
  echo "[bootstrap] minting ANON_KEY + SERVICE_ROLE_KEY"
  KEYS=$(./scripts/generate-keys.sh)
  ANON=$(echo "$KEYS"  | grep '^ANON_KEY='         | cut -d= -f2)
  SRV=$(echo "$KEYS"   | grep '^SERVICE_ROLE_KEY=' | cut -d= -f2)
  awk -v a="$ANON" -v s="$SRV" \
    'BEGIN{FS=OFS="="} $1=="ANON_KEY"{$0="ANON_KEY="a} $1=="SERVICE_ROLE_KEY"{$0="SERVICE_ROLE_KEY="s} 1' \
    .env > .env.tmp && mv .env.tmp .env
fi

if [[ "${1:-}" == "secrets" ]]; then
  echo "[bootstrap] secrets ready in .env (skipping docker)"
  exit 0
fi

echo "[bootstrap] booting the stack — this can take a few minutes the first time"
docker compose up -d --build
echo
echo "[bootstrap] open http://localhost:8080 to use Memora"
