# Scholaris — development tasks. Run `just --list` to see every recipe.
#
# Every recipe runs from the repository root; paths below are relative to it.

set shell := ["bash", "-c"]

# ---------- configuration ----------

# The dev database. CI uses scholaris_test; local development uses scholaris_dev
# so the two never fight over migrations.
db_url := "postgres://scholaris:scholaris@127.0.0.1:5432/scholaris_dev?sslmode=disable"
admin_url := "postgres://scholaris:scholaris@127.0.0.1:5432/postgres?sslmode=disable"

# ---------- database ----------

# Create the dev database, migrate and seed it.
db:
    set -euo pipefail; \
    if ! psql "{{admin_url}}" -tAc "SELECT 1 FROM pg_database WHERE datname='scholaris_dev'" | grep -q 1; then \
        echo "creating database scholaris_dev"; \
        psql "{{admin_url}}" -c "CREATE DATABASE scholaris_dev OWNER scholaris"; \
    fi; \
    cd apps/api; \
    DATABASE_URL={{db_url}} go run . migrate; \
    DATABASE_URL={{db_url}} go run . db:seed

# Drop and rebuild the dev database from migrations + seed.
db-reset:
    set -euo pipefail; \
    cd apps/api; \
    DATABASE_URL={{db_url}} go run . migrate:fresh; \
    DATABASE_URL={{db_url}} go run . db:seed

# Print the migration status for the dev database.
db-status:
    cd apps/api && DATABASE_URL={{db_url}} go run . migrate:status

# ---------- backend ----------

# Run the HTTP server at http://127.0.0.1:8000.
api:
    cd apps/api && DATABASE_URL={{db_url}} go run . serve

# Run the queue worker (reminders, mail, scrape jobs).
worker:
    cd apps/api && DATABASE_URL={{db_url}} go run . queue:work

# Run the scheduler once (cron invokes this every minute).
scheduler:
    cd apps/api && DATABASE_URL={{db_url}} go run . schedule:run

# Prepare the database, then run the API and the queue worker. Ctrl+C stops both.
dev: db
    set -euo pipefail; trap 'kill 0' INT TERM EXIT; \
    just worker & just api & wait

# ---------- web ----------

# Run the web app (react-native-web) at http://127.0.0.1:8081.
web:
    cd apps/mobile && bun run web

# Run the API and the web app together. Ctrl+C stops both.
dev-web: db
    set -euo pipefail; trap 'kill 0' INT TERM EXIT; \
    just api & just web & wait

# ---------- android ----------

# Open the app on a phone with Expo Go (no build, no Android SDK).
android-go:
    cd apps/mobile && bunx expo start --go

# Expo Go over a tunnel, for phones on another network.
android-tunnel:
    cd apps/mobile && bunx expo start --tunnel

# Build and install a debug APK on a connected device (needs Android SDK + JDK 17).
android:
    cd apps/mobile && bunx expo run:android --device

# Build an installable APK in the Expo cloud and print a download link.
android-apk:
    cd apps/mobile && bunx eas-cli build --platform android --profile preview

# ---------- checks ----------

# Run every test suite.
test:
    just test-api
    just test-mobile

# Run the Go test suite.
test-api:
    cd apps/api && go test ./... -count=1

# Run the mobile (Jest) test suite.
test-mobile:
    bun run test:mobile

# Lint every app.
lint:
    just lint-api
    just lint-mobile

# Check Go formatting and vet the backend.
lint-api:
    cd apps/api && gofmt -l . && go vet ./...

# Lint the mobile app.
lint-mobile:
    bun run lint:mobile

# Typecheck the mobile app.
typecheck:
    bun run typecheck:mobile

# Export the web build to apps/mobile/dist.
build-web:
    bun run build:web

# ---------- local infrastructure (optional) ----------

# Start Postgres + MinIO with Docker (only if you have no local Postgres).
infra-up:
    docker compose up -d

# Stop the Docker infrastructure.
infra-down:
    docker compose down

# Follow the Docker infrastructure logs.
infra-logs:
    docker compose logs -f
