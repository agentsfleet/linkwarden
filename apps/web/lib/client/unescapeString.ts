export default function unescapeString(input: string) {
  // Decode the few entities used in saved titles directly. No HTML parsing,
  // so literal text such as "<T>" or "<b>" stays as text.
  // &amp; is decoded last so "&amp;lt;" becomes "&lt;" and is not decoded twice.
  return input
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
