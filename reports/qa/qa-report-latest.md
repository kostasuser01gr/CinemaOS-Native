# CinemaOS Native — QA Report

**Generated:** 2026-06-15 12:17:01 UTC
**Mode:** Fast
**Native build:** No

## Summary

| Passed | Failed | Skipped | Total |
|--------|--------|---------|-------|
| 12 | 0 | 2 | 14 |

## Results

- pass package:check — === CinemaOS Package Sanity Check ===
- pass no secret leak (check-no-secret-leak.sh)
- pass no oversized source artifacts (>10MB)
- pass no hardcoded absolute user paths in source
- pass tsc --noEmit (0 errors)
- pass vite build (dist: 1.7M)
- pass cargo check (0 errors, 0 warnings)
- pass Phase O smoke —   PASS  npm_build_passed is fail/blocker in mock
- pass Phase P smoke — === Phase P Smoke: 83 passed / 0 failed ===
- pass Phase Q smoke — Phase Q Smoke: 82 passed, 0 failed
- pass Phase R smoke — Phase R Smoke: 104 passed, 0 failed
- skip Playwright E2E (add --full to run)
- skip Tauri native build (add --build-native to run)
- pass DMG artifact present ( 11M)

---
*Report saved to: reports/qa/qa-report-20260615-151644.json*
