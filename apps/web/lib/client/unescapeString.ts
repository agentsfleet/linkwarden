export default function unescapeString(input: string) {
  // A saved title is plain text, so a raw "<" is never markup. Escape it before
  // parsing so "<T>" is kept as text, while entities such as &amp; and &lt; still decode.
  var doc = new DOMParser().parseFromString(input.replace(/</g, "&lt;"), "text/html");
  return doc.documentElement.textContent;
}
