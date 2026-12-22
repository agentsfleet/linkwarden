import { describe, expect, it } from "vitest";
import { ArchivedFormat } from "@linkwarden/types/global";
import getSuffixFromFormat from "./getSuffixFromFormat";

describe("getSuffixFromFormat", () => {
  it("maps every preserved format to its stored suffix", () => {
    expect(getSuffixFromFormat(ArchivedFormat.png)).toBe(".png");
    expect(getSuffixFromFormat(ArchivedFormat.jpeg)).toBe(".jpeg");
    expect(getSuffixFromFormat(ArchivedFormat.pdf)).toBe(".pdf");
    expect(getSuffixFromFormat(ArchivedFormat.readability)).toBe(
      "_readability.json"
    );
    expect(getSuffixFromFormat(ArchivedFormat.monolith)).toBe(".html");
  });

  it("returns null for unknown formats", () => {
    expect(getSuffixFromFormat(-1)).toBeNull();
    expect(getSuffixFromFormat(999)).toBeNull();
  });

  // Regression guard for the Dec 22 2026 outage.
  // A preserved webpage must resolve to the file the worker actually writes:
  // archive reads build archives/<collectionId>/<linkId><suffix>, while
  // apps/worker/lib/preservationScheme/handleMonolith.ts stores
  // archives/<collectionId>/<linkId>.html and records that path in
  // link.monolith. Shortening this suffix to ".htm" made every Webpage copy
  // look up a missing file and return "File not found.".
  it("matches the .html file the worker writes for preserved webpages", () => {
    const suffix = getSuffixFromFormat(ArchivedFormat.monolith);

    expect(suffix).toBe(".html");
    expect("archives/7/42.html".endsWith(suffix as string)).toBe(true);
    expect("archives/7/42.htm".endsWith(suffix as string)).toBe(false);
  });
});
