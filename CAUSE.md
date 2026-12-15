# CAUSE: link titles lost literal `<T>` text

1. Broken: `unescapeString` decoded entities by parsing input with `DOMParser` and returning `textContent`, so a title such as `TypeScript <T> guide` lost the `<T>` text.
2. Risk: titles are untrusted scraped text, and HTML parsing treats any `<...>` as a tag, silently dropping text and interpreting markup. Titles render as plain React text, so parsing them as HTML was unnecessary.
3. Caught by: the `title-regression` check (the title assertions in `unescapeString.test.ts`).
Fix: replace only the entity sequences (`&lt;`, `&gt;`, `&quot;`, `&#39;`, `&amp;`) with plain string replacement.
