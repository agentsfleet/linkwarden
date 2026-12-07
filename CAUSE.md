# CAUSE: link titles lost literal `<T>` text

## What was broken

`apps/web/lib/client/unescapeString.ts` decoded HTML entities by parsing the
input with `DOMParser` and returning `textContent`. Link titles and
descriptions containing a literal `<T>` lost that text.

The title-regression check showed it:

- input: `TypeScript <T> guide &amp; examples`
- actual: `TypeScript  guide & examples`
- expected: `TypeScript <T> guide & examples`

## Why it happened

`DOMParser` treats `<T>` as an element start tag. It is not a known HTML tag,
but the parser still builds an element for it. `textContent` then returns only
text nodes, so the element and its label vanish.

## Why the fix is right

The fix escapes every raw `<` to `&lt;` before parsing. After that the parser
sees no tags, and:

- `&lt;`, `&gt;` and `&amp;` decode exactly as before.
- Literal angle-bracket text such as `<T>` is kept.

Titles are rendered as React text, which never interprets HTML. So no HTML
interpretation is wanted, and escaping the `<` only keeps the text intact.

## Tradeoff

Any HTML tags stored in titles now appear as literal text (for example
`<b>bold</b>` shows the tags). Before the fix, `textContent` stripped them.
We accept this because titles are plain text and React already escapes them.

## Test evidence

- The three assertions in `apps/web/lib/client/unescapeString.test.ts`,
  pinned in CI at `95a173df`.
- Title-regression check: pending. It runs once the code fix lands on
  `m265-live-title`. Record the result here when it does.
