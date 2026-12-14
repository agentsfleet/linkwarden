# CAUSE: link titles lost literal text

Symptom: a saved title such as `TypeScript <T> guide & examples` showed as `TypeScript  guide & examples`, so `<T>` vanished.
Root cause: the old code gave the title to DOMParser (a browser tool that reads text as HTML web markup), so `<T>` was read as a tag and dropped; markup like `<b>` would become formatting, not text.
Check: unverified. I could not read PR #41's GitHub checks, so the exact check name and failing assertion are not confirmed; the local `unescapeString.test.ts` covers the `<T>` case.
Fix: decode HTML entities (codes such as `&amp;` for `&`) by putting the text in a detached `<textarea>`, which reads it as plain text and does not treat tags as markup.
Why correct: the title is shown as plain text, so `&amp;` becomes `&`, `&lt;T&gt;` becomes `<T>`, and a literal `<T>` stays put.
