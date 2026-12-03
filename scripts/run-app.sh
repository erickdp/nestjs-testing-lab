#!/usr/bin/env sh
# Builds the image again and recreates the containers, then waits until they are healthy.
set -e
cd "$(dirname "$0")/.."
docker compose up -d --build --force-recreate --wait
echo "App running on http://localhost:${PORT:-3001} (Swagger: /api)"
