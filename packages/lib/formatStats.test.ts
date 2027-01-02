import { describe, expect, it } from "bun:test";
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

describe("anyPreservationPending optimistic link guard (#166)", () => {
  const optimistic = { id: -1700000000000, url: "https://new.example", lastPreserved: null } as never;
  const unpreserved = { id: 5, url: "https://example.com", lastPreserved: null } as never;

  it("suppresses polling while an optimistic (negative-id) row is in the list", () => {
    expect(isPreservationPending(unpreserved)).toBe(true);
    expect(hasOptimisticLink([optimistic, unpreserved])).toBe(true);
    expect(anyPreservationPending([optimistic, unpreserved])).toBe(false);
  });

  it("resumes polling once the optimistic row is replaced by its server row", () => {
    expect(
      anyPreservationPending([
        { id: 12, url: "https://new.example", lastPreserved: null } as never,
        unpreserved,
      ])
    ).toBe(true);
  });

  it("is false for empty and fully preserved lists", () => {
    expect(anyPreservationPending([])).toBe(false);
    expect(
      anyPreservationPending([
        { id: 7, url: "https://ok.example", lastPreserved: new Date() } as never,
      ])
    ).toBe(false);
    expect(hasOptimisticLink([{ id: -1 } as never, { id: 3 } as never])).toBe(true);
    expect(hasOptimisticLink([{ id: 3 } as never, { id: undefined } as never])).toBe(false);
  });
});
