#!/usr/bin/env bash
# Start the disposable local Supabase stack for CI only.
#
# FORBIDDEN: remote project linking, production DATABASE_URL, hosted supabase.co.
# Used by GitHub-hosted runners (linux). Retries after cleanup to absorb transient
# Docker host-port races on 54322 ("address already in use").

set -euo pipefail

if [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "SUPABASE_ACCESS_TOKEN must be empty (local stack only)" >&2
  exit 1
fi
if [[ -n "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL must not be set (local stack only)" >&2
  exit 1
fi

project_id="$(sed -n 's/^project_id = "\([^"]*\)"/\1/p' supabase/config.toml | head -n1)"
if [[ "${project_id}" != "vfl-tournament-hub-local" ]]; then
  echo "Unexpected supabase project_id: ${project_id:-<empty>}" >&2
  exit 1
fi

cleanup_local_stack() {
  supabase stop --no-backup >/dev/null 2>&1 || true
  # Drop any leftover containers from a partial previous start on this runner.
  if command -v docker >/dev/null 2>&1; then
    mapfile -t stale < <(docker ps -aq --filter "name=supabase" 2>/dev/null || true)
    if ((${#stale[@]} > 0)); then
      docker rm -f "${stale[@]}" >/dev/null 2>&1 || true
    fi
  fi
  # Best-effort free of the configured DB host port after a failed bind.
  if command -v fuser >/dev/null 2>&1; then
    sudo fuser -k 54322/tcp >/dev/null 2>&1 || true
  fi
}

cleanup_local_stack

for attempt in 1 2 3; do
  echo "Starting local Supabase (attempt ${attempt}/3)..."
  if supabase start; then
    echo "Local Supabase started on disposable runner ports (API 54321 / DB 54322)."
    exit 0
  fi
  echo "supabase start failed on attempt ${attempt}; cleaning up before retry..." >&2
  cleanup_local_stack
  sleep $((attempt * 3))
done

echo "Failed to start isolated local Supabase after 3 attempts" >&2
echo "--- listeners on 5432x (if any) ---" >&2
(ss -ltnp 2>/dev/null || netstat -ltnp 2>/dev/null || true) | grep -E '5432[0-9]' >&2 || true
echo "--- docker supabase containers ---" >&2
docker ps -a --filter "name=supabase" >&2 || true
exit 1
