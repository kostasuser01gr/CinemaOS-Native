#!/usr/bin/env bash
set -euo pipefail

npm run seed:media
npm run inspect:media
npm run render:real-smoke
npm run inspect:db
npm run inspect:ffmpeg
npm run typecheck
npm run build
(cd src-tauri && cargo fmt --check && cargo check && cargo test)
npm run test:e2e:trace
npm run smoke
npm run inspect:secrets

echo "Phase 4D verification passed."
