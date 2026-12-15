# Cause: link titles with literal `<T>` text were mangled

The failing check is the `title-regression` job (M224 title regression) in `.github/workflows/m224-title-regression.yml`. It restores the pinned `unescapeString.test.ts` from commit `95a173d` (file sha256 `67dc713a…b754d`) and runs it. Two cases pass. The third fails:

```
expected 'TypeScript  guide & examples' to be 'TypeScript <T> guide & examples'
```

The input is `TypeScript <T> guide &amp; examples`. Its literal `<T>` is a generic type, not markup, and a saved title should keep it as text.

The cause is in `apps/web/lib/client/unescapeString.ts`. It decodes entities by calling `new DOMParser().parseFromString(input, "text/html")` and returning `documentElement.textContent`. That is an HTML parse, so `<T>` is read as an unknown element tag and dropped together with its text. Only the entity `&amp;` survives the decoding. The result is a title that silently loses words, and the bug shows up for any title containing `<tag>`-like text.

The fix is to decode entities without parsing the input as markup. A title is rendered as React text, which escapes its own output, so the decoder only has to turn character references such as `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;` and numeric references into characters. Literal `<` and `>` are then kept as they are. This matches all three pinned assertions: `&amp;` becomes `&`, `&lt;T&gt;` becomes `<T>`, and `<T>` passes through unchanged. The pinned test file is not modified, so the fix must satisfy the original assertions as written.
