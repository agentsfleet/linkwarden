import { describe, expect, it } from "bun:test";
import { formatAvailable, isPreservationPending } from "./formatStats";

describe("formatStats baseline", () => {
  it("detects available archive formats", () => {
    expect(formatAvailable({ image: "https://example.com/a.png" } as never, "image")).toBe(true);
    expect(formatAvailable({ image: "unavailable" } as never, "image")).toBe(false);
    expect(formatAvailable({ image: null } as never, "image")).toBe(false);
  });

  it("identifies links awaiting preservation", () => {
    expect(isPreservationPending({ id: 5, url: "https://example.com", lastPreserved: null })).toBe(true);
    expect(isPreservationPending({ id: 5, url: "https://example.com", lastPreserved: new Date() })).toBe(false);
    expect(isPreservationPending({ id: -1, url: "https://example.com", lastPreserved: null })).toBe(false);
  });
});
