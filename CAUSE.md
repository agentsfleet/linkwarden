# Why the title-regression check fails

The `title-regression` check runs `apps/web/lib/client/unescapeString.test.ts`,
pinned to the assertions at commit `95a173dfb71746d8e5ed01b420815668e34806f3`.

The third assertion, "preserves literal angle-bracket text in a saved link title",
expects:

    unescapeString("TypeScript <T> guide &amp; examples") === "TypeScript <T> guide & examples"

`unescapeString` decodes a title by parsing it as HTML
(`new DOMParser().parseFromString(input, "text/html").documentElement.textContent`).
The HTML parser reads a raw `<T>` as an element start tag, so it is not text
and `textContent` drops it. The result is `"TypeScript  guide & examples"`, so the
assertion fails.

The first two assertions (`&amp;` and `&lt;T&gt;`) are not affected.
