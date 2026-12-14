# CAUSE: literal `<...>` text vanished from link titles

**Symptom:** A saved title such as `TypeScript <T> guide & examples` displayed as
`TypeScript  guide & examples`. The `<T>` text disappeared, which the title-regression
check (`apps/web/lib/client/unescapeString.test.ts`) catches.

**Root cause:** The old `unescapeString.ts` passed the raw title to
`new DOMParser().parseFromString(input, "text/html")` and read back
`documentElement.textContent`. That runs the input through the full HTML parser, so a
literal `<T>` is treated as an element tag and dropped. The function only needs to
decode entities (`&amp;`, `&lt;`), not interpret markup.

**Fix:** `unescapeString` now assigns the input to `innerHTML` of a detached
`<textarea>` and returns its `.value`. A textarea parses its content as RCDATA: entities
are decoded, but tag-like text stays as literal characters.

**Why it is correct:** Titles are rendered as React text, which escapes output, so the
function only has to turn entities into characters once. With the fix, `&amp;` becomes
`&`, `&lt;T&gt;` becomes `<T>`, and a literal `<T>` passes through unchanged. The three
assertions in the regression test cover exactly these cases.
