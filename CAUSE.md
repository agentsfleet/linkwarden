# Title check failure

- Check: `title-regression` job in `.github/workflows/m224-title-regression.yml`.
- Failed assertion: "preserves literal angle-bracket text in a saved link title".
- Cause: `apps/web/lib/client/unescapeString.ts` parsed the title as HTML, so `<T>` was read as a tag and dropped.
- Why it was risky: titles are plain text, but HTML parsing treats anything tag-shaped (`<T>`, `<b>`) as markup.
- Fix: the decoder now replaces the five entities directly, so angle brackets in titles stay as text.
- Affected file: `apps/web/lib/client/unescapeString.ts`.
