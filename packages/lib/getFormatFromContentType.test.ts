import { describe, expect, it } from "vitest";
import getFormatFromContentType from "./getFormatFromContentType";
import { ArchivedFormat } from "@linkwarden/types/global";

describe("getFormatFromContentType", () => {
  it("classifies bare media types", () => {
    expect(getFormatFromContentType("image/png")).toBe(ArchivedFormat.png);
    expect(getFormatFromContentType("image/jpeg")).toBe(ArchivedFormat.jpeg);
    expect(getFormatFromContentType("image/jpg")).toBe(ArchivedFormat.jpeg);
    expect(getFormatFromContentType("application/pdf")).toBe(ArchivedFormat.pdf);
    expect(getFormatFromContentType("text/html")).toBe(ArchivedFormat.monolith);
    expect(getFormatFromContentType("text/plain")).toBe(
      ArchivedFormat.readability
    );
  });

  it("ignores media type parameters (RFC 9110 §8.3.1)", () => {
    expect(getFormatFromContentType("text/html; charset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("text/html;charset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("text/plain; charset=UTF-8")).toBe(
      ArchivedFormat.readability
    );
    expect(getFormatFromContentType("application/pdf; name=doc.pdf")).toBe(
      ArchivedFormat.pdf
    );
  });

  it("treats quoted-string and token parameter values alike (RFC 9110 §5.6.6)", () => {
    expect(getFormatFromContentType('text/html; charset="utf-8"')).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType('Text/HTML; Charset="UTF-8"')).toBe(
      ArchivedFormat.monolith
    );
  });

  it("matches type and subtype case-insensitively (RFC 9110 §8.3.1, RFC 2045 §5.1)", () => {
    expect(getFormatFromContentType("TEXT/HTML")).toBe(ArchivedFormat.monolith);
    expect(getFormatFromContentType("Text/Html; charset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("IMAGE/PNG")).toBe(ArchivedFormat.png);
  });

  it("allows OWS around ';' and empty parameters (RFC 9110 §5.6.6, RFC 9110 §5.6.3)", () => {
    expect(getFormatFromContentType("text/html ; charset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("text/html;")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("text/html; ; charset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("\ttext/html\t;\tcharset=utf-8")).toBe(
      ArchivedFormat.monolith
    );
  });

  it("ignores unrecognized parameters (RFC 2045 §5, RFC 2046 §1)", () => {
    expect(getFormatFromContentType("text/html; boundary=x; foo=bar")).toBe(
      ArchivedFormat.monolith
    );
    expect(getFormatFromContentType("image/png; x-custom=1")).toBe(
      ArchivedFormat.png
    );
  });

  it("still rejects content types it does not archive", () => {
    expect(() => getFormatFromContentType("application/json")).toThrow(
      "Invalid file type."
    );
    expect(() => getFormatFromContentType("image/gif")).toThrow(
      "Invalid file type."
    );
    expect(() => getFormatFromContentType("")).toThrow("Invalid file type.");
    expect(() => getFormatFromContentType(undefined as any)).toThrow(
      "Invalid file type."
    );
  });
});
