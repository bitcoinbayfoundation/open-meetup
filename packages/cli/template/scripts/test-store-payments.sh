#!/usr/bin/env bash
set -euo pipefail

: "${STORE_TEST_DATABASE_URL:?Set STORE_TEST_DATABASE_URL to a disposable local Postgres database}"

exec node --import tsx --test --test-concurrency=1 tests/store-payments.test.ts
