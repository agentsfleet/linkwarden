const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
};

export default function unescapeString(input: string) {
  // Decode the few supported entities in one pass, so "&amp;lt;" becomes "&lt;"
  // and literal text such as "<T>" or "<b>" is kept as plain text.
  return input.replace(
    /&(amp|lt|gt|quot|apos|#39);/g,
    (_, name: string) => ENTITIES[name]
  );
}
