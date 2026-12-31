import { describe, expect, it } from "vitest";
import {
  anyPreservationPending,
  formatAvailable,
  hasOptimisticLink,
  isPreservationPending,
} from "./formatStats";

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

describe("anyPreservationPending regression (#158)", () => {
  it("does not poll while an optimistic link is present alongside a pending link", () => {
    const links = [
      { id: -1, url: "https://example.com/new", lastPreserved: null },
      { id: 5, url: "https://example.com", lastPreserved: null },
    ];

    expect(hasOptimisticLink(links as never)).toBe(true);
    expect(isPreservationPending(links[1] as never)).toBe(true);
    expect(anyPreservationPending(links as never)).toBe(false);
  });

  it("polling still runs for a normal list awaiting preservation", () => {
    const links = [
      { id: 4, url: "https://example.com/preserved", lastPreserved: new Date() },
      { id: 5, url: "https://example.com", lastPreserved: null },
    ];

    expect(hasOptimisticLink(links as never)).toBe(false);
    expect(anyPreservationPending(links as never)).toBe(true);
  });
});
