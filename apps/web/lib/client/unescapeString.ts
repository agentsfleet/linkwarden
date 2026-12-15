export default function unescapeString(input: string) {
  // Decode only the entities we need, with plain string replacements and no
  // HTML parsing, so literal text such as "<T>" or "<b>" stays as typed.
  // &amp; is decoded last so "&amp;lt;" becomes "&lt;" rather than "<".
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
