# Refactoring Checklist

Last updated: 2026-12-23. Current baseline: 94/94 test files, 1065 tests passing, clean lint/types.

## Priority 1 — Quick wins (high impact, low risk)

### [ ] E2e test stability

- **File:** `e2e/behaviour.e2e.ts`
- **Issue:** One test intermittently fails (`hides the expired tokens grows the radar back as smoothly...`). History shows ~3% flake rate.
- **Fix:** Increase timeout margin or add explicit wait for animation frame before measuring.
- **Tests:** 612 lines, well covered
- **Status:** Not started

## Priority 2 — Incremental improvements (medium impact)

### [ ] Document module boundaries as code comments

- **Files:** All modules in `src/background/`, `src/lib/`
- **Issue:** No JSDoc describing what each module owns. Hard for new contributors to know which file to edit.
- **Fix:** Add top-of-file `/** This module owns X. It reads from Y. It writes to Z. */` comments.
- **Tests:** N/A (documentation only)
- **Status:** Not started

### [ ] Token retention optimization

- **File:** `src/lib/retention.ts`
- **Issue:** `withinRetention()` calls `filter()` on every read + write. MAX 20 tokens, so currently fast enough, but the pattern is inefficient.
- **Fix:** Switch to a filtered view that's rebuilt only when list changes (lazy eval).
- **Tests:** `retention.spec.ts` (24 lines) — thin coverage for an O(n) function
- **Status:** Not started

### [ ] Reduce storage access frequency in popup

- **File:** `src/popup/view.ts`
- **Issue:** Direct storage reads on every render cycle. Could be cached via a hook pattern.
- **Fix:** Extract storage reads into `useSessionData()` hook with memoization.
- **Tests:** `popup.app.spec.tsx` (506 lines)
- **Status:** Not started

## Priority 3 — Larger refactors (high impact, requires care)

### [ ] Bundle size audit and tree-shaking improvements

- **Files:** Entire `src/` directory
- **Issue:** Total bundle ~380KB. Background chunk is 56KB — could be smaller if more logic moves to lib layer.
- **Fix:** Identify code only used in background (not shared with lib) and move there.
- **Tests:** All existing tests must pass
- **Status:** Not started

### [ ] Add E2E smoke test for critical paths

- **File:** New `e2e/smoke.e2e.ts`
- **Issue:** No fast-checking test answers "extension loads and detects a token". The full e2e suite takes 4 min as fallback.
- **Fix:** One lightweight test: load localhost, allow site, verify the toolbar icon changes.
- **Tests:** New test file
- **Status:** Not started

## Ongoing maintenance

- Run `pnpm check-types && pnpm lint && pnpm test` before every commit
- E2e test runs on CI (50 tests, ~4 min). Intermittent failures noted above.
- Bundle size baseline: 380KB total. Report regressions >5% in any chunk.
- Test coverage baseline: 94/94 files passing. Do not add code without a test.
