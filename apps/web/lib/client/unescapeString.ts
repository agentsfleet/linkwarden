export default function unescapeString(input: string) {
  // Decode HTML entities only. Parsing the input as RCDATA (inside a
  // <textarea>) keeps tag-like text such as "<T>" as literal characters
  // instead of dropping it as unknown HTML elements.
  const textarea = document.createElement("textarea");
  textarea.innerHTML = input;
  return textarea.value;
}
