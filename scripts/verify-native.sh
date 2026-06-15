#!/usr/bin/env bash
set -euo pipefail

mkdir -p output/native

node --version
npm --version
rustc --version
cargo --version
uname -m
sw_vers

npm run typecheck
npm run build
(cd src-tauri && cargo check)
npm run inspect:db
npm run inspect:ffmpeg

if pgrep -f "target/debug/cinemaos-native" >/dev/null; then
  echo "Native app process is running."
else
  echo "Native app is not running. Start it with: npm run tauri:dev"
fi
