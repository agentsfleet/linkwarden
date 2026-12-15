# CAUSE: PR #50 title-regression failure

- **What broke:** the M224 title-regression check failed on PR #50 because link title decoding in `apps/web/lib/client/unescapeString.ts` no longer matched the pinned expected output.
- **Why HTML parsing was risky:** the helper runs titles through `DOMParser` as `text/html`. Untrusted titles can carry markup or entities that HTML parsing executes, strips, or mangles, and the output changes in ways callers do not expect.
- **What caught it:** the `M224 title regression` workflow (`.github/workflows/m224-title-regression.yml`), run on PR #50, which compares decoded titles against the pinned fixture.
- **Scope:** this file only records the cause; the code fix is handled by a separate task.
