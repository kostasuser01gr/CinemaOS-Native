# CinemaOS Native — Apple Distribution Guide

This document explains how to prepare CinemaOS Native for distribution to macOS users via
direct download or the Mac App Store. It covers code signing, notarization, stapling, and
Gatekeeper. No credentials or signing identities are included here.

## Overview

macOS has three layers of protection that affect app distribution:

1. **Code signing** — Apple Developer certificate embedded in the binary. Verifies identity.
2. **Notarization** — Apple scans the signed binary for malware and issues a ticket.
3. **Gatekeeper** — macOS gate that runs on launch. Blocks unsigned or unnotarized apps.

All three must be in place for users to open your app without a security warning.

## Prerequisites

- An active [Apple Developer Program](https://developer.apple.com/programs/) membership ($99/yr)
- Xcode command-line tools: `xcode-select --install`
- A **Developer ID Application** certificate in your macOS Keychain

Check your certificates:
```bash
security find-identity -v -p codesigning
```

## Step 1 — Configure signing in tauri.conf.json

In `src-tauri/tauri.conf.json`, set your team ID and signing identity:

```json
{
  "bundle": {
    "macOS": {
      "signingIdentity": "Developer ID Application: Your Name (TEAMID)",
      "providerShortName": "TEAMID"
    }
  }
}
```

Do **not** hardcode secrets here. The `signingIdentity` is not a secret, but credentials
(e.g., notarization API keys) must come from environment variables.

## Step 2 — Build a signed release

```bash
npm run tauri build
```

Tauri 2 calls `codesign` automatically during `tauri build` when `signingIdentity` is
configured. The resulting `.app` and `.dmg` in
`src-tauri/target/release/bundle/` are signed.

Verify signing:
```bash
codesign --verify --deep --strict --verbose=2 \
  "src-tauri/target/release/bundle/macos/CinemaOS Native.app"
```

## Step 3 — Notarize

Notarization requires your Apple ID and an App Store Connect API key (or app-specific password).
Store these as environment variables — never in source files:

```bash
export APPLE_ID="your@email.com"
export APPLE_TEAM_ID="TEAMID"
export APPLE_PASSWORD="xxxx-xxxx-xxxx-xxxx"   # app-specific password
```

Submit the DMG:
```bash
xcrun notarytool submit \
  "src-tauri/target/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg" \
  --apple-id "$APPLE_ID" \
  --team-id "$APPLE_TEAM_ID" \
  --password "$APPLE_PASSWORD" \
  --wait
```

`--wait` blocks until Apple returns a result (usually < 5 minutes). On success you receive
a `notarization-id` and status `Accepted`.

## Step 4 — Staple

Stapling attaches the notarization ticket to the DMG so users can launch the app without
an internet connection:

```bash
xcrun stapler staple \
  "src-tauri/target/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
```

Verify stapling:
```bash
xcrun stapler validate \
  "src-tauri/target/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
```

## Step 5 — Verify Gatekeeper clearance

```bash
spctl --assess --type execute --verbose \
  "src-tauri/target/release/bundle/macos/CinemaOS Native.app"
# Expected: ... accepted
```

## Step 6 — Package with release-local.sh

After signing, notarization, and stapling, run the release packager:

```bash
bash scripts/release-local.sh --confirm --skip-build
```

This produces `release/YYYY-MM-DD/` with the signed DMG, a source tarball, SHA256SUMS.txt,
and `manifest.json` (which will still show `"signed": false` and `"notarized": false` —
update those fields manually or extend the script to detect signing via `codesign`).

## Gatekeeper: what users see without signing/notarization

| State | User experience |
|-------|----------------|
| Unsigned | "App is damaged and can't be opened" or "unidentified developer" |
| Signed but not notarized | "Apple could not verify this software for malware" |
| Signed + notarized | Opens immediately (no dialog) |
| Signed + notarized + stapled | Opens offline; no internet check on launch |

**Do not tell users to run `xattr -dr com.apple.quarantine`** as a workaround. That bypasses
Gatekeeper entirely and is bad security advice. Sign and notarize instead.

## Checking signing environment at runtime

`scripts/notarization-check.sh` (see below) detects whether the necessary environment
variables are present so CI can fail fast rather than silently producing an unsigned build.

## Environment variables reference

| Variable | Purpose |
|----------|---------|
| `APPLE_ID` | Apple ID email for notarytool |
| `APPLE_TEAM_ID` | 10-character team identifier |
| `APPLE_PASSWORD` | App-specific password (never the real Apple ID password) |
| `APPLE_API_KEY_ID` | Alternative: App Store Connect API key ID |
| `APPLE_API_ISSUER` | Alternative: API key issuer UUID |

Never commit these to source control. Use CI secrets (GitHub Actions, etc.) or a local
`.env` (which is in `.gitignore`).

## Local builds for testing

The `scripts/release-local.sh --confirm --skip-build` workflow produces an **unsigned,
unnotarized** build for internal testing. It is labeled clearly in `manifest.json` with
`"signed": false` and `"notarized": false`. Do not distribute unsigned builds to end users.
