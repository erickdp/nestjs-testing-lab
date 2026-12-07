#!/usr/bin/env sh
# Runs unit and e2e tests in Docker against a throwaway database, then removes it.
set -e
cd "$(dirname "$0")/.."
status=0
docker compose --env-file .env-test -f compose-test.yml up --build --force-recreate \
  --abort-on-container-exit --exit-code-from tests || status=$?
docker compose --env-file .env-test -f compose-test.yml down -v
exit $status
