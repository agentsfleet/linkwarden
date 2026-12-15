# CAUSE: why the title-regression check fails on PR #52

## What was broken

The required check `title-regression` (`.github/workflows/m224-title-regression.yml`) runs the pinned, unchanged test file `apps/web/lib/client/unescapeString.test.ts` against `apps/web/lib/client/unescapeString.ts`. The check fails on its third assertion:

- input `TypeScript <T> guide &amp; examples`
- expected `TypeScript <T> guide & examples`

`unescapeString` decodes entities by parsing the input as HTML with `DOMParser` and reading `textContent`. The literal `<T>` is read as an HTML start tag, not as text, so it is dropped from the output. Saved link titles are plain text, so this strips real content from them.

## Why the fix is right

The test is the spec: a saved title is displayed as text, and literal angle-bracket text must survive while entities such as `&amp;`, `&lt;` and `&gt;` are still decoded. The correct fix changes only how `unescapeString` decodes entities, so that a literal `<` cannot start a tag. The test file is pinned and must not be edited to pass. The code change itself belongs to the separate code task; this file only records the cause.
